---
title: Cache invalidation and consistency
round: 4
order: 3
category: Caching
summary: "Why invalidation is hard, the race conditions to name, and the tools that make it manageable: TTLs, delete-on-write, versioned keys and change events."
---

## Short answer

Invalidation is hard because the same data is often cached under many keys, written by many services, and updated concurrently, while caches are eventually consistent by design. Use a combination: **delete on write** for the keys you own, **TTLs** as a safety net sized to how much staleness the feature can tolerate, **versioned keys** for objects that change as a whole, and **change events** (domain events or change data capture) so other services invalidate their own caches. For data that must be exact (balances, inventory at checkout), read from the source.

## Why it is hard

- **Derived keys**: a product change affects `product:42`, the category page, search results and the home page.
- **Multiple writers**: several services or jobs update the same table.
- **Races**: a slow reader re-caches a value that was just updated.
- **Replica lag**: on a miss you read a lagging read replica and cache the old value.
- **Multi-region**: invalidations take time to reach every region.

## Tools

| Tool | How | Best for |
|---|---|---|
| TTL | Key expires after N seconds | Everything, as a bound on staleness |
| Delete on write | Writer deletes the key after committing | Single-owner data |
| Versioned keys | `product:42:v7`; bump the version on change | Whole-object changes, CDN assets |
| Event-driven | Publish `ProductUpdated` to Kafka; consumers delete their keys | Cross-service caches |
| Change data capture | Stream the database's log (e.g. Debezium) to an invalidator | When writers cannot all be changed |
| Write-through | Update cache with the database | Read-after-write paths that need it |

## Handling the races

- Delete, do not update, on write.
- **Delayed double delete**: delete, commit, then delete again after a short delay to remove a value re-cached by a slow reader.
- Read from the primary (not a replica) when filling the cache right after a write.
- Use compare-and-set (Redis `WATCH`/`MULTI`/`EXEC`, or a version field) when updating cached values in place.
- Keep the TTL short enough that any missed invalidation heals quickly.

## Consistency levels to state

- Most caches give **eventual consistency**. Say how long "eventual" is (the TTL or event lag) and whether the product can accept it.
- **Read-your-writes** for the user who made the change: bypass or refresh the cache for that user's next read.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [Redis caching patterns interview questions](https://vibhuagwl.github.io/vibhu-tech-blog/redis-interview/redis-caching-patterns-interview/)
- [Caching guidance](https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching) (Azure Architecture Center)
- See also [Semantic vs prefix caching, and cache invalidation](/interview/semantic-vs-prefix-caching) for LLM-specific caches.
