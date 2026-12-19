---
title: "Design a RAG support assistant at scale"
round: 5
order: 6
category: AI system design scenarios
summary: The 45-minute version of "answer customers from the help centre". Ingestion, chunking, hybrid retrieval, reranking, citations, an "I don't know" path, cost and evaluation.
---

## Short answer

The weak answer is "embed the docs, put them in a vector database, call the model". The strong answer focuses on **what happens when retrieval is wrong and the model answers anyway**. Design for grounded answers with citations, a deliberate "I don't know / hand off to a human" path when evidence is weak, freshness when articles change, access control for account-specific data, and an evaluation loop that catches regressions before customers do.

## Clarify first

- Who asks: anonymous visitors, signed-in customers, or support agents?
- Sources: help-centre articles only, or also past tickets, account data and policies?
- Scale: for example 5,000 articles, 50,000 conversations a day, peaks of 50 requests per second.
- Targets: first token under ~1.5 s, deflection rate, cost per conversation, languages.
- What must never happen: inventing refund policy, leaking another customer's data.

## Architecture

```text
Help centre / tickets ─> ingestion (parse, clean, chunk, embed) ─> BM25 + vector index (versioned)
                                                                      │
User ─> gateway (auth, rate limit) ─> query rewrite ─> hybrid retrieval ─> rerank ─> evidence check
                                                                                     │
                           grounded answer with citations  <─ LLM  <─ enough evidence?
                                                                     └─ no ─> "I don't know" + human handoff
```

## Key decisions

**Ingestion and chunking**
- Chunk by document structure (headings, steps), around 300 to 800 tokens, with the article title and section path prepended to every chunk.
- Keep metadata: product, plan, locale, last-updated date, visibility.
- Re-index on change via webhooks; delete chunks of removed articles immediately.

**Retrieval**
- Rewrite the latest turn into a standalone query using the conversation.
- Hybrid BM25 + dense search fused with RRF, then a cross-encoder reranker over the top 50.
- Filter by locale, product and the user's plan before ranking.

**Generation**
- Instruct the model to answer only from the provided passages and cite them.
- **Evidence gate**: if the top reranker score is below a threshold, or the model's answer is not supported by any passage, return a safe fallback and offer a human.
- Account-specific questions ("where is my order?") go through tools with the user's own permissions, not through the document index.

**Cost and latency**
- Cache answers to frequent questions per locale and article version.
- Route simple FAQs to a smaller model; keep the larger model for multi-step cases.
- Stream tokens; keep the system prompt stable for prefix caching.

## Evaluation

- Retrieval: Recall@k and nDCG on a labelled set of real questions.
- Answers: faithfulness (supported by citations), correctness, and appropriate refusals on unanswerable questions.
- Online: deflection, escalation rate, thumbs up/down, and reopened tickets.
- Every bad conversation becomes a regression test.

## Failure modes to raise yourself

- Outdated article ranks first: prefer recent versions, show last-updated dates.
- Two articles conflict: surface both, or escalate.
- Prompt injection hidden in user-submitted content or tickets.
- Model provider outage: fall back to a second model or to search results only.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [RAG system design interview: building an AI support assistant at scale](https://codefarm0.medium.com/rag-system-design-interview-building-an-ai-support-assistant-at-scale-145fcaed74f4) (Medium)
- Related: [Hybrid search, reranking and HyDE](/interview/hybrid-search-reranking-hyde), [Recall@k, MRR and nDCG](/interview/retrieval-metrics)
