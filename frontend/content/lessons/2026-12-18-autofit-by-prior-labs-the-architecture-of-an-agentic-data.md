---
title: "Autofit by Prior Labs: the architecture of an agentic data scientist inside Claude Code"
date: 2026-12-18
summary: "How the Autofit plugin runs a headless Claude Code agent in a background session host, scores every TabPFN experiment on locked cross-validation folds, and lets the user steer and approve through MCP tools, hooks and a sidebar."
tags: [agents, claude-code, tabular-ml, mcp]
topic: ml
source_id: "github:priorlabs/autofit"
source_url: "https://github.com/PriorLabs/autofit"
source_type: repo
source_title: "PriorLabs/autofit"
source_author: "PriorLabs"
---

*Architecture notes on the GitHub repository [PriorLabs/autofit](https://github.com/PriorLabs/autofit).*

Autofit, from Prior Labs, is an open-source Claude Code plugin for prediction problems on tables: churn, demand, delivery times, pricing and similar. It is built around TabPFN, Prior Labs' tabular foundation model, which is pre-trained on synthetic datasets and gives strong predictions on a new table in one pass, without training or hyperparameter tuning. Autofit's job is to beat plain TabPFN by spending a budget of experiments on what can still add signal: domain features, lookups into other tables, target transformations and TabPFN settings. Architecturally it is an interesting example of a plugin that runs a second, long-lived agent in the background while the user keeps chatting with Claude Code in the foreground.

## The shape of the repository

Everything that installs lives in `plugins/autofit/`, described to Claude Code by `.claude-plugin/plugin.json`, which also declares the network hosts it needs. The rest of the repository is a marketplace manifest, a large test suite in `tests/` and live QA scenarios in `qa/`. Inside the plugin:

- `skills/autofit/SKILL.md` teaches the foreground Claude how to frame a task, start and follow a session, pass on the user's steering and report results. It is explicit that Claude never writes experiments or edits session files itself.
- `.mcp.json` registers two MCP servers: the plugin's own `autofit` server (started through `hooks/mcp_server.sh`) and Prior Labs' hosted TabPFN documentation server.
- `hooks/` holds a `SessionStart` hook that installs the Python package from the plugin's own `uv.lock` on first run (and again when the plugin changes) and puts this install's `autofit` CLI first on the shell's PATH, plus `register.ts`, a TypeScript module that draws the sidebar, the approval card above the prompt and the footer label using Claude Code's plugin UI.
- `src/autofit/` is the Python package, split into `core/` (the modelling loop) and `session/` (running and steering it in the background).

## Two agents and a session host

```text
 User ⇄ Claude Code (foreground, SKILL.md)
            │ MCP tools / `autofit` CLI          register.ts sidebar ◄── progress
            ▼
 session/control.py ──Unix socket, JSONL──► session/host.py (own process)
                                               │ runs core.Autofit in a thread
                                               ▼
                                core/agent.py: `claude -p` headless agent
                                               │ writes train.py, runs `python run.py`
                                               ▼
                    core/worker.py gate (budget, pause, approval)
                                               │
                                               ▼
                    core/evaluate.py + server_cv.py ──► TabPFN API (locked folds)
                                               │
                           experiments.jsonl, ensemble.py, report, live page
```

When a run starts, `session/control.py` launches `session/host.py` as its own process, so the fit carries on when the foreground conversation or the MCP client goes away. The host runs the core `Autofit` estimator in a background thread and listens on an owner-only Unix socket named in the session's `session.json`. Clients (the MCP server and the `autofit` CLI share the same `control.py` functions) send one JSON command per line, such as `fit`, `continue`, `steer`, `approval`, `decide`, `pause`, `budget` or `stop`, and each command declares which lifecycle states it is valid in (idle, fitting, fitted, interrupted, failed). Every event is appended to `events.jsonl`, and sessions are directories on disk, so a run can be listed, resumed or inspected later.

The experimenting agent is a second Claude Code process. `core/agent.py` runs `claude -p` headless with stream-JSON input and output, so one process holds the whole conversation: the first prompt, continue prompts while budget remains, and an interrupt to stop. It uses the user's own Claude Code login (or an API key), deliberately ignores the user's own settings, hooks, plugins and MCP servers (`--setting-sources ""` and `--strict-mcp-config`), and restricts its tools. Its spend is estimated from token usage during the run and replaced by Claude Code's reported cost at the end of each turn.

Steering is the subtle part. A message on stdin would only reach the agent after its entire turn, which is the whole run, so steers are written as files into an inbox, and a `PostToolUse` hook (`steer_hook.py`, standard library only so it adds no latency) hands any waiting steer to the agent after every tool call. A `PreToolUse` hook on Bash closes stdin so heredoc commands cannot hang.

## Experiments as scripts behind a gate

Each experiment is a self-contained `train.py` that the agent runs as `python run.py train.py` through a shim. Before anything heavy is imported, `worker.py` calls the gate in `steering.py`, which reads `_control.json` in the working directory: it waits while the run is paused, and in approval mode writes a pending file and waits for the user's approve, edit or skip answer, which the sidebar card or chat writes back. The budget is checked here too. Because all of this is files, the host, the CLI and the UI share state without a database.

Comparability is enforced by `core/evaluate.py`. Validation folds are fixed before the first experiment and every experiment is scored on the same rows; transformations are fitted on training rows only so nothing leaks. `server_cv.py` sends all cross-validation splits to the TabPFN API as one job, after fitting each split's preprocessing locally. `usage.py` asks the API for a cost estimate before predicting, since predictions consume the account's daily and monthly tokens while fits and uploads do not, so the final model can always be built. `postprocess.py` handles metrics that score something the model does not predict directly, such as cut points for quadratic weighted kappa.

The run follows a fixed arc: frame the task (metric chosen from what the predictions are for, validation designed from whether rows are independent, grouped or time-ordered, checks for leakage and ID columns), score plain TabPFN as the baseline, optionally run a few proven configurations, iterate one idea at a time with each experiment able to build on an earlier one, then `ensemble.py` greedily blends the best experiments using their out-of-fold predictions. The winner is retrained on all the data, and `session/scoring.py` predicts new rows or scores a held-out test set the loop never saw.

## Reports you can trust

Reporting is split so the language model never invents a number. `report_facts.py` computes every number once into `report_facts.json`. `report_text.py` has a model write the summary from those facts and then checks that every number in the text appears in the facts with the same sign and unit, falling back to a template if not. `report_html.py` renders one self-contained HTML page with inline SVG charts and no scripts or network. While a run is in progress, `session/live.py` rewrites a live page that reloads itself, so any browser can follow along without a server. `diffs.py` shows each experiment's change against the script it built on, the same diff the approval card, the CLI and the report display.

## Key takeaways

- Run long agent work in its own host process and talk to it over a local socket, so the foreground chat stays free and sessions survive disconnects.
- Isolate the worker agent from the user's environment and deliver mid-run guidance through a post-tool-use hook, because stdin only arrives at the end of a turn.
- Put user controls (pause, approval, budget) in a stdlib-only gate in front of every experiment, sharing state through files.
- Fix validation folds before the first experiment and fit transforms on training rows only, so every score is comparable and leak-free.
- Compute report numbers in code and verify LLM-written text against them before showing it.
