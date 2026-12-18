---
title: "Budgeting AI coding tools at scale: Pinterest's shared pools and individual limits"
date: 2026-12-18
summary: "How Pinterest moved from request quotas to per-person budgets to shared team pools with individual guardrails, a rolling 28-day window and a gateway that checks spend before every model call."
tags: [ai-platform, cost-management, llm-gateway, engineering-management]
topic: system-design
source_id: "web:https://medium.com/pinterest-engineering/shared-pools-individual-limits-how-pinterest-budgets-ai-tools-d2d35f4390ae"
source_url: "https://medium.com/pinterest-engineering/shared-pools-individual-limits-how-pinterest-budgets-ai-tools-d2d35f4390ae"
source_type: article
source_title: "Shared Pools, Individual Limits: How Pinterest Budgets AI Tools"
source_author: "Tan Wang"
---

*Lesson from the article [Shared Pools, Individual Limits: How Pinterest Budgets AI Tools](https://medium.com/pinterest-engineering/shared-pools-individual-limits-how-pinterest-budgets-ai-tools-d2d35f4390ae) by Tan Wang.*

Tan Wang, a staff engineer on Pinterest's Agent Platform, describes how the company controls spending on AI coding tools. The goals pull in three directions. Engineers need enough budget to build, test and iterate without waiting for a manager to hand out more. Managers need to see and shape their team's spend without spending their week on individual adjustments. Finance needs to know where the money goes, that it is bounded, and what next year will cost. Over one year the system went through three versions: daily request quotas in a network proxy, a personal budget for every engineer, and finally shared pools with a single owner each.

## v0: counting requests in a proxy

At first there were no central cost controls. All model traffic already passed through a general-purpose egress proxy, so a daily request quota there was the quickest way to cover every tool with one change. Request counts turned out to be a poor measure of spend: the same number of requests could cost very different amounts depending on whether a typical engineer or a power user running long prompts on flagship models sent them. Finer control was hard without a proxy that understood LLM traffic, for example token counts, and every exception meant editing and redeploying the network proxy. The lesson was to measure cost in dollars and enforce budgets in a service built for the job, not in proxy configuration.

## v1: a personal budget for every engineer

Pinterest began recording each request's model, token and cache usage and cost against the authenticated employee, and built its first entitlements system. Each engineer got a monthly budget based on a spending tier set by their manager, and higher-level managers had a discretionary budget to fund higher tiers and special projects. Engineers could see their own spend, and Finance finally had a history to report on and to use in executive discussions about AI budget.

The flaw was structural: money was committed to a person before anyone knew whether they would use it. Unused budget was wasted, and budget about to expire got spent on work that was not always the most important, as power users learned to burn remaining tokens before the monthly reset. Tiers were coarse, so managers sized up to leave room for a busy month, and that slack could not go to anyone else. Finer tiers would have cut waste only by making managers reassign budgets constantly, each time weighing one engineer against the team and sometimes pulling in directors and VPs. Reassigning based on recent usage also created a use-it-or-lose-it incentive, since spending less could shrink next month's budget. After two months of operating v1, the team built v2.

## v2: shared pools with individual guardrails

v2 changed two things: money is held in shared team pools instead of being reserved per person, and spend is counted over a rolling 28-day window instead of a calendar month.

Each pool has one owner, and each engineer draws from the pool of the nearest pool owner up their reporting chain. Administrators set the company total and create pools for org leaders; each owner divides their budget between their own pool and the pools beneath it and can rebalance as priorities change. To avoid fragmentation, only directors and VPs of large teams manage pools.

A large shared pool introduces a new risk: one person's workload could consume most of it. So each person also has an individual guardrail on how much they can draw over the window, adjusted case by case. A request is allowed while the person is under their guardrail and the org still has budget. Crucially, raising a guardrail reserves nothing, so the guardrails in a pool can add up to more than its funding; if the pool is empty, a higher guardrail does not restore access, and only more funding or old spend aging out of the window does.

The rolling window matters too. A calendar month that resets on the first encourages bursting early in the month and produces a wave of end-of-month escalations. With 28 rolling UTC days, individuals can burst when they need to while org-level spend stays stable in aggregate, and Finance can still report by month or quarter. As someone nears their guardrail, the tool shows their recent spend and trend and offers concrete next steps: request a higher limit, activate emergency access, or ask the pool owner for funding.

## The service design

A shared model gateway sits between AI coding tools and model providers. It refuses to route to a model unless a price is configured for it, so every call can be accounted for. Before each request the gateway asks a spend authorization service whether budget is available, and that service compares the person's and the pool's recorded spend with their limits. After the response completes, the gateway prices the request from its token usage and the token rates Finance set, and emits the cost with the usage record. Usage logging keeps raw records for investigation and maintains aggregates for fast queries, which the authorization service reads for each check.

Several deliberate trade-offs keep it fast and safe for engineering work:

- **In-flight overrun is accepted.** Usage is recorded after each response, so several calls can be admitted against the same remaining balance and push spend slightly past the limit. Reserving budget per request would slow every call for a small difference over 28 days. New requests are blocked once recorded spend reaches the limit.
- **The gateway fails open.** If the authorization service is down, requests go through and the extra spend is accepted, so a budget dependency never stops engineering. Explicit denials still block.
- **Emergency access.** For urgent work an engineer can activate 24 hours of access by giving a reason. It bypasses both limits, is audited, notifies the pool owner, keeps metering, and expires automatically.

The worst case outside an outage or audited emergency access is therefore a known limit plus a small in-flight overrun, not whatever a power user's prompts happen to cost.

## Results and what comes next

During the v2 rollout, requests to increase individual budgets dropped by 85%, which also removed most of the interruptions where a manager or director stopped other work to weigh one engineer against the team; under v1 that happened many times a day across the company. Pool owners still judge how raising one person's limit affects everyone else, but ordinary changes in demand no longer require moving reservations around. The author stresses explaining the budget model clearly, while aiming for engineers not to need to learn the allocation rules at all.

Future work includes keeping pool ownership, membership and funding in sync with the employee directory as teams split and leaders change, and giving engineers near a limit practical advice from their own usage, such as using a smaller model when it suffices or retrieving only relevant context. The same spending data that enforces the pools now feeds Pinterest's 2027 planning.

## Key takeaways

- Measure AI spend in dollars per request, priced from tokens, not in request counts.
- Hold budget where variance cancels out (the team pool) and put limits where the risk is (an individual guardrail that reserves nothing).
- A rolling window removes month-start bursts and month-end escalations while keeping aggregate spend stable.
- Enforce budgets in a model gateway with a dedicated authorization service, and choose fail-open and small overruns over slowing every call.
- Provide an audited, time-limited emergency path so budget rules never block urgent work.
