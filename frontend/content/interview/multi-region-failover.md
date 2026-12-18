---
title: Multi-region failover
round: 2
order: 11
category: LLM gateway and reliability
summary: Active-active versus active-passive for AI systems, what state must move with traffic, why GPU capacity is the real constraint, and data-residency limits.
---

## Short answer

Run the gateway, app and retrieval stack in at least two regions behind global load balancing, with health checks that shift traffic when a region fails. For AI systems the hard parts are not the stateless services. They are **GPU or provider capacity** in the surviving region, **state** (conversations, agent checkpoints, vector indexes, caches) being available there, and **data-residency** rules that say where some traffic may never go.

## Patterns

| Pattern | How | Trade-off |
|---|---|---|
| Active-active | Both regions serve traffic all the time | Best RTO, capacity is proven; costs more, needs data replication |
| Active-passive (warm) | Standby runs at small scale and scales up on failover | Cheaper; scale-up of GPUs can take minutes to hours or fail |
| Pilot light | Only data replicated; compute started on failover | Cheapest; slow recovery |

For interactive AI products, active-active is the common choice, because GPUs are the one thing you cannot reliably get on demand during a regional event.

## What has to fail over

1. **Traffic**: GeoDNS or anycast with health checks; keep DNS TTLs low.
2. **Model capacity**: provider endpoints in several regions, or self-hosted replicas with reserved capacity. Size each region to take the other's load, or plan which tiers are shed.
3. **Conversation and agent state**: a replicated database (multi-region Postgres, DynamoDB global tables, Spanner). Agent checkpoints must be replicated or a failed-over agent cannot resume.
4. **Vector indexes**: rebuild from the same source in each region, or replicate. Track index version so both regions answer from the same data.
5. **Caches**: regional, allowed to be cold after failover; expect higher cost and latency for a while.
6. **Rate limits and budgets**: regional counters with periodic sync; accept small over-spend during a split.

## Data residency

EU-only tenants cannot fail over to a US region. Design failover per residency zone (two EU regions), and enforce it in the gateway's routing policy, not in application code.

## Targets and testing

- Agree on **RTO** (how long until recovered) and **RPO** (how much data may be lost) per feature.
- Run regular region-evacuation drills and check that the surviving region actually got the GPUs and rate limits it needed.

## Common mistakes

- Treating models as stateless and forgetting agent state and indexes.
- Planning failover to a region that has no committed GPU or provider capacity.
