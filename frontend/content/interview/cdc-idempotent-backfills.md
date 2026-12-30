---
title: Change data capture and idempotent backfills
round: 7
order: 1
category: Ingestion and pipelines
summary: How changes leave a production database without hurting it, why every consumer must tolerate duplicates, and how to rerun last month without double counting.
---

## Short answer

Change data capture (CDC) reads the database's own transaction log and publishes each insert, update and delete as an event. Delivery is normally **at least once**, so duplicates and replays will happen. Make the write **idempotent**: upsert by primary key, and only apply an event if its log position is newer than the one already stored. Backfills use the same rule, one partition at a time, so running a day twice gives the same table as running it once.

## Three ways to get changes out

| Method | Sees deletes | Load on the source | Main weakness |
|---|---|---|---|
| Full dump | By comparing dumps | High | Slow, and misses changes between dumps |
| Query by `updated_at` | No, unless soft-deleted | Medium | Misses rows whose timestamp was not updated |
| Log-based CDC (for example Debezium) | Yes | Low | More to operate: log retention, slots, schema changes |

## Applying events safely

```sql
-- One row per key; `lsn` is the source log position of the change.
INSERT INTO orders AS t (id, status, lsn, deleted)
VALUES (:id, :status, :lsn, :deleted)
ON CONFLICT (id) DO UPDATE
SET status = excluded.status, lsn = excluded.lsn, deleted = excluded.deleted
WHERE excluded.lsn > t.lsn;
```

- A **duplicate** has the same `lsn`, so it changes nothing.
- An **old event that arrives late** has a lower `lsn`, so it cannot overwrite newer data.
- A **delete** is kept as a marked row. If you remove the row at once, a late update can bring it back.
- Partition the topic by primary key, so changes to one row stay in order.

## Starting from an existing table

A new consumer needs the current rows as well as future changes. Take a snapshot, note the log position, then stream from that position. Snapshot rows and streamed changes can overlap, and the `lsn` check above settles which one wins.

## Backfills

1. **Make the job a function of its partition.** `run(day)` reads only that day's input and never calls `now()`.
2. **Replace, don't append.** Overwrite the whole partition in one transaction, or merge by key.
3. **Version the logic.** Record which code version produced each partition.
4. **Limit concurrency**, so a year of backfill does not starve today's run.
5. **Write beside, compare, then swap** when the logic changed and people depend on the table.

```text
append:   rerun day 5 → its rows are counted twice
replace:  rerun day 5 → same result as before
```

## Failure to know about: the log that fills the disk

On Postgres, a replication slot keeps log files until the consumer confirms them. If the connector is down, the log grows on the **production** database. Setting `max_slot_wal_keep_size` caps that, but past the cap the slot can no longer resume and you need a new snapshot. Alert on both retained log size and connector status.

## Follow-ups to expect

- *Can you get exactly-once?* Not across arbitrary systems. At-least-once delivery plus an idempotent write gives **effectively once** results, which is what matters.
- *How do you handle a changed column?* Additive changes flow through. For renames and type changes, publish both forms until consumers have moved.
- *What about personal data in the log?* Mask or drop columns at the connector, before the data reaches the broker.

## Common mistakes

- Using the arrival time to decide which change is newer.
- Incrementing a counter per event, so a replay inflates it.
- Testing the happy path only. Kill the consumer halfway through a batch and check the totals.

## Credits and further reading

- [Can Debezium lose events?](https://morling.dev/blog/can-debezium-lose-events) by Gunnar Morling
- Related: [Data contracts and quality checks](/interview/data-contracts-quality), [Orchestration: Airflow, Dagster and Prefect](/interview/orchestration-airflow-dagster-prefect)
