---
title: "When the cache goes down: fail open, fail closed, and warming"
round: 4
order: 7
category: Caching
summary: What your service does when Redis is unreachable depends on what the cache is used for. Timeouts, circuit breakers, fallbacks, avoiding a single point of failure, and warming after recovery.
---

## Short answer

Decide per use case, before the outage. A **read cache** in front of a database can **fail open**: time out fast, skip the cache, and read the database with limits so you do not flood it. Things that use Redis as a **source of truth or a control** (sessions, rate limits, distributed locks, idempotency keys) need a deliberate choice: usually **fail closed** or switch to another store, because silently skipping them breaks correctness or security. Then remove the single point of failure with replicas across zones, add a local cache tier, and warm the cache before sending full traffic back.

## Per use case

| Use | If Redis is down | Why |
|---|---|---|
| Product or page cache | Fail open to the database, with concurrency limits | Slower is better than broken |
| Sessions | Degrade (force re-login) or fail | No safe way to guess a session |
| Rate limits | Fail closed for expensive or abusive paths; local approximate limits elsewhere | Failing open removes protection exactly when you may need it |
| Distributed locks | Fail closed | Two holders can corrupt data |
| LLM response cache | Fail open | Costs more money, still correct |

## The protective pattern

```text
call cache with a short timeout (e.g. 20–50 ms)
   └─ errors over threshold → circuit breaker opens
         └─ go straight to fallback (database, local cache, or degraded mode)
               └─ protect the fallback: connection limits, shed low-priority traffic
breaker half-opens later → probe → close when healthy
```

A cache outage often becomes a **database** outage, because the database was sized for 5% of reads, not 100%. Plan the fallback's capacity.

## Avoiding a single point of failure

- Replicas with automatic failover (Sentinel or Cluster), spread across availability zones.
- A small in-process cache in front of the shared cache.
- **Bulkheads**: separate clusters or pools for sessions, rate limits and bulk caching.
- Persistence (RDB/AOF) helps restarts but is not a backup; the database stays the source of truth.

## Warming after recovery

- Pre-load the hottest keys (from access logs or a known list) before shifting traffic.
- Ramp traffic up gradually.
- Seeding a large cache puts heavy load on the source, so throttle it.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Redis caching patterns interview questions](https://vibhuagwl.github.io/vibhu-tech-blog/redis-interview/redis-caching-patterns-interview/)
- [Caching guidance](https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching) (Azure Architecture Center)
