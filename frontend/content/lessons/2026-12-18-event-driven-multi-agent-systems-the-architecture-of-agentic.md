---
title: "Event-driven multi-agent systems: the architecture of agentic_eda and its travel agency"
date: 2026-12-18
summary: "How the agentic-eda repository attaches agents from five frameworks to Kafka through one small library of ports, typed event contracts and an activator that owns validation, state and ordering."
tags: [agents, event-driven, kafka, architecture]
topic: system-design
source_id: "github:milenvk/agentic-eda"
source_url: "https://github.com/milenvk/agentic-eda"
source_type: repo
source_title: "milenvk/agentic-eda"
source_author: "milenvk"
---

*Architecture notes on the GitHub repository [milenvk/agentic-eda](https://github.com/milenvk/agentic-eda).*

`agentic-eda` is the companion code for Milen Kovachev's book *Event-Driven Agentic Architecture: Building enterprise-grade multi-agent systems*. It answers a question that most agent demos skip: what happens when many agents, built with different frameworks, have to cooperate inside a real business where messages get redelivered, services restart and state has to stay consistent. The answer is to treat agents as ordinary event-driven components, connected only through a broker, and to put all the plumbing in a small library so the agent code stays framework-native. The repository holds two things kept deliberately apart: the `agentic_eda` library, and a Travel Agency application built on it chapter by chapter.

## Library, application and simulated world

The code is split into three packages with strict import rules. `lib/agentic_eda/` is the library. It defines ports as `typing.Protocol` classes: an `EventBroker` (with a Kafka adapter and an in-memory one), a `StateStore` for an agent's business state, a `Journal` that commits that state together with the states created alongside it in one transaction, and a `StateView` for read-only views of committed state, each with PostgreSQL and in-memory adapters. It also provides the `@event` contract decorator and the agent activator. It never imports the application and its tests run in an image without it. `lib/travel_agency/` holds the application's shared code: event-type constants and the event catalog as Pydantic models. `lib/supplier_world/` is the seeded world of cities, airports, hotels and routes that only the supplier simulators use, because those stand for systems outside the agency.

Every component in `components/` is a self-contained directory with its own sources, Dockerfile, pinned dependencies and tests: the Planner (LangGraph, with the earlier plain `planner_minimal` kept beside it), the Booking agent (Google ADK), the Front Desk (PydanticAI), the chat channel, TripsView, an audit consumer, airline and hotel reservation simulators, a scripted LLM simulator for keyless integration tests, and an event dashboard. The full design, in `design/`, covers 12 agents, 6 vendor simulators and 14 deterministic components, with CrewAI and LlamaIndex agents still to come. `chapters/chNN/` assembles exactly one chapter's stack with Docker Compose, and `starter/` is a minimal application in another business (product review triage) to copy.

## Hub and spoke around the broker

```text
 Web chat ──► ChatChannel ──┐                       ┌──► TripsView (REST + MCP read model)
                             │                       │
 FrontDesk (PydanticAI) ◄───►│   EventBroker port    │◄───► AuditConsumer
 Booking agent (ADK) ◄──────►│   Kafka adapter       │
 Planner (LangGraph) ◄──────►│   one topic / context │
                             └───────────────────────┘
 Booking ──REST──► airline sim      Planner ──REST/MCP──► airline / hotel sims
 Booking agent ──► StateStore / Journal (PostgreSQL)
```

Every component talks only to the broker through ports, or sits at an edge behind an adapter. Ingress channels publish each customer message as an event and carry replies back. Agents consume typed requests and publish typed facts. Deterministic services and read models subscribe to the facts. Simulated suppliers are reached over REST, MCP or A2A. Nothing calls an agent directly and nothing waits synchronously on one.

## Events as contracts

Every message is a CloudEvents 1.0 structured JSON event, encoded by the pinned CloudEvents SDK inside the Kafka adapter so components never see bytes. An event type is `<context>.<Name>`, for example `planning.PlanRequested` or `booking.TripRequested`, declared once as a constant. The producer is never part of the type; it is carried in the `source` attribute, so a producer can be replaced behind stable events, which is exactly what chapter 2 does when the plain Planner is swapped for a LangGraph one without anything else changing.

Topics are mapped in exactly one place: one topic per bounded context (booking, planning, customer, policy, servicing, support, destination, plus `system` and `log`). The reason is ordering. Kafka orders only within a partition of one topic, so all events of one aggregate must share a topic and a key. Each `@event` class declares what it is ordered by, for example `order_per="trip_id"`, and the activator turns that into the record's `partitionkey`. Requests and answers carry `correlationid` and `causationid` so a whole workflow can be traced.

## The activator

The activator is the heart of the design. An agent's developer writes the agent the way the framework's own documentation would, plus a few declarations: `consumes(...)`, `produces(...)` and, for an agent that owns state, `state(Trip, key="trip_id", created_by=[TripRequested])`. One `attach` line on the hosting app does the rest, and the agent never learns that a broker or a store exists.

For each inbound event the activator decodes and validates it against its contract, reading tolerantly so unknown fields are ignored and producers can add optional fields first. A malformed event, or one about a state that does not exist, becomes a `PoisonPill` that never reaches the agent. For a stateful agent it asks the store whether this event was already handled, which makes redelivery idempotent, then loads the aggregate by its key (or creates it for a `created_by` request), runs the agent through a framework adapter with a session id tied to the aggregate, validates what the agent returns, and commits the aggregate with the version it loaded and the event's id before the facts are published. A stale version is refused, which fences out concurrent writers. Outbound facts are built strictly. When the agent may legitimately decline, it returns `eda.Nothing` with a reason, so silence is always an error. When an event carries routing or identity fields, the LLM is given a narrow content-only model and deterministic code stamps those fields on, so a model can never forge them. Mistakes in declarations fail at import time, not in production.

## Consistency without coordination

`design/05_data_consistency_and_state_model.adoc` sets four rules. Each aggregate has exactly one writer: the Trip is a document in the Booking agent's store, and every change is announced as an immutable fact. Reads are separated from writes (CQRS): TripsView is a read model built from the facts and exposed over REST and MCP, so the Front Desk reads a trip without touching the writer. Ordering is per key. Consistency across aggregates is eventual, enforced with causation tracking and idempotent read-model updates. The aggregate is not event-sourced, but read models can always be rebuilt by replaying the log. The design is honest about its gaps: until chapter 8 adds a transactional outbox, a fact can be lost between the commit and the publish.

Chapter 4's Front Desk shows the pattern applied to conversation. Each customer message is handled in two activations: the first stores the message without a model and publishes `customer.ChatCustomerReceived`; the second, triggered by that event, runs the model's turn. The message is durable before any model reads it, and a turn answers every stored message not yet answered.

## Running it

Everything runs in containers with Docker Compose, and host Python is never needed. `compose/` holds one fragment each for Kafka (single KRaft node), PostgreSQL and Ollama, included by the chapters that need them. The model is chosen in `.env` through LiteLLM (the book defaults to Claude Haiku 5.5, and Gemini, OpenAI or a local Ollama model also work). From chapter 3, `integration.sh` runs the chapter's components together on Kafka and PostgreSQL with the scripted model, so integration tests need no API key. Each chapter is tagged when it goes to print, so the code in the book stays reachable while `main` moves on.

## Key takeaways

- Make agents ordinary event-driven components: connect them only through a broker, and multi-framework systems become swappable and testable.
- Put validation, idempotency, state loading and commit, and ordering in one activator library so agent code stays plain framework code.
- Treat events as versioned contracts with the type naming the business fact, not the producer, so producers can be replaced without breaking consumers.
- One topic per bounded context and a partition key per aggregate are what make per-aggregate ordering on Kafka actually hold.
- Keep one writer per aggregate and serve reads from rebuildable read models; let code, not the LLM, stamp identity and routing fields.
