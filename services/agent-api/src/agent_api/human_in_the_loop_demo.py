"""Synthetic Pydantic AI agent for demonstrating human approval over AG-UI."""

from typing import Literal

from pydantic_ai import Agent, ApprovalRequired, DeferredToolRequests, RunContext

from agent_api.agent_catalog import AgentName

HUMAN_APPROVAL_INSTRUCTIONS = (
    "You demonstrate a synthetic status change that requires human approval. "
    "When the user requests a status change to Ready or Blocked, you must call "
    "propose_demo_status_change with that status. Do not ask for approval in "
    "plain text; the tool call itself opens the approval control. Never claim "
    "the status changed until the tool is approved and returns a result. If "
    "the request is rejected, say the status was not changed. Answer follow-up "
    "questions using the conversation history and tool result."
)


def create_human_in_the_loop_demo_agent(
    model: str,
) -> Agent[None, str | DeferredToolRequests]:
    agent: Agent[None, str | DeferredToolRequests] = Agent(
        model,
        name=AgentName.HUMAN_APPROVAL_DEMO.value,
        output_type=[str, DeferredToolRequests],
        instructions=HUMAN_APPROVAL_INSTRUCTIONS,
    )

    @agent.tool
    def propose_demo_status_change(
        ctx: RunContext[None], status: Literal["Ready", "Blocked"]
    ) -> str:
        """Return the approved synthetic status-update payload.

        The proposed status is attached to approval metadata for the probe UI.
        This demo tool has no external side effects and supports only Ready and
        Blocked.
        """
        if not ctx.tool_call_approved:
            raise ApprovalRequired(metadata={"proposedStatus": status})

        return f'{{"type":"synthetic-status-update","status":"{status}"}}'

    return agent
