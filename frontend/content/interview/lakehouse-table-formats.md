---
title: "Lakehouse table formats: what Iceberg and Delta actually add"
round: 7
order: 2
category: Storage and table formats
summary: Files in object storage are not a table. How a metadata layer adds atomic commits, time travel, row-level deletes and safe schema changes, and what you must maintain.
---

## Short answer

A folder of Parquet files has no transactions: a reader can see half a write, and nobody knows which files belong to the table. A **table format** such as Apache Iceberg or Delta Lake adds a metadata layer that lists exactly which files make up each version. A commit publishes a new version atomically, so readers always see one consistent snapshot. That gives you concurrent writers, time travel, row-level deletes and schema changes on cheap object storage. The price is maintenance: small files, old snapshots and delete files must be cleaned up.

## How a commit works

```text
Iceberg:  catalog → current metadata file → snapshot → manifests → data files
Delta:    _delta_log/ numbered entries (add file, remove file) → data files
```

1. The writer adds new data files. Nobody can see them yet.
2. It prepares the next version of the metadata, based on the version it read.
3. It commits. In Iceberg this is an atomic swap of the table's metadata pointer. In Delta it is adding the next numbered log entry.
4. If someone else committed first, the writer checks for a conflict and retries on the new version.

This is **optimistic concurrency**. It works well when writers touch different files, and badly when many small jobs update the same ones.

## Row-level deletes

| Approach | Write cost | Read cost | Good for |
|---|---|---|---|
| Copy-on-write: rewrite the affected files | High | Low | Rare updates, many reads |
| Merge-on-read: record deleted rows separately | Low | Higher until compaction | Frequent updates, CDC |

Iceberg version 3 and Delta both support **deletion vectors**, which are compact bitmaps that mark deleted rows of one data file.

## Partitioning

With folder-style partitions, users must filter on the partition column or they scan everything. Iceberg has **hidden partitioning**: you declare `day(event_time)` once, a filter on `event_time` is enough, and you can change the scheme later without rewriting old data.

## Maintenance you can't skip

- **Compaction**: merge small files. Streaming jobs create thousands.
- **Snapshot expiry**: old versions keep old files alive, so storage grows until you expire them.
- **Orphan cleanup**: failed writes leave files that no version references.

Privacy deletes need all of this. A deleted row still exists in older snapshots and in files with deletion marks until compaction and expiry have run.

## Why AI teams care

- **Reproducible training**: store the snapshot ID with the model, and you can rebuild the exact dataset.
- **Incremental work**: read what changed between two snapshots and re-embed only that.
- **Safe fixes**: roll back a bad load by pointing to the previous version.

## Iceberg or Delta?

Both solve the core problem. Decide by the engines and catalog you already use, how well each engine **writes** the format (reading is easier), and who runs maintenance. Check support for the exact format version: a table that uses newer features can be unreadable to an older engine.

## Common mistakes

- Committing every few seconds and never compacting.
- Relying on time travel as a backup. It lives in the same bucket and expires.
- Partitioning by a high-cardinality column such as user ID.

## Credits and further reading

- [Apache Iceberg table specification](https://iceberg.apache.org/spec/)
- [Delta transaction log protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)
- Related: [Change data capture and idempotent backfills](/interview/cdc-idempotent-backfills), [Incremental embedding pipelines](/interview/incremental-embedding-pipeline)
