---
title: "AI system design end to end: data, model and serving layers, and the trade-offs between them"
date: 2026-12-18
summary: "A walk through the parts of a production AI system (feature store, training, registry, serving, caching, retrieval, deployment, reliability and governance), finished with a worked recommendation engine and an interview game plan."
tags: [system-design, mlops, recommendation-systems, interviews]
topic: system-design
source_id: "web:https://www.systemdesignhandbook.com/guides/ai-system-design"
source_url: "https://www.systemdesignhandbook.com/guides/ai-system-design/"
source_type: article
source_title: "AI System Design: A Complete Guide (2027)"
source_author: "Fahim Ul Haq"
---

*Lesson from the article [AI System Design: A Complete Guide (2027)](https://www.systemdesignhandbook.com/guides/ai-system-design/) by Fahim Ul Haq.*

Designing an AI system is ordinary distributed systems work with one extra moving part: a model that has to be trained, versioned, served and watched as the data under it changes. The guide by Fahim Ul Haq on System Design Handbook lays out that whole lifecycle, from ingestion to the feedback loop, and treats it the way an interviewer would. This lesson follows the same path.

## Start with the problem, not the model

Typical prompts are an e-commerce recommendation engine or a fraud detector. Before drawing boxes, pin down what kind of data arrives (images, text, transactions), how fast an answer must come back, how often the model must be retrained, and how feedback from users or downstream systems gets back into training. For LLM applications, add two more questions: how much fits in the context window, and whether memory has to survive across sessions.

Those answers feed five objectives that every design is judged on. **Accuracy**, which for generative models also means fewer hallucinations and unsafe outputs. **Scalability**, through sharding and distributed training. **Latency**, for example a p99 under 200 ms for ranking, or streamed tokens for an LLM so the user sees progress. **Adaptability**, through feedback loops or online learning. **Observability**, meaning you can see drift and bias and audit what the model did.

## Three layers and a loop

The standard shape has a **data layer**, a **model layer** and a **serving layer**, with an optional orchestration layer on top when several agents work together. Data is ingested and stored, models are trained, registered and evaluated, and the winner is served behind an API. Monitoring closes the loop: what the model sees in production flows back to become the next round of training data.

```text
 sources ─▶ ingestion ─▶ lake / vector DB ─▶ training ─▶ registry ─▶ evaluation
 (logs,      (Kafka,        │                 (GPU/TPU)    (MLflow)       │
  sensors)    Spark)        ▼                                             ▼
                       feature store ◀────────────────────────────── serving API
                       (offline + online)                             (model server)
                            ▲                                             │
                            └──────── monitoring, drift, feedback ◀───────┘
```

The single most useful component in that picture is the **feature store**. If training computes a feature one way in a batch job and serving computes it another way in a request handler, the model sees different inputs in production than it learned from. That *training–serving skew* is silent and hard to debug. One store that serves both paths, offline from something like BigQuery and online from something like Redis, with Feast as the framework, removes it by construction.

The guide names a typical tool for each component:

- **Ingestion and preprocessing:** Kafka, Airflow and Spark, cleaning missing values and outliers, standardizing formats and tokenizing text.
- **Training:** GPUs or TPUs with PyTorch or TensorFlow, Ray or Kubeflow for distribution.
- **Model registry:** MLflow or SageMaker Model Registry, tracking versions, hyperparameters and lineage so a rollback is one step.
- **Serving:** TensorFlow Serving, ONNX Runtime or a FastAPI service, handling scaling and routing.
- **Monitoring:** Prometheus and Grafana for system metrics, Evidently AI for drift and bias.

## Offline and online halves

Most AI systems split into a batch side and a real-time side. The **offline** side trains on large datasets on a schedule and precomputes expensive things such as matrix factorizations or document embeddings, writing them to the feature store. It optimizes for throughput. The **online** side serves the trained model with low latency and updates features as users act. Typeahead shows the split well: offline jobs build the prefix index, and the online path answers each keystroke from cache. Lambda- or Kappa-style designs combine the two so you get the depth of history and the freshness of streams.

Freshness itself is a design choice. Streaming updates features right after each event. Micro-batching every few seconds or minutes is the cheaper near-real-time option when full streaming is too much. Either way, keep datasets versioned so a corrupted batch can be rolled back instead of poisoning the next model.

## Scaling, caching and retrieval

Scaling uses the familiar levers: shard the data, spread training with data or model parallelism across a GPU cluster, compress models (for example FP16 to INT8 quantization), load-balance across inference replicas and cache. For agent workflows, run independent subtasks in parallel instead of one after another.

Caching shows up in four places:

- A **feature cache** reuses computed features across sessions.
- A **model cache** keeps weights resident in GPU memory so there are no cold starts.
- A **prediction cache** returns stored outputs for repeated inputs.
- A **semantic cache** embeds the query and looks up similar past queries in a vector index, so "shoe store" and "footwear shop" can share one answer.

Every cache trades freshness for speed, so each one needs an invalidation rule, not just a TTL picked at random.

Retrieval usually mixes three index types in one system: vector indexes using HNSW (in Pinecone, Milvus and similar) for semantic search and RAG, inverted indexes for keyword search, and tries for prefix and autocomplete lookups.

## The hot path

The real-time inference path is short: the API receives a request, pulls features from the feature store or a cache, and calls the model server. **Micro-batching** at the model server groups several requests into one forward pass, raising GPU utilization without a visible latency cost. Fraud detection is the textbook case: a card transaction is scored against the customer's history and approved or flagged within milliseconds.

## Agentic patterns

When the "model" is a set of LLM agents, the orchestration layer matters. The common pattern is **orchestrator–worker**: a central LLM splits the request into subtasks, hands them to specialist workers such as a search agent or a coding agent, and merges the results. Inside each agent, **ReAct** loops alternate reasoning and tool calls; Tree-of-Thought and Graph-of-Thought explore several reasoning paths and critique them, though the guide notes these are still mostly research patterns. Memory splits into short-term session context and long-term memory in a vector database for preferences and past interactions.

## Shipping models safely

A new model should never reach all users at once. Three strategies cover most needs:

- **Canary:** send a small slice of users to the new model and watch stability.
- **Shadow:** run the new model on real traffic next to the old one without showing its output, and compare.
- **A/B test:** split users and let business metrics decide which model wins.

After rollout, watch latency, throughput and error rates closely.

## Reliability, observability and governance

Reliability is the standard toolkit applied to models: replicate critical services, retry transient failures, put circuit breakers around failing dependencies so one outage does not cascade, and keep a **fallback model**. The guide's example is dropping from a frontier-scale model to a 7–8B model when the main one times out: answers lose some nuance, but the product keeps working.

Observability means p95 and p99 latency, requests per second, model quality (precision, recall or a task metric) and data and feature drift, using Prometheus, Grafana and an ELK stack for logs.

Privacy and security are part of the design, not an afterthought. Anonymize or pseudonymize personal data, encrypt it at rest and in transit, and plan for GDPR and CCPA requests such as the right to be forgotten, which can mean removing a user from training sets. Differential privacy limits what a model can memorize about any one person, a real risk since early models were shown to reproduce personal data. The threats specific to AI are data poisoning, model inversion and prompt injection; the guide's defenses are input validation, differential privacy in training and role-based access control on the APIs. It groups all of this under AI TRiSM (trust, risk and security management).

## Worked example: a recommendation engine

**Requirements:** personalized recommendations that react to behavior in near real time, served in under 200 ms, while staying accurate, scalable and reliable.

**Architecture:** clickstream and purchase events go into Kafka. Raw logs land in S3 and user profiles in Cassandra. A **two-tower model** (a user tower and an item tower) handles retrieval, and a heavier ranking model (XGBoost or a deep network) orders the candidates. TensorFlow Serving or FastAPI serves both, and Redis caches the most frequent recommendation lists.

**Request flow:**

1. The user logs in.
2. The service checks Redis for cached recommendations. On a miss, the retrieval stage runs a vector search over item embeddings and picks about 1,000 candidates.
3. The ranking stage scores those candidates with the more expensive model and returns the top N.
4. Clicks and purchases stream back through Kafka and update features asynchronously, so the next request already reflects them.

The two-stage funnel is the key idea: a cheap model narrows millions of items to a thousand, and the expensive model only ever sees that thousand.

## The trade-offs to say out loud

| Trade-off | What you gain | What you pay |
| --- | --- | --- |
| Accuracy vs. latency | Large models are more accurate | They are slower and cost more per request |
| Batch vs. real-time | Batch is cheaper and simpler | Features and predictions go stale |
| Complexity vs. maintainability | Microservice and agent designs are flexible | They are harder to debug than a monolith |
| Cost vs. redundancy | More replicas mean higher availability | Infrastructure cost grows roughly linearly |
| Autonomy vs. control | Agents can do more on their own | They are less predictable; guardrails cost capability |

## How to run the interview

The guide's six steps work for almost any AI design question:

1. **Clarify** data types, latency targets and scale.
2. **Estimate** users, requests per second and storage.
3. **Sketch** the data, model and serving layers.
4. **Go deep** on caching, indexing and fault tolerance.
5. **Name the trade-offs**, especially cost against scale and accuracy against latency.
6. **Close with how it evolves**, for example adding agentic features or stronger MLOps.

## Key takeaways

- An AI system is a distributed system plus a model lifecycle: data, model and serving layers joined by a feedback loop.
- A shared feature store for training and serving is the simplest way to avoid training–serving skew.
- Split work into offline (throughput, heavy precomputation) and online (latency, fresh features), and cache at the feature, model, prediction and semantic levels.
- Ship models with canary, shadow or A/B rollouts, and keep a smaller fallback model behind circuit breakers.
- Privacy, security (poisoning, inversion, prompt injection) and drift monitoring belong in the first design, not a later version.
