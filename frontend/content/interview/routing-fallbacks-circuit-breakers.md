---
title: Model routing, fallbacks and circuit breakers
round: 2
order: 3
category: LLM gateway and reliability
summary: How to choose a model per request, what a good fallback chain looks like, and how circuit breakers, retry budgets and bulkheads keep failures contained.
---

## Short answer

- **Routing** decides which model serves a request, based on rules, task difficulty, cost, latency, health and region.
- **Fallbacks** define what happens when the chosen model fails: an ordered chain of alternatives, each tested in advance.
- **Circuit breakers** stop sending traffic to something that is failing, so failures are fast and cheap instead of slow and contagious.

## Routing strategies

| Strategy | How | Good for |
|---|---|---|
| Static rules | By app, endpoint, tenant tier | Simple, predictable |
| Cost and quality routing | A small classifier or heuristic predicts difficulty; easy requests go to a cheap model | Cutting cost 30 to 70% where many requests are easy |
| Latency-aware | Track p50 and p95 TTFT per provider and region; pick the fastest healthy one | Interactive chat |
| Sticky routing | Same conversation goes to the same replica | Prefix-cache hits on self-hosted models |
| Cascade | Try a cheap model; escalate if confidence or a validator fails | Structured extraction with checks |

Measure routers with evals: the quality of routed traffic must stay within tolerance of the "always use the best model" baseline.

## Fallback chains

```text
primary:   provider A, model X, region 1
fallback1: provider A, model X, region 2
fallback2: provider B, comparable model
fallback3: smaller or cached answer
```

- Test prompts on each fallback in CI. Tool schemas and system prompts often need per-model variants.
- Decide which errors fall back: timeouts, 5xx, 529 overloaded, and 429 rate limits do; 400 invalid request and content-policy refusals do not.
- Respect `Retry-After` on 429s.

## Circuit breakers

```text
CLOSED ──(error rate > threshold)──> OPEN ──(cool-down)──> HALF-OPEN
   ^                                                          │
   └────────────(probe requests succeed)──────────────────────┘
                             (probes fail) ──> back to OPEN
```

- Keep one breaker per provider, model and region, so one bad deployment does not block everything.
- Use a sliding window with a minimum request count, so one error at 3 AM does not trip it.
- Count timeouts as failures; they are the expensive kind.

## Retries without making things worse

- Exponential backoff with jitter.
- A **retry budget**: retries may not exceed, say, 10% of normal traffic.
- Only retry before streaming has started, or when the call is idempotent.
- Do not stack retries in every layer (SDK, gateway and app each retrying 3 times means 27 attempts).

## Bulkheads

Separate connection pools and concurrency limits per provider and per tenant tier, so a slow provider or a noisy tenant cannot exhaust shared resources.

## Common mistakes

- One global breaker for a provider when only one model or region is failing.
- Fallback models that were never evaluated on the real prompts.
