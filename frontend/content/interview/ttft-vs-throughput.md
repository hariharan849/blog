---
title: Time to first token vs throughput
round: 2
order: 6
category: Inference and serving
summary: Prefill is compute-bound, decode is memory-bound, and batching trades one user's speed for total throughput. The metrics, the maths, and the knobs.
---

## Short answer

- **Time to first token (TTFT)** is how long until the user sees anything: queueing plus **prefill** of the whole prompt.
- **Time per output token (TPOT)**, also called inter-token latency, is how fast the text streams during **decode**.
- **Throughput** is total tokens per second per GPU across all users.

Larger batches raise throughput but slow each user's tokens and can delay new requests' prefill. Good serving is about maximising throughput **while meeting latency SLOs**, often called goodput.

```text
end-to-end latency ≈ TTFT + TPOT × (output_tokens − 1)
```

## Why the two phases behave differently

| | Prefill | Decode |
|---|---|---|
| Work | All prompt tokens in parallel | One token per sequence per step |
| Bottleneck | Compute (FLOPs) | Memory bandwidth (reading weights and KV cache) |
| Scales with | Prompt length | Output length × batch |

## A useful back-of-envelope

At batch size 1, each decode step reads all weights once:

```text
max tokens/s ≈ memory bandwidth / model bytes
70B in FP16 = 140 GB, H100 ≈ 3.35 TB/s  →  ≈ 24 tokens/s upper bound
```

Batching 32 sequences reads the weights once for all of them, so throughput rises almost 32× until you become compute-bound or run out of KV-cache memory. Each user's tokens get somewhat slower.

## Knobs

- **Max batch size / max concurrent sequences**: the main throughput versus latency dial.
- **Chunked prefill**: split long prompts into chunks interleaved with decode steps, so one 100K-token prompt does not freeze everyone else's stream.
- **Prefill/decode disaggregation**: run prefill and decode on separate GPU pools and move the KV cache between them, so each can be sized and tuned independently.
- **Prefix caching**: skip prefill for shared prompt prefixes, which cuts TTFT.
- **Speculative decoding**: cuts TPOT at low batch sizes.
- **Quantization**: fewer bytes per step speeds decode.
- **Tensor parallelism**: splits each step across GPUs, cutting per-token latency.

## What to report

TTFT p50/p95/p99, TPOT p50/p95, output tokens per second per GPU, requests per second at the SLO, and cost per million tokens, all at a stated prompt and output length distribution.

## Common mistakes

- Benchmarking with fixed short prompts when production has long ones.
- Reporting average latency instead of p95 and p99.
- Optimising throughput alone and making chat feel sluggish.
