---
title: "Anatomy of an AI software factory: eight stations around ordinary coding agents"
date: 2026-12-18
summary: "How to turn several parallel coding agents into a repeatable process with tickets, specs, isolated worktrees, an independent evaluator, merge gates and a record that improves the line."
tags: [agents, software-factory, claude-code, workflow]
topic: ai
source_id: "web:https://www.dailydoseofds.com/p/anatomy-of-an-ai-software-factory"
source_url: "https://www.dailydoseofds.com/p/anatomy-of-an-ai-software-factory"
source_type: article
source_title: "Anatomy of an AI Software Factory"
source_author: "Avi Chawla"
---

*Lesson from the article [Anatomy of an AI Software Factory](https://www.dailydoseofds.com/p/anatomy-of-an-ai-software-factory) by Avi Chawla.*

Avi Chawla starts from a familiar experience. One coding agent works fine: you give it a task, read the diff and decide. Open a second and third session and for an hour it feels like triple the output. Then two agents edit the same file and one silently overwrites the other, every session reports "done", and the afternoon goes on reading diffs to find out which claims are true. Teams shipping at much larger scale use the same models; what they have is a process around the agents that decides who works on what, checks the work with something other than the agent that wrote it, and stops bad changes before they land. He calls that process an AI software factory, builds one as a Claude Code plugin, and runs real tickets through it on a small demo app.

He cites Lauren Tan, a principal engineer at SpaceX, who shipped 3,127 pull requests to production in one month while her team shipped about 11,000 with roughly half a percent reverted. She does not read the diffs: every correction she makes to an agent becomes a deterministic check, and her review is now of the evidence those checks produce. The article also points to Stripe, whose agents produce over a thousand merged pull requests a week, each human-reviewed, and Spotify, which reports millions of automated maintenance changes merged, mostly without a human.

## Why "factory"

In a car plant, a chassis moves through stations that each do one job the same way every time. Three ideas make that work: each station has written instructions (standard work), each station checks its own output so defects are caught where they happen, and anyone can stop the line (the andon cord). There is also a process engineer who never builds a car but measures the line and changes the stations; a better line improves every car after the change. Software already automated most of this with CI/CD. The station that stayed manual was the first one, a person turning a task into code, and coding agents now automate that. The idea is old: a "software factory" was proposed in 1968 and Hitachi opened one in 1969, but writing code was still craft then.

The hard part is many agents changing one codebase, which fails in three ways. Physical collisions happen when agents share a checkout and edit the same files or break each other's test runs. Logical collisions survive separate copies: two branches each work alone and conflict when combined. The hardest to see is self-grading: Anthropic found agents asked to grade their own output reliably praise it, while a separate, skeptical agent grades far more honestly. A factory answers each with one part: isolated stations, a merge queue, and an independent inspector.

He also places the factory relative to two lower layers. The agent loop is the model calling tools until a task is done; the harness (Claude Code, configured by `.claude/`) wraps that loop with tools, memory and guardrails and is one worker at one workstation. A factory joins many workstations into a defined process with checks between them and a record of everything that passed. An agent looping overnight is still one station, and a team of agents with no independent checks is missing the inspection station.

## The eight parts

Each part is a plain file, so the whole factory fits in a small tree: the factory itself is a plugin (`plugins/factory/` with `agents/`, `skills/`, `hooks/` and a CLI in `scripts/cli.ts`), and each project keeps only its own state in `factory/` (`config.json`, `tickets/`, `specs/`, `runs/`, `evidence/` and `kaizen.md`). That split means you can reset the ledger without touching the factory, or change the factory without losing history. One skill, `/factory:run`, is the line supervisor: it moves tickets between stations, launches agents in parallel where possible, and never writes product code.

1. **Intake.** A ticket is a Markdown file in `factory/tickets/`, written by hand or created from a GitHub issue labeled `factory`, so work enters without anyone typing a prompt.
2. **The ledger.** Each ticket carries a status from ready to merged, like a kanban card. Only the supervisor updates it, so parallel agents never fight over the board.
3. **The work order.** A spec-writer agent turns each ticket into three to six acceptance criteria, each naming the test or screenshot that will prove it, and flags a person if the ticket is ambiguous instead of guessing.
4. **Isolated stations.** Each builder works in its own git worktree on its own branch; one line, `isolation: worktree`, in the builder's definition sets that up.
5. **Builders.** One fresh session per ticket implements the spec, adds tests, runs checks and commits. Rework goes to a new session that gets earlier work through git and the inspector's feedback in its prompt.
6. **Independent inspection.** A read-only evaluator that never saw the build reruns the tests, screenshots the running app and checks each criterion against its own evidence. With no edit tools it can report a problem but never quietly fix it.
7. **Gates and the merge queue.** Two hooks act as the andon cord: `check-edit.sh` runs a fast type check after every edit (in the first run it caught a builder importing functions it had not written yet), and `builder-gate.sh` stops a builder from finishing while checks fail or work is uncommitted, with a cap so it cannot loop forever. An approver agent then decides whether a change merges or goes to a person; schema changes, the factory's own configuration and dependency edits always go to a person. Approved changes merge one branch at a time with checks rerun on the combined code. These deterministic steps live in the CLI, not in an LLM.
8. **Measurement.** Every ticket leaves a run record in `factory/runs/` with timing, build rounds, evaluator verdicts and outcome, and problems with the factory go into `factory/kaizen.md`. Fixing an agent's instructions improves every later ticket.

## One ticket through the line

Ticket T-002 on the demo paper-tracker asks for a search box that filters papers by title or author as you type. The spec writer produced six criteria, for example that typing "dao" shows exactly three papers, one of them matching only through its authors (checked by an end-to-end test), and that at 1280px and 390px, in light and dark themes, the box appears above the list with a visible focus ring when reached with Tab (checked by screenshot). The builder, working in its own worktree beside two others, added the box, filtering and an empty state, wrote five Playwright tests and reported honestly that it had not checked the focus ring by eye. The evaluator ignored the report, reran both suites, took four screenshots and wrote its own script to tab into the box, closing the gap and passing every criterion with evidence. The approver's escalation check found eight files and 171 changed lines tripping none of the hard rules, read the diff and approved. Because another ticket had merged minutes earlier, the merge queue reran checks on the combined code before committing. Spec to merge took nine minutes, all recorded in `factory/runs/T-002.json`. Running two tickets in parallel (search and a dark-mode toggle) produced a consolidated pull request with before-and-after screenshots.

## Bringing it to your own repo

The plugin installs at project scope with two commands, and `/factory:init` finds your install, check, end-to-end and screenshot commands, runs each to confirm it works, and writes them into `factory/config.json` along with builder permissions and the paths that must always go to a person, such as migrations, auth and CI config. The one hard requirement is a single check command (type checks and tests, about a minute) that passes on a clean checkout, because every station verifies against it. Headless runs ignore the project's `.claude/settings.json` until the folder has been trusted once interactively. Every station uses your Claude plan, and one ticket means at least four agent sessions, so start with one small, well-specified ticket and add parallel builders only as fast as you can review what escalates: a factory that outruns its reviewers just builds a queue of unreviewed changes.

## Key takeaways

- An AI software factory is not a smarter agent but a process around ordinary agents: stations, independent checks, a way to stop and a record of every run.
- Define done before anyone builds, as checkable acceptance criteria tied to tests or screenshots.
- Give every builder its own worktree and merge one branch at a time with checks rerun on the combined code.
- Never let the builder grade its own work; a read-only evaluator collects its own evidence and hard rules decide what a person must see.
- Record every run and improve the line itself, so one fix to an agent's instructions improves every later ticket.
