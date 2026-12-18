---
title: Design an LLM gateway across multiple providers
round: 2
order: 1
category: LLM gateway and reliability
summary: One API in front of many model providers, handling auth, routing, budgets, caching, guardrails and observability, without adding latency to streams.
---

## Short answer

An LLM gateway is a reverse proxy that every application calls instead of calling OpenAI, Anthropic, Bedrock, Vertex or self-hosted models directly. It gives you one API, one place for keys, per-tenant budgets, routing and fallbacks, caching, guardrails, and complete usage and cost data. The design goals are: add only a few milliseconds, never break streaming, and keep working when a provider does not.

## Requirements to state up front

- **Functional**: unified chat and embeddings API (usually OpenAI-compatible), streaming, tool calls, multiple providers and models, per-tenant keys and quotas, fallbacks, caching, logging.
- **Non-functional**: p99 overhead under ~10 ms, 99.99% availability (higher than any single provider), horizontal scale to tens of thousands of concurrent streams, no prompt data stored unless a tenant opts in.

## Architecture

```text
Apps ─> Global LB ─> Gateway pods (stateless, many regions)
                         │  auth → tenant → policy → budget check
                         │  cache lookup → route → provider adapter
                         │  stream proxy (SSE) → usage metering
                         ├─> Redis (rate limits, budgets, cache)
                         ├─> Config store (routes, models, prompts) pushed to pods
                         └─> Event bus ─> usage DB, billing, traces, evals

Providers: OpenAI · Anthropic · Bedrock · Vertex · self-hosted vLLM
```

- **Data plane**: the gateway pods. Keep them stateless and fast; read config from memory.
- **Control plane**: admin API and UI for tenants, keys, routes, budgets and model catalogue; pushes config to pods.

## Request path

1. **Authenticate** the virtual key; resolve tenant, team and app.
2. **Policy**: allowed models, data-residency region, PII rules.
3. **Admission**: rate limit and token budget check (reserve estimated tokens).
4. **Cache**: exact match, optionally semantic, scoped by tenant.
5. **Route**: pick provider and model (cost, latency, health, region).
6. **Translate** to the provider's format (messages, tools, images).
7. **Stream** tokens back as they arrive; count tokens on the fly.
8. **Meter**: emit an event with tokens, cost, latency, model and status; reconcile the budget.

## Key design points

- **Streaming**: proxy SSE chunk by chunk; never buffer. Retries are only safe before the first token reaches the client.
- **Timeouts**: separate connect, time-to-first-token and total timeouts.
- **Provider adapters**: tool-call formats, stop reasons and usage fields differ. Normalise them in one place and test them with contract tests.
- **Secrets**: provider keys stay in the gateway; apps only hold virtual keys that can be revoked.
- **Observability**: OpenTelemetry traces with gen_ai attributes, token and cost metrics per tenant, sampled prompt logging with redaction.
- **Async work**: write usage to a queue so billing never blocks a request.

## Scaling

The gateway is I/O-bound. Each pod holds thousands of open streams, so use an async runtime (Go, Rust, or async Python) and watch file descriptors and connection pools to each provider.

## Follow-ups to expect

- *Build or buy?* LiteLLM, Portkey, Kong and Envoy AI Gateway exist. Build when you need deep integration with internal auth, billing or data rules.
- *How do you avoid the gateway becoming a single point of failure?* Multi-region, stateless pods, and a fail-open mode for rate limits if Redis is down.

## Common mistakes

- Buffering full responses, which destroys time to first token.
- Logging raw prompts by default.
