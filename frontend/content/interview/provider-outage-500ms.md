---
title: "\"Your main provider dies at peak. What happens in the next 500ms?\""
round: 2
order: 2
category: LLM gateway and reliability
summary: A timeline answer, from failing in-flight requests through circuit breakers, fallback routing and load shedding, plus the capacity trap most people miss.
---

## Short answer

Walk the interviewer through a timeline. In-flight requests start failing, the gateway detects it from error rates within a few hundred milliseconds, the circuit breaker for that provider opens, new requests go to pre-tested fallbacks, safe retries are replayed, and streams that had already started are handled honestly. The trap is capacity: your fallback provider almost certainly cannot absorb 100% of peak traffic, so you also shed load by priority.

## The timeline

**0 to 50 ms: failures start**
- Connections reset, 5xx and 529 overloaded errors come back, or requests just hang.
- Hangs are the dangerous case. Without a time-to-first-token timeout, threads and connections pile up.

**50 to 200 ms: detection**
- At peak, you are sending hundreds of requests per second, so a sliding-window error rate (for example over 50% errors across the last 20 calls) crosses its threshold quickly when the provider **fails fast** with resets or 5xx errors.
- **Hangs take longer.** A hung request only counts as a failure when its time-to-first-token timeout fires, which is usually a few seconds. To notice sooner, watch for time to first token rising above its normal p99 and hedge the slowest requests to a second provider.
- The breaker for that provider (per region, per model) **opens**. New requests skip it immediately instead of waiting to time out.

**100 to 300 ms: reroute**
- Routing sends new traffic down the fallback chain: same model in another region, then another provider's comparable model, then a smaller model.
- Connection pools to fallbacks are already warm, and fallback prompts were tested in CI, so tool-call formats and output quality are known.

**Retries for in-flight requests**
- **Not yet streaming**: retry once on the fallback, with jittered backoff and a retry budget (for example retries can add at most 10% extra load) so you do not amplify the outage.
- **Already streaming**: you cannot transparently swap models mid-answer. Either send an error event so the client can retry, or continue on the fallback by passing the partial output as an assistant prefix, if your product accepts a change of voice mid-answer.
- Requests with side effects (agents calling tools) need idempotency keys before you retry.

**200 to 500 ms: protect the fallback**
- Fallback rate limits are usually sized for normal spill-over, not full peak. Expect 429s there next.
- **Load shedding by priority**: paying and interactive traffic first; batch jobs, evals and background summarisation are paused or queued.
- **Degrade gracefully**: serve cached answers, shorter max tokens, or a smaller model for low-priority tiers.

## After the first 500 ms

- Breaker moves to **half-open** after a cool-down, sends a trickle of probe requests, and closes only when they succeed.
- Alerts fire with clear context: which provider, region, which tenants are degraded.
- Ramp traffic back gradually so you do not cause a thundering herd on the recovering provider.

## What makes this work (decided before the outage)

- Fallback chains defined per use case, with quality checked by evals.
- Reserved or committed capacity on at least one fallback.
- Separate TTFT and total timeouts.
- Hedged requests for the most latency-sensitive calls (send a second request if the first has not started streaming after the p95 TTFT).
- Regular game days where you kill a provider on purpose.

## Common mistakes

- Retrying everything immediately, which doubles load on a struggling system.
- Assuming the fallback has infinite capacity.
- Forgetting that the fallback model has different behaviour, tokenizer and tool format.
