---
title: "Caching fundamentals: hit ratio, cache layers and where to cache"
round: 4
order: 1
category: Caching
summary: What a cache buys you, how to reason about hit ratio, the layers from browser to database, and private versus shared caches.
---

## Short answer

A cache keeps a copy of frequently read data in a faster layer so most reads skip the slow source (database, remote API, model). It cuts latency and protects the backend. It works best for data that is **read often and changed rarely**, and it is never the only copy of important data. The two numbers that matter are the **hit ratio** and how **stale** you are allowed to be.

## Hit ratio

```text
hit ratio = hits / (hits + misses)
average latency ≈ hit_ratio × cache_latency + (1 − hit_ratio) × (cache_latency + source_latency)
```

Example: cache 1 ms, database 20 ms. At a 90% hit ratio the average is about 3 ms; at 99% about 1.2 ms. Going from 90% to 99% also cuts database load **ten times** (10% of reads down to 1%). Aim for above 90% on hot paths.

Low hit ratio usually means: TTL too short, cache too small (evicting useful keys), keys too specific (include a timestamp or user ID when they do not need to), or data that is simply not reused.

## Where to cache

| Layer | Example | Good for |
|---|---|---|
| Client | Browser HTTP cache, mobile app storage | Static assets, user's own data |
| CDN / edge | CloudFront, Cloudflare, Vercel edge | Static and public pages, images |
| Reverse proxy | Nginx, Varnish | Whole responses for anonymous traffic |
| Application, in process | A local LRU map | Hottest keys, config, tiny lookups |
| Application, distributed | Redis, Memcached | Shared across all app instances |
| Database | Buffer pool, materialised views | Automatic, but limited control |

## Private versus shared caches

- **Private (in-process)**: fastest (no network hop), but each instance has its own copy, so instances can disagree, and memory per instance limits size.
- **Shared (distributed)**: one view for all instances, scales by adding nodes; costs a network round trip and another service to run.
- **Multi-tier**: a small local cache in front of a shared cache. Fast for the hottest keys, and a buffer if the shared cache is down. Keep local TTLs short so instances do not drift.

## What to say in an interview

1. What is being cached, and what is the read/write ratio?
2. How stale may it be? (Seconds for prices, hours for a product description.)
3. Which layer, and which pattern (cache-aside is the default)?
4. How is it invalidated, and what happens when the cache is down?
5. How big is the working set, and what is the eviction policy?

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Cache layer architecture guide](https://redis.io/blog/cache-layer-architecture-guide/) (Redis)
- [Caching guidance](https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching) (Azure Architecture Center)
- [Caching chapter](https://www.systemdesigninterview.com/guides/system-design-interview-handbook/23-caching) (System Design Interview Handbook)
