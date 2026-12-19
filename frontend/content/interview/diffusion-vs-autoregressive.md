---
title: "Diffusion vs autoregressive generation, classifier-free guidance and flow matching"
round: 6
order: 4
category: Multimodal and generative models
summary: Two ways to generate. Which fits images, video, audio and text, how guidance trades diversity for prompt adherence, and why flow matching is replacing classic diffusion.
---

## Short answer

- **Autoregressive** models generate one token at a time, each conditioned on the previous ones. Natural for text and code, exact likelihoods, but generation is sequential.
- **Diffusion** models start from noise and **denoise** the whole sample over many steps, guided by a learned network. Dominant for images, video and audio because every step refines all pixels in parallel and quality is excellent.
- **Classifier-free guidance (CFG)** pushes the output towards the prompt by extrapolating from an unconditional prediction to a conditional one.
- **Flow matching / rectified flow** learns a velocity field along straight paths from noise to data. Training is simpler and sampling needs fewer steps; many recent image and video models use it.

## Diffusion in brief

```text
forward:  x_t = √ᾱ_t · x_0 + √(1 − ᾱ_t) · ε        (add noise over T steps)
training: predict ε from (x_t, t, condition)        (simple MSE loss)
sampling: start from pure noise, denoise step by step (DDPM, DDIM, DPM-Solver)
```

- **Latent diffusion** (Stable Diffusion): run diffusion in the compressed latent space of an autoencoder, which makes it far cheaper.
- Backbones moved from U-Nets to **diffusion transformers (DiT)**, which scale better.

## Classifier-free guidance

Train the same network with the condition sometimes dropped. At sampling time:

```text
ε̂ = ε_uncond + w · (ε_cond − ε_uncond)        # w ≈ 3–8 is common for images
```

Higher `w` follows the prompt more closely, at the cost of diversity and, at extremes, over-saturated images. It doubles the compute per step (two predictions), unless guidance is distilled into the model.

## Flow matching

```text
x_t = (1 − t) · x_0 + t · x_1        # x_0 noise, x_1 data, straight line
train v_θ(x_t, t) to predict x_1 − x_0
sample by integrating the ODE dx/dt = v_θ from t = 0 to 1
```

Straighter paths need fewer integration steps; "rectified flow" re-straightens paths further.

## When to use which

| Output | Usual choice |
|---|---|
| Text, code | Autoregressive (diffusion LMs are an active research area) |
| Images, video | Diffusion or flow matching, often a transformer backbone |
| Speech and audio | Both: autoregressive codec-token models and diffusion/flow decoders |
| Robot actions | Flow-matching action heads are common (see the VLA question) |

## Speeding up diffusion

Fewer-step samplers, distillation (consistency models, few-step students), caching transformer features across steps, and lower precision.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals: multimodal and generative AI](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
