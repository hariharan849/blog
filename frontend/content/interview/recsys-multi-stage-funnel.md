---
title: "Design a recommendation system: the multi-stage funnel and latency budgets"
round: 5
order: 1
category: Recommendation systems
summary: Why no one scores 100 million items per request, how retrieval, pre-ranking, ranking and re-ranking split the work, and what each stage optimises.
---

## Short answer

You cannot run a heavy ranking model on every item in a catalogue of 10⁸ items within 100 ms. So production recommenders use a **funnel**: cheap, high-recall **retrieval** cuts millions of items to a few thousand, a light **pre-ranker** cuts those to a few hundred, a heavy **ranker** orders them, and a **re-ranker** builds the final slate with diversity, freshness and business rules. Each stage trades coverage for model power, and each has its own latency budget and metric.

## Why the funnel exists

If a heavy ranker costs 5 ms of GPU time per (user, item) pair:

```text
10⁸ items × 5 ms = 500,000 s ≈ 5.8 days per request
```

Even spread across many GPUs, that is impossible. Cheap models must narrow the field first.

## The four stages

| Stage | Items in → out | p99 budget | Typical model | Optimise |
|---|---|---|---|---|
| Retrieval (candidate generation) | 10⁷–10⁹ → 1,000–5,000 | 10–15 ms | Two-tower + ANN, item-to-item graphs, trending, semantic IDs | Recall@K |
| Pre-ranking (L1) | 1,000–5,000 → 300–500 | 15–20 ms | Distilled DNN, small GBDT | Agreement with the heavy ranker |
| Ranking (L2) | 300–500 → 50–100 | 40–50 ms | DLRM, DCN-v2, multi-task MMoE/PLE, sequence transformers | nDCG, AUC/GAUC on engagement |
| Re-ranking | 50–100 → 10–20 | 10–15 ms | MMR, DPP, rules, ad auction | Slate utility: diversity, freshness, fairness, revenue |

## Retrieval is about recall

- Precision does not matter much at stage 1; the rankers discard the noise. An item dropped in retrieval can **never** be recovered later.
- No single method covers every intent, so run **several channels in parallel** and merge them with quotas, for example 600 two-tower + 250 item-to-item + 100 trending + 50 exploration, deduplicated by item ID.
- Target Recall@1000 around 0.8 to 0.9 against what the user eventually engaged with.

## Cold start and exploration

- **New items**: content features (text and image embeddings) in the item tower, and a freshness quota that guarantees some impressions.
- **New users**: context priors (location, device, language, onboarding choices) and popular-in-cohort lists.
- **Exploration**: reserve 5 to 10% of slots for a contextual bandit (epsilon-greedy, UCB or Thompson sampling) so new items get feedback and users are not trapped in their history.

## What to cover in an interview

1. Clarify the objective (watch time, purchases, long-term satisfaction) and the scale (users, items, QPS).
2. Sketch the funnel with numbers and latency budgets.
3. Go deep on one stage (usually retrieval or ranking).
4. Training data and labels: which engagements count as positive.
5. Offline metrics, then online A/B tests and guardrail metrics.
6. Freshness, cold start, feedback loops and popularity bias.

## Common mistakes

- Describing one model that "ranks everything".
- Optimising clicks alone, which rewards clickbait. Use satisfied engagement (long dwell, completion, purchase).

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Recommendation Systems, Part 1: retrieval and candidate generation](https://github.com/jyotipmahes/ML-Interview-Prep/blob/main/System_Design/01_Recommendation_Systems/Part_1_Retrieval_and_Candidate_Generation.md) (ML Interview Prep on GitHub)
