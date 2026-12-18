---
title: "FlashAttention: why it's faster without changing the math"
round: 1
order: 4
category: Transformer internals
summary: Attention is limited by memory traffic, not FLOPs. Tiling plus an online softmax keeps everything in on-chip SRAM, so the n × n matrix never touches HBM.
---

## Short answer

Standard attention writes the `n × n` score matrix to GPU high-bandwidth memory (HBM), reads it back for softmax, writes the probabilities, and reads them again to multiply by `V`. Those round trips, not the matrix multiplies, are the bottleneck.

FlashAttention splits Q, K and V into tiles that fit in on-chip SRAM, computes attention tile by tile, and uses an **online softmax** so it never needs the full row at once. The output is mathematically identical (up to floating-point rounding). Memory goes from `O(n²)` to `O(n)` and wall-clock time drops because HBM traffic drops.

## Why memory traffic matters

An H100 has tens of MB of fast SRAM across its streaming multiprocessors and 80 GB of HBM at about 3.35 TB/s. Matrix multiplies are fast; elementwise ops like softmax, masking and dropout do little maths per byte, so they wait on memory. Naive attention is a chain of such ops on an `n²` matrix.

## The trick: online softmax

Softmax needs the row max and the row sum. FlashAttention keeps a running max `m` and running sum `l` per query row:

```text
for each K/V tile j:
    S_j  = Q_tile · K_jᵀ                     # in SRAM
    m'   = max(m, rowmax(S_j))
    P_j  = exp(S_j − m')
    l    = l · exp(m − m') + rowsum(P_j)
    O    = O · exp(m − m') + P_j · V_j       # rescale old output
    m    = m'
O = O / l
```

Each tile is loaded once. Rescaling by `exp(m − m')` fixes earlier partial results when a larger max appears, which is why the result is exact.

In the backward pass it **recomputes** attention tiles instead of storing the `n²` probabilities. More FLOPs, fewer bytes, and still faster.

## Versions

- **FlashAttention-1 (2022)**: tiling, online softmax, recomputation.
- **FlashAttention-2 (2023)**: better parallelism across the sequence dimension and warps, fewer non-matmul FLOPs; roughly 2× over v1.
- **FlashAttention-3 (2024)**: Hopper-specific; asynchronous data movement (TMA), warp specialisation, overlapping softmax with matmuls, FP8 support.

## Follow-ups to expect

- *Does it change complexity?* FLOPs are still `O(n²)`; memory is `O(n)`.
- *Why is recomputation faster than storing?* Reading `n²` values from HBM costs more than redoing the matmul in SRAM.
- *Relation to PagedAttention?* Different problems: FlashAttention is the kernel for computing attention; PagedAttention is how the KV cache is laid out in memory. vLLM uses both.

## Common mistakes

- Calling it an approximation. It is exact attention.
- Saying it reduces FLOPs. Its speedup comes from IO-awareness.
