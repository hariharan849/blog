---
title: vLLM, PagedAttention and continuous batching
round: 2
order: 7
category: Inference and serving
summary: Why naive serving wastes most KV-cache memory, how paging fixes it, and how iteration-level scheduling keeps the GPU busy.
---

## Short answer

Two ideas make vLLM fast:

1. **PagedAttention** stores each sequence's KV cache in small fixed-size blocks (16 tokens by default) mapped through a block table, like virtual memory pages. No more reserving one big contiguous slab per request for the maximum length, so waste drops from most of the memory to a few percent, and many more sequences fit in a batch.
2. **Continuous batching** (iteration-level scheduling) re-forms the batch at every decode step. Finished sequences leave immediately and waiting requests join right away, instead of the whole batch waiting for its longest member.

More sequences per batch plus no idle slots means much higher throughput. The vLLM paper reported 2 to 4 times the throughput of earlier systems at the same latency.

## The problem PagedAttention solves

Older servers pre-allocated KV memory for `max_tokens` per request:

- **Internal fragmentation**: a request that stops at 200 tokens still holds space for 2,048.
- **External fragmentation**: free memory is split into gaps too small to use.
- **No sharing**: parallel samples or beams of the same prompt each copy the prompt's KV cache.

The vLLM paper measured only 20 to 40% of KV-cache memory holding real tokens in such systems.

## How paging works

```text
Logical blocks of a sequence:  [0][1][2][3]
Block table:                    0→17, 1→4, 2→42, 3→9
Physical KV blocks on GPU:      shared pool, allocated on demand
```

- A new block is allocated only when the current one fills up, so waste is under one block per sequence.
- **Copy-on-write sharing**: parallel samples and identical prompt prefixes point to the same physical blocks.
- The attention kernel follows the block table to gather K and V.

## Continuous batching

```text
step 1: [A B C D]
step 2: [A B C D]      C finishes
step 3: [A B D E]      E joins immediately
```

- The scheduler runs every step, with a token budget per step (`max_num_batched_tokens`) shared by prefill chunks and decode tokens.
- **Chunked prefill** splits long prompts so they do not stall everyone's decode.
- **Preemption**: when memory runs out, the scheduler pauses the newest sequences and either swaps their blocks to CPU or recomputes them later.

## Knobs worth knowing

| Setting | Effect |
|---|---|
| `gpu_memory_utilization` | Fraction of GPU memory vLLM may use; the rest after weights becomes KV blocks |
| `max_num_seqs` | Cap on concurrent sequences per step |
| `max_num_batched_tokens` | Tokens processed per step; trades TTFT against TPOT |
| `max_model_len` | Longest context accepted |
| `enable_prefix_caching` | Reuse KV blocks for shared prefixes |
| `tensor_parallel_size` | Shard the model across GPUs |
| `kv_cache_dtype=fp8` | Halve KV memory |

## Follow-ups to expect

- *What does the startup log "maximum concurrency for N tokens per request" mean?* How many full-length sequences the KV pool can hold.
- *How is this different from FlashAttention?* FlashAttention is an attention kernel; PagedAttention is a memory layout. vLLM uses both.
- *Alternatives?* SGLang (RadixAttention for prefix sharing), TensorRT-LLM, TGI.

## Common mistakes

- Thinking continuous batching means a bigger static batch. It means rescheduling every iteration.
