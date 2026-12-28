# Human-in-the-loop pattern for agent apps

Use backend-enforced tool approval when an agent proposes an action that needs a
person's decision. Keep the proposal structured, make the tool safe to replay,
and perform side effects only after the backend receives approval.

## Pydantic AI tool pattern

Use `requires_approval=True` when every call to a tool needs approval. Use
`ApprovalRequired(metadata=...)` when approval is conditional or the UI needs
structured details about the proposal:

```python
from typing import Literal

from pydantic_ai import ApprovalRequired, Agent, RunContext

agent = Agent("model-name")


@agent.tool
async def change_status(
    ctx: RunContext[None], status: Literal["Ready", "Blocked"]
) -> str:
    if not ctx.tool_call_approved:
        raise ApprovalRequired(metadata={"proposedStatus": status})

    # Perform the action only after backend approval, with authorization checks.
    return f"Status changed to {status}"
```

The first tool execution raises an approval request carrying metadata. After
approval, [Pydantic AI replays the tool call](https://ai.pydantic.dev/deferred-tools/)
with `ctx.tool_call_approved` set.
Keep pre-approval execution free of external side effects. For real actions,
validate the caller's identity and authorization on the backend; an approval
signal alone is not an authorization boundary.

## AG-UI and CopilotKit

The [AG-UI interrupt lifecycle](https://docs.ag-ui.com/concepts/interrupts)
exposes the approval request to the frontend. A CopilotKit UI can use
[`useInterrupt`](https://docs.copilotkit.ai/reference/v2/hooks/useInterrupt)
to render its metadata and call `resolve({ approved: true })` or
`resolve({ approved: false })`. Keep the decision payload small and explicit;
the backend resumes the agent and decides whether the tool may execute. Do not
infer proposal fields by parsing display text or serialized tool arguments.

For this repository's synthetic probe, the Agent API normalizes CopilotKit's
resume payload and filters a duplicate tool-result event. This is a compatibility
shim for the current CopilotKit message shape, not part of the general approval
pattern. Its regression tests should be revisited when CopilotKit or the AG-UI
adapter changes.

