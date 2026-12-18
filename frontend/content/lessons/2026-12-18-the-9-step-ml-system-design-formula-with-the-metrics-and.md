---
title: "The 9-step ML system design formula, with the metrics and features that go in each step"
date: 2026-12-18
summary: "A repeatable structure for any ML system design question, from turning a business goal into an ML objective through metrics, data, features, models, serving, rollout and monitoring, with the offline metric cheat sheet that interviewers probe."
tags: [system-design, ml-system-design, interviews, metrics]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/mlsd-formula"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/ml-system-design.md"
source_type: article
source_title: "AIMLInterviews: The 9-Step ML System Design Formula"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: The 9-Step ML System Design Formula](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/ml-system-design.md) by Alireza Dirafzoon.*

An ML system design question is open-ended on purpose. There is no single right answer; the interviewer wants to see whether you can zoom out from a model to a production service that fits inside a company's ML infrastructure. Alireza Dirafzoon's AIMLInterviews guide answers that with a fixed nine-step formula that works both in interviews and at work. The steps are a checklist, not a script: skip what the interviewer does not care about and spend the time on the one or two parts they want to go deep on.

## Step 1: Problem formulation

Start with clarifying questions: the use case and business goal, which features are in scope, how many users and items, whether results are personalized, how fast a prediction must be, what constraints exist, and which data sources are available. Write down your assumptions.

Then translate the business problem into an ML problem with three parts:

- **ML objective**, for example "predict the probability a user registers for an event".
- **ML input and output**, for example input `user_id`, output a ranked list of events with scores.
- **ML category**, for example binary classification, multi-label classification, learning to rank or unsupervised learning.

The guide also asks whether ML is needed at all: data collection, labelling and compute cost money, and a rule may be enough. In an interview you can usually assume ML is needed, but saying the trade-off out loud earns credit.

## Step 2: Metrics, offline and online

Offline metrics judge the model on held-out data. Online metrics judge the product with real users. You need both, and you need to explain how they relate.

For ranking and retrieval, which is most of what gets asked, the guide is precise about which metric fits:

- **Precision@k and recall@k** count relevant items in the top k but ignore their order, so they are weak for ranking.
- **MRR** (mean reciprocal rank) averages 1/rank of the first relevant result. Use it when there is effectively one right answer.
- **mAP** averages precision over queries and works when relevance is binary (registered or not).
- **nDCG** discounts graded relevance by position and normalizes against the ideal order. Use it when relevance has levels (click < add to cart < purchase).
- **Cross-entropy and normalized cross-entropy** (the model's CE divided by a simple baseline's CE) are the standard for ads click prediction, where calibrated probabilities matter.

Online metrics are business signals: click-through rate (clicks divided by impressions), conversion rate, engagement (likes, comments, shares), time spent, session success, revenue lift and counter-metrics such as hides and reports. CTR alone rewards clickbait, so pair it with a metric that tracks real satisfaction.

## Step 3: Architecture, the MVP logic

Sketch the non-ML parts (clients, app servers, databases, knowledge graphs) and the ML parts (candidate generator, ranker, training-data generator) and how they talk. Keep the ML side modular, with one model per job, so each can be improved on its own.

## Step 4: Data collection and preparation

Identify the target variable and the main actors that produce signal: users, items, queries, ads and context. List the sources and whether they are implicit (logs) or explicit (ratings, surveys), and how data is stored. Then decide how labels are made:

- **Natural labels** come from behavior such as clicks, likes or purchases. They are cheap, but "did not click" is not a real negative, so you need negative sampling.
- **Human annotation** is accurate but slow, expensive and can raise privacy issues.
- **Programmatic labels** (semi-supervised methods, weak supervision from heuristics or other models), **transfer learning** from a large pre-trained model, and **active learning** reduce labelling cost.

The data pipeline is then ingestion, feature generation, feature transforms, label generation and a joiner that brings features and labels together.

## Step 5: Feature engineering

Define features for each actor (user profile, history and interests; item metadata and content) and **cross features** between them (user–item watch history, query–document TF-IDF). Represent them sensibly: one-hot or embeddings for categorical values, learned or pre-computed embeddings for text, images and graphs, scaling or bucketing for numbers. Unstructured data needs preprocessing: text goes through normalization, tokenization and token-to-ID lookup; images are resized and normalized; video is decoded into frames, sampled, resized and normalized. Separate **static** features (batch-computed, served from a feature store) from **dynamic** ones computed online, and keep privacy constraints in mind.

## Step 6: Model development and offline evaluation

Start simple and earn complexity: heuristic, then logistic regression, then gradient-boosted trees, then neural networks or ensembles. Choose based on task complexity, data type and volume, training speed, inference latency and memory, the need for continual learning and interpretability.

Build the dataset carefully. Split time-correlated data by time, not randomly, so the model never trains on the future. Compute scaling statistics and fill missing values using only the training split to avoid leakage. Handle class imbalance with resampling or a weighted loss. Then pick the loss (cross-entropy, MSE, Huber, hinge, contrastive), the optimizer, whether to train from scratch or fine-tune, how to tune hyperparameters and how to calibrate outputs.

## Step 7: Prediction service

Decide between **batch** prediction (pre-computed, high throughput, may be stale), **online** prediction (computed on request, low latency) or a hybrid; the guide's example is Netflix computing title rows in batch and ordering rows online. Embedding-based systems need a nearest-neighbor service using approximate methods (tree-based, locality-sensitive hashing or clustering). For on-device ML, compress the model with quantization, pruning, distillation or factorization to fit memory, compute and battery limits.

## Step 8: Online testing and deployment

A/B test with a defined population split, control and treatment groups and a null hypothesis. Bandits can shift traffic toward a winner while still exploring. Shadow deployment and canary releases reduce the risk of a bad rollout.

## Step 9: Scaling, monitoring and updates

Scale the software like any distributed system (load balancers, sharding, replication, caching) and the ML side with data and model parallelism. Log features, predictions and metrics, and watch for **distribution shift**: covariate shift (inputs change), label shift (class balance changes) and concept shift (the relationship changes). Plan for ML-specific failures such as train–serve differences, feedback loops and junk inputs, and alert on pipeline failures and metric drops. Finally decide how the model stays current: retrain daily, weekly or monthly, from scratch or from the last checkpoint, with active learning or humans in the loop.

Extra talking points that show depth: extending the design with a new feature, labelling bias, freshness and diversity of results, and privacy and security.

## Key takeaways

- Use the nine steps as a checklist and spend time where the interviewer wants depth.
- Turn the business goal into an explicit ML objective, input/output and category before anything else.
- Pick ranking metrics on purpose: MRR for one right answer, mAP for binary relevance, nDCG for graded relevance, normalized cross-entropy for ads.
- Split time-based data by time and compute statistics only on the training split to avoid leakage.
- A design is not finished without serving mode, rollout plan and drift monitoring.
