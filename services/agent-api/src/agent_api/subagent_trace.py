"""Stream a compact parent/child trace to the shared AG-UI inspector."""

from dataclasses import dataclass, field
from typing import Literal
from uuid import uuid4

from ag_ui.core import ActivitySnapshotEvent
from pydantic_ai import CustomEvent, RunContext

TraceStatus = Literal["pending", "running", "completed", "failed"]


@dataclass(kw_only=True)
class SubagentTraceActivity(CustomEvent, name="subagent_trace"):
    flow_id: str
    parent_agent: str
    parent_tool: str
    child_agent: str
    steps: list[dict[str, str | int]]
    result: dict[str, str | bool] | None

    def to_payload(self) -> ActivitySnapshotEvent:
        return ActivitySnapshotEvent(
            message_id=self.flow_id,
            activity_type="subagent-trace",
            content={
                "flow_id": self.flow_id,
                "parent_agent": self.parent_agent,
                "parent_tool": self.parent_tool,
                "child_agent": self.child_agent,
                "steps": self.steps,
                "result": self.result,
            },
            replace=True,
        )


@dataclass
class SubagentTrace:
    context: RunContext[None]
    parent_agent: str = "demo_agent"
    parent_tool: str = "delegate_listing_research"
    child_agent: str = "listing_research_agent"
    flow_id: str = field(default_factory=lambda: f"subagent:{uuid4()}")
    steps: list[dict[str, str | int]] = field(default_factory=list)
    result: dict[str, str | bool] | None = None

    async def update_step(
        self,
        *,
        step_id: str,
        agent: str,
        action: str,
        depth: int,
        status: TraceStatus,
        detail: str,
    ) -> None:
        step = {
            "id": step_id,
            "agent": agent,
            "action": action,
            "depth": depth,
            "status": status,
            "detail": detail,
        }
        for index, existing in enumerate(self.steps):
            if existing["id"] == step_id:
                self.steps[index] = step
                break
        else:
            self.steps.append(step)

        await self._emit()

    async def set_result(self, result: dict[str, str | bool]) -> None:
        self.result = result
        await self._emit()

    async def _emit(self) -> None:
        await self.context.emit(
            SubagentTraceActivity(
                flow_id=self.flow_id,
                parent_agent=self.parent_agent,
                parent_tool=self.parent_tool,
                child_agent=self.child_agent,
                steps=list(self.steps),
                result=self.result,
            )
        )
