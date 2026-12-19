---
title: "Collaborative filtering and matrix factorization: SVD, implicit ALS and BPR"
round: 5
order: 2
category: Recommendation systems
summary: The classical foundations still asked in interviews. Latent factors, explicit versus implicit feedback, the iALS sparsity trick, and why BPR optimises ranking.
---

## Short answer

Matrix factorization learns a vector for every user and every item so that their dot product predicts affinity. **Funk SVD** fits observed explicit ratings. **Implicit ALS** handles clicks and views by treating every user-item pair as a weak preference with a confidence weight, solved efficiently by alternating closed-form least squares. **BPR** optimises the ranking directly: an item the user engaged with should score above one they did not. Today MF is rarely the final ranker, but it is still a cheap retrieval channel and a good way to initialise embeddings.

## Latent factors

```text
R (|U| × |I|, very sparse)  ≈  P (|U| × d) · Qᵀ (d × |I|),   d ≈ 32–256
predicted affinity = p_u · q_i
```

The axes are learned, but you can think of them as hidden tastes such as "sci-fi" or "comedy".

## The three classic variants

**Funk SVD (explicit ratings)**

```text
r̂(u,i) = μ + b_u + b_i + p_u · q_i
minimise Σ over observed (u,i): (r − r̂)² + λ(‖p_u‖² + ‖q_i‖² + b_u² + b_i²)
```

Only observed ratings enter the loss, so missing entries are not treated as zeros.

**Implicit ALS (clicks, views, purchases)**

- Preference `p(u,i) = 1` if the user interacted, else 0.
- Confidence `c(u,i) = 1 + α · count` (α is often around 40).
- The loss covers **all** user-item pairs, weighted by confidence.
- Fix item vectors and each user vector has a closed-form ridge-regression solution; then swap. That parallelises perfectly on Spark.
- **The trick**: `YᵀC_uY = YᵀY + Yᵀ(C_u − I)Y`. Compute `YᵀY` once per iteration; the second term only involves the ~50 items the user touched. Cost per user drops from `O(|I|·d²)` to `O(|R_u|·d² + d³)`.

**BPR (Bayesian Personalized Ranking)**

```text
for triples (u, i positive, j unobserved):
loss = −Σ ln σ(p_u · q_i − p_u · q_j) + λ‖Θ‖²
```

A smooth surrogate for AUC. Needs negative sampling; harder negatives learn more.

## Memory-based collaborative filtering

- **User-based**: find similar users, recommend what they liked. Unstable as users change; expensive with many users.
- **Item-based**: precompute item-to-item similarity from co-engagement. Stable and cacheable; Amazon's classic approach.
- Similarity choice matters: cosine, adjusted cosine or Pearson to remove rating bias, Jaccard for binary data.

## Where MF fits today

It cannot use context (time, device), recent session behaviour or feature crosses, so it is not the final ranker. It still earns a place as a nightly-trained retrieval channel for stable long-term taste, and its embeddings warm-start deep models.

## Common mistakes

- Treating missing implicit data as true negatives with full weight.
- Using RMSE to evaluate a ranking problem; use Recall@K or nDCG.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Recommendation Systems, Part 1: retrieval and candidate generation](https://github.com/jyotipmahes/ML-Interview-Prep/blob/main/System_Design/01_Recommendation_Systems/Part_1_Retrieval_and_Candidate_Generation.md) (ML Interview Prep on GitHub)
