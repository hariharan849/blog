---
title: Hybrid search, reranking and HyDE
round: 1
order: 9
category: Retrieval and RAG
summary: Combine keyword and vector search with reciprocal rank fusion, sharpen the top results with a cross-encoder, and use HyDE when queries are short or vague.
---

## Short answer

- **Hybrid search** runs keyword search (BM25) and dense vector search in parallel and fuses the results. BM25 catches exact terms (error codes, product names, IDs); dense search catches paraphrases.
- **Reranking** takes the top 50 to 100 candidates and rescores each (query, passage) pair with a cross-encoder, which is far more accurate than embeddings but too slow to run on the whole corpus.
- **HyDE** (Hypothetical Document Embeddings) asks an LLM to write a fake answer to the query, then embeds that answer and searches with it. The fake answer looks more like real documents than a short question does.

## A typical pipeline

```text
query ─┬─> BM25 top 50 ───────┐
       └─> (HyDE?) dense top 50 ┴─> RRF fusion ─> top 50 ─> cross-encoder rerank ─> top 5 ─> LLM
```

## Fusion: reciprocal rank fusion

Scores from BM25 and cosine similarity are on different scales, so fuse by rank:

```text
RRF(d) = Σ over result lists  1 / (k + rank(d))     # k ≈ 60
```

Simple, needs no tuning, and robust. The alternative is weighted score fusion after normalising scores, which can beat RRF if you tune weights on labelled data.

## Reranking

- **Bi-encoder** (embeddings): query and document encoded separately, fast, approximate.
- **Cross-encoder**: query and document go through the model together, so every query token attends to every document token. Much better relevance, costs one forward pass per candidate.
- Latency budget: reranking 50 passages on a GPU is often 50 to 150 ms. Tune the candidate count against that.
- LLM-based reranking (listwise) is even stronger and even slower; use it for high-value queries.

## HyDE in practice

Good for:
- Short or vague queries ("pricing for teams").
- Zero-shot domains where the embedding model was not trained on query-document pairs.

Watch out for:
- An extra LLM call before retrieval (latency and cost).
- Hallucinated details in the fake answer steering retrieval the wrong way. Keep the original query in the mix (search with both and fuse).

## Related query techniques

- **Query rewriting**: turn a chat turn into a standalone question.
- **Multi-query**: generate several phrasings and fuse.
- **Query decomposition**: split a multi-part question into sub-questions.

## Follow-ups to expect

- *How do you know hybrid helps?* Measure recall@k and nDCG on a labelled query set, per query type.
- *Where do you rerank, before or after access-control filters?* After filtering, so you never spend compute on, or leak, documents the user cannot see.

## Common mistakes

- Adding a reranker without increasing the candidate pool. A reranker cannot fix what retrieval never returned.
- Summing raw BM25 and cosine scores without normalising.
