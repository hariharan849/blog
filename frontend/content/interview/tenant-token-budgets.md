---
title: Per-tenant token budgets and rate limits
round: 2
order: 5
category: Caching, cost and quotas
summary: Limit requests, tokens and dollars per tenant without knowing output length up front. Token buckets, reservations, Redis counters, and fairness.
---

## Short answer

Enforce several limits at once (requests per minute, input tokens per minute, output tokens per minute, concurrent requests, and a daily or monthly dollar budget) at several levels (organisation, team, user, API key). The LLM-specific problem is that you do not know how many output tokens a request will use when you admit it. So you **reserve** an estimate at admission and **reconcile** with the real count when the response finishes.

## Algorithms

- **Token bucket**: refill at the allowed rate, allow bursts up to bucket size. The usual choice.
- **Sliding window counter**: smoother than fixed windows, no burst at minute boundaries.
- **GCRA**: a token-bucket variant that stores one timestamp per key; cheap in Redis.

## The reservation flow

```text
admit:
  estimate = input_tokens + min(max_tokens, p95_output_for_this_route)
  atomically: if bucket >= estimate then bucket -= estimate else 429
on finish:
  bucket += estimate - actual_tokens      # refund or charge the difference
on stream cancel:
  charge what was actually generated
```

Count input tokens with the right tokenizer for the model, or a fast approximation plus reconciliation.

## Distributed enforcement

- Central counters in **Redis**, updated with a Lua script so check-and-decrement is atomic.
- At very high request rates, keep a local token allowance per gateway pod and sync to Redis every few hundred milliseconds. You trade a little accuracy for no Redis round trip on every call.
- Decide the failure mode if Redis is down: usually fail open for rate limits, fail closed for hard spending caps.

## Fairness and priority

- Hierarchical limits: a team cannot exceed the organisation limit, even if each user is within theirs.
- **Weighted fair queueing** when capacity is short, so one big tenant cannot starve others.
- Priority tiers: interactive traffic over batch, paid over free.

## What tenants see

- `429` with `Retry-After` and headers like remaining requests and tokens.
- Soft limits that alert at 80% of budget, hard limits that block at 100%.
- A usage dashboard: cost by app, model and day.

## Follow-ups to expect

- *Why limit output tokens separately?* Output tokens cost more and drive GPU time; input-heavy and output-heavy workloads stress systems differently.
- *How do you price cached tokens in budgets?* Charge them at their real, discounted cost, so teams are rewarded for cache-friendly prompts.

## Common mistakes

- Limiting only requests per minute: one request can be 200K tokens.
- Charging budgets only at the end of a long stream, letting a tenant overshoot by a lot.
