---
title: "Agent memory at scale: what to persist, what to forget, and how to keep it consistent"
round: 3
order: 3
category: Agent memory and context
summary: Types of memory, a write policy for what to store, forgetting by decay and supersession, and the consistency rules that stop memory from rotting.
---

## Short answer

Treat memory as a product database, not a transcript dump. Persist small, typed, attributable facts (preferences, decisions, outcomes, verified facts), each with a source, timestamp, scope and confidence. Forget by TTL, decay and explicit supersession, and support user deletion. Keep it consistent with clear ownership per scope, versioned updates, and conflict rules, and retrieve only what is relevant to the current task.

## Types of memory

| Type | Example | Where it lives |
|---|---|---|
| Working | Current task, recent turns | The context window |
| Episodic | "Last week we debugged the billing job" | Event log, summaries |
| Semantic | "User prefers Python; account is on the EU plan" | Key-value or document store, vector index |
| Procedural | "How to run this team's deploy" | Instructions, skills files, prompts |

## What to persist

- Things the user **stated** about themselves or their preferences.
- **Decisions** and their reasons.
- **Outcomes** of tasks (what worked, what failed).
- Facts verified against a source, with a link to that source.

What not to persist:
- Raw transcripts in the prompt (store them for audit, do not inject them).
- Secrets, credentials, or sensitive personal data unless there is a clear need and consent.
- Guesses and inferences presented as facts.
- Anything from untrusted content (web pages, emails) without review, since that is a memory-poisoning route.

## Forgetting

- **TTL** for things that go stale (current project status).
- **Decay**: rank by recency, importance and access frequency; archive what is never retrieved.
- **Supersession**: when a new fact contradicts an old one, mark the old one superseded, do not keep both active.
- **Deletion on request**, across stores, indexes and caches.

## Consistency

- **Scopes**: user, team, tenant, agent. Every record has exactly one scope, and retrieval filters by scope (also a security boundary).
- **Single writer per scope or optimistic concurrency** (version numbers) so two sessions do not overwrite each other.
- **Write path**: extract candidate memories after a turn (often asynchronously), deduplicate, check for conflicts, then upsert idempotently.
- **Conflict rule**: newest user-stated fact wins over inferred facts; keep history for audit.
- **Read-your-writes** within a session so the agent does not forget what it was just told.
- **Provenance**: every memory points to the conversation or document it came from.

## Retrieval

Fetch memories relevant to the task (by scope, type and semantic similarity), with a token budget. Expose memory as a tool (search, save, update) so the agent can decide when it needs it.

## Common mistakes

- Embedding every message and retrieving top-k forever; recall gets noisier as the store grows.
- No way to correct or delete a wrong memory.
