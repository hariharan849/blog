---
title: "Post-training: SFT vs RLHF vs DPO vs GRPO vs RLVR"
round: 6
order: 2
category: Post-training and alignment
summary: What data and extra models each method needs, what each is good for, and how modern stacks layer them from instruction tuning to reasoning RL.
---

## Short answer

Pick the method by the **data you have** and the **behaviour you want**, and expect to layer them:

1. **SFT** on curated prompt and response demonstrations, always first, to teach format and instruction following.
2. **Preference optimisation**, usually **DPO**, on chosen versus rejected pairs, to align style, helpfulness and safety without an RL loop.
3. **RL with verifiable rewards (RLVR)**, often with **GRPO**, for maths, code and tool use where correctness can be checked automatically. This is what trains reasoning models.

Classic **RLHF with PPO** still works but needs a reward model, a critic and a reference model, so it is the most expensive and has largely been replaced by the simpler methods.

## Comparison

| Method | Data | Extra models | Cost | Use when |
|---|---|---|---|---|
| SFT | Prompt → response demos | None | Low | Teaching format and tasks |
| RLHF (PPO) | Human preference labels | Reward model, critic, reference | High | Classic pipeline, maximum control |
| DPO | Preference pairs | Reference model | Medium | Default offline alignment |
| SimPO / ORPO | Preference pairs | None | Low to medium | Reference-free, so less memory than DPO |
| KTO | Single answers marked good or bad | Reference model | Medium | You have thumbs up/down, not pairs |
| GRPO | Prompts plus a reward function | No critic | Medium | RL on reasoning tasks |
| RLVR | Tasks with checkable answers | A verifier (tests, answer check) | Medium | Code, maths, structured output |

## DPO in one line

```text
loss = −log σ( β · [ (log π(y_w|x) − log π_ref(y_w|x)) − (log π(y_l|x) − log π_ref(y_l|x)) ] )
```

It raises the likelihood of the chosen answer relative to the reference model and lowers the rejected one. `β` controls how far the policy may move from the reference. It trains like SFT: no sampling, no reward model.

## GRPO in brief

- For each prompt, sample a **group** of answers and score each with the reward.
- Advantage of each answer = (its reward − group mean) / group standard deviation.
- Update with a PPO-style clipped objective plus a KL penalty to the reference.
- No value network, so far less memory than PPO. DeepSeek used it for its reasoning models.

## Risks to mention

- **Reward hacking**: the policy exploits flaws in the reward model or verifier (for example, tests that can be gamed).
- **Over-optimisation**: preference tuning too far makes answers verbose or sycophantic; watch length and use the KL or β constraint.
- **Data quality** dominates: a few thousand excellent SFT examples beat many noisy ones.
- Evaluate every stage on held-out tasks, safety sets and general capability to catch regressions.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals: post-training algorithms](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
