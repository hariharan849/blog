---
title: "Design with an elephant, review with a goldfish: the architecture of Google's EGM plugin"
date: 2026-12-18
summary: "How the Elephant-Goldfish Model splits spec-driven development between a deep-context drafting agent and fresh-context reviewer subagents, built entirely from Markdown skills, personas and rubrics shared across many coding-agent hosts."
tags: [agents, spec-driven-development, code-review, claude-code]
topic: ai
source_id: "github:google/elephant-goldfish-model"
source_url: "https://github.com/google/elephant-goldfish-model"
source_type: repo
source_title: "google/elephant-goldfish-model"
source_author: "google"
---

*Architecture notes on the GitHub repository [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model).*

The Elephant-Goldfish Model (EGM) is an open-source plugin from Google for AI coding assistants such as Claude Code, Codex, Antigravity, Cursor and GitHub Copilot. It implements spec-driven development, based on Dave Rensin's essay "Elephants, Goldfish, and the New Golden Age of Software Engineering". The idea fits in its tagline: design with an elephant, review with a goldfish. The **elephant** is an agent that holds your project context, requirements and earlier decisions, and drafts the specification. The **goldfish** are reviewer subagents that start with no memory of that conversation and see only the document and the source material it references. **You** resolve the trade-offs and approve the spec before anyone writes code. The point of the split is that a reviewer who shared the author's reasoning tends to agree with it; a reviewer who did not can spot unstated assumptions.

## The problem it is designed around

The repository's architecture document (`docs/designs/architecture.md`) names four failure modes of conversational code generation. *Hallucination cascades*: one thread interviews you, designs and codes, accumulating speculation it then validates instead of questioning. *Premature implementation*: agents jump to writing code in nearby files, skipping architecture, simplicity checks and reuse. *Chat dump fatigue*: long specs and reviews pasted into chat clutter history and degrade the model's context. *Documentation drift*: design documents rot as the code moves on. Each part of EGM answers one of these.

## Four layers, all Markdown

EGM ships no server and no runtime of its own. It is four layers of text that the host agent loads:

```text
 skills/ (slash commands)            agents/ (reviewer personas)
   egm  ─ router                        zoom_out, comprehension, design_critic,
   egm-brainstorm ─ 7-lens swarm        structural, style, codebase_details,
   egm-draft ─ section by section       implementation_readiness,
   egm-review ─ stages 5-9 ──spawns──►  inventive_catalyst, synthesizer,
   egm-review-loop, egm-resolve         bootstrap_orchestrator
   egm-drift-report, egm-bootstrap
   egm-lite                                      │ load rubrics
        │ write files                            ▼
        ▼                            resources/document_standards/
 concepts_brief.md → docs/designs/<feature>.md → *_report.md
        (living specs in the repo, checked for drift later)
```

The **skills layer** (`skills/`) holds the workflows as `SKILL.md` files: `/egm` picks or resumes a workflow from the conversation; `egm-brainstorm`, `egm-draft`, `egm-review` and `egm-resolve` form the main pipeline; `egm-review-loop` dispatches a chosen group of reviewers for any document; `egm-drift-report` compares checked-in docs with current code; `egm-bootstrap` documents an existing codebase bottom-up; and `egm-lite` fast-tracks small changes and bug fixes. The **personas layer** (`agents/`) holds stateless system prompts for each goldfish reviewer, plus the synthesizer that merges reviewer output and the bootstrap orchestrator. The **document standards** (`resources/document_standards/`) are versioned rubrics such as the feature-spec, zoom-out, implementation-readiness and Heilmeier standards; reviewers load them, so evaluation criteria live in one place. The **living documentation** layer is the user's own `docs/designs/` directory, where approved specs are checked in next to the code.

## The pipeline

Work moves through five phases. In brainstorming, the elephant interviews you to pin down a core hypothesis, then sends a seven-lens goldfish swarm in parallel to try to shoot it down, and writes the agreed direction to `concepts_brief.md`. Drafting turns the brief into `docs/designs/<feature>.md` one section at a time, pausing for your approval after each. Review runs fresh-context reviewers. You then resolve findings, with `egm-resolve` classifying each one as propose fix, contest, escalate or decline, and submit the spec as a pull request for human review. Only after approval does a coding agent implement against the spec and its declared file boundary, and drift reports later check that docs and code still agree.

The review is the most carefully engineered part. It runs in numbered stages, each delegated to fresh subagents and each writing its own report file:

- **Stage 5, initial zoom out:** a zoom-out reviewer and an inventive-catalyst reviewer (which looks for false compromises) read the whole document.
- **Stage 6, comprehension test:** one reviewer reads only the document, with no linked files and no rubric, and paraphrases it back. If the paraphrase is wrong, the document is not self-contained. This stage is always dispatched directly, never through the synthesizer, because merging would lose the paraphrase.
- **Stage 7, critic review:** design, structure and style reviewers check the feature part against the feature-spec standard.
- **Stage 8, intermediate zoom out:** a second high-level pass that also audits what the earlier stages added.
- **Stage 9, implementation readiness:** readiness, codebase-detail and style reviewers check the implementation plan against the real code.

The skill first finds the boundary between a document's feature spec and its implementation plan, so presets can review only one part. Interactive mode stops after each stage with a single-question gate (continue, resolve with the agent, edit the doc yourself, or pause), and each stage can be re-run at most once after edits. An uninterrupted mode runs all stages and consolidates findings into Blocker, Major and Nit items with a traceability matrix, where every Blocker and Major must cite a file and a heading or quote, or be marked unverified. A reviewer that fails is retried once and otherwise recorded as not run.

## Design decisions worth noting

**Artifact-first output.** Every brief, draft and report is written to a file and linked from chat, never dumped into the conversation, which keeps the elephant's context healthy.

**Fresh context is a hard requirement.** If the host cannot create subagents without the parent conversation, EGM stops the review rather than run a weaker one in the same thread. Running all review prompts in one session was explicitly rejected because the model would validate its own mistakes.

**Phase write boundaries are honest about enforcement.** Phases 1 to 4 should write only design and review files; production code belongs to implementation. The design states plainly that this is an instruction, not something the host enforces, and gives an acceptance test: try writing a disposable file outside the allowed list and see whether the host refuses.

**Markdown instead of MCP.** The authors considered shipping an MCP server and rejected it: local servers add processes and platform failures, remote ones add hosting and auth, and emulating subagents inside a server would move model credentials and orchestration outside the host's permission model. Markdown skills run inside each host's own permissions.

**One source, many hosts.** The same `skills/`, `agents/` and `resources/` serve every host, with thin per-host manifests and adapters alongside (`.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `com.github.copilot/`, `.windsurf/`). `scripts/pack_plugin.py` builds runtime packages for each target from an explicit allowlist, leaving out tests, workflows and website files. New hosts must show real installation and workflow evidence before support is claimed.

The project dogfoods its own process: features go through a design-doc pull request in `docs/designs/` before an implementation pull request, and the test suite in `tests/` checks things like front matter, link integrity, skill load limits, documentation sync and per-host adapters, with CI workflows in `.github/workflows/` plus a separate Astro site in `site/`.

## Key takeaways

- Separate the agent that drafts with full context from reviewers that see only the document; independence is what makes review catch assumptions.
- A comprehension test, where a fresh reader paraphrases the spec back, is a cheap check that a document stands on its own.
- Keep long outputs in files, not chat, and keep approved specs in the repository so they can be checked for drift.
- Building the whole system from Markdown skills, personas and shared rubrics lets one source run on many agent hosts inside their own permission models.
- Be explicit about which guarantees are enforced by the host and which are only instructions, and refuse to run when a core guarantee such as fresh context is missing.
