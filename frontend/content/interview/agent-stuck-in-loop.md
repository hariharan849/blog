---
title: "\"Your agent is stuck in a loop at 3 AM. Debug it.\""
round: 3
order: 6
category: Evals and LLMOps
summary: An incident-style answer. Stop the damage, read the trace, find which of six usual causes it is, fix it, and add guards and a regression eval.
---

## Short answer

First stop the damage, then debug from traces, then prevent it. Kill or pause the run (and its budget), pull the full trace, and look at what repeats: the same tool call with the same arguments, the same error, or two agents passing work back and forth. Most loops come from one of a handful of causes: an error message the model cannot act on, state that is not updated, a missing stop condition, lost context after compaction, retries layered on retries, or a tool that returns success when it did not succeed. Fix the cause, add loop detection and hard limits, and turn the trace into a regression test.

## 1. Stop the bleeding

- Use the kill switch or cancel the run; if many runs are looping, pause the feature flag or route to a safe fallback.
- Check spend: tokens, API calls, and any external side effects (emails sent, tickets created).
- If side effects repeated, start clean-up now and tell the owners.

## 2. Read the trace

Look for the repeating pattern:

| Pattern in the trace | Likely cause |
|---|---|
| Same tool and same arguments, again and again | Tool result does not change the agent's view; state is not updated or the result is ignored |
| Tool error, retry, same error | Error message is vague ("failed"); model cannot tell how to fix input |
| Two agents handing off back and forth | Unclear ownership rules between agents |
| Loop started right after a context compaction | Summary dropped the goal, the plan, or "already tried X" |
| Tool reports success but nothing happened | Tool bug, permission issue, or eventual consistency on the backend |
| 429s and retries | Rate limit plus retry layers; external dependency down at 3 AM |

Also check what changed recently: a prompt version, a model version, a tool's API, or the data.

## 3. Reproduce

Restore the run from its checkpoint and replay with the same inputs, model version and tool responses (recorded or mocked). Confirm the loop happens, then confirm the fix stops it.

## 4. Fix the cause

- Make tool errors **actionable**: say what was wrong and what valid input looks like.
- Make tools return the new state after a change.
- Add explicit stop conditions and a "give up and escalate" path.
- Keep a progress note outside the context so compaction cannot erase "already tried".
- Make handoff rules mutually exclusive.

## 5. Prevent it next time

- **Hard limits**: max steps, max tokens, max wall-clock time, max cost per run.
- **Loop detection**: hash (tool, arguments) and alert or stop after N repeats; detect no progress over K steps.
- **Alerts** on runs exceeding p99 step count.
- **Regression eval** built from this trace, run in CI.

## Common mistakes

- Just raising the step limit.
- Fixing the prompt without reproducing the loop first.
