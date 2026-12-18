---
title: Evaluating non-deterministic agents with statistical confidence
round: 3
order: 10
category: Evals and LLMOps
summary: Run tasks several times, report confidence intervals, compare versions with paired tests, and size the eval set so a real difference is detectable.
---

## Short answer

One run per task tells you little, because agents give different results each run. Run each task several times, report the success rate **with a confidence interval**, and compare two versions on the **same tasks** with a paired test. Make the eval set large enough to detect the size of change you care about. Otherwise "71% versus 68%" is noise that looks like progress.

## Sources of variance

- Sampling temperature and model nondeterminism, even at temperature 0 in batched serving.
- Tools and environments (live web, timing, rate limits).
- LLM judges, which are themselves noisy.

Reduce what you can: mock tools, fix seeds where supported, pin model snapshots. Measure the rest.

## Confidence intervals

For a success rate `p` over `n` independent tasks:

```text
standard error ≈ √(p(1 − p) / n)
p = 0.80, n = 100  →  SE = 0.04  →  95% CI ≈ ±7.8 points
p = 0.80, n = 400  →  SE = 0.02  →  95% CI ≈ ±3.9 points
```

- Use a **Wilson interval** for small `n` or rates near 0 or 100%.
- If you run each task several times, the runs are not independent. Average per task first, or use **clustered standard errors** by task, or bootstrap by resampling tasks.

## Comparing two versions

- Run both on the same tasks: **paired** comparison removes the variation between easy and hard tasks.
- Per-task differences, then a paired t-test or a **paired bootstrap** CI on the mean difference.
- For pass/fail per task, **McNemar's test** looks only at tasks where the versions disagree.

## How many tasks

To detect a difference `δ` with about 80% power at 95% confidence, roughly:

```text
n ≈ 16 × p(1 − p) / δ²          # unpaired rule of thumb
p = 0.8, δ = 0.05  →  n ≈ 1,000 tasks
```

Pairing and multiple runs per task reduce this. If you only have 100 tasks, only trust differences of about 10 points or more.

## Metrics for consistency

- **pass@k**: at least one of `k` attempts succeeds. Fine for tasks with a verifier (code with tests).
- **pass^k**: all `k` attempts succeed. Better for agents users rely on; it drops fast when reliability is mediocre.

## Common mistakes

- Declaring a winner from one run per task.
- Treating repeated runs of the same task as independent samples.
- Testing many variants and reporting the best without correcting for multiple comparisons.
