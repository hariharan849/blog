---
title: "Self-hosted GPU vs API: the break-even point"
round: 2
order: 10
category: Caching, cost and quotas
summary: A cost-per-million-tokens formula, why utilisation decides everything, the hidden costs, and the non-cost reasons to self-host.
---

## Short answer

Self-hosting wins only with **steady, high utilisation** of the GPUs you pay for, a model you can serve efficiently, and a team that can run it. Compare cost per million tokens:

```text
self-host $/M tokens = (GPU $/hour × number of GPUs) / (tokens per hour × utilisation) × 1,000,000
                       + people, redundancy and overhead
```

Break-even is the monthly volume where that equals the API price for a model of equal quality on your evals.

## Illustrative example

These numbers are assumptions for the sake of the maths; plug in today's prices.

- One GPU at **$3 per hour**, serving an 8B model.
- With good batching it sustains **2,000 output tokens per second** = 7.2M tokens per hour.

| Utilisation | Cost per M output tokens |
|---|---|
| 100% | $3 / 7.2 ≈ **$0.42** |
| 50% | ≈ $0.83 |
| 20% | ≈ $2.08 |

If an API serves an equally good model at under about $1 per million tokens, you need sustained utilisation above 40 to 50% before self-hosting is cheaper, **before** counting people.

## Why utilisation dominates

- Traffic has peaks; you provision for the peak and pay for the trough.
- You need **N+1** replicas per region for availability, plus a second region for failover.
- Long prompts, short outputs, or strict latency SLOs (small batches) all reduce tokens per GPU-hour.

## Hidden costs of self-hosting

- Engineers for serving, upgrades, on-call and capacity planning (often the largest line item).
- Evaluating and upgrading to new open models every few months.
- Reserved-instance commitments and idle capacity.
- Observability, security reviews, and incident handling.

## Reasons to self-host that are not cost

- **Data control**: data never leaves your network; residency rules.
- **Latency control**: co-located with your services, predictable tail latency.
- **Customisation**: fine-tuned or many LoRA adapters, custom decoding, logit access.
- **No rate limits** set by someone else; protection from model deprecations.

## A sensible path

1. Start on APIs; measure real token volumes and latency needs.
2. Move the **high-volume, narrow** workloads (classification, extraction, embeddings) to small self-hosted or fine-tuned models first.
3. Keep frontier reasoning on APIs.
4. Run a hybrid behind the gateway, routing by cost and quality.

## Common mistakes

- Using peak benchmark throughput at 100% utilisation as the cost basis.
- Comparing against an API model of different quality.
