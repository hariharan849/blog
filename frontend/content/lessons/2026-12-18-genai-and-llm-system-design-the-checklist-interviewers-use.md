---
title: "GenAI and LLM system design: the checklist interviewers use in 2026"
date: 2026-12-18
summary: "What changes when the system design round is about an LLM product: choosing between RAG, fine-tuning and long context, building the RAG pipeline, agents, serving, reliability, guardrails, evaluation, cost and monitoring."
tags: [system-design, genai, rag, evals]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/genai-llm-system-design"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/ml-system-design.md#genai--llm-system-design-2026"
source_type: article
source_title: "AIMLInterviews: GenAI / LLM System Design (2026)"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: GenAI / LLM System Design (2026)](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/ml-system-design.md#genai--llm-system-design-2026) by Alireza Dirafzoon.*

GenAI system design is now often its own interview round. Alireza Dirafzoon's AIMLInterviews guide says the classic nine-step ML design formula still applies, but the emphasis moves. The guide quotes a common line, "evaluation methodology is the new system design": interviewers care more about cost, latency, guardrails and monitoring than about the box diagram, and they want you to know where the LLM belongs and where deterministic code should take over.

Typical prompts are a "chat with your docs" RAG assistant, a customer-support chatbot with guardrails and a hand-off to humans, an agentic assistant with planning, tools and memory, enterprise search that answers with citations, a coding agent that retrieves from a repository and verifies its work, summarization or content generation at scale, and using an LLM as a ranker or feature generator in a recommender.

## Decide how the model gets its knowledge

The first trade-off to name is **RAG vs. fine-tuning vs. long context vs. tools and memory**:

- **RAG** when knowledge is large, changes often or needs citations.
- **Fine-tuning** to change behavior, output format or domain style, not to add facts.
- **Long context** when the model has to reason over a whole document at once.
- In practice you combine them: an instruction-tuned base model, a light LoRA adapter for style, and RAG for facts.

## The RAG pipeline

RAG is the most common pattern, so expect to go deep on each stage:

- **Ingestion:** chunking (size, overlap, fixed vs. semantic boundaries), the embedding model, and a vector index such as HNSW or IVF-PQ.
- **Retrieval:** dense search or hybrid search that adds BM25 keyword matching, metadata filters, a cross-encoder re-ranker, and query rewriting or HyDE.
- **Generation:** a grounded prompt, citations, a budget for how much context to include, and an explicit path for "I don't know".
- **Advanced:** multi-hop and agentic RAG, GraphRAG, and caching at the prompt, embedding and semantic levels.

## Agents

For agentic systems, cover planning (ReAct, plan-and-execute), tool and function calling, short-term and long-term memory, multi-agent orchestration, human-in-the-loop checkpoints, and the failure modes: loops, hallucinated tool calls and recovery from errors.

## Serving and scaling

Know the inference levers: the KV cache, continuous batching as in vLLM, quantization and speculative decoding. Route easy requests to a small model and hard ones to a large one, and be ready to argue self-hosting against an API on cost and control.

## Reliability

Production LLM engineering is mostly classic reliability: rate limits, retries with timeouts and idempotency, fallback models, queues, circuit breakers and graceful degradation when a provider is slow or down.

## Guardrails and safety

Filter inputs and outputs, defend against prompt injection and jailbreaks, redact personal data, check that answers are grounded in retrieved sources, moderate content and handle refusals cleanly.

## Evaluation, the part to emphasize

The guide marks this as the section to stress. Build a **golden set** of representative questions with expected answers. Use **LLM-as-judge** and pairwise win rates for open-ended quality. For RAG, track the **RAG triad**: faithfulness (is the answer supported by the context), answer relevance and context relevance, alongside retrieval metrics such as recall@k, MRR and nDCG. Gate every change with offline evaluation, regression tests and then an online A/B test before shipping.

## Cost, latency and monitoring

Account for tokens per request, trim prompts and context, cache and batch, stream tokens so time-to-first-token stays low even when total latency is long, and route to smaller models where quality allows. In production, monitor quality drift, hallucination rate, retrieval hit rate, latency and cost per request and user feedback, and trace every step of an agent so failures can be debugged.

## Key takeaways

- The ML design formula still applies, but evaluation, cost, latency and guardrails carry most of the weight.
- Choose the knowledge strategy explicitly: RAG for changing facts and citations, fine-tuning for behavior, long context for whole-document reasoning, usually combined.
- Be ready to go stage by stage through a RAG pipeline: chunking, embeddings, hybrid retrieval, re-ranking, grounded generation.
- Treat reliability as classic distributed systems work: retries, timeouts, fallbacks, circuit breakers.
- Lead the evaluation story with a golden set, LLM-as-judge, the RAG triad and regression gates before release.
