---
title: "Designing search systems: product search, image search and multimodal video search"
date: 2026-12-18
summary: "How to design text, visual and multimodal search with the ML system design formula: query understanding, inverted-index and embedding retrieval, multi-stage learning-to-rank, contrastive training and approximate nearest neighbor serving."
tags: [system-design, search, learning-to-rank, embeddings]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/search-systems"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-search.md"
source_type: article
source_title: "AIMLInterviews: text, image and multimodal video search designs"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: text, image and multimodal video search designs](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-search.md) by Alireza Dirafzoon.*

Search questions test retrieval and ranking more directly than any other ML design prompt. Alireza Dirafzoon's AIMLInterviews guide covers three variants: text search over an e-commerce catalogue, image-to-image search in the style of Pinterest, and text-to-video search that combines visual and textual signals. Together they cover almost every building block an interviewer will ask about.

## Text search for an e-commerce catalogue

**Framing.** A user types a query and the system returns the most relevant products, for about 50 million daily users, with no personalization required. Relevance is defined as a weighted mix of clicks, successful sessions and conversions. Input is a text query; output is a ranked list of products.

**Metrics.** Relevance has levels, so offline the guide picks **nDCG**. Online, CTR alone rewards clickbait, so add the **successful-session rate** (dwell time above a threshold or an add-to-cart), total dwell time and conversion rate.

**Architecture.** A layered pipeline:

```text
 query ─▶ query understanding ─▶ candidate generation ─▶ stage-1 ranker ─▶ stage-2 ranker ─▶ blender ─▶ filter ─▶ results page
          (spelling, normalize,    (recall: billions     (cheap, ~100k     (precise,
           expand/relax, intent)    to ~100k)             to ~500)          orders ~500)
```

Query understanding fixes spelling, normalizes the query, **expands** it ("black pants" also matches "trousers") or **relaxes** it (drop "good"), and classifies intent and domain. Retrieval uses an **inverted index**, a map from each term to the documents that contain it, over titles, descriptions, reviews and categories. Candidates get a relevance score from a weighted linear combination; the guide's example weights term match (TF-IDF) at 0.5, popularity at 0.125, plus smaller weights for intent match, domain match and personalization.

**Ranking.** The guide uses two stages once there are more than about 10,000 candidates or 10,000 queries per second. Stage 1 is **pointwise** learning to rank: a binary classifier for P(relevant), such as logistic regression or a small MART model, that runs in microseconds and is judged by ROC-AUC. Stage 2 is **pairwise**: it learns which of two items should rank higher, minimizing inversions, using LambdaMART (boosted trees) or LambdaRank (a neural network), judged by nDCG.

**Training data.** For the pointwise stage, take one positive (a click, long dwell, add to cart or purchase) and one negative (no engagement, or a random result from page 10 onward) per query. At 5 million queries a day that is 10 million examples a day. Use at least a week to capture weekly patterns, watch for holidays, and split by time (for example two weeks to train, the third to validate). For the pairwise stage, human raters give accurate labels but do not scale (10 raters × 10 results × 100,000 queries = 10 million labels). The cheaper route is graded engagement: 0 for an impression without a click, 1 for a click, 2 for a long dwell, 3 for add to cart and 4 for a purchase.

**Features.** Query features (historical engagement, intent, embeddings), product features (title and description text and embeddings, review stats, category, page rank), user features (demographics, history, interests), context (device, time of day, previous queries), user–product features (shipping distance, past engagement) and query–product features (TF-IDF text match on title, description and category; historical click rate for that query).

**Re-ranking.** Filter inappropriate items and add diversity using rules, or a binary P(inappropriate) classifier trained on rater labels and user reports with the same features as the ranker. Mention positional bias in click data as a talking point.

## Image search: representation learning

**Framing.** The user gives an image and wants visually similar images, across billions of images, without personalization or metadata, and with content assumed safe. Output is a ranked list.

**Metrics.** Offline: MRR, recall@k, precision@k, mAP and nDCG. Online: CTR and time spent on results.

**Approach.** Learn an **embedding** where similar images are close together, and use distance as similarity. Images are resized (for example to 224×224), scaled to 0–1, normalized and put in one color mode. The encoder is a CNN such as ResNet or a Vision Transformer.

**Training.** Use **contrastive learning**: each example is a query image, one positive and n−1 negatives, and the loss pushes the positive closer than the negatives (distances, softmax, cross-entropy). Negatives are random. Positives can come from human judges (accurate but expensive), user clicks (noisy and sparse) or augmented copies of the query image as in SimCLR or MoCo (free, but the distribution differs from real queries).

**Serving.** Two pipelines. The **indexing pipeline** embeds every image as it arrives and stores it; memory grows with the catalogue, so use vector or product quantization. The **prediction pipeline** embeds the query and runs nearest-neighbor search. Exact search costs O(N·D); approximate methods are sub-linear: tree-based (k-d trees, R-trees), locality-sensitive hashing (similar points share buckets) or clustering. The guide recommends an existing library such as Faiss. A re-ranking service then removes private or inappropriate items and duplicates.

## Multimodal video search: combine two retrievers

**Framing.** Text queries over about 1 billion videos for 50 million daily users, using 10 million annotated video–query pairs and video metadata (title, description, tags).

**Metrics.** The labelled data has one relevant video per query, so **MRR** is the offline metric. Online, CTR and completion rate are both flawed (clickbait; partial views can still be relevant), so the guide picks **total watch time**.

**Architecture.** Two retrievers whose results are fused:

- **Visual search:** a two-tower model with a text encoder for the query and a video encoder, so text and video share an embedding space. The text encoder is a transformer such as BERT (chosen over bag-of-words and TF-IDF because it understands context). The video encoder is either video-level (3D convolutions or ViViT: captures motion but expensive) or frame-level (encode sampled frames with ViT and aggregate: cheaper to train and serve).
- **Text search:** an inverted index (for example Elasticsearch) over titles, descriptions and tags.

Fuse the two lists with a weighted sum of scores or a learned model, then apply business rules.

## Key takeaways

- Search is a funnel: query understanding, high-recall retrieval, then increasingly precise ranking and business filters.
- Use pointwise learning to rank for the fast first stage and pairwise (LambdaMART or LambdaRank) for the final order.
- Graded engagement labels (impression, click, dwell, cart, purchase) are a scalable alternative to human raters.
- Visual search is representation learning: train embeddings contrastively and serve with approximate nearest neighbors (Faiss) plus quantization.
- Multimodal search usually fuses an embedding retriever with an inverted-index retriever.
