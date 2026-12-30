---
title: Incremental embedding pipelines and changing the embedding model
round: 7
order: 5
category: Data for AI systems
summary: Re-embed only what changed, remove what was deleted, carry permissions with every chunk, and move to a new embedding model without downtime.
---

## Short answer

Treat the vector index as a **derived table** that you can always rebuild from the source documents. Give each chunk a stable ID and a hash of everything that affects its vector: text, chunking version and embedding model. On each run, embed only chunks with a new hash, delete chunks that no longer exist, and update metadata such as permissions without re-embedding. For a new embedding model, build a second index beside the first, compare them on real queries, then switch. Vectors from two models can't be compared with each other.

## The sync

```python
import hashlib

PIPELINE = "chunker-v3|embed-model-a"      # change this and every chunk is re-embedded

def fingerprint(text: str) -> str:
    return hashlib.sha256(f"{PIPELINE}\n{text}".encode()).hexdigest()

def plan_sync(chunks: dict[str, dict], index: dict[str, dict]):
    """Both map chunk_id to a record: chunks have text and acl, the index has hash and acl."""
    embed = [i for i, c in chunks.items() if i not in index or index[i]["hash"] != fingerprint(c["text"])]
    delete = [i for i in index if i not in chunks]
    metadata = [i for i, c in chunks.items() if i in index and i not in embed and index[i]["acl"] != c["acl"]]
    return embed, delete, metadata
```

- `delete` is the step people forget. Without it, the assistant keeps quoting a policy that was withdrawn.
- `metadata` matters for security. When someone loses access to a document, the index must know quickly, not at the next full rebuild.
- If the source listing fails or comes back empty, **stop**. Otherwise `delete` wipes the index.

## Chunk IDs

An ID such as `doc42#7` (position) changes for every later chunk when a paragraph is added near the top. Build IDs from the document and its heading path, or from the content hash, so one edit re-embeds only a few chunks.

## Worked example

One million chunks of 400 tokens, with 2% changed per day:

```text
full rebuild:   1,000,000 × 400 = 400M tokens per day
incremental:       20,000 × 400 =   8M tokens per day   (50 times less)
```

The money is often small. The bigger gain is **freshness**: a run of minutes can happen every hour, while a run of hours cannot.

## Changing the embedding model

1. Create a new index or column for the new model. Leave the old one serving.
2. Backfill it, and send every new change to both.
3. Check that it is complete, then compare retrieval quality on a fixed query set, not only by eye.
4. Switch **query embedding and index together**, for a small share of traffic first.
5. Keep the old index until you are sure you won't roll back.

Similarity scores shift with the model, so set thresholds again.

## What to monitor

- Lag from a document changing to it being searchable.
- Count of source documents compared with indexed documents.
- Failed and empty extractions.
- Recall on a fixed query set after each large sync.

## Common mistakes

- Embedding queries with the new model while the index still holds old vectors. Nothing crashes; results are just bad.
- Not storing the chunk text, so you can't rebuild or debug.
- Updating the vector store and the source table separately, with no way to detect that they differ.

## Credits and further reading

- [Upgrading embedding models with zero downtime](https://cloud.google.com/blog/products/databases/upgrade-embedding-models-in-alloydb-ai-with-zero-downtime/) (Google Cloud)
- Related: [HNSW vs IVF](/interview/hnsw-vs-ivf), [Filtered ANN retrieval](/interview/filtered-ann-retrieval), [Retrieval metrics](/interview/retrieval-metrics)
