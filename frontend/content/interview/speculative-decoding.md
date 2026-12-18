---
title: Speculative decoding
round: 2
order: 8
category: Inference and serving
summary: A cheap draft guesses several tokens, the big model checks them all in one pass, and rejection sampling keeps the output distribution exactly the same.
---

## Short answer

Decode is memory-bound: generating one token reads all the weights, and the GPU's compute sits mostly idle. Speculative decoding uses that idle compute. A small, fast **draft** proposes the next `k` tokens; the large **target** model scores all `k` in one forward pass; tokens are accepted left to right until the first rejection, and the target supplies one corrected token. With a good draft you get two to three tokens per expensive forward pass, and with the standard acceptance rule the output distribution is **identical** to the target model's.

## The acceptance rule

For each drafted token `x` with draft probability `q(x)` and target probability `p(x)`:

```text
accept with probability min(1, p(x) / q(x))
if rejected: sample from normalise(max(0, p − q)) and stop
if all k accepted: sample one bonus token from p
```

This is rejection sampling, which is why quality is not changed. Greedy decoding simplifies to "accept while the draft matches the target's argmax".

## Expected speedup

If each token is accepted with probability `α`, the expected tokens per target pass is:

```text
E = (1 − α^(k+1)) / (1 − α)
α = 0.8, k = 4  →  (1 − 0.328) / 0.2 ≈ 3.4 tokens per pass
```

Real speedup is lower because the draft also costs time; 2 to 3 times is common for chat and code.

## Ways to get a draft

| Method | Draft source |
|---|---|
| Separate small model | Same family and tokenizer (e.g. 1B drafting for 70B) |
| Medusa | Extra decoding heads on the target that predict tokens +2, +3, ... |
| EAGLE | A light head that drafts from the target's hidden features; high acceptance |
| Multi-token prediction | Model trained to predict several tokens (DeepSeek-V3) |
| N-gram / prompt lookup | Copy spans from the prompt; great for editing, RAG and code |

## When it helps and when it does not

- **Helps**: low batch sizes, latency-sensitive chat, predictable text (code, structured output, quoting context).
- **Helps less**: large batches, where the GPU is already compute-bound, so verifying extra tokens is no longer free.
- **Hurts**: poor drafts (low α) waste compute; high-temperature creative sampling lowers acceptance.

Many servers turn speculation off automatically above a batch-size threshold.

## Follow-ups to expect

- *Does it change outputs?* Not in distribution. With greedy decoding outputs match exactly, apart from floating-point effects in batched kernels.
- *Why must the tokenizer match?* Verification compares probabilities token by token.

## Common mistakes

- Claiming it reduces FLOPs. It increases total FLOPs and reduces wall-clock time.
- Ignoring batch size when quoting speedups.
