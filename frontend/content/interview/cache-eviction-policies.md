---
title: "Cache eviction policies: LRU, LFU and Redis maxmemory"
round: 4
order: 4
category: Caching
summary: What happens when the cache is full. LRU versus LFU versus TTL-based eviction, how Redis approximates them, and how to tell if you picked the wrong one.
---

## Short answer

When a cache reaches its memory limit it must evict something. **LRU** (least recently used) is the usual default and works well when a small set of keys gets most traffic. **LFU** (least frequently used) is better when popularity is stable and a one-off scan should not push out genuinely hot keys. TTL-based eviction removes keys closest to expiry. In Redis you pick this with `maxmemory-policy`; check the choice by watching the hit ratio and evicted keys.

## Common policies

| Policy | Evicts | Good for | Weakness |
|---|---|---|---|
| LRU | Least recently accessed | Skewed, changing popularity | A single bulk scan flushes hot keys |
| LFU | Least often accessed | Stable popularity | Slow to forget once-popular keys (needs decay) |
| FIFO | Oldest inserted | Simple queues | Ignores usage |
| TTL | Closest to expiry | When the app knows what is disposable | Needs good TTLs |
| Random | Any key | Uniform access | Unpredictable |

## Redis `maxmemory-policy` values

- `noeviction`: refuse writes when full (reads still work). Right for data that must not silently disappear.
- `allkeys-lru`, `allkeys-lfu`, `allkeys-random`: evict from all keys.
- `volatile-lru`, `volatile-lfu`, `volatile-random`, `volatile-ttl`: evict only keys that have a TTL. If no key has a TTL they behave like `noeviction`.
- Recent Redis versions also add `allkeys-lrm` and `volatile-lrm` (least recently **modified**), which keep actively updated data and evict data not written recently.

Guidance from the Redis docs: `allkeys-lru` is a good default for a pure cache. The `volatile-*` policies suit an instance that mixes cache keys with persistent keys, but running two separate instances is cleaner.

## How Redis approximates LRU and LFU

- No exact LRU list (too much memory). Redis **samples** a few keys (`maxmemory-samples`, default 5) and evicts the best candidate; a pool of candidates makes it close to true LRU. A value of 10 is closer to exact at some CPU cost.
- LFU uses a small probabilistic (Morris) counter per key with **decay**: `lfu-log-factor` controls how fast the counter saturates, `lfu-decay-time` (minutes) how fast old popularity fades.

## Checking your choice

```text
hit ratio = keyspace_hits / (keyspace_hits + keyspace_misses)    # from INFO stats
```

A low hit ratio with high `evicted_keys` means either the cache is too small or the policy is evicting the wrong keys. Also watch memory fragmentation and the size of your largest keys.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/) (Redis docs)
- [Caching chapter](https://www.systemdesigninterview.com/guides/system-design-interview-handbook/23-caching) (System Design Interview Handbook)
