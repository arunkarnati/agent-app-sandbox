"""Small helpers for streaming progressive A2UI updates over AG-UI."""

from dataclasses import dataclass
from typing import Any, NamedTuple

from ag_ui.core import ActivitySnapshotEvent
from pydantic_ai import CustomEvent


@dataclass(kw_only=True)
class A2UISurfaceActivity(CustomEvent, name="a2ui_surface"):
    """Forward one snapshot of an A2UI activity over AG-UI."""

    activity_id: str
    operations: list[dict[str, Any]]

    def to_payload(self) -> ActivitySnapshotEvent:
        # Return a BaseEvent so the AG-UI adapter forwards it directly.
        return ActivitySnapshotEvent(
            message_id=self.activity_id,
            # This wire value must match the frontend's activity parser.
            activity_type="a2ui-surface",
            content={"a2ui_operations": self.operations},
            replace=True,
        )


class ProgressiveUpdates(NamedTuple):
    """Compiled messages grouped by the stage where they are streamed."""

    scaffold: list[dict[str, Any]]
    hydration: list[dict[str, Any]]


def split_progressive_updates(
    operations: list[dict[str, Any]],
) -> ProgressiveUpdates:
    """Separate compiled structure from data so the surface can render in stages."""
    scaffold: list[dict[str, Any]] = []
    hydration: list[dict[str, Any]] = []

    for operation in operations:
        if operation.get("version") != "1.0":
            raise ValueError("Progressive A2UI updates support only A2UI v1.0.")

        create_surface = operation.get("createSurface")
        if isinstance(create_surface, dict):
            data_model = create_surface.get("dataModel")
            scaffold_surface = dict(create_surface)
            # Keep the compiled result intact; the streamed scaffold omits data until hydration.
            scaffold_surface.pop("dataModel", None)
            scaffold.append({**operation, "createSurface": scaffold_surface})

            if isinstance(data_model, dict) and data_model:
                hydration.append(
                    {
                        "version": operation["version"],
                        "updateDataModel": {
                            "surfaceId": create_surface.get("surfaceId"),
                            "path": "/",
                            "value": data_model,
                        },
                    }
                )
            continue

        if isinstance(operation.get("updateDataModel"), dict):
            hydration.append(operation)
        else:
            scaffold.append(operation)

    return ProgressiveUpdates(scaffold=scaffold, hydration=hydration)
