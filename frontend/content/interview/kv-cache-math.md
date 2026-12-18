---
title: "KV cache math: memory for a 70B model at 32K context"
round: 1
order: 2
category: Inference and serving
summary: The formula, a worked Llama-3-70B example (10 GiB per 32K sequence), and why GQA, FP8 and paging matter for how many users fit on a GPU.
---

## Short answer

```text
KV bytes = 2 (K and V) × layers × kv_heads × head_dim
           × bytes_per_value × tokens × batch
```

For a Llama-3-style 70B model (80 layers, 8 KV heads with GQA, head_dim 128, FP16):

- Per token: `2 × 80 × 8 × 128 × 2 B = 327,680 B ≈ 320 KiB`
- At 32K tokens (32,768): `320 KiB × 32,768 = 10 GiB` **per sequence**

The weights alone are about 140 GB in FP16. So on two 80 GB H100s you have roughly 15 to 20 GB left after weights and activations, which is one or two full 32K conversations. KV cache, not weights, decides your concurrency.

## Why the cache exists

During decode each new token needs the keys and values of every earlier token. Recomputing them every step would make generation quadratic in compute. Caching them makes each step cheap in FLOPs but turns decode into a memory-bandwidth problem: every step reads the whole cache.

## The same model with different choices

| Setup | Per token | 32K sequence | Batch of 16 at 32K |
|---|---|---|---|
| MHA (64 KV heads), FP16 | 2.5 MiB | 80 GiB | 1.25 TiB |
| GQA (8 KV heads), FP16 | 320 KiB | 10 GiB | 160 GiB |
| GQA, FP8 KV cache | 160 KiB | 5 GiB | 80 GiB |

GQA alone is an 8× saving, which is why almost every recent large model uses it.

## Levers to fit more sequences

1. **GQA / MQA / MLA**: fewer or compressed KV heads (DeepSeek's multi-head latent attention stores a small latent vector instead of full K and V).
2. **KV quantization** to FP8 or INT8: halves memory, usually small quality cost.
3. **PagedAttention**: allocate the cache in small blocks so nothing is reserved for tokens that never arrive.
4. **Prefix caching**: share the cache for a common system prompt across requests.
5. **Tensor parallelism**: KV heads are split across GPUs, so each GPU holds a fraction.
6. **Sliding window layers**: some layers only keep the last `w` tokens.

## Follow-ups to expect

- *How long does one decode step take?* Roughly bytes read divided by memory bandwidth: weights plus the KV cache of every sequence in the batch.
- *Why not just use a bigger batch?* Each sequence adds its own cache; you run out of HBM before you run out of compute.
- *What about MoE models?* Same formula; the KV cache depends on attention layers, not on the number of experts.

## Common mistakes

- Forgetting the factor of 2 for K and V.
- Using query heads (64) instead of KV heads (8) for a GQA model.
- Mixing GB and GiB when the interviewer is checking arithmetic. Say which you use.
