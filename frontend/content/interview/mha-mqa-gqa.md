---
title: "MHA vs MQA vs GQA: why modern LLMs share key-value heads"
round: 6
order: 1
category: Transformer internals
summary: Multi-head, multi-query and grouped-query attention differ only in how many key-value heads they keep. That one choice sets KV-cache size and decode speed.
---

## Short answer

- **MHA (multi-head attention)**: every query head has its own key and value head. Best quality, biggest KV cache.
- **MQA (multi-query attention)**: all query heads share **one** key-value head. KV cache shrinks by the number of heads, decoding gets much faster, but quality and training stability can drop.
- **GQA (grouped-query attention)**: query heads are split into groups, and each group shares one key-value head (for example 64 query heads, 8 KV heads). Nearly MHA quality with most of MQA's savings, which is why Llama 2 70B, Llama 3 and most recent models use it.

## Why it matters

Decode is memory-bandwidth bound: every step reads the whole KV cache. The cache scales with the number of **KV** heads:

```text
KV bytes per token = 2 × layers × kv_heads × head_dim × bytes
Llama-3-70B style: 80 layers, head_dim 128, FP16
  MHA (64 KV heads): 2.5 MiB per token
  GQA (8 KV heads):  320 KiB per token   (8× smaller)
  MQA (1 KV head):   40 KiB per token
```

A smaller cache means more sequences per batch, longer contexts on the same GPU, and less memory traffic per token.

## How GQA works

```text
query heads: q0 q1 q2 q3 | q4 q5 q6 q7      (8 query heads)
KV heads:        kv0     |     kv1          (2 groups)
each query head attends with its group's K and V
```

- `kv_heads = query_heads` gives MHA; `kv_heads = 1` gives MQA.
- With tensor parallelism, KV heads are split across GPUs; you want `kv_heads` divisible by the TP degree.
- An existing MHA checkpoint can be converted to GQA by mean-pooling the K and V heads in each group and continuing training for a small fraction of the original compute (the GQA paper used about 5%).

## Beyond GQA

- **MLA (multi-head latent attention, DeepSeek)**: store a small compressed latent per token and expand it to K and V on the fly; an even smaller cache.
- **Sliding-window layers**: some layers only cache the last `w` tokens.
- **KV-cache quantization** to FP8 or INT8 stacks with all of the above.

## Follow-ups to expect

- *Does GQA reduce attention FLOPs?* Barely. Query heads still compute scores; the gain is memory and bandwidth.
- *Why not always MQA?* One shared KV head limits what different query heads can attend to; quality drops, especially at scale.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals, LLM sample questions](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
- Related: [KV cache math](/interview/kv-cache-math)
