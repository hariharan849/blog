---
title: "Decision trees, random forests and gradient-boosted trees"
round: 6
order: 9
category: Classic ML
summary: How trees split, why bagging reduces variance and boosting reduces bias, the knobs that matter, and why GBDTs still win on tabular data.
---

## Short answer

A **decision tree** splits the data on the feature and threshold that most reduce impurity, recursively. One deep tree overfits. A **random forest** trains many deep trees on bootstrap samples with random feature subsets and averages them, which cuts **variance**. **Gradient boosting** (XGBoost, LightGBM, CatBoost) trains shallow trees one after another, each fitting the errors (negative gradients) of the ensemble so far, which cuts **bias**. On tabular data, well-tuned gradient-boosted trees are still usually the strongest baseline.

## How a split is chosen

```text
Gini impurity = 1 − Σ p_k²              entropy = −Σ p_k log p_k
gain = impurity(parent) − Σ (n_child / n_parent) · impurity(child)
regression trees: reduce variance (MSE)
```

Try every feature and candidate threshold (histogram binning makes this fast), take the best, recurse until a stopping rule.

## Bagging versus boosting

| | Random forest | Gradient boosting |
|---|---|---|
| Trees | Deep, independent, parallel | Shallow, sequential |
| Reduces | Variance | Bias (and variance with shrinkage) |
| Overfits by adding trees? | No, it plateaus | Yes, use early stopping |
| Key knobs | Number of trees, max features, min samples per leaf | Learning rate, number of trees, depth or leaves, subsampling, L1/L2 on leaf weights |
| Tuning effort | Low | Higher, better ceiling |

## Gradient boosting step

```text
F_0 = constant (e.g. mean)
for m in 1..M:
    r_i = −∂L(y_i, F(x_i)) / ∂F(x_i)       # residuals for squared loss
    fit tree h_m to r
    F_m = F_{m−1} + η · h_m                # η = learning rate (shrinkage)
```

XGBoost adds second-order (Hessian) information and explicit regularization; LightGBM grows leaf-wise with histogram splits for speed; CatBoost handles categorical features with ordered target statistics.

## Practical points

- No feature scaling needed; handle mixed feature types well.
- Missing values: XGBoost and LightGBM learn a default direction at each split.
- Feature importance: gain-based importance is biased towards high-cardinality features; prefer permutation importance or SHAP values.
- Trees cannot extrapolate beyond the range of training targets.
- Deep learning beats trees on images, text and audio; on tabular data trees usually win or tie unless the data is huge or has rich sequences.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals sample questions](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
- [ML coding: decision-tree split, gradient-boosting step](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLC/ml-coding.md) (AIMLInterviews)
