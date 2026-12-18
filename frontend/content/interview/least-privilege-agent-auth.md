---
title: Least-privilege tools and agent authorization
round: 3
order: 8
category: AI security
summary: The agent should act with the user's permissions, narrowed to the task, enforced in the tool layer, with short-lived credentials and an audit trail.
---

## Short answer

An agent should never hold more access than the user it acts for, and usually much less: only the tools and scopes this task needs, for as long as the task runs. Enforce that in the **tool and API layer** (not in the prompt), using delegated, short-lived credentials (OAuth scopes, token exchange), parameter-level checks, approval gates for destructive actions, and an audit log that records both the user and the agent.

## The core problem: the confused deputy

If the agent runs with a powerful service account, any user (or any injected instruction) can make it do things that user could not do directly. Authorization must be based on **who the request is for**, not on what the agent itself can reach.

## Design

1. **Delegated identity**: the user signs in; the agent gets a token **on behalf of** that user (OAuth token exchange), so downstream APIs apply the user's own permissions.
2. **Narrow scopes**: request `calendar.read`, not full account access. Separate read tools from write tools.
3. **Per-task tool sets**: a summarising agent gets read tools only; a booking agent gets one write tool.
4. **Parameter constraints** checked server-side: tenant ID must match the caller's, amount under a limit, recipients within the company domain, paths within a workspace.
5. **Short-lived credentials** scoped to the run; never put long-lived secrets in the prompt or in tool outputs.
6. **Approval gates** for destructive, financial or external-communication actions.
7. **Sandboxing** for code execution: no network by default, limited filesystem, resource limits.
8. **Audit log**: user, agent, run ID, tool, arguments, result, and approval reference.

## Where to enforce

```text
LLM proposes a tool call
   ─> policy engine (is this tool allowed for this user, task and arguments?)
   ─> tool server re-checks authorization with the user's token
   ─> downstream API enforces its own permissions
```

Defence in depth: each layer assumes the one before it can be fooled.

## MCP specifics

- Remote MCP servers use OAuth-based authorization; tokens should be issued for that server (audience-bound) and not passed through to other APIs.
- The host decides which servers and tools are enabled; do not auto-enable every tool a server offers.

## Follow-ups to expect

- *How do you handle multi-agent chains?* Propagate the original user's identity and the narrowed scope through every hop; a sub-agent never gains more than its caller had.
- *What about background agents with no user present?* Give them a dedicated identity with minimal, reviewed permissions and stricter approval rules.

## Common mistakes

- One admin API key shared by all agents.
- Trusting the model to "only use the tool for allowed cases".
