"""Research one synthetic listing in a separate Pydantic AI agent run."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Literal

from listing_data.artifacts import load_sale_listing_artifact
from pydantic import BaseModel
from pydantic_ai import Agent, ModelRetry, RunContext

from agent_api.agent_catalog import AgentName
from agent_api.subagent_trace import TraceStatus

LISTING_RESEARCH_AGENT_DESCRIPTION = (
    "Research one synthetic sale listing in a separate agent run."
)
LISTING_RESEARCH_AGENT_SOURCE = "services/agent-api/src/agent_api/listing_research_subagent.py:create_listing_research_agent"


class ListingResearchBrief(BaseModel):
    """Factual listing summary returned by the research subagent."""

    record_id: str
    title: str
    factual_summary: str
    synthetic: Literal[True]


@dataclass
class ListingResearchDependencies:
    update_listing_lookup: Callable[[TraceStatus, str], Awaitable[None]]
    artifact_id: str
    record_id: str
    listing: dict[str, str] | None = None


def create_listing_research_agent(
    model: str,
) -> Agent[ListingResearchDependencies, ListingResearchBrief]:
    agent: Agent[ListingResearchDependencies, ListingResearchBrief] = Agent(
        model,
        name=AgentName.LISTING_RESEARCH.value,
        output_type=ListingResearchBrief,
        deps_type=ListingResearchDependencies,
        instructions=(
            "You are a listing research specialist. Call "
            "get_synthetic_sale_listing for the requested artifact and record. "
            "Use only fields returned by that tool. Write one concise factual "
            "sentence from the title, price, location, property type, and "
            "listed highlights. Do not infer condition, investment value, "
            "neighborhood quality, or availability. Return the record ID and "
            "title exactly as provided, and set synthetic to true."
        ),
    )

    @agent.tool
    async def get_synthetic_sale_listing(
        ctx: RunContext[ListingResearchDependencies],
        artifact_id: str,
        record_id: str,
    ) -> dict[str, object]:
        """Load one validated record from the synthetic listing artifact."""
        if artifact_id != ctx.deps.artifact_id or record_id != ctx.deps.record_id:
            raise ModelRetry(
                "Load only the artifact and record requested by the parent."
            )

        await ctx.deps.update_listing_lookup(
            "running", "Loading the requested artifact record."
        )
        try:
            artifact = load_sale_listing_artifact(artifact_id, record_id)
        except ValueError:
            await ctx.deps.update_listing_lookup(
                "failed", "The requested artifact record could not be loaded."
            )
            raise

        await ctx.deps.update_listing_lookup(
            "completed",
            f"Loaded synthetic record {artifact.record_id} from {artifact.artifact_id}.",
        )
        ctx.deps.listing = artifact.data
        return {
            "artifact_id": artifact.artifact_id,
            "record_id": artifact.record_id,
            "synthetic": artifact.synthetic,
            "listing": artifact.data,
        }

    @agent.output_validator
    def validate_research_result(
        ctx: RunContext[ListingResearchDependencies],
        output: ListingResearchBrief,
    ) -> ListingResearchBrief:
        listing = ctx.deps.listing
        if listing is None:
            raise ModelRetry(
                "Call get_synthetic_sale_listing before returning a brief."
            )
        if output.record_id != ctx.deps.record_id or output.title != listing["title"]:
            raise ModelRetry(
                "Return the requested record ID and exact title from the artifact."
            )

        return output

    return agent
