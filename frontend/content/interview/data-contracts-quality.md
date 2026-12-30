---
title: Data contracts and quality checks that stop bad data
round: 7
order: 3
category: Quality and governance
summary: What belongs in a contract between a producer and its consumers, where to enforce it, and which checks should block a pipeline rather than just warn.
---

## Short answer

A data contract is an agreement, stored as code, between the team that produces a dataset and the teams that use it. It covers **schema, meaning, freshness, quality and ownership**. It only helps if something enforces it: check breaking changes in the producer's CI, validate records where data enters, and test tables before they are published. Block on errors that would make downstream answers wrong, and only warn about the rest.

## What a contract contains

```yaml
dataset: orders
owner: payments-team
schema:
  - {name: order_id, type: string, required: true, unique: true}
  - {name: amount, type: decimal, required: true, description: "Gross, in the order currency"}
  - {name: currency, type: string, required: true, allowed: [INR, USD, EUR]}
freshness: {max_delay_minutes: 60}
changes: {breaking_notice_days: 30}
```

This is a simplified example. The Open Data Contract Standard defines a full format. The **description** matters as much as the type: "amount" with and without tax has the same schema and different meaning.

## Where to enforce it

| Point | Catches | Action |
|---|---|---|
| Producer's CI | Removed column, changed type | Block the merge |
| Ingestion | Malformed records | Send to quarantine, keep the rest |
| Before publishing a table | Duplicates, nulls, broken totals | Do not publish; keep serving the last good version |
| After publishing | Late data, slow drift | Alert the owner |

The third step is **write, audit, publish**: build the new version where users can't see it, test it, then switch. Consumers get yesterday's correct data instead of today's wrong data.

## Schema checks are not enough

- **dbt model contracts** check column names and types before building a model. Most warehouses enforce only `not null`; primary key and unique constraints are often recorded but **not enforced**, so you still need a uniqueness test.
- **Data tests** check the content: uniqueness, accepted ranges, matching totals against the source.
- **Volume and distribution** checks find what rules miss: half the usual rows, or a country that disappeared.

## Block or warn?

Block when the wrong value would be used without anyone noticing: duplicate keys, missing required fields, totals that don't match. Warn when a person can judge: volume 15% below normal on a holiday. If every check blocks, people start switching checks off.

## For LLM and RAG data

- Every chunk has a source ID, a version and **access permissions**. Missing permissions should block, because the failure is a data leak.
- Reject empty or garbled extractions. A broken PDF parse creates chunks that retrieve badly and look fine in a row count.
- Track how many documents changed per run. A sudden 100% usually means the parser changed, not the documents.

## Follow-ups to expect

- *How do you change a contract?* Additive changes are free. For breaking ones, publish version 2 beside version 1, move the consumers, then retire version 1 on an agreed date.
- *The producer team refuses?* Start with one critical dataset and show them last quarter's incidents. Until then, enforce at ingestion.

## Common mistakes

- A contract in a wiki that no pipeline reads.
- Alerts with no owner.
- Dropping bad records silently instead of counting and quarantining them.

## Credits and further reading

- [Model contracts](https://docs.getdbt.com/docs/mesh/govern/model-contracts) (dbt documentation)
- [Open Data Contract Standard](https://github.com/bitol-io/open-data-contract-standard) (Bitol)
- Related: [Eval gates in CI and prompt versioning](/interview/eval-gates-ci-prompt-versioning)
