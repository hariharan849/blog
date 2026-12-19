---
title: "Scaling a distributed cache: sharding, replication and multi-region"
round: 4
order: 6
category: Caching
summary: Consistent hashing and Redis Cluster slots, primaries and replicas, and the consistency trade-offs of active-active caches across regions.
---

## Short answer

Scale **capacity and write throughput** by sharding keys across nodes, scale **reads and availability** with replicas of each shard, and go **multi-region** with either a cache per region (simple, each cold after failover) or active-active replication that is eventually consistent. Pick shard keys so related data lands together and no single shard gets all the traffic.

## Sharding

- **Modulo hashing** (`hash(key) % N`) remaps almost every key when `N` changes, which empties the cache.
- **Consistent hashing** puts nodes on a ring; adding or removing a node moves only about `1/N` of keys. **Virtual nodes** (many points per server) smooth out uneven load and let bigger machines take more keys.
- **Redis Cluster** uses 16,384 hash slots; each primary owns a range, and slots can move between nodes while the cluster runs. Multi-key commands need all keys in one slot, which **hash tags** force: `{user:42}:profile` and `{user:42}:cart` share a slot.

## Replication

- Each shard has a primary and one or more replicas; replicas serve reads and take over on failure (Redis Sentinel or Cluster failover).
- Replication is usually **asynchronous**, so a failover can lose the last few writes. Fine for a cache; not fine if the cache is your only copy.
- Spread primaries and replicas across availability zones.

## Multi-region

| Option | How | Trade-off |
|---|---|---|
| Independent regional caches | Each region caches from its own database replica | Simple; invalidation must reach every region; cold after failover |
| Active-active replication | Writes in any region replicate to the others, conflicts resolved by CRDT rules (for example last-write-wins for strings) | Low local latency; eventual consistency, conflict semantics to understand |
| Single global cache | One region serves all | Cross-region latency; avoid |

## Operations

- Keep connections pooled and reused; reconnecting per request is a common performance bug.
- Watch memory, evictions, hit ratio, latency percentiles, replication lag, and big keys.
- Do not share one Redis cluster across every domain; isolate critical paths (sessions, rate limits) from bulk caching.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Cache layer architecture guide](https://redis.io/blog/cache-layer-architecture-guide/) (Redis)
- [Caching guidance](https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching) (Azure Architecture Center)
