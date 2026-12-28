"""A focused probe for model-authored A2UI macro calls and server expansion."""

import json
from uuid import uuid4

from a2ui.builder.v1_0 import Card, Column, Text
from a2ui.core.basic_catalog import BasicCatalog
from a2ui.inference_formats.express import ExpressFormatFactory
from a2ui.parser import A2uiPart, to_message_dicts
from a2ui.processor import A2uiRequestProcessor
from a2ui.transformers.macros import MacroExpander, macro
from pydantic_ai import Agent, ModelRetry, RunContext

from agent_api.a2ui_activities import A2UISurfaceActivity
from agent_api.a2ui_snapshot_validator import validate_a2ui_snapshot
from agent_api.agent_catalog import AgentName

A2UI_MACRO_PROBE_ID = "a2ui-macros"
A2UI_MACRO_SURFACE_ID = "a2ui-macro-surface"
SYNTHETIC_STATUS = {"SAMPLE-1": {"name": "Sample Item", "status": "Ready"}}


@macro(name="SyntheticStatusCard")
def synthetic_status_card(status_id: str) -> Card:
    """Build a status card from the probe's synthetic server-side record."""
    record = SYNTHETIC_STATUS.get(status_id)
    if record is None:
        raise ValueError(f"Unknown synthetic status ID: {status_id}")
    return Card(
        child=Column(
            children=[
                Text(text=record["name"], variant="body"),
                Text(text=record["status"], variant="caption"),
            ]
        )
    )


def _create_macro_pipeline(surface_id: str):
    expander = MacroExpander(
        [synthetic_status_card], passthrough_components=[], on_error="raise"
    )
    inference_catalog = expander.transform_to_inference_catalog(BasicCatalog("1.0"))
    processor = A2uiRequestProcessor(
        catalogs=[inference_catalog],
        format_factory=ExpressFormatFactory(surface_id=surface_id, version="1.0"),
    )
    macro_definition = inference_catalog.components["SyntheticStatusCard"].schema
    return expander, processor, macro_definition


def get_a2ui_macro_definition() -> dict[str, object]:
    """Return the SDK-generated schema included in the macro probe instructions."""
    _, _, macro_definition = _create_macro_pipeline(A2UI_MACRO_SURFACE_ID)
    return macro_definition


def build_a2ui_macro_probe_agent(model: str) -> Agent[None, str]:
    macro_definition = get_a2ui_macro_definition()
    agent = Agent(
        model,
        name=AgentName.A2UI_MACRO_PROBE.value,
        deps_type=None,
        instructions=(
            "You are the A2UI macro probe. The only way to render the requested "
            "surface is to call render_a2ui_macro. Do not render A2UI directly, "
            "write a surface block in your response, or invent components. For a "
            "request to show status, your first action must be calling "
            "render_a2ui_macro with this complete Express source, replacing the "
            "sample ID only when explicitly requested:\n"
            '<a2ui>\nroot = SyntheticStatusCard("SAMPLE-1")\n</a2ui>\n'
            "The macro definition made available to you is:\n"
            f"{json.dumps(macro_definition, indent=2)}\n"
            "After the tool returns, explain briefly that the server expanded the "
            "macro using its synthetic record."
        ),
    )

    @agent.tool(retries=2)
    async def render_a2ui_macro(ctx: RunContext[None], express_source: str) -> str:
        """Expand one model-authored macro call and publish its A2UI surface."""
        surface_id = A2UI_MACRO_SURFACE_ID
        expander, processor, macro_definition = _create_macro_pipeline(surface_id)
        try:
            parsed = processor.parse_response(express_source)
            inference_messages = [
                message
                for part in parsed
                if isinstance(part, A2uiPart)
                for message in part.a2ui
            ]
            if not inference_messages:
                raise ValueError("The Express source did not contain A2UI messages.")
            inference_operations = to_message_dicts(inference_messages)
            components = [
                component
                for operation in inference_operations
                for component in operation.get("createSurface", {}).get(
                    "components", []
                )
            ]
            if components != [
                {
                    "id": "root",
                    "component": "SyntheticStatusCard",
                    "status_id": "SAMPLE-1",
                }
            ]:
                raise ValueError(
                    'Use exactly SyntheticStatusCard("SAMPLE-1") as the root.'
                )
            expanded_messages = expander.transform_to_transport(inference_messages)
            expanded_operations = to_message_dicts(expanded_messages)
            validation = validate_a2ui_snapshot(expanded_operations)
            if not validation["valid"]:
                raise ValueError(
                    f"Expanded A2UI snapshot is invalid: {validation['errors']}"
                )
        except Exception as error:
            raise ModelRetry(
                f"Could not parse or expand the A2UI macro: {error}"
            ) from error

        await ctx.emit(
            A2UISurfaceActivity(
                activity_id=str(uuid4()),
                operations=expanded_operations,
            )
        )
        return json.dumps(
            {
                "probe": A2UI_MACRO_PROBE_ID,
                "surface_id": surface_id,
                "model_express_source": express_source,
                "macro_definition": macro_definition,
                "inference_operations": inference_operations,
                "expanded_operations": expanded_operations,
                "validation": validation,
            }
        )

    return agent
