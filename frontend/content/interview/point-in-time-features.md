---
title: Point-in-time correct features and training-serving skew
round: 7
order: 6
category: Data for AI systems
summary: Why a model can look excellent offline and fail in production, how an as-of join prevents leakage, and what a feature store does and does not solve.
---

## Short answer

When you build training data, each row may only use what was **known at the moment of the prediction**. Joining today's feature values to last month's events leaks the future, so offline results look great and production does not. The fix is a **point-in-time (as-of) join**: for each event, take the latest feature value that was available at that time. The related problem is **training-serving skew**, where the same feature is computed differently offline and online. Share one definition, or log the values used at serving time and train on those.

## The leak

```text
Jan 10  loan application (we must decide now)
Jan 25  customer misses a payment  → missed_payments goes from 0 to 1

Join with today's table:  missed_payments = 1   ← leaked from the future
Point-in-time join:       missed_payments = 0   ← what we knew on Jan 10
```

## The join

```sql
SELECT e.event_id, e.label, f.missed_payments
FROM events e
LEFT JOIN LATERAL (
  SELECT missed_payments
  FROM customer_features f
  WHERE f.customer_id = e.customer_id
    AND f.available_at <= e.event_time                       -- no future values
    AND f.available_at > e.event_time - INTERVAL '30 days'   -- not too stale
  ORDER BY f.available_at DESC
  LIMIT 1
) f ON TRUE;
```

## Two clocks

- **Event time**: when something happened.
- **Available time**: when your system could first use it.

A daily job that finishes at 6 AM on January 11 produces a value *about* January 10 that nobody had on January 10. Join on event time alone and you still leak, usually by hours. Backfills are worse: a corrected value written today would look as if it had always been known. Keep both timestamps, and never overwrite history.

Check what your tool does by default. Feast, for example, joins on the event timestamp and uses the created timestamp only to break ties, unless you turn on filtering by created time.

## Training-serving skew

| Cause | Fix |
|---|---|
| Two implementations (SQL offline, Python online) | One definition used by both |
| Online value is older than offline assumed | Measure freshness; train with the same delay |
| Different handling of missing values | Same defaults, tested |
| Definition changed after training | Version features; pin versions to the model |

**Log and train** is the most reliable approach: save the exact feature values used for each prediction and train on them later. Its limit is that a new feature has no history, so you need the as-of join to start.

## Do you need a feature store?

It gives you an offline store for training, a fast online store for serving, shared definitions and as-of joins. It is worth running when several models share features and need low-latency lookups. For one batch model, a history table and the SQL above are enough.

## The same idea in LLM systems

Evaluating a RAG system on last month's questions with today's index is a leak too: the index may now contain the resolved ticket. Snapshot the index, or filter documents by the date they became available.

## How to detect leakage

- One feature has suspiciously high importance.
- Offline results are far better than the first weeks online.
- Recompute features for a sample of past predictions and compare them with the logged values.

## Common mistakes

- A random train/test split on time-ordered data. Split by time.
- Computing averages or scaling over the full dataset before splitting.
- Keeping only the current value of a feature, so history can't be rebuilt.

## Credits and further reading

- [Point-in-time joins](https://docs.feast.dev/getting-started/concepts/point-in-time-joins) (Feast documentation)
- Related: [Recommendation system funnel](/interview/recsys-multi-stage-funnel), [Two-tower retrieval](/interview/two-tower-retrieval)
