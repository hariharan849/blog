---
title: "Designing recommendation systems: video, people-you-may-know and event recommenders"
date: 2026-12-18
summary: "Three recommender case studies worked through the ML system design formula, showing how the funnel of candidate generation, ranking and re-ranking adapts to videos, a social graph and short-lived events."
tags: [system-design, recommendation-systems, two-tower, learning-to-rank]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/recommendation-systems"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-video-recom.md"
source_type: article
source_title: "AIMLInterviews: video, people-you-may-know and event recommendation designs"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: video, people-you-may-know and event recommendation designs](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-video-recom.md) by Alireza Dirafzoon.*

Recommendation is the most common family of ML system design questions. Alireza Dirafzoon's AIMLInterviews guide works through several of them with the same nine-step formula. Three are worth studying side by side because each stresses a different part of the design: a video recommender (scale and the funnel), a people-you-may-know system (graph data) and an event recommender (constant cold start).

## Video recommendation: the reference design

**Framing.** The guide assumes about 100 million videos, 100 million daily active users, worldwide languages and a 200 ms latency budget for a personalized homepage. The hard part is defining "engaging". Maximizing clicks rewards clickbait, maximizing completed videos biases toward short ones, and maximizing total watch time has its own skew. The guide prefers maximizing **relevant** items, where relevance is defined from implicit and explicit reactions (for example a like, or watching at least half). The ML objective becomes predicting a relevance score between a user and a video; input is a `user_id`, output is a ranked list with scores.

**Metrics.** Offline: precision@k, mAP and diversity. Online: CTR, completed videos, total watch time and explicit feedback.

**Approach.** Content-based filtering recommends items similar to what the user liked; it handles new items and niche tastes but needs domain knowledge and struggles with new users. Collaborative filtering uses user–user or item–item similarity; it needs no domain knowledge and finds new interests but suffers cold start for both users and items. The guide picks a **sequential hybrid** inside a three-stage funnel:

```text
 millions of videos
   │  candidate generation (relevance via CF, plus popular and trending sources)
   ▼
 thousands
   │  ranking (content-based, high-precision model)
   ▼
 hundreds
   │  re-ranking (business rules)
   ▼
 the page
```

A light model narrows millions to thousands so the expensive ranker only scores a small set, which is how the design meets the latency budget.

**Candidate generation.** Matrix factorization trains and serves fast but only sees interactions, so it ignores profile data and cannot handle new users. A **two-tower network** encodes the user (profile plus search history) and the item into embeddings and uses their similarity as the score. It costs more to train but handles new users, so the guide picks it, trained with cross-entropy over positives and sampled negatives. Serving is a nearest-neighbor lookup, done with approximate nearest neighbor search.

**Ranking.** Precision matters more than speed here. The objective can be P(watch), expected watch time, or several at once with multi-task learning. Model options are a feed-forward network or a Deep & Cross Network, fed with watched and impressed video embeddings, impression and like counts, time since last watch, language embeddings and the user profile and history.

**Re-ranking.** Apply business rules or small models: age and region restrictions, freshness boosts, de-duplication, fairness, and filters for clickbait or harmful content.

**Labels and features.** A user–video pair is positive if the user liked it or watched past a threshold; negatives are sampled from the background distribution and corrected with importance sampling. IDs and language get learned embeddings, low-cardinality categories get one-hot encoding, prices are normalized or bucketed, titles and descriptions use pre-trained BERT embeddings, and tags use CBOW.

**Talking points.** New users still have profile features for the user tower; new videos are shown to a random slice to collect data. Multi-armed bandits handle exploration versus exploitation. Mention multi-task heads (click, watch time), positional and selection bias, negative feedback such as dislikes, sequential behavior and seasonality.

## People you may know: when the data is a graph

**Framing.** Recommend accounts to connect with, maximizing connections formed. Scale is about 1 billion users with an average of 10,000 connections each, connections are assumed symmetric and privacy regulation is a hard constraint.

**Formulation.** A pointwise classifier on user pairs is possible but ignores the social structure. The guide instead frames it as **edge prediction on the social graph** with a graph neural network that produces node embeddings; the similarity of two nodes' embeddings scores a possible edge. Offline it is judged with ROC-AUC for the classifier and mAP for the ranked list; online with friend requests sent and accepted over a period.

**Features.** Users bring demographics, education and work history (standardized, so "CS" and "computer science" match), network size and account age, interaction counts and context. Pairs bring education and work affinity, the number of mutual connections (discounted by age) and interaction history.

**Training.** Take a snapshot of the graph at time t, compute features, and label pairs positive if they became connected by t+1.

**Serving.** Candidate generation is a rule: friends of friends. With about 1,000 friends each, that is roughly a million candidates per user. The GNN scores them, results are sorted and re-ranked by business rules, and PYMK lists for active users are pre-computed and stored. Extra points: a lightweight ranker, bias, delayed feedback (requests accepted days later) and a personalized random-walk baseline.

## Event recommendation: cold start is the normal case

**Framing.** An Eventbrite-style product with 100 million daily users and about 1 million new events a month, aiming to increase registrations and ticket sales. Events are short-lived, so most items have little or no interaction history. The guide frames it as **pointwise learning to rank**: a binary classifier predicting P(register) for each user–event pair.

**Metrics.** Registration is binary, so mAP is the offline metric of choice (precision@k and recall@k ignore order; nDCG suits graded relevance). Online: CTR, conversion, bookmarks and revenue lift.

**Features carry the design.** Because interaction data is thin, the guide invests in features: event price, registrations so far, start time, duration and time remaining, location and accessibility, description and host popularity; user–event similarities such as price, description, time-of-day and distance; and social signals such as the number and share of friends attending, invitations from friends and events hosted by friends. Static features are batch-computed; dynamic ones such as registration counts are streamed. Distance features need efficient computation.

**Model.** Logistic regression misses non-linear interactions, gradient-boosted trees are strong on structured data but awkward for continual learning, and neural networks handle continual learning and complex interactions. Start with GBDT as a baseline and try a neural network. Registrations are rare, so handle class imbalance with resampling, focal loss or a class-balanced loss.

**Serving.** Rule-based filters on location and type cut millions of events to hundreds, then the ranker scores and sorts them.

## Key takeaways

- Most recommenders are a funnel: cheap candidate generation, an expensive precise ranker, then business-rule re-ranking.
- Define "relevant" carefully; clicks, completions and watch time each bias the system differently.
- Two-tower models beat matrix factorization when you need user features and new-user support, at higher training cost.
- When the data is a graph, frame the task as edge prediction and use friends-of-friends for candidates.
- When items are short-lived, rich content, context and social features replace interaction history.
