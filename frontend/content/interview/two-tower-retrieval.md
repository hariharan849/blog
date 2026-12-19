---
title: "Two-tower retrieval: in-batch negatives, logQ correction and temperature"
round: 5
order: 3
category: Recommendation systems
summary: How the workhorse retrieval model is built and trained, why user and item features must never cross, how popularity bias creeps in, and how to fix it.
---

## Short answer

A two-tower model has a **user tower** and an **item tower** that each produce a normalised vector; relevance is their dot product. Because the item tower sees only item features, every item vector can be computed offline and loaded into an ANN index, and only the user tower runs per request (a few ms). It is trained contrastively with **in-batch negatives**: other items in the same batch act as negatives. That makes popular items appear as negatives too often, so you apply the **logQ correction** during training. A **temperature** of about 0.05 to 0.1 sharpens the softmax so the model learns fine distinctions.

## Architecture

```text
user features (ID, history, context) ─> MLP ─> L2 normalise ─> u
item features (ID, text, image, tags) ─> MLP ─> L2 normalise ─> v
score = u · v   →  ANN search over precomputed item vectors
```

- **No feature crosses** between towers. A cross such as "user age × item category" would make the item vector depend on the user, so it could not be precomputed. Crosses belong in the ranker.
- With unit vectors, inner product, cosine and Euclidean distance give the same ordering.
- YouTube's "example age" feature: train with the age of the log entry, set it to zero at serving, so the model predicts for "now" and stops favouring old videos.

## Training with in-batch negatives

```text
batch of B (user, positive item) pairs
S = U · Vᵀ   (B × B); the diagonal is positive, everything else is negative
loss = cross-entropy over each row of S / τ   (InfoNCE)
```

- With B = 4,096 each user sees 4,095 negatives at no extra item-tower cost.
- **Mask accidental hits**: if two users in the batch clicked the same item, do not count it as a negative for either.
- Define positives as **satisfied** engagement (long watch, purchase, save), not raw clicks.

## Popularity bias and logQ

An item that appears in 10% of interactions appears as a negative in batches 10% of the time, so the loss keeps pushing popular items down. Fix by subtracting the log of its sampling probability from the logit during training:

```text
s'(u, j) = s(u, j) / τ − log p_j       # p_j estimated with a streaming count
```

In expectation this cancels the sampling frequency, giving an unbiased estimate of the full softmax. **Do not** apply it at serving time; real popularity is a legitimate signal.

An alternative is **mixed negative sampling**: add uniformly sampled catalogue items to the in-batch negatives.

## Hard negatives

- Random in-batch negatives are easy; once the model separates topics, gradients vanish.
- Mine hard negatives from items the current system ranked around 100 to 1,000 that the user saw and skipped, or items two hops away on a graph.
- Do not mine from the very top ranks: those are often **false negatives** (items the user would like but has not seen).
- A common mix is about 80% in-batch and 20% hard negatives, introduced gradually (curriculum).

## Temperature

- Large τ (≈1): softmax nearly uniform, every negative penalised equally, slow learning.
- Small τ (0.05 to 0.1): focuses gradient on the hardest negatives, creating larger margins.
- Too small: unstable and overfits noisy false negatives.

## Serving pitfalls

- **Version drift**: never query an index built with item tower v1 using user tower v2. Pin index shards to a model version and switch with blue-green deploys.
- **Freshness**: combine a daily rebuilt base index with a small real-time delta index and a tombstone set for deletions.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Recommendation Systems, Part 1: retrieval and candidate generation](https://github.com/jyotipmahes/ML-Interview-Prep/blob/main/System_Design/01_Recommendation_Systems/Part_1_Retrieval_and_Candidate_Generation.md) (ML Interview Prep on GitHub)
