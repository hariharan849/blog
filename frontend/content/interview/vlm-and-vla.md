---
title: "Vision-language models and vision-language-action models"
round: 6
order: 5
category: Multimodal and generative models
summary: How a VLM connects an image encoder to an LLM, how training is staged, and how VLAs extend that to robot actions with action tokens or flow-matching heads.
---

## Short answer

A **VLM** (vision-language model) turns an image into a sequence of embeddings with a **vision encoder** (usually a ViT trained with CLIP or SigLIP), maps them into the LLM's embedding space with a small **projector**, and lets the LLM read them like tokens. A **VLA** (vision-language-action model) does the same with camera images and an instruction, but outputs **robot actions**, either as discrete action tokens or through a continuous action head.

## VLM architecture

```text
image ─> vision encoder (ViT, CLIP/SigLIP) ─> patch embeddings
      ─> projector (MLP or cross-attention resampler) ─> "visual tokens"
text  ─> tokenizer ─────────────────────────────────────> text tokens
                         LLM reads [visual tokens + text tokens] ─> answer
```

Examples: LLaVA (CLIP encoder + MLP projector + LLM), PaliGemma (SigLIP + Gemma).

Design choices:
- **Resolution**: more patches mean better OCR and detail but many more tokens. Tiling high-resolution images into crops is common.
- **Projector**: a simple MLP keeps all patches; a resampler (Q-Former, Perceiver) compresses them to a fixed number of tokens.
- **Training stages**: (1) align the projector on image-caption pairs with the encoder and LLM frozen; (2) instruction-tune on visual question answering and conversations, often unfreezing the LLM; (3) optional preference tuning to reduce hallucination.

## Common VLM failure modes

- Describing objects that are not in the image (visual hallucination).
- Weak counting, small text and spatial relations at low resolution.
- Over-reliance on the language prior instead of the pixels.

## VLAs

| Approach | How actions come out | Examples |
|---|---|---|
| Discrete action tokens | Continuous actions are binned into tokens the LLM generates | RT-2, OpenVLA |
| Continuous action head | A flow-matching or diffusion "action expert" produces smooth action chunks | π0 |

- Trained on robot demonstration data, often co-trained with web vision-language data so the model keeps its general knowledge.
- **Action chunking** (predicting several future actions at once) helps smoothness and control frequency.
- Hard parts: latency on the robot, safety, and the small amount of robot data compared with web data.

## Follow-ups to expect

- *Why CLIP or SigLIP encoders?* They are already aligned with text, so the projector has less to learn.
- *How do you evaluate a VLM?* Task benchmarks (VQA, document and chart understanding, OCR) plus hallucination-specific tests and human review on your own images.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals: VLMs and VLAs](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
