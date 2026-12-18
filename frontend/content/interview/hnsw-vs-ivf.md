---
title: HNSW vs IVF indexes at scale
round: 1
order: 8
category: Retrieval and RAG
summary: Graph versus clustering for approximate nearest neighbour search. Recall, latency, memory and update costs, with numbers for a billion vectors.
---

## Short answer

- **HNSW** (Hierarchical Navigable Small World) is a multi-layer proximity graph. It gives the best recall at low latency, but it lives in RAM, uses extra memory for graph links, builds slowly, and handles deletes awkwardly.
- **IVF** (Inverted File) clusters vectors with k-means and searches only the closest clusters. Combined with product quantization (**IVF-PQ**) it compresses vectors 10 to 50 times, so billions fit in memory, at the cost of some recall.

Rule of thumb: up to tens of millions of vectors with RAM to spare, use HNSW. At hundreds of millions to billions, or on a tight memory budget, use IVF-PQ or a disk-based graph such as DiskANN.

## How each works

**HNSW**
- Each vector is a node linked to about `M` neighbours (typically 16 to 64).
- Upper layers are sparse "express lanes"; the bottom layer has everything.
- Search starts at the top, greedily walks towards the query, drops a layer, repeats. `ef_search` sets how many candidates to keep: higher means better recall and more latency.

**IVF**
- Train `nlist` centroids (often around `√N` to `4√N`).
- Each vector goes into its nearest centroid's list.
- At query time, scan the `nprobe` closest lists. Recall versus speed is controlled by `nprobe`.
- **PQ** splits each vector into `m` sub-vectors and stores a byte per sub-vector code, so a 768-dim float32 vector (3 KB) becomes, for example, 64 bytes. Re-rank the top candidates with full vectors to recover accuracy.

## Numbers at a billion vectors (768 dims)

| | Memory | Notes |
|---|---|---|
| Raw float32 | ~3 TB | Too big for one machine's RAM |
| HNSW (float32, M=32) | ~3.3 TB | Plus ~256 B of links per vector |
| IVF-PQ, 64-byte codes | ~64 GB | Fits on one large node |

## Trade-offs that come up in interviews

| | HNSW | IVF-PQ |
|---|---|---|
| Recall at fixed latency | Higher | Lower, recovered by re-ranking |
| Memory | High | Low |
| Build time | Slow, incremental inserts OK | Needs training, fast adds |
| Deletes | Tombstones, periodic rebuild | Easy, remove from list |
| Data drift | Robust | Centroids go stale; retrain |
| Filtered search | Filters can break graph connectivity | Easier to pre-filter by list |
| GPU | Possible (CAGRA is a GPU graph) | Very GPU-friendly |

## Filtering

Metadata filters ("only this tenant's docs") are a common production pain. With HNSW, aggressive post-filtering returns too few results, and pre-filtering can disconnect the graph. Options: filter-aware graph search, partitioning the index by tenant, or falling back to brute force for very selective filters.

## Follow-ups to expect

- *How do you measure recall?* Compare against exact k-NN on a sample of queries; report recall@10 at a latency target.
- *When is brute force fine?* Under about a million vectors, especially on a GPU.
- *What about sharding?* Shard by ID and fan out queries, or by tenant so queries hit one shard.

## Common mistakes

- Comparing indexes without fixing a recall target.
- Forgetting that HNSW memory includes the graph, not just the vectors.
