---
title: "Caching patterns: cache-aside, read-through, write-through, write-behind and write-around"
round: 4
order: 2
category: Caching
summary: Who loads the cache, who writes the database, and what each pattern costs in consistency, latency and data-loss risk.
---

## Short answer

- **Cache-aside (lazy loading)**: the app reads the cache, on a miss reads the database and fills the cache; on writes it updates the database and **deletes** the cache key. The default for most services.
- **Read-through**: the cache library or service loads from the database on a miss; the app only talks to the cache.
- **Write-through**: writes go to the cache and the database synchronously; reads are fresh, writes are slower.
- **Write-behind (write-back)**: writes go to the cache and are flushed to the database later; fastest writes, but a crash can lose data.
- **Write-around**: writes go straight to the database and skip the cache; good for data that is written once and rarely read soon after (logs, audit events).
- **Refresh-ahead**: refresh popular keys shortly before they expire so readers never wait on a miss.

Production systems mix them, for example cache-aside reads with write-around for bulk imports.

## Cache-aside in code

```python
def get_user(user_id):
    key = f"user:{user_id}"
    cached = redis.get(key)
    if cached is not None:
        return deserialize(cached)
    user = db.fetch_user(user_id)            # miss: go to the source
    redis.set(key, serialize(user), ex=300)  # TTL as a safety net
    return user

def update_user(user_id, fields):
    db.update_user(user_id, fields)          # 1. write the source of truth
    redis.delete(f"user:{user_id}")          # 2. invalidate, don't update
```

Why delete instead of set on write? Two concurrent writers can set the cache in the opposite order to their database commits, leaving the wrong value cached. Deleting means the next reader loads the committed value.

## Comparison

| Pattern | Read freshness | Write latency | Data-loss risk | Notes |
|---|---|---|---|---|
| Cache-aside | TTL / invalidation bound | Database only | None | Simple; first read after a miss is slow |
| Read-through | Same as cache-aside | Database only | None | Logic lives in the cache layer |
| Write-through | Fresh | Cache + database | None | Caches data that may never be read |
| Write-behind | Fresh in cache | Very fast | Yes, until flushed | Needs a durable queue and retry |
| Write-around | Stale until next miss | Database only | None | Avoids polluting the cache |

## Pitfalls to mention

- Cache-aside still has a race: a reader loads an old value, a writer updates and deletes, then the reader writes the old value back. Short TTLs, versioned keys, or a delayed second delete reduce it.
- Write-through needs a plan for partial failure (database succeeded, cache failed): delete the key or let the TTL fix it.
- Write-behind needs ordering, retries and monitoring of the flush queue.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Cache-aside](https://redis.io/docs/latest/develop/use-cases/cache-aside/) (Redis docs)
- [Redis caching patterns interview questions](https://vibhuagwl.github.io/vibhu-tech-blog/redis-interview/redis-caching-patterns-interview/)
- [Cache layer architecture guide](https://redis.io/blog/cache-layer-architecture-guide/) (Redis)
