---
title: Cache stampede, penetration, avalanche and hot keys
round: 4
order: 5
category: Caching
summary: The four classic ways a cache fails under load, how to recognise each, and the standard fixes such as request coalescing, TTL jitter and Bloom filters.
---

## Short answer

| Problem | What happens | Main fixes |
|---|---|---|
| **Stampede** (dogpile) | A hot key expires and thousands of requests miss at once and hit the database | Request coalescing (single-flight or a lock), early or probabilistic refresh, serve stale while revalidating |
| **Penetration** | Requests for keys that do not exist always miss and always hit the database (often an attack) | Cache negative results with a short TTL, Bloom filter of valid IDs, input validation |
| **Avalanche** | Many keys expire together, or the cache restarts empty, and the database is flooded | TTL jitter, warm-up, multi-tier caches, circuit breakers and load shedding |
| **Hot key** | One key gets so much traffic that one cache node or shard saturates | Local in-process cache for that key, key splitting into replicas, read replicas |

## Stampede

```python
def get_with_lock(key, load, ttl=300):
    value = redis.get(key)
    if value is not None:
        return value
    if redis.set(f"lock:{key}", "1", nx=True, ex=10):  # one rebuilder wins
        try:
            value = load()
            redis.set(key, value, ex=ttl + random.randint(0, 30))  # jitter
        finally:
            redis.delete(f"lock:{key}")
        return value
    time.sleep(0.05)                     # others wait briefly, then retry the cache
    return redis.get(key) or load()
```

- **Single-flight** inside each app instance collapses concurrent misses into one load.
- **Probabilistic early expiration** (XFetch): each reader, as expiry nears, has a growing chance of refreshing early, so one request refreshes before everyone misses.
- **Stale-while-revalidate**: return the old value and refresh in the background.

## Penetration

- Cache "not found" as a special value for a short time (30 to 60 seconds).
- A **Bloom filter** of all valid IDs answers "definitely not present" without touching the database (it can give false positives, never false negatives).
- Validate IDs and rate-limit clients that generate lots of misses.

## Avalanche

- Add random **jitter** to TTLs so keys expire at different times.
- **Warm** critical keys on deploy and after failover before sending full traffic.
- Keep a local cache tier in front of the shared cache.
- Protect the database with a circuit breaker, connection limits, and shedding of low-priority traffic.

## Hot keys

- Detect them (Redis `--hotkeys` with LFU policy, client-side metrics).
- Cache them in process for a second or two.
- Split one key into `key#1 … key#N` copies and read a random one.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Cache layer architecture guide](https://redis.io/blog/cache-layer-architecture-guide/) (Redis)
- [Redis caching patterns interview questions](https://vibhuagwl.github.io/vibhu-tech-blog/redis-interview/redis-caching-patterns-interview/)
