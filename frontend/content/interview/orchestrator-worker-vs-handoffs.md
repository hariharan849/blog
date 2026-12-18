---
title: Orchestrator-worker vs handoffs
round: 3
order: 1
category: Agent architecture
summary: A lead agent that plans and delegates to workers in parallel, versus agents that pass control to each other. When each fits and what each costs.
---

## Short answer

- **Orchestrator-worker**: a lead agent breaks the task into subtasks, sends them to worker agents (often in parallel, each with its own clean context), then combines their results. Control always returns to the orchestrator. Good for research, analysis and anything that splits into independent parts.
- **Handoffs**: one agent passes the conversation and control to another specialist agent, which then owns the user interaction. Good for routing, such as a triage agent handing a billing question to a billing agent.

Pick by asking: can the work be split and merged (orchestrator), or does it need to be routed to the right owner (handoff)?

## Orchestrator-worker

```text
          ┌──> worker: search papers ──┐
lead ─────┼──> worker: search code  ───┼──> lead synthesises answer
          └──> worker: check pricing ──┘
```

Strengths:
- Parallel work cuts wall-clock time.
- Each worker gets a focused prompt and context; only a condensed result comes back, which protects the lead's context window.
- Clear place to enforce budgets and stop conditions.

Costs:
- Many more tokens than a single agent; multi-agent research systems can use an order of magnitude more.
- The lead must write precise task descriptions or workers duplicate or miss work.
- Synthesis can lose detail; workers should return sources and structured findings.

## Handoffs

```text
user ─> triage agent ──handoff──> refunds agent ──handoff──> human
```

Strengths:
- Simple mental model; each specialist has a small toolset and prompt.
- Good fit for customer support and workflows with clear ownership.

Costs:
- Sequential, no parallelism.
- Context transfer: decide what the next agent receives (full history, a summary, or structured fields). Too much confuses it; too little loses facts.
- Ping-pong loops between agents unless you cap handoffs.

## Choosing

| Question | Orchestrator-worker | Handoffs |
|---|---|---|
| Can subtasks run in parallel? | Yes | No |
| Who talks to the user? | The lead | Whichever agent holds control |
| Main risk | Token cost, weak synthesis | Lost context, loops |
| Typical use | Deep research, code migration | Support triage, onboarding flows |

Before either: a **single agent with good tools** or a fixed **workflow** (prompt chain) is often enough, and much easier to evaluate.

## In my own work

My [Multi-Agent Course Creator](/projects/multi-agent-course-creator) uses an orchestrator (LangGraph) that coordinates researcher, judge and content-builder agents.

## Common mistakes

- Reaching for multi-agent when a single agent with tools would do.
- Letting workers share one giant context, which removes the main benefit.
