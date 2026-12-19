---
title: "Classification metrics: precision, recall, F1, ROC-AUC, PR-AUC and class imbalance"
round: 6
order: 8
category: Classic ML
summary: Which metric fits which problem, why accuracy lies on imbalanced data, when PR-AUC beats ROC-AUC, and how to pick a threshold.
---

## Short answer

Start from the **cost of each error**. If false positives are expensive (spam blocking real email), favour **precision**; if misses are expensive (fraud, disease screening), favour **recall**. **F1** balances them. **ROC-AUC** measures how well scores rank positives above negatives across all thresholds; on heavily imbalanced data **PR-AUC** is more informative, because ROC-AUC can look great while precision is poor. Accuracy is misleading when one class dominates.

## Definitions

```text
precision = TP / (TP + FP)        of what we flagged, how much was right
recall    = TP / (TP + FN)        of what was there, how much we found
F1        = 2 · P · R / (P + R)
FPR       = FP / (FP + TN)
ROC curve: recall (TPR) vs FPR over thresholds;   PR curve: precision vs recall
```

## Worked example of why accuracy lies

1,000,000 transactions, 1,000 fraudulent (0.1%). A model that says "not fraud" every time has **99.9% accuracy** and catches nothing.

A real model flags 2,000, of which 800 are fraud:
- Recall = 800 / 1,000 = 80%
- Precision = 800 / 2,000 = 40%
- FPR = 1,200 / 999,000 ≈ 0.12%, which looks tiny on a ROC curve, while precision tells you that 60% of alerts are false.

## ROC-AUC versus PR-AUC

- ROC-AUC = probability a random positive scores above a random negative. Insensitive to class balance, which is good for comparing rankers and bad for judging alert quality.
- PR-AUC (average precision) depends on the base rate and drops sharply when positives are rare; it reflects what an analyst reviewing alerts experiences.

## Choosing a threshold

- Fix the business constraint: "recall at least 90%" or "precision at least 95%" or a review capacity of N alerts per day, then pick the threshold on validation data.
- Or minimise expected cost: `cost_FP × FP + cost_FN × FN`.
- Re-check thresholds after retraining or when the base rate shifts.

## Handling imbalance

- Use the right metric first.
- Class weights or focal loss; resampling (undersample negatives, oversample or SMOTE positives) on the training set only.
- **Calibration** (Platt scaling, isotonic regression) if downstream systems use the probabilities, for example in ads bidding.

## Multiclass

Macro averaging treats every class equally (good for rare classes); micro averaging weights by frequency; also report a per-class confusion matrix.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML coding: binary metrics and ROC-AUC](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLC/ml-coding.md) (AIMLInterviews)
