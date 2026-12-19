---
title: "Beyond one user vector: multi-interest and generative retrieval with semantic IDs"
round: 5
order: 5
category: Recommendation systems
summary: Why a single embedding blurs a user with several interests, how multi-vector approaches like PinnerSage fix it, and how semantic IDs turn retrieval into generation.
---

## Short answer

A single user vector averages all of a user's interests. Someone who reads ML papers, buys woodworking tools and looks for toddler stories gets a vector between those clusters, which retrieves odd mixtures of all three. **Multi-interest retrieval** keeps several vectors per user (for example cluster representatives of recent engagement) and queries the index with each. **Generative retrieval** goes further: items get hierarchical **semantic IDs** (short token sequences learned from content and co-engagement), and a transformer generates the next item's ID token by token, constrained to valid IDs.

## Multi-interest retrieval

- **PinnerSage (Pinterest)**: cluster a user's recent engagements, represent each cluster by its **medoid** (a real item, not an average that could land in empty space), weight clusters by recency and frequency, and sample a few to query the index.
- **Neural multi-interest models** (MIND, ComiRec style): the user tower outputs K vectors directly using capsule routing or attention.
- **Graph methods**: PinSage-style graph convolutions over item-board or user-item graphs produce embeddings that capture co-engagement.
- Quotas per interest keep the minority interest from disappearing.

## Generative retrieval with semantic IDs

1. **Tokenise items**: an RQ-VAE encodes each item's features and quantises the vector in stages: the first code is coarse (topic), the next codes refine the residual. An item becomes something like `<142, 37, 205>` plus a small number to separate collisions.
2. **Train a sequence model** on users' histories written as these tokens to predict the next item's tokens.
3. **Decode** with beam search constrained by a trie of valid IDs, so the model only produces real items.

Benefits:
- Similar items share prefixes, so the model generalises to long-tail and new items.
- A new item just needs encoding and a trie insert, no graph index update.
- Memory is small compared with billions of float vectors.

Costs:
- Higher latency than ANN (sequential decoding, around 10 to 20 ms) and GPU serving.
- More complex training; codebook quality matters.

In production today, generative retrieval mostly runs as **an additional channel** next to two-tower ANN, valued for long-tail discovery. YouTube reported its PLUM system for Shorts in 2025 as one example.

## Follow-ups to expect

- *Medoid versus centroid?* A centroid can sit between clusters; a medoid is an actual engaged item, so it always lands in a real region.
- *PQ versus RQ semantic IDs?* PQ splits a vector into independent parallel parts; residual quantisation is hierarchical, which is what makes prefixes meaningful.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Recommendation Systems, Part 1: retrieval and candidate generation](https://github.com/jyotipmahes/ML-Interview-Prep/blob/main/System_Design/01_Recommendation_Systems/Part_1_Retrieval_and_Candidate_Generation.md) (ML Interview Prep on GitHub)
