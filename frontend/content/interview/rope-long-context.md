---
title: RoPE and long-context extension
round: 1
order: 3
category: Transformer internals
summary: How rotary embeddings encode relative position, and how Position Interpolation, NTK scaling and YaRN stretch an 8K model to 128K.
---

## Short answer

Rotary Position Embedding (RoPE) encodes position by **rotating** pairs of dimensions in the query and key vectors by an angle proportional to the token's position. Because rotations compose, the dot product between a query at position `m` and a key at position `n` depends only on `m − n`. So attention sees relative position, with no learned position table.

To extend context beyond what the model was trained on, you change how positions map to angles (interpolation, NTK-aware scaling, YaRN, or a larger base) and then fine-tune briefly on long documents.

## The mechanics

Split a head's `d` dimensions into `d/2` pairs. Pair `i` rotates at frequency:

```text
θ_i = base^(−2i/d)          # base is 10,000 in the original paper
angle at position m = m · θ_i
```

- Low `i` pairs spin fast: they capture fine, local position.
- High `i` pairs spin slowly: they capture coarse, long-range position.
- Applied to Q and K only, not V, after the projections.

## Why models break past their training length

At positions beyond training, the slow dimensions reach rotation angles the model has never seen. Attention scores become out-of-distribution and quality collapses, often suddenly.

## Extension methods

| Method | Idea | Trade-off |
|---|---|---|
| Position Interpolation | Scale positions by `L_train / L_target` so all angles stay in range. | Squeezes local resolution; needs fine-tuning. |
| NTK-aware scaling | Raise the base so slow frequencies stretch while fast ones barely change. | Works somewhat even without fine-tuning. |
| YaRN | Interpolate per frequency band (fast bands untouched, slow bands interpolated) plus an attention temperature tweak. | Strong results with a small amount of fine-tuning. |
| Bigger base at pretraining | Llama 3 used base 500,000 so long contexts are in range from the start. | Has to be decided before training. |

In practice: change the RoPE scaling, continue training on long documents (often a few billion tokens), then check with needle-in-a-haystack and harder suites such as RULER, because passing a needle test does not mean the model reasons well over long inputs.

## Follow-ups to expect

- *Why not learned absolute positions?* They cannot extrapolate past the table length and do not encode relative distance directly.
- *What is ALiBi?* A linear distance penalty added to attention scores instead of rotations; extrapolates well but has fallen out of favour for large models.
- *Does a 128K context window mean the model uses 128K well?* No. "Lost in the middle" effects remain; measure effective context.

## Common mistakes

- Saying RoPE is added to embeddings. It rotates Q and K inside every attention layer.
- Claiming interpolation needs no training. It usually needs at least a short fine-tune.
