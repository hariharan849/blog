---
title: "ML coding: stable softmax, cross-entropy and scaled dot-product attention in NumPy"
round: 6
order: 10
category: ML coding
summary: Three small functions that come up again and again in ML coding rounds, with the shapes, the numerical-stability trick and the masking edge cases interviewers look for.
---

## Short answer

Subtract the row maximum before exponentiating (softmax is unchanged, overflow is gone), compute cross-entropy from **log-softmax** rather than `log(softmax)`, and build attention as `softmax(QKᵀ/√d + mask) V` with the mask applied as `−inf` before the softmax. State shapes first, then code, then test a normal case and an edge case.

## Code

```python
import numpy as np

def log_softmax(z, axis=-1):
    z = z - z.max(axis=axis, keepdims=True)          # largest logit becomes 0: no overflow
    return z - np.log(np.exp(z).sum(axis=axis, keepdims=True))

def softmax(z, axis=-1):
    return np.exp(log_softmax(z, axis))

def cross_entropy(logits, labels):
    """logits: (N, C), labels: (N,) ints in [0, C). Mean negative log-likelihood."""
    lp = log_softmax(logits)
    return -lp[np.arange(len(labels)), labels].mean()

def attention(q, k, v, causal=False):
    """q: (..., Tq, d), k: (..., Tk, d), v: (..., Tk, dv) -> (..., Tq, dv)."""
    d = q.shape[-1]
    scores = q @ np.swapaxes(k, -1, -2) / np.sqrt(d)  # (..., Tq, Tk)
    if causal:
        Tq, Tk = scores.shape[-2:]
        # query i may see keys up to position i + (Tk - Tq) (handles a KV cache prefix)
        mask = np.triu(np.ones((Tq, Tk), dtype=bool), k=Tk - Tq + 1)
        scores = np.where(mask, -np.inf, scores)
    weights = softmax(scores)
    return weights @ v, weights
```

## Tests worth writing

```python
logits = np.array([[1000.0, 1001.0, 1002.0]])
assert np.isfinite(cross_entropy(logits, np.array([2])))      # naive exp() overflows here

q = np.random.randn(2, 4, 8)
out, w = attention(q, q, q, causal=True)
assert out.shape == (2, 4, 8)
assert np.allclose(w.sum(-1), 1.0)
assert np.allclose(w[:, 0, 1:], 0.0)                          # first token sees only itself
```

## Points to say out loud

- **Why √d**: keeps score variance near 1 so softmax does not saturate.
- **Complexity**: `O(Tq · Tk · d)` time and `O(Tq · Tk)` memory for the score matrix, which is why FlashAttention exists.
- **Padding masks**: combine with the causal mask; a row that is fully masked gives NaN, so guard it (for example, give padded query rows zero output).
- **Multi-head**: reshape `(B, T, H·d)` to `(B, H, T, d)`, run the same function, reshape back.
- **Gradient of softmax + cross-entropy** with respect to logits is simply `softmax − one_hot`, which is why frameworks fuse them.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML coding problems](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLC/ml-coding.md) (AIMLInterviews)
- Related: [Self-attention and why it scales quadratically](/interview/self-attention-quadratic)
