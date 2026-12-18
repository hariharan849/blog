---
title: Tensor vs pipeline parallelism
round: 2
order: 9
category: Inference and serving
summary: Split each layer across GPUs, or split the stack of layers into stages. Communication patterns, latency effects, and how to combine them for a 405B model.
---

## Short answer

- **Tensor parallelism (TP)** splits the weight matrices of **every layer** across GPUs. Each GPU does part of every matmul, and they all-reduce partial results twice per layer. It cuts per-token latency and memory per GPU, but needs very fast links (NVLink), so it usually stays inside one node.
- **Pipeline parallelism (PP)** puts **different layers** on different GPUs. Activations pass from stage to stage over point-to-point sends. Communication is light, so it works across nodes, but stages wait on each other (pipeline bubbles), which you hide with micro-batches.

Default recipe: TP within a node (up to 8 GPUs), PP across nodes.

## How tensor parallelism splits a layer (Megatron style)

```text
MLP:  Y = GeLU(X · A) · B
A split by columns → each GPU computes its slice of GeLU(X·A), no communication
B split by rows    → each GPU computes a partial Y, then all-reduce
```

Attention splits by heads in the same way. That is two all-reduces per transformer layer in the forward pass, on every token, which is why bandwidth matters.

## How pipeline parallelism works

```text
GPU0: layers 0–19 → GPU1: layers 20–39 → GPU2: 40–59 → GPU3: 60–79
```

- Training uses micro-batches (GPipe, 1F1B schedules) to keep all stages busy; bubble fraction is roughly `(stages − 1) / (micro-batches + stages − 1)`.
- In inference, a single request passes through every stage in turn, so PP does not reduce per-token latency; it adds a little. It increases capacity and throughput when many requests are in flight.

## Comparison

| | Tensor parallel | Pipeline parallel |
|---|---|---|
| Splits | Inside each layer | Across layers |
| Communication | All-reduce per layer, heavy | Activations between stages, light |
| Interconnect | NVLink / NVSwitch | Ethernet or InfiniBand is fine |
| Latency per token | Lower | Same or slightly higher |
| Weak point | Scaling past one node | Bubbles, uneven stages |

## Other kinds you should name

- **Data parallel**: full model copies; scales throughput (replicas in serving).
- **Expert parallel**: MoE experts on different GPUs with all-to-all routing.
- **Sequence / context parallel**: split very long sequences across GPUs.
- **FSDP / ZeRO**: training-time sharding of weights, gradients and optimizer state.

## Worked sizing

- 70B in FP16 (140 GB): TP=2 on two 80 GB GPUs is tight; TP=4 leaves room for KV cache.
- 405B in FP8 (~405 GB): fits one 8×H100 node with TP=8.
- 405B in BF16 (~810 GB): two 8-GPU nodes, TP=8 inside each node and PP=2 across them.

## Common mistakes

- Using TP across nodes over slow networking.
- Saying PP lowers single-request latency in inference.
