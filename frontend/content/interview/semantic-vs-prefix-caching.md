---
title: Semantic vs prefix caching, and cache invalidation
round: 2
order: 4
category: Caching, cost and quotas
summary: Response caches skip the model; prefix (KV) caches make the model faster. Where each fits, how semantic caches give wrong answers, and how to invalidate safely.
---

## Short answer

There are three caches, and they solve different problems:

1. **Exact response cache**: hash of the normalised request maps to a stored response. Safe and cheap, but hit rates are low for free-text chat.
2. **Semantic cache**: embed the query; if a past query is similar enough, return its answer. Higher hit rate, but it can return a wrong answer for a query that only looks similar.
3. **Prefix (KV) cache**: reuse the attention keys and values computed for a shared prompt prefix. The model still runs, but prefill is skipped for the cached part, cutting latency and cost. Provider prompt caching and vLLM's automatic prefix caching work this way.

## Semantic caching risks

- "Cancel my order" and "Don't cancel my order" can have very high embedding similarity.
- Answers that depend on the user, time, or live data must not be shared.

Make it safer:
- Only cache use cases that are factual and stable (FAQ, documentation answers).
- Scope keys by tenant, model, prompt version, language and user permission set.
- Set a strict similarity threshold, tuned on labelled near-miss pairs, and optionally verify a hit with a cheap check.
- Never cache responses that used tools with side effects.

## Prefix caching

- Works on exact token prefixes: any change early in the prompt invalidates everything after it.
- **Design prompts for it**: stable content first (system prompt, tool definitions, long documents), changing content last (user message, timestamps).
- Do not put a timestamp or request ID at the top of the system prompt; it kills every hit.
- Provider prompt caches have a short time to live (minutes) and bill cached input tokens at a fraction of the normal price. Some providers cache automatically; others need explicit cache breakpoints.
- Self-hosted: vLLM hashes KV blocks, so identical prefixes across requests share blocks. Route a conversation to the same replica (sticky routing) to benefit.

## Cache invalidation

Put everything that can change the answer into the key or version:

```text
scope = (tenant, permission_set, language, model_id, prompt_version,
         tools_version, retrieval_index_version, params)
exact cache:    key = hash(scope, normalised_input)
semantic cache: filter by scope exactly, then compare embeddings inside it
```

Leaving `permission_set` out is a data leak: one user can be served an answer built from documents only another user may read.

- **TTL** as a safety net, short for anything time-sensitive.
- **Event-driven invalidation**: tag each cached RAG answer with the document IDs it used; when a document changes or is deleted, purge entries with that tag.
- **Version bumps**: a new prompt or model version naturally misses the old entries.
- **Right to be forgotten**: user-scoped entries must be deletable.

## How to measure

Hit rate, cost saved, latency saved, and, for semantic caches, a sampled **false-hit rate** judged by humans or an LLM.

## Common mistakes

- Turning on a semantic cache globally.
- Putting dynamic content at the start of the prompt and wondering why prefix-cache hit rate is zero.
