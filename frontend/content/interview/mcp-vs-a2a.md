---
title: "MCP vs A2A: when you need which"
round: 3
order: 2
category: Agent architecture
summary: MCP connects an agent to tools and data. A2A connects independent agents to each other. They are complementary layers, not competitors.
---

## Short answer

- **MCP (Model Context Protocol)** standardises how an AI application connects to **tools, data and prompts**. The agent is in charge; the MCP server exposes capabilities it can call.
- **A2A (Agent2Agent)** standardises how **independent agents** discover each other, delegate tasks, and exchange messages and results, without exposing their internals.

Use MCP when your agent needs to call a capability. Use A2A when you need to delegate work to another agent that plans and acts on its own, possibly built by another team or vendor. Many systems use both: agents talk A2A to each other, and each agent uses MCP for its own tools. Both are now open, vendor-neutral projects under the Linux Foundation.

## MCP in brief

- Client-server over JSON-RPC 2.0; transports are stdio (local) and Streamable HTTP (remote).
- Servers expose **tools** (actions), **resources** (readable data) and **prompts** (templates).
- The host app decides which servers are connected and which tools the model may call.
- Remote servers use OAuth-based authorization.
- Think of it as a universal adapter between a model and the outside world.

## A2A in brief

- Each agent publishes an **Agent Card** (JSON, usually at `/.well-known/agent-card.json`) describing its skills, endpoint and auth.
- A client agent sends a message that creates a **task** with a lifecycle (submitted, working, input-required, completed, failed, canceled).
- Results come back as **artifacts**; long tasks stream progress over SSE or push notifications.
- Agents are **opaque**: you do not see the other agent's tools, memory or prompts.

## When you need which

| Situation | Use |
|---|---|
| Agent needs to query a database, call an API, read files | MCP |
| Share one tool server across many agents and apps | MCP |
| Delegate a whole task to another team's agent | A2A |
| Long-running work with status updates and human input mid-way | A2A |
| Cross-company agent collaboration with separate trust boundaries | A2A |
| Everything runs in one process with one framework | Neither strictly needed; function calls are fine |

## Trade-offs

- MCP tool descriptions go into the model's context; dozens of servers can flood it. Load tools selectively.
- A2A adds network hops, task state and auth between agents; worth it only across real ownership boundaries.
- Both expand the attack surface: tool outputs and remote agents' replies are untrusted input (see the prompt-injection answer).

## In my own work

My [Multi-Agent Course Creator](/projects/multi-agent-course-creator) uses A2A between the orchestrator and its agents, and shares a source-verification service with them over MCP.

## Common mistakes

- Treating A2A as "MCP with more steps". A tool does what it is told; an agent decides how.
- Wrapping every function as a remote agent.
