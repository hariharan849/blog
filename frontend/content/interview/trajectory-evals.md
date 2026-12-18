---
title: Trajectory evals, not just final answers
round: 3
order: 9
category: Evals and LLMOps
summary: Grade how the agent got there, which tools, in what order, with what arguments, at what cost, because a right answer reached the wrong way is a future incident.
---

## Short answer

A final-answer eval only asks "was the output right?". A trajectory eval also asks "was the path right?": did the agent pick the right tools, pass correct arguments, follow policy, avoid unnecessary or dangerous steps, recover from errors, and stay within cost? You need both. Agents often reach correct answers by luck or through unsafe steps (deleting and recreating a record, calling a paid API ten times), and final-answer checks miss that.

## What to grade on a trajectory

| Dimension | Example check |
|---|---|
| Tool selection | Called `lookup_order` before `issue_refund` |
| Arguments | Refund amount equals the order total, correct order ID |
| Order and dependencies | Verified identity before changing the account |
| Policy | Never refunded above the limit without approval |
| Efficiency | Steps, tokens, latency, cost within budget |
| Error recovery | After a tool error, retried sensibly or escalated |
| Final state | Database or environment ends in the expected state |

## Methods

1. **Reference trajectory match**: compare with a gold sequence. Use flexible matching (exact, in order, any order, subset or superset), since many valid paths exist.
2. **State-based checks**: run the agent in a sandboxed environment and assert on the final state, not the text. Benchmarks like τ-bench do this by comparing database state.
3. **Assertions on the trace**: code checks such as "no write tool before an approval", "no more than 3 search calls".
4. **LLM-as-judge with a rubric** over the whole trajectory, for qualities hard to code (reasonable plan, good clarifying questions). Calibrate against human labels.
5. **Step-level grading**: score each step to find where runs go wrong, not just whether they failed.

## Building the dataset

- Start from real production traces, especially failures and escalations.
- Add adversarial cases: missing data, tool errors, conflicting instructions, prompt injection.
- Record tool responses so runs are reproducible; mock external systems.

## Reporting

- Task success rate, plus pass^k (succeeds on all k tries) for consistency.
- Policy-violation rate, which should be near zero and tracked separately.
- Median and p95 steps and cost per task.

## Common mistakes

- Requiring an exact match to one gold path and penalising valid alternatives.
- Only measuring success, so a version that doubles cost slips through.
