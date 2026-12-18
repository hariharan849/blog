---
title: State, checkpoints and human in the loop
round: 3
order: 4
category: Agent architecture
summary: Model the agent as a state machine, checkpoint after every step, make side effects idempotent, and pause durably for human approval.
---

## Short answer

Model an agent run as explicit **state** that moves through steps (a graph or state machine). **Checkpoint** the state after every step to durable storage, so a crash, deploy or timeout resumes from the last step instead of starting over. **Human in the loop** is then just a step that pauses: the run saves its state, waits for an approval or edit, and resumes when it arrives, minutes or days later.

## What goes into state

- Inputs and the goal.
- Messages or a summary of them.
- Plan and current step.
- Tool calls made and their results (or references to them).
- Pending side effects and their idempotency keys.
- Budget used (steps, tokens, money).

## Checkpointing

- Save after each node or step, keyed by run ID and step number (LangGraph checkpointers, or durable-execution engines such as Temporal).
- Benefits: resume after failure, **time travel** (replay from an earlier step with a fix), debugging from real traces, and branching ("what if the human had said no").
- Keep large artifacts in object storage and store references in the checkpoint.

## Side effects: the hard part

Resuming means a step can run twice. Make every external action safe to repeat:
- Pass an **idempotency key** (run ID + step ID) to payment, email and ticket APIs.
- Record "intent" before the call and "done" after it; on resume, check before re-calling.
- Separate **planning** (no side effects) from **execution** (side effects), so you can replay planning freely.

## Human in the loop

```text
plan ─> draft action ─> [interrupt: approve / edit / reject] ─> execute ─> verify
```

- Interrupt **before** risky actions: sending messages, spending money, deleting data, running code outside a sandbox.
- Show the human the exact action and arguments, not the agent's description of it.
- Store pending approvals durably with an expiry; decide what happens on timeout (usually cancel).
- Feed edits and rejections back into state so the agent adapts, and into evals.

## Patterns

| Pattern | Use |
|---|---|
| Approve before act | High-risk tools |
| Review after act | Low-risk, reversible actions, sampled audits |
| Escalate on low confidence | Agent asks for help when unsure |
| Edit state | Human corrects the plan mid-run |

## Related reading

My Daily Dose lesson [From demo agent to production system: durable pipelines, hybrid RAG and knowledge graphs](/daily/lessons/2026-11-28-from-demo-agent-to-production-system-durable-pipelines) goes deeper on durable execution.

## Common mistakes

- Holding a human wait in memory (a blocked thread), which dies on the next deploy.
- Retrying side effects without idempotency keys.
