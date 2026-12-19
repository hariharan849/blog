---
title: "Bias-variance trade-off, overfitting and regularization"
round: 6
order: 7
category: Classic ML
summary: The classic breadth question. How to diagnose underfitting and overfitting from learning curves, and what L1, L2, dropout, early stopping and more data each do.
---

## Short answer

Expected test error splits into **bias²** (error from wrong assumptions; the model is too simple), **variance** (error from sensitivity to the particular training set; the model is too flexible) and **irreducible noise**. Simple models underfit (high bias); complex models overfit (high variance). **Regularization** adds constraints that trade a little bias for a big drop in variance. Diagnose with train versus validation error, not intuition.

## Diagnosing

| Train error | Validation error | Diagnosis | Fix |
|---|---|---|---|
| High | High (similar) | Underfitting / high bias | Bigger model, better features, less regularization, train longer |
| Low | Much higher | Overfitting / high variance | More data, regularization, simpler model, augmentation, early stopping |
| Low | Low | Good | Check for leakage before celebrating |

Learning curves (error versus training set size) tell you whether **more data** will help: if the gap is large and still closing, collect data.

## Regularization tools

- **L2 (ridge, weight decay)**: penalty `λ Σ w²`; shrinks all weights smoothly; handles correlated features well.
- **L1 (lasso)**: penalty `λ Σ |w|`; drives some weights exactly to zero, so it does feature selection.
- **Elastic net**: both.
- **Dropout**: randomly zero activations during training; acts like averaging many sub-networks.
- **Early stopping**: stop when validation loss stops improving.
- **Data augmentation**: more varied training examples for free (images, audio, text paraphrases).
- **Tree models**: limit depth, minimum samples per leaf, subsampling, learning rate with many trees.
- **Batch norm / label smoothing** also have regularizing effects.

## Why L1 gives zeros

The L1 penalty's constraint region is a diamond with corners on the axes; the loss contours usually first touch it at a corner, where some coordinates are exactly zero. The L2 region is a circle, so the solution shrinks but rarely hits zero.

## Splits and validation

- Train / validation / test, with the test set touched once at the end.
- **K-fold cross-validation** for small datasets; **time-based splits** for anything temporal, so you never train on the future.
- Fit preprocessing (scalers, imputers, vocabularies) on training data only, to avoid **leakage**.

## Modern twist

Very large neural networks can show **double descent**: test error falls again past the point where the model can fit the training data perfectly. In practice large models are still regularized with weight decay, dropout and lots of data.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals sample questions](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
