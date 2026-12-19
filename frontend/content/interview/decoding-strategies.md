---
title: "Decoding: greedy, beam, temperature, top-k, top-p and constrained generation"
round: 6
order: 3
category: Decoding and generation
summary: How a model turns logits into text, what each sampling knob does to quality and diversity, and how to force valid JSON.
---

## Short answer

At each step the model outputs logits over the vocabulary; decoding picks the next token.
- **Greedy** takes the most likely token: deterministic, but repetitive on open-ended text.
- **Beam search** keeps the `b` best partial sequences: good for translation and short exact outputs, bland for chat.
- **Sampling** draws from the distribution, shaped by **temperature** (sharper or flatter), **top-k** (only the k most likely tokens) and **top-p / nucleus** (the smallest set of tokens whose probability adds up to p).
- **Constrained decoding** masks tokens that would break a grammar or JSON schema, so structured output is always valid.

## The knobs

| Knob | Effect | Typical |
|---|---|---|
| Temperature `T` | Divide logits by `T`. Below 1 sharpens, above 1 flattens; 0 means greedy | 0 to 0.3 for extraction and code, 0.7 to 1 for writing |
| Top-k | Drop everything outside the k most likely tokens | 40 to 100, or off |
| Top-p | Keep the smallest set with cumulative probability ≥ p; adapts to how confident the model is | 0.9 to 0.95 |
| Repetition / frequency penalty | Lower the logits of tokens already used | Small values |

Top-p usually beats top-k because a fixed k is too many when the model is confident and too few when it is not.

## Implementation (NumPy)

```python
import numpy as np

def log_softmax(z):
    z = z - z.max()
    return z - np.log(np.exp(z).sum())

def sample_next(logits, temperature=1.0, top_k=0, top_p=1.0, rng=np.random.default_rng()):
    if temperature == 0:
        return int(np.argmax(logits))                  # greedy
    z = logits / temperature
    if top_k > 0:
        kth = np.sort(z)[-top_k]
        z = np.where(z < kth, -np.inf, z)
    p = np.exp(log_softmax(z))
    if top_p < 1.0:
        order = np.argsort(-p)
        cum = np.cumsum(p[order])
        keep = cum - p[order] < top_p                   # keep until the mass reaches top_p
        mask = np.zeros_like(p, dtype=bool)
        mask[order[keep]] = True
        p = np.where(mask, p, 0.0)
        p /= p.sum()
    return int(rng.choice(len(p), p=p))
```

Edge cases interviewers check: temperature 0, ties at the k-th logit, always keeping at least one token, and renormalising after filtering.

## Constrained and structured decoding

- Compile a JSON schema or grammar into a state machine; at each step mask tokens that cannot lead to a valid output.
- Guarantees parseable output; can slightly change what the model would have said, so keep schemas simple.
- Many serving stacks (vLLM, SGLang, provider "structured outputs") support this natively.

## Test-time compute

Reasoning models spend more tokens thinking before answering. Related techniques: **self-consistency** (sample several chains and take the majority answer) and **best-of-n** with a verifier or reward model.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML coding: temperature, top-k and top-p sampling](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLC/ml-coding.md) (AIMLInterviews)
