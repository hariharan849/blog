---
title: "Retrieval with heavy filters: the metadata filtering dilemma in vector search"
round: 5
order: 4
category: Recommendation systems
summary: Business filters like in stock, location or tenant break both post-filtering and naive pre-filtering in ANN search. The production options and when to use each.
---

## Short answer

Real retrieval queries come with hard filters: in stock, ships in 24 hours, in this city, not the user's current employer, only this tenant's documents. **Post-filtering** (search, then filter) can leave almost nothing: if only 0.1% of items pass, the top 1,000 yields about one result. **Naive pre-filtering** on a graph index breaks because the graph becomes disconnected. Production systems use filter-aware graph search, partitioned indexes, or for small filtered sets, an inverted index to find matching IDs followed by **exact** GPU scoring.

## Why the naive approaches fail

| Approach | Failure |
|---|---|
| Post-filter | "Liquidity collapse": too few results survive selective filters; you keep re-querying with larger k |
| Pre-filter + standard HNSW | Disallowed nodes cut graph paths; search gets stuck and recall drops |

## Production options

1. **Filter-aware HNSW** (Qdrant, FAISS ID selectors, Milvus): the search may walk through non-matching nodes but only returns matching ones. Works for moderate selectivity.
2. **Inverted index + exact scoring**: Lucene or Elasticsearch evaluates the filter and returns a bitset of matching IDs; gather those vectors and do a brute-force matmul. For 50,000 × 128-dim FP16 vectors (12.8 MB) this takes around a millisecond on a GPU with 100% recall.
3. **Partitioning**: separate indexes per tenant, region or category when filters are predictable. Simple and fast; many small indexes to manage.
4. **Selectivity-based planner**: estimate how many items match; brute force when few, filtered ANN when many, like a database query planner.
5. **GPU-resident corpus with native masking** at very large scale (LinkedIn's LiNR is an example): the whole quantised corpus sits in GPU memory and filters are applied as tensor masks.

## Choosing a vector engine

| Need | Good fit |
|---|---|
| Embedded, lowest latency, you manage rebuilds | FAISS, ScaNN |
| Billion scale, self-hosted, native filters | Milvus |
| Real-time updates with filtered HNSW | Qdrant |
| Managed, little ops | Pinecone and similar |
| Under ~5M items with relational filters | pgvector inside Postgres |

## Related operational points

- **Sharding**: scatter the query to all shards, merge top-k, use hedged requests to cut tail latency.
- **Freshness**: static base index plus a small mutable delta index and a deletion bitset.
- The same problem appears in RAG with access-control filters; see [HNSW vs IVF indexes at scale](/interview/hnsw-vs-ivf).

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Recommendation Systems, Part 1: retrieval and candidate generation](https://github.com/jyotipmahes/ML-Interview-Prep/blob/main/System_Design/01_Recommendation_Systems/Part_1_Retrieval_and_Candidate_Generation.md) (ML Interview Prep on GitHub)
