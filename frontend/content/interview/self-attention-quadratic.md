---
title: Self-attention and why it scales quadratically
round: 1
order: 1
category: Transformer internals
summary: Every token attends to every other token, so the score matrix is n × n. What that costs, where it bites, and what people do about it.
---

## Short answer

Self-attention compares every token with every other token. For a sequence of `n` tokens the score matrix `QKᵀ` is `n × n` per head, per layer. Compute is `O(n² · d)` and, if you materialise the matrix, memory is `O(n²)`. Double the context and attention costs four times as much, while the feed-forward layers only cost twice as much.

## How it works

For input `X` (n × d):

```text
Q = X·W_q    K = X·W_k    V = X·W_v
scores = Q·Kᵀ / √d_k          # n × n
weights = softmax(scores + causal_mask)
out = weights · V             # n × d_k
```

- `Q·Kᵀ` is `n × d_k` times `d_k × n`, so it produces `n²` numbers and costs `n² · d_k` multiply-adds.
- `weights · V` costs another `n² · d_k`.
- The projections (about `4n·d²`) and a 4× MLP (about `8n·d²`) are `O(n · d²)`, linear in `n`.

So for short sequences the MLP dominates, and attention takes over when `2n²·d` passes about `12n·d²`, so near `n ≈ 6d`. For `d = 4,096` that is roughly 25,000 tokens.

## Where the quadratic cost shows up

| Phase | Cost |
|---|---|
| Training / prefill | Full `n × n` per layer and head: quadratic compute. |
| Decode with a KV cache | Each new token attends to `n` cached keys: `O(n)` per token, `O(n²)` over the whole generation. |
| Memory | The KV cache is linear in `n`; the score matrix is quadratic only if you store it. |

A worked number: at 32K tokens one head in one layer has about 1.07 billion scores. In FP16 that is 2 GB, for a single head in a single layer. That is why nobody materialises it at long context.

## What people do about it

- **FlashAttention** keeps the exact maths but tiles the computation so the `n × n` matrix never lands in GPU memory. Memory becomes linear; compute stays quadratic.
- **Sparse or local attention** (sliding windows as in Mistral, block-sparse patterns) attend to a subset, so cost becomes `O(n · w)`.
- **Linear attention and state space models** (Mamba and hybrids) replace softmax attention with a recurrent state, which is linear but weaker at exact recall.
- **GQA / MQA** share key-value heads. That shrinks the KV cache, not the quadratic score computation.
- **Retrieval instead of long context**: often the cheapest fix is to not put 200K tokens in the prompt.

## Follow-ups to expect

- *Why divide by √d_k?* Dot products of random vectors grow with dimension; without scaling the softmax saturates and gradients vanish.
- *Is decode quadratic?* Per token it is linear in context length; the whole generation is quadratic.
- *Does GQA fix the quadratic cost?* No, it reduces KV memory and bandwidth.

## Common mistakes

- Saying FlashAttention makes attention linear. It makes **memory** linear; FLOPs are unchanged.
- Forgetting the MLP. At 4K context on a large model, most FLOPs are still in the feed-forward layers.
