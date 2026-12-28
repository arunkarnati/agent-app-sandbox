# Agent evaluations

An **agent evaluation** (often shortened to **eval**) is a repeatable run of a
representative agent task with explicit criteria for judging its behavior. An
eval helps answer, “Did the agent do the important parts of this task?” It does
not prove that an agent is generally correct or ready for production.

## Contents

- [How evals differ from tests and smoke prompts](#how-evals-differ-from-tests-and-smoke-prompts)
- [Parts of an eval](#parts-of-an-eval)
- [Use the web evaluation lab](#use-the-web-evaluation-lab)
- [Run the example](#run-the-example)

## How evals differ from tests and smoke prompts

| Check | Typical question | Example here |
| --- | --- | --- |
| Unit test | Does deterministic code return the expected result for controlled input? | Does the listing loader reject an unknown record ID? |
| Smoke prompt | Can a person run a representative scenario and inspect its behavior? | Does the listing-brief prompt call the expected tools and return a useful result? |
| Eval | Across a defined case, what observable behaviors passed, and what still needs judgment? | Did the agent load the skill and retrieve the requested synthetic record? |

Evals are useful when behavior depends on a model and can vary between runs.
They should check important evidence and explain failures, rather than compare
entire responses with fixed strings.

## Parts of an eval

- **Case:** the task, setup, and expected evidence for one scenario.
- **Dataset:** the cases being evaluated. This example uses one known synthetic
  listing, so its result demonstrates the method rather than broad coverage.
- **Criterion:** one behavior to assess. Criteria can use deterministic
  evidence, such as a tool call and its arguments, or human judgment, such as
  whether a summary is useful and faithful to source data.
- **Grader:** the rule or reviewer that applies a criterion. Deterministic
  graders are repeatable; human review is important for qualities that are hard
  to reduce to a reliable rule.
- **Score and evidence:** which criteria passed and the facts used to decide.
  A score summarizes only the included criteria.

## Use the web evaluation lab

Open **Compare agent workflow evaluations** from the web app’s agent-workflows
probes. The lab includes three reusable synthetic cases: direct tool use, a
skill-guided listing brief, and subagent delegation. Run a case to see each
deterministic criterion with the supporting tool call, message ID, or trace
evidence; run it again to compare pass/fail changes against the previous run.

Each case starts a fresh chat and calls the configured live model. The lab keeps
only the latest two runs per case in the current page session. Human review is
shown separately for qualities such as factuality and usefulness, which are not
reduced to automated checks. This small learning surface is not a hosted eval
platform, a release gate, or broad production coverage.

## Run the example

The example directly runs the Pydantic AI agent and inspects its tool-call
messages. It does not start the HTTP service, exercise AG-UI streaming, or
render the A2UI card. Those are separate behaviors covered by the probes and
[smoke prompts](agent-smoke-prompts.md).

From `services/agent-api/`, configure `GOOGLE_API_KEY` in `.env`, then run:

```sh
uv run --env-file .env python evals/listing_brief.py
```

This makes a live Gemini API call. It prints two deterministic checks—whether
the agent loaded the `listing-brief` skill and retrieved the requested artifact
record—along with the observed tool-call evidence and final response. The
listing fields are shown as a reference for a separate human review; summary
usefulness, factuality, and synthetic labeling are not included in the numeric
score.

The score is intentionally narrow. A passing run does not establish answer
quality, prove the absence of unsupported claims, cover other records or
prompts, or predict production performance. Model output can vary, and this
single case is for learning how eval criteria work—not a release gate or a
substitute for the broader smoke prompts.
