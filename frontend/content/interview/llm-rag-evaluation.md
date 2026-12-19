---
title: "Evaluating LLM and RAG systems: golden sets, the RAG triad and LLM-as-judge"
round: 6
order: 6
category: Evals and LLMOps
summary: Why BLEU-style metrics fail for open-ended answers, how to build a golden set, what faithfulness, answer relevance and context relevance measure, and how to trust a judge model.
---

## Short answer

Open-ended answers have many right phrasings, so string-overlap metrics (BLEU, ROUGE, exact match) say little. Instead: build a **golden set** of real questions with reference answers or rubrics, measure **retrieval** separately from **generation**, use the **RAG triad** (context relevance, faithfulness, answer relevance) to locate failures, and grade at scale with an **LLM-as-judge** that you have calibrated against human labels. Then gate releases on it and keep watching online signals.

## The RAG triad

| Metric | Question | Failure it catches |
|---|---|---|
| Context relevance | Are the retrieved chunks relevant to the question? | Bad retrieval or chunking |
| Faithfulness (groundedness) | Is every claim in the answer supported by the retrieved context? | Hallucination |
| Answer relevance | Does the answer actually address the question? | Evasive or off-topic answers |

Add **answer correctness** against a reference where you have one, and retrieval metrics (recall@k, MRR, nDCG) where you have labelled relevant documents.

Reading the triad: low context relevance means fix retrieval; good context but low faithfulness means fix the prompt or model; both fine but users unhappy means the golden set does not match real use.

## Building a golden set

- Start from real user questions (logs, support tickets), not only synthetic ones.
- Cover slices: easy and hard, each product area, unanswerable questions (the right answer is "I don't know"), adversarial and injection attempts.
- A few hundred well-labelled cases beat thousands of noisy ones. Version the set and add every production failure to it.

## LLM-as-judge

- Give the judge a **rubric** with concrete criteria and a small scale (pass/fail or 1 to 5), and ask for a short reason before the score.
- Prefer **pairwise** comparison (A versus B) for model or prompt changes; it is more reliable than absolute scores. Randomise the order to counter position bias.
- Known biases: favours longer answers, its own model family, and the first option shown.
- **Calibrate**: have humans label a sample, measure agreement (for example Cohen's kappa), and fix the rubric until agreement is acceptable. Re-check whenever the judge model changes.
- Use a strong judge, a fixed version, temperature 0, and a separate judge from the system under test where possible.

## Offline to online

1. Offline: golden set + triad + judge, with confidence intervals (see [evaluating non-deterministic agents](/interview/evaluating-nondeterministic-agents)).
2. Pre-release gates in CI (see [eval gates](/interview/eval-gates-ci-prompt-versioning)).
3. Online: A/B tests, thumbs and edits, escalations, hallucination reports, cost and latency.

## Common mistakes

- Only measuring the final answer, so you cannot tell retrieval failures from generation failures.
- Trusting a judge you never compared with humans.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML fundamentals: generative model evaluation](https://github.com/alirezadir/AIMLInterviews/blob/main/src/ml-fundamental.md) (AIMLInterviews)
