---
title: "Designing ranking and integrity systems: news feed, ads click prediction and harmful content detection"
date: 2026-12-18
summary: "Three ML system designs that score every item for every user: a multi-task news feed ranker, an ads click-prediction model built on feature interactions, and a multimodal classifier that detects harmful posts."
tags: [system-design, ranking, ads, multi-task-learning]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/ranking-integrity"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-newsfeed.md"
source_type: article
source_title: "AIMLInterviews: news feed, ads click prediction and harmful content designs"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: news feed, ads click prediction and harmful content designs](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-newsfeed.md) by Alireza Dirafzoon.*

Some ML systems do not retrieve from a huge catalogue so much as score a stream: posts for a feed, ads for a slot, uploads for policy violations. Alireza Dirafzoon's AIMLInterviews guide designs three of them with the nine-step formula. They share a toolkit (pointwise ranking, multi-task heads, batch plus streaming features, continual training) but each has a different central problem.

## News feed ranking

**Framing.** Show each user the most engaging unseen posts from their network. Scale is about 5 billion users and 2 billion daily active users who refresh about twice a day, with 200 ms to return a refreshed feed. Engagement is either explicit (likes, comments, shares: strong signal, less data) or implicit (dwell time: weaker, more data), so the target is a **weighted engagement score** where a share counts more than a comment, a comment more than a like, and a like more than a click. The task is pointwise learning to rank with multi-label classification.

**Metrics.** Offline: ROC-AUC per task. Online: CTR, reaction rates, time spent and user satisfaction surveys.

**Model.** N separate classifiers are expensive to train and maintain. A **multi-task network** has shared layers that learn what the tasks have in common and one head per task: P(click), P(like), P(share), P(comment). Sharing also helps tasks with little data. Passive users who rarely react would get low scores everywhere, so the guide adds two heads: **dwell time** (regression) and **P(skip)** (time below a threshold). The loss is the sum of per-task losses: cross-entropy for the classifiers and MAE, MSE or Huber for dwell time. Down-sample negatives to fix imbalance.

**Features.** Post text through a pre-trained BERT (posts are short and context matters), images and video through SimCLR or CLIP, reaction counts scaled, post age bucketed and one-hot encoded, hashtags vectorized with TF-IDF or word2vec. User demographics, context and history, plus **user–author affinity**: connection type and how often the user has reacted to that author before.

**Serving.** Static features are computed in daily or weekly batches into a feature store; dynamic ones such as post click counts are streamed. A rule-based retrieval step fetches unseen posts, the model scores and sorts them, and re-ranking applies business rules. A continual-learning pipeline fine-tunes on new data and deploys only if metrics improve. Talking points: viral and celebrity posts, new users, positional bias, update frequency, calibration, data leakage and catastrophic forgetting.

## Ads click prediction

**Framing.** Predict which ads a user will click, to maximize revenue and the value of ad inventory, in real time and at very high volume, with continual retraining and privacy constraints. It is pointwise learning to rank: a binary classifier over user–ad pairs.

**Metrics.** Offline, **cross-entropy** and **normalized cross-entropy**, which divides the model's cross-entropy by that of a simple baseline so you can see real lift. Online: CTR, conversion rate, revenue lift and hide rate.

**Labels.** Positive if the user clicks within t seconds of the impression, negative otherwise. Clarify negative feedback (hide, block) and ad fatigue periods up front.

**Features.** Ad IDs, categories, creative images or video (embedded with something like SimCLR) and impression and click counts at the ad, advertiser and campaign level; user demographics, context and click history; and user–ad interaction details including dwell time. IDs are sparse and get their own embedding layers; engagement counts are dense and used directly.

**Model choice is the core of this question.** Ads data has a huge number of sparse features, and what predicts a click is often an *interaction* between features. The guide walks the options:

- **Logistic regression:** a fast baseline, but linear.
- **Feature crossing + LR:** captures interactions but needs manual work and domain knowledge.
- **GBDT:** interpretable, but poor for continual training and cannot learn embeddings. GBDT + LR uses trees to extract features for a linear model.
- **Plain neural networks or two towers:** struggle with very sparse features and the large number of pairwise interactions, so the guide rules them out here.
- **Deep & Cross Network (DCN):** a deep network learns complex features while a cross network learns interactions automatically, stacked or in parallel.
- **Factorization machines:** learn an embedding per feature so every pairwise interaction is modeled as a dot product, but only pairwise.
- **DeepFM:** combines a neural network for higher-order patterns with an FM for pairwise interactions.

Start with logistic regression as the baseline, then experiment with DCN and DeepFM.

**Serving.** Static ad features are batch-computed; impression and click counts are streamed. Candidate generation uses the advertiser's targeting criteria (age, location and so on), the model predicts click probability, results are sorted and re-ranked for diversity, and a continual-learning pipeline keeps the model fresh. Calibration matters more here than anywhere, because predicted click probabilities feed into auction pricing.

## Harmful content detection

**Framing.** Detect posts with violence, nudity or hate speech, then demote or remove them. Volume is about 500 million posts a day with only about 10,000 annotated, in many languages, and the system must tell users which policy they broke. Input is a multimodal post (text, image, video); output is a probability per harm category.

**Metrics.** Offline: F1, PR-AUC and ROC-AUC. Online: **prevalence** (share of harmful posts that got through), harmful impressions, the share of removals reversed on appeal, and the **proactive rate** (harm caught by the system before users reported it).

**Fusion.** **Early fusion** combines modalities first and predicts once; **late fusion** predicts per modality and combines the results. Late fusion needs separate training data per modality and misses posts where each part is harmless but the combination is harmful, so early fusion is the better fit.

**Model shape.** One binary "harmful" classifier cannot explain itself; one model per category is expensive to run and maintain; a single multi-label classifier is hard to learn. The guide picks a **multi-task network** with shared layers and one head per harm category, summing a cross-entropy loss per head.

**Features.** Text goes through **DistilmBERT**, a smaller and faster multilingual BERT. Images go through CLIP's visual encoder or SimCLR; video through VideoMoCo. Interactions add likes, comments, shares and reports, plus embeddings of comment text. Author features include account age, follower counts and **violation history**, and context adds time of day and device.

**Labels and training.** User reports give labels quickly and cheaply, so they are used for training; human contractors give accurate labels, so they are used for evaluation. One modality such as images can dominate and cause overfitting; gradient blending and focal loss help.

**Serving.** A detection service scores each post. High-confidence violations go to a **violation service** that removes them; low-confidence ones go to a **demotion service** that reduces their reach while review happens. Talking points: labeller bias, using sequences of actions, fake-account detection and linear transformers for efficiency.

## Key takeaways

- Multi-task networks with shared layers and per-task heads are the default when you predict several engagement or harm signals at once.
- Add dwell-time and skip heads so passive users still get meaningful scores.
- Ads click prediction is about feature interactions in sparse data: start with logistic regression, then move to DCN or DeepFM, and judge with normalized cross-entropy.
- For harmful content, use early fusion, train on fast user-report labels and evaluate on accurate human labels.
- Act on confidence: remove high-confidence violations, demote uncertain ones.
