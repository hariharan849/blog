---
title: LoRA vs full fine-tuning vs RAG
round: 1
order: 7
category: Model optimization
summary: RAG changes what the model knows at answer time; fine-tuning changes how it behaves. LoRA is a cheap way to fine-tune. A decision guide with the trade-offs.
---

## Short answer

- **RAG** when the problem is **knowledge**: facts that change, private documents, answers that need citations, or per-user access control.
- **Fine-tuning** when the problem is **behaviour**: output format, tone, a narrow task, tool-calling style, or getting a smaller model to match a larger one.
- **LoRA** is how you usually fine-tune: it trains small adapter matrices instead of all weights, so it is cheap and adapters are swappable.
- **Full fine-tuning** when you have lots of data, need the highest quality, or are shifting the model a long way (a new language or domain).

They combine. A common production setup is RAG plus a LoRA that teaches the model to use retrieved context and answer in your format.

## How LoRA works

Freeze the weight `W` (d × k). Learn a low-rank update:

```text
W' = W + ΔW,   ΔW = B·A,   B: d × r,   A: r × k,   r ≪ min(d, k)
```

- With `r = 16` on a 4096 × 4096 matrix, you train 131K parameters instead of 16.8M.
- Typical totals are 0.1% to 1% of the model's parameters.
- **QLoRA** keeps the base model in 4-bit and trains LoRA adapters on top, so a 70B model can be fine-tuned on a single large GPU.
- At serving time you can merge `B·A` into `W` (zero overhead) or keep adapters separate and serve many of them on one base model (multi-LoRA serving in vLLM, S-LoRA).

## Comparison

| | RAG | LoRA | Full fine-tune |
|---|---|---|---|
| Adds new facts | Yes, instantly | Poorly | Somewhat, risk of hallucination |
| Changes behaviour or format | Weakly (via prompt) | Yes | Yes |
| Cost to update | Re-index documents | Hours on 1 GPU | Days on many GPUs |
| Citations and access control | Natural | No | No |
| Inference cost | Longer prompts | ~None | None |
| Forgetting risk | None | Low | Higher |

## Decision guide

1. Can prompting plus a few examples do it? Start there.
2. Is the gap about missing or changing information? Use RAG.
3. Is it about consistent behaviour, latency or cost (shorter prompts, smaller model)? Fine-tune with LoRA.
4. Did LoRA plateau and you have a large, clean dataset? Consider full fine-tuning.

## Follow-ups to expect

- *Can fine-tuning teach facts?* A little, but unreliably, and it can raise hallucination on facts near the training data. RAG is the safer tool.
- *How do you pick the LoRA rank?* Start at 8 to 16; raise it if the task is far from the base model. Apply it to attention and MLP projections.
- *What is catastrophic forgetting?* Loss of general skills after fine-tuning; mitigate with mixed general data, LoRA, and lower learning rates.

## Common mistakes

- Fine-tuning to fix a retrieval problem.
- Evaluating a fine-tune only on the training task and missing regressions elsewhere.
