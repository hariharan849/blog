---
title: "Design a production-safe AI agent"
round: 5
order: 7
category: AI system design scenarios
summary: A layered design (security, tools, memory, model) with validated tool calls, bounded memory, per-user cost caps, output redaction, observability and sandboxing.
---

## Short answer

Build the agent in layers, each of which can say no: a **security layer** that screens input and fails closed, a **tool layer** where every call is schema-validated and authorised, a **memory layer** with bounded size and expiry, and the **model layer** in the middle. Around it add rate limits and per-user cost caps, output hardening that redacts secrets and personal data, full tracing, and a sandbox for any code execution. The model proposes; the system decides.

## Layers

```text
request ─> [security: auth, input screening, injection checks — fail closed]
         ─> [orchestrator: plan / act loop with step, time and cost limits]
               ├─ [tools: schema validation, allowlist, per-user authorization, idempotency]
               ├─ [memory: bounded session window, TTL cache, optional Redis]
               └─ [LLM: pinned model and prompt version]
         ─> [output hardening: redact secrets and PII, validate format]
         ─> response + trace
```

## Design points

**Security**
- Authenticate the user; carry their identity into every tool call.
- Screen inputs and retrieved content for injection; treat tool outputs as untrusted.
- Fail closed: if a check errors, the request does not proceed.

**Tools**
- Each tool has a strict JSON schema; reject calls that do not validate instead of "fixing" them.
- Allowlist tools per task and per user role; check arguments server-side (own tenant only, amount limits).
- Human approval for destructive or financial actions; idempotency keys on side effects.

**Memory**
- Keep a bounded conversation window and summarise older turns.
- Expire cached state; store long-term memory only as typed, attributable facts.

**Cost and abuse**
- Rate limits per user and per IP; daily token and dollar caps per user and tenant.
- Hard limits on steps, wall-clock time and tokens per run.

**Output**
- Redact API keys, tokens and personal data before returning or logging.
- Validate structured outputs against their schema.

**Operations**
- Trace every step: prompt version, tool calls, arguments, latency, tokens, cost.
- Run code in a sandbox with no network by default and resource limits.
- Evals in CI (task success, policy violations, injection tests) and canary releases.

## Follow-ups to expect

- *Where do you enforce authorization?* In the tool server with the user's own credentials, not in the prompt.
- *What if the safety classifier is down?* Fail closed for risky tools; allow read-only answers if the product accepts that.
- *How do you stop runaway loops?* Step and cost limits plus repeated-call detection; see [the 3 AM loop question](/interview/agent-stuck-in-loop).

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Start here: ship a production-safe AI agent in 5 days](https://aiamastery.substack.com/p/start-here) (Hands On AI Agent Mastery, Substack)
- Related: [Indirect prompt injection](/interview/indirect-prompt-injection), [Least-privilege tools and agent authorization](/interview/least-privilege-agent-auth)
