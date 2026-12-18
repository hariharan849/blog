---
title: Eval gates in CI, prompt versioning and rollbacks
round: 3
order: 11
category: Evals and LLMOps
summary: Treat prompts, models and tools as one versioned config, gate changes with noise-aware evals in CI, release with canaries, and roll back by flipping a pointer.
---

## Short answer

Treat everything that shapes model behaviour (prompt text, model ID and snapshot, sampling parameters, tool schemas, retrieval settings) as a single **versioned, immutable config**. Every change runs an eval suite in CI that **gates** the merge on quality, safety, cost and latency thresholds, with tolerance for noise. Release with shadow or canary traffic and online metrics. Rolling back is flipping the active version pointer back to the previous config, which takes seconds and needs no deploy.

## Versioning

- Prompts live in the repo (reviewed like code) or in a prompt registry with **immutable** versions; never edit a version in place.
- A version bundles: template, model snapshot (pinned, not a moving alias), temperature and other params, tool definitions, retrieval config.
- Every request logs the version it used, so any output can be traced back.

## CI eval gates

| Stage | Suite | Runs |
|---|---|---|
| Every PR | Smoke set: deterministic checks (schema, required fields, refusal cases) plus ~50 to 200 judged cases | Minutes |
| Before merge to main | Full regression set across slices, safety and injection tests | Tens of minutes |
| Nightly | Large set, multiple runs per task, cost and latency benchmarks | Hours |

Gate rules:
- **No regression beyond noise**: compare against the current production version, paired, with confidence intervals.
- **Per-slice floors**: a 2-point overall gain must not hide a 10-point drop on a critical slice (for example a language or customer tier).
- **Zero tolerance** checks: safety and policy violations, schema validity.
- **Budgets**: cost per task and p95 latency within limits.
- Report results as a PR comment with the diff on failing cases.

## Release

1. **Shadow**: run the new version on live traffic without showing users; compare offline.
2. **Canary**: a few percent of traffic behind a feature flag; watch online metrics (thumbs, task completion, escalations, errors, cost).
3. Ramp up gradually; automatic rollback if guardrail metrics breach.

## Rollback

- Point the flag back to the previous version. Because versions are immutable and the model is pinned, the previous behaviour returns exactly.
- Keep the previous model snapshot available until the new one has proven itself, since providers deprecate old snapshots.
- After any incident, add the failing cases to the regression set.

## Common mistakes

- Using a model alias like "latest", so behaviour changes without any commit.
- Gates so strict and noisy that teams learn to override them.
