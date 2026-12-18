---
title: Mixture of Experts routing
round: 1
order: 5
category: Transformer internals
summary: A router sends each token to its top-k experts, so a model can have huge total parameters but small active compute. Load balancing and serving are where it gets hard.
---

## Short answer

In an MoE layer the single feed-forward block is replaced by `E` expert FFNs and a small **router**. For each token the router scores all experts and sends the token to the top `k` (often 1, 2 or 8). The outputs are combined, weighted by the router's gate values. You get the knowledge capacity of a large model with the per-token compute of a much smaller one.

Examples: Mixtral 8x7B has 8 experts, top-2, about 47B total and 13B active parameters. DeepSeek-V3 has 256 routed experts plus 1 shared expert, top-8, about 671B total and 37B active.

## Routing

```text
logits = x · W_router            # one score per expert
gates  = softmax(logits)
top_k  = argtopk(gates, k)
y = Σ_{i ∈ top_k} gates_i · Expert_i(x)   # often renormalised over top_k
```

## The hard part: load balance

Left alone, the router collapses onto a few favourite experts. Those experts get all the gradient and the rest never learn. Fixes:

- **Auxiliary load-balancing loss** (Switch Transformer): penalise uneven token fractions per expert.
- **Capacity factor**: each expert accepts at most `capacity × tokens/E` tokens per batch; overflow tokens are dropped (passed through the residual) or rerouted.
- **Router z-loss**: keeps router logits small for numerical stability.
- **Auxiliary-loss-free balancing** (DeepSeek-V3): add a per-expert bias to routing scores, nudged up or down based on recent load, so balance does not fight the main loss.
- **Shared experts and fine-grained experts**: one always-on expert learns common knowledge; many small experts specialise more cleanly.

## Serving trade-offs

- **Memory**: all experts must be resident, so a 671B MoE needs 671B parameters in memory even though only 37B run per token.
- **Expert parallelism**: experts live on different GPUs; tokens travel with all-to-all communication, which needs fast interconnects.
- **Small batches**: at batch 1 you load a few experts per token; at large batches nearly every expert is hit each step, so decode is bandwidth-heavy.
- **Uneven load at inference** causes stragglers: the busiest GPU sets the step time.

## Follow-ups to expect

- *Do experts specialise by topic?* Mostly not in a human-readable way; they tend to specialise by token type and syntax.
- *MoE versus a dense model of the same active size?* MoE is usually better quality for the same FLOPs, worse for the same memory.
- *How do you fine-tune an MoE?* Carefully: routers can destabilise; many teams freeze the router or use LoRA on experts.

## Common mistakes

- Saying an MoE is cheap to serve. It is cheap in FLOPs, expensive in memory and communication.
- Forgetting that top-k routing is per token and per layer, not per request.
