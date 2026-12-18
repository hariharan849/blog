---
title: "Software factories as code: the architecture of Warp's Open Factory Spec"
date: 2026-12-18
summary: "How the Open Factory Spec describes a team's whole system of coding agents (workers, blueprints, triggers, sandboxes, scorers and benchmarks) as version-controlled Markdown and YAML."
tags: [agents, software-factory, specification, evals]
topic: ai
source_id: "github:warpdotdev/open-factory-spec"
source_url: "https://github.com/warpdotdev/open-factory-spec"
source_type: repo
source_title: "warpdotdev/open-factory-spec"
source_author: "warpdotdev"
---

*Architecture notes on the GitHub repository [warpdotdev/open-factory-spec](https://github.com/warpdotdev/open-factory-spec).*

The Open Factory Spec is not a program you run. It is a file format, published by Warp, for describing a **software factory**: the shared system of coding agents, workflows, triggers, sandboxes and quality checks a team uses to build software. The idea is the same one that infrastructure as code brought to servers. Instead of every engineer keeping their own agent setup, prompts and skills on their laptop, the team keeps one definition of the factory in git, reviews changes to it, branches it to try alternatives and measures whether a change helped. The repository holds the normative `SPEC.md` (version 0.2.0), JSON Schema 2020-12 files under `schemas/` for each file type, and one short guide per component under `docs/`.

## The shape of a factory

A factory is a directory tree rooted at `factory.yaml`, and the directory layout is part of the contract:

```text
factory.yaml ──────────── repositories, defaults, governance, optional blueprint
   │
   ├── workers/<name>/worker.md ── agents (exactly one foreman), own skills/
   ├── stages/<name>.md ────────── prompts for blueprint stages
   ├── skills/** ───────────────── SKILL.md playbooks shared by all workers
   ├── runners/<name>.yaml ─────── Linux / macOS / Windows sandboxes
   ├── automations/<name>/automation.md ── triggers: repo events, cron, webhooks
   ├── webhooks/<name>.yaml ────── authenticated inbound webhook sources
   ├── scorers/<slug>/scorer.md ── LLM-as-a-judge rubrics
   └── benchmarks/<suite>/ ─────── suite.yaml + tasks pinned to commit SHAs
```

Two file styles are used. Pure configuration (`factory.yaml`, runners, webhooks, benchmark suites and tasks) is plain YAML, and duplicate keys must be rejected. Anything that is mostly a prompt (`worker.md`, `automation.md`, `scorer.md`) is Markdown with YAML front matter: the front matter is validated against the resource's schema and the body is kept as raw text. The body is the worker's system prompt, the automation's run prompt, or the scorer's rubric.

Identity also comes from the layout. Workers, automations, runners and webhooks are named by their directory or file name, never by a field inside the file, so renaming one means moving it. Scorers and benchmark suites use a `name` field for display but keep a stable slug as their path.

## Workers, runners and the foreman

Every factory has exactly one **foreman**, the worker with `workerRole: foreman`. It is the entry point for all work, whether that work arrives from Slack, an issue tracker or an automation, and it delegates to specialist workers such as triage, spec writing, implementation or review. A worker runs inside a **runner**, an isolated sandbox that declares its operating system, a Docker image for Linux, a compute shape and setup commands.

Settings cascade along a fixed chain: `factory.yaml`'s `workerDefaults`, then the worker, then the automation that runs it. Scorers have their own chain from `scorerDefaults` and deliberately do not inherit the coding model, so the judge can be configured separately from the workers it judges. The override rules are precise: an omitted field inherits, lists and maps such as `secrets` and `mcpServers` replace rather than merge, an empty list clears, and an automation's `requiredRepos` add to the worker's. `model` and `harness` are mutually exclusive; `model` is shorthand for a model on the runtime's default agent harness, while `harness` picks a specific one, for example Claude Code, with its own model and reasoning level. Who may spawn whom is controlled by `spawnableBy` (by default only the foreman), and secrets are always referenced by name, never stored in the tree.

## Blueprints: a workflow graph with judgment in the edges

Without a blueprint, the foreman decides on its own how to get a task done. A **blueprint** in `factory.yaml` adds structure: a graph of **stages** (each with a worker, a prompt, and described inputs and outputs), **transitions** between them, and **gates** where a human must answer before work continues. The interesting design choice is that transitions are written in natural language. A triage stage can route to `spec` "when a spec is needed, or the requester asked for one", to `implement` for a "well-defined single-service change", or straight to `handoff` for a simple question. The agent evaluates the conditions in order, so the graph is explicit and reviewable while each decision still uses the model's judgment.

The execution model separates what happens from who does it. When a stage's worker is the same as the enclosing scope's worker, the stage runs inline in that worker's session and keeps its context. When it differs, the scope's worker dispatches a child run, passing the stage's inputs and reading its outputs. Scopes can nest, worker containment must be acyclic, stage names are unique across the whole graph, and `end` must be reachable from `start` in every scope. Gates are checked during or after a stage and pause it until a human reply satisfies the gate's expected outputs; later transitions can branch on that answer, for example "approved" versus "revise".

## Reuse, hooks and extensions

Factories can reuse shared components with `extends`, for a worker or a whole blueprint, referenced with a semantic-version selector such as `warp/core@^1`. A local worker that extends a shared one keeps its own name, fills the shared prompt's declared parameters, and can add instructions through its Markdown body. An imported blueprint can be adjusted without copying it: restaff a stage, fill a stage's prompt parameters, swap a shared worker for a local one, or patch, add or remove a gate. Resolution failures must be loud: a runtime that cannot resolve a reference must fail, not silently drop the component. Using a shared component never grants it access to repositories or credentials; it runs under the consuming factory's permissions.

**Hooks** are lists of hook directories (for example a Cursor-format `hooks.json`) declared at factory and worker level. The factory list is always appended after the worker's, so a worker cannot remove the organization's hooks. A runtime that cannot enforce a declared hook must refuse to run rather than run without it, and an approval request nobody answers is always a denial.

The schemas are strict, with `additionalProperties: false` everywhere, but any key prefixed `x-` is allowed. Platform-specific settings go under a namespaced key such as `x-warp`, which keeps the core portable while letting vendors extend it.

## Measuring the factory

The last layer is what makes the factory improvable rather than just configurable. A **scorer** is an LLM-as-a-judge rubric that targets workers, blueprint stages or whole task trees, defines at least two labels with scores between 0 and 1 (at least one passing and one failing), a `passingScore`, and a `samplingRate` for how many runs to grade. A **benchmark** suite replays tasks from your own repositories, each pinned to exact 40-character commit SHAs so trials are reproducible, against named configurations that swap the model or harness of specific workers. Together they let a team compare, say, two models on the implementation stage on real work before changing the factory, and feed scored failures back into prompts and skills.

The spec does not define a runtime. Warp Factories runs it today with its own runtime schema version, and the spec's stated aim is that other runtimes, editor plugins and CI validators can be built against the same files.

## Key takeaways

- Treat your agent system like infrastructure: one versioned definition in git, reviewed, branched and rolled back like code.
- Separate the flow of work (blueprint stages and transitions) from where it runs (runners) and which model does it (workers and harnesses).
- Natural-language transitions plus human gates give an explicit, auditable workflow that still lets agents use judgment.
- Strict schemas with an `x-` extension namespace and loud failure on unresolved references keep factories portable and safe.
- Build measurement in from the start: scorers on real runs and benchmarks pinned to real commits turn configuration changes into experiments.
