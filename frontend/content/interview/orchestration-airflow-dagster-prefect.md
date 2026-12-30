---
title: "Orchestration: Airflow, Dagster and Prefect"
round: 7
order: 4
category: Ingestion and pipelines
summary: What an orchestrator should own, how the task, asset and flow models differ, and how to choose without starting a tool war.
---

## Short answer

An orchestrator decides **what runs, when, in which order, and what happens when it fails**. It should not do the heavy work itself. Airflow is built around graphs of **tasks** and has the largest ecosystem. Dagster is built around the **data assets** you want to exist, so lineage and partition backfills come naturally. Prefect is built around ordinary **Python functions** and suits workflows whose shape is only known at run time. Choose by the shape of your work and what your team can operate, then keep business logic out of the orchestrator so you can change your mind.

## The three models

| | Airflow | Dagster | Prefect |
|---|---|---|---|
| You describe | Tasks and their order | Assets and what they depend on | Python flows and tasks |
| Natural question | "Did the job run?" | "Is this table up to date?" | "What did this run do?" |
| Backfill | Rerun past intervals from the UI or API | Select missing or failed partitions of an asset | Call the flow with past parameters |
| Strong at | Integrations, scheduled batch, hiring | Lineage, partitions, data quality, dbt | Dynamic and event-driven work, light setup |
| Watch for | More components to run | Learning the asset model | Table lineage needs extra declarations |

The gap is closing: Airflow 3 has assets, and Airflow 3.2 added partitions for them. In July 2026 Prefect announced that it is acquiring Dagster, so check the current roadmap before committing to either.

## What good orchestration code looks like

```python
# Pure function: easy to test, and works under any orchestrator.
def build_daily_orders(day: str, read, write_partition) -> int:
    rows = [r for r in read("orders_raw", day) if r["status"] != "test"]
    write_partition("orders_clean", day, rows)   # replaces the partition, so reruns are safe
    return len(rows)
```

The orchestrator file is a thin wrapper that supplies `day`, retries and alerts.

## Design rules

- **Pass references, not data**, between tasks: a path or a table name, not a large dataframe.
- **Retry by cause**: retry a timeout with backoff, but fail at once on bad data.
- **Set timeouts and concurrency limits**, above all for paid LLM and embedding calls.
- **Trigger on data being ready** rather than guessing "the upstream job should finish by 3 AM".
- **Alert on missing runs too.** A job that never started raises no error.

## Is it the right tool for agents?

A nightly evaluation or embedding refresh fits an orchestrator well. A long-running agent that waits days for a person, or must resume in the middle of a step, fits a **durable execution** engine such as Temporal better. See [state, checkpoints and human approval](/interview/state-checkpoints-hitl).

## Follow-ups to expect

- *Why not cron?* Cron is fine for one job. You need more once you have dependencies, retries, backfills and a history of runs.
- *How would you migrate?* Move one pipeline, run both in parallel, compare the outputs, then switch. This is easy only if the logic is outside the orchestrator.

## Common mistakes

- Running heavy transformations inside the scheduler's workers.
- Using the current time inside a task, which breaks reruns.
- Choosing by feature list instead of asking who will be on call for it.

## Credits and further reading

- [Orchestration in 2026](https://iceberglakehouse.com/posts/orchestration-in-2026/) (one author's comparison of current versions)
- [Prefect acquires Dagster](https://thenewstack.io/prefect-acquires-dagster-orchestrator/) (The New Stack)
- Project: [Production-Grade RAG for Nuke](/projects/production-grade-rag-for-nuke), where the same ingestion is built with Airflow, Prefect and Dagster
