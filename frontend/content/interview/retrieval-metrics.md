---
title: Recall@k, MRR and nDCG
round: 1
order: 10
category: Retrieval and RAG
summary: What each retrieval metric measures, how to compute it by hand, and which one fits a RAG system feeding an LLM.
---

## Short answer

- **Recall@k**: of all relevant documents, what fraction appear in the top `k`? Best for RAG, because the LLM only sees the top `k`.
- **MRR** (Mean Reciprocal Rank): how high is the **first** relevant result? Best when there is one right answer.
- **nDCG@k**: rewards putting the **most** relevant documents highest, supports graded relevance (0, 1, 2, 3). Best for ranked lists where order and degree both matter.

## Formulas

```text
Recall@k   = |relevant ∩ top_k| / |relevant|
Precision@k = |relevant ∩ top_k| / k
MRR        = mean over queries of 1 / rank_of_first_relevant   (0 if none)
DCG@k      = Σ_{i=1..k} (2^rel_i − 1) / log2(i + 1)
nDCG@k     = DCG@k / IDCG@k       # IDCG = DCG of the ideal ordering
```

## Worked example

One query, 3 relevant docs (A, B, C) with grades A = 3, B = 2, C = 1. The system returns:

```text
rank 1: X (0)   rank 2: B (2)   rank 3: Y (0)   rank 4: A (3)   rank 5: Z (0)
```

- **Recall@5** = 2 / 3 = 0.67 (C is missing).
- **Reciprocal rank** = 1 / 2 = 0.5 (first relevant at rank 2).
- **DCG@5** = 3 / log2(3) + 7 / log2(5) = 1.89 + 3.01 = 4.91
- **IDCG@5** (A, B, C first) = 7 / 1 + 3 / 1.585 + 1 / 2 = 7 + 1.89 + 0.5 = 9.39
- **nDCG@5** = 4.91 / 9.39 = 0.52

## Which to use for what

| Situation | Metric |
|---|---|
| RAG retriever feeding k chunks to an LLM | Recall@k (plus context precision so you do not flood the prompt) |
| Q&A with a single correct passage | MRR or hit rate@k |
| Search results page, graded relevance | nDCG@10 |
| Reranker quality | nDCG or MRR on the reranked top 10 |

## Getting labels

- Hand-label a few hundred real queries; this beats any synthetic set.
- Generate synthetic questions from chunks (the source chunk is the relevant doc), then spot-check.
- Use an LLM judge to grade relevance at scale, calibrated against human labels.

## Beyond retrieval metrics

Retrieval metrics do not tell you if the answer is right. Pair them with end-to-end measures: faithfulness (is the answer supported by the context?), answer correctness, and citation accuracy.

## Common mistakes

- Reporting recall@100 for a system that only passes 5 chunks to the LLM.
- Averaging across query types and hiding a broken slice. Report per slice.
