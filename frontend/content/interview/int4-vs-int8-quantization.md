---
title: "INT4 vs INT8 quantization: what breaks first"
round: 1
order: 6
category: Model optimization
summary: Weight-only versus weight-plus-activation, why outliers are the enemy, and which capabilities degrade first when you go to 4 bits.
---

## Short answer

INT8 is close to lossless for most models, **if** you handle activation outliers. INT4 weight-only quantization (GPTQ, AWQ) is usually acceptable for chat but is where damage starts to show. What breaks first is rarely perplexity. It is multi-step reasoning, maths, code, long-context recall, and less common languages, and smaller models break sooner than larger ones.

## Two different things to quantize

| Scheme | What is low precision | Helps | Main risk |
|---|---|---|---|
| W8A8 (INT8 or FP8) | Weights and activations | Compute-bound prefill and large batches | Activation outliers |
| W4A16 | Weights only, dequantized on the fly | Memory-bound decode, fitting on fewer GPUs | Weight outliers, reasoning quality |
| KV cache in FP8 / INT8 | Cached K and V | Concurrency at long context | Long-context accuracy |

## Why outliers break things

LLM.int8 showed that from about 6.7B parameters, a few hidden dimensions carry activations 20 to 100 times larger than the rest. One scale per tensor then wastes almost all of INT8's range on those few values, so everything else rounds to zero.

Fixes:
- **Mixed precision for outlier channels** (LLM.int8).
- **SmoothQuant**: move the difficulty from activations to weights with a per-channel scale, so both quantize well.
- **Per-channel or per-group scales**: INT4 schemes typically use one scale per group of 128 weights.
- **AWQ**: protect the roughly 1% of weights that matter most, found by looking at activation magnitudes.
- **GPTQ**: quantize column by column and correct the remaining weights for the error, using second-order information from calibration data.
- **Rotation methods** (QuaRot, SpinQuant): rotate weights so outliers spread evenly before quantizing.

## What degrades first at INT4

1. Long chains of reasoning and maths, where small errors compound.
2. Code generation, where one wrong token breaks the program.
3. Long-context retrieval, especially with a quantized KV cache.
4. Low-resource languages and rare knowledge.
5. Calibration-set mismatch: a model calibrated on English web text can do worse on your domain.

## Speed is not automatic

- Weight-only INT4 speeds up **decode** because decode is memory-bound: fewer bytes per step.
- It can be slower in **prefill** if the kernel dequantizes before a FP16 matmul.
- On Hopper and Blackwell GPUs, **FP8** with native tensor-core support is often the best first step.

## How to decide

Run your own task evals (not just perplexity) at FP16, FP8, INT8 and INT4, on the slices you care about. Pick the lowest precision that keeps those metrics within your tolerance, and keep monitoring after deploy.

## Common mistakes

- Judging a quantized model by perplexity or a chat vibe check.
- Assuming INT4 is always faster. Check prefill and large-batch throughput.
