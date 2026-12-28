# How to add a runtime Agent Skill

## Purpose

Add an on-demand instruction set that the Pydantic AI agent can load through
its `load_agent_skill` tool. This guide covers runtime Agent Skills under the
Agent API package; Codex repository skills live separately under
`.agents/skills/`.

## Contents

- [Inputs and safety](#inputs-and-safety)
- [Steps](#steps)
- [Troubleshooting](#troubleshooting)

## Inputs and safety

- Define the task the skill handles and the tools or data it may use.
- Keep examples generic and synthetic. Do not put credentials, personal data,
  proprietary rules, or production payloads in skill instructions.
- Skills provide instructions; they do not grant capabilities. The agent can
  call only tools registered by the Agent API.

## Steps

1. Create `services/agent-api/src/agent_api/skills/<skill-name>/SKILL.md`.
   Use a lowercase, hyphenated name and simple frontmatter with a matching
   `name` and a one-line `description`:

   ```md
   ---
   name: example-skill
   description: Summarize one synthetic example when the user asks for a brief.
   ---

   # Example skill

   1. Load the requested synthetic record with the approved tool.
   2. Use only returned fields and state when the record is synthetic.
   ```

   The current loader in `agent_skills.py` reads `name` and `description` with
   a small line parser, so keep these as simple one-line values. Put the
   task-specific procedure and its limits in the Markdown body.

2. Add the skill name to `SKILL_NAMES` in
   `services/agent-api/src/agent_api/agent_skills.py`. The loader accepts only
   names in this tuple and resolves files under the packaged `skills/`
   directory; it does not accept caller-provided paths.

3. Register the name in the `load_agent_skill` argument type in
   `services/agent-api/src/agent_api/main.py`. Update `AGENT_INSTRUCTIONS` with
   a clear trigger for when to load the skill and any ordering or tool-use
   rules. Only refer to tools that the Agent API actually registers.

4. Add or extend a scenario in `apps/web/src/lib/smokePrompts.mjs` with a
   synthetic prompt and observable checks, then regenerate the rendered guide:

   ```sh
   pnpm --dir apps/web generate:smoke-prompts
   ```

5. Start the Agent API and check `GET /debug/skills` to confirm the skill name
   and description are listed. Check `GET /debug/capabilities` for its source
   and registration status. These endpoints report metadata; they do not return
   the instruction body. The `available` field reflects key configuration,
   not a live Gemini connectivity check.

6. Run the matching scenario from
   [agent smoke prompts](agent-smoke-prompts.md) through the relevant probe.
   Confirm the agent calls `load_agent_skill`, uses only the approved tools and
   data, and follows the skill's expected behavior. Agent runs require the
   configured model key described in the root README.

## Troubleshooting

- If `/debug/skills` omits the skill, check `SKILL_NAMES`, the directory and
  filename, and the frontmatter name.
- If loading fails, confirm the file begins with `---` followed by a newline,
  and that `name` matches both the allowlist entry and the skill directory.
- If the agent does not load it for the intended request, make the trigger in
  `AGENT_INSTRUCTIONS` and the smoke prompt explicit.
- If `load_agent_skill` rejects the name, add it to the tool's `Literal` type as
  well as `SKILL_NAMES`.
