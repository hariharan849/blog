---
title: "Claude Code slash commands: writing your own and the built-ins worth knowing"
date: 2026-12-20
summary: "How custom Claude Code commands are configured through their frontmatter, and a guided tour of the built-in slash commands grouped by what they help you do."
tags: [claude-code, coding-agents, developer-tools, productivity]
topic: ai
source_id: "web:https://github.com/shanraisshan/claude-code-best-practice/blob/main/best-practice/claude-commands.md"
source_url: "https://github.com/shanraisshan/claude-code-best-practice/blob/main/best-practice/claude-commands.md"
source_type: article
source_title: "Commands Best Practice (Claude Code Best Practice)"
source_author: "shanraisshan"
---

*Lesson from the article [Commands Best Practice (Claude Code Best Practice)](https://github.com/shanraisshan/claude-code-best-practice/blob/main/best-practice/claude-commands.md) by shanraisshan.*

shanraisshan's Claude Code Best Practice repository keeps a reference page on commands, checked against Claude Code v2.1.353 as of December 20, 2026. It covers two things: the frontmatter fields you can put at the top of a custom command (the page uses "command" and "skill" interchangeably: both are Markdown files Claude Code can load) and the 101 built-in slash commands Claude Code ships with. The page is a big table. This lesson turns it into something you can read once and keep in your head: what the fields let you control, and which built-in commands matter for daily work.

## Writing your own command: the frontmatter

A custom command is a Markdown file whose YAML frontmatter tells Claude Code how to list it, when to load it and what it may do. None of the 20 fields is required, but a few do most of the work.

**Discovery.** `name` is what appears in the `/` menu and defaults to the directory name. `description` is the one field the page marks as recommended, because it is shown in autocomplete and is also what Claude reads to decide whether to invoke the command on its own. If you leave it out, Claude Code uses the first non-empty line of the body. `when_to_use` adds trigger phrases or example requests and is appended to the description. The two together are cut off at 1,536 characters in the listing, so the page's advice is to put the key use case first.

**Arguments.** `argument-hint` is the hint shown while typing, such as `[issue-number]` or `[filename] [format]`. `arguments` names positional arguments so the body can refer to them as `$name`; it accepts a space-separated string or a YAML list, and names map to positions in order.

**Who can trigger it.** Two switches control this, and they are easy to confuse. `disable-model-invocation: true` stops Claude from running the command by itself, and also keeps it from being preloaded into subagents or run when a scheduled task fires with it as the prompt. You can still type `/name`. `user-invocable: false` does the opposite: it hides the command from the `/` menu and Claude Code will not run it when you type it, so it becomes background knowledge Claude can draw on. `paths` narrows automatic loading further with glob patterns, so a skill only loads when Claude works on matching files. The patterns are relative to the current working directory, and files outside it never match.

**Permissions for one turn.** `allowed-tools` lists tools Claude may use without asking during the turn that invokes the command; `disallowed-tools` removes tools from the pool, which suits autonomous commands that must never touch certain tools. Both are temporary: the grant or restriction clears as soon as you send your next message.

**How it runs.** `model` and `effort` change the model and effort level for that invocation only. `model` applies when you run `/name` yourself; when Claude picks the skill automatically, the session keeps its current model, and a model blocked by your organization's allowlist is ignored. `effort` lasts for the rest of the current turn and does not override the `CLAUDE_CODE_EFFORT_LEVEL` environment variable. `context: fork` runs the command in a forked subagent, `agent` picks which subagent type, and `background` (default `true`) decides whether that fork runs in the background or the invoking turn waits for its result. `shell` chooses `bash` or `powershell` for inline `` !`command` `` blocks.

**Extras.** `hooks` registers hooks when the command is invoked, and they keep running for the rest of the session. `metadata` is a free-form map for your own tooling that Claude Code ignores. `license` and `compatibility` come from the Agent Skills spec; Claude Code accepts them but does not act on them.

## The built-in commands, by job

The page lists 101 official commands across a dozen categories. Most people need a small subset, so here they are grouped by the problem they solve.

### Managing context and the conversation

These are the commands you will use most. `/context` draws context usage as a colored grid and suggests what to trim, such as heavy tools or bloated memory; `/context all` expands the per-item breakdown. `/compact [instructions]` frees space by summarizing the conversation so far, optionally with a focus, while `/clear` starts fresh (pass a name to label the old conversation for `/resume`). `/autocompact` sets how full the window gets before compaction happens automatically, for example `500k`, or `auto` for the model's default.

To explore without losing your place, `/branch` copies the conversation at this point and switches you into the copy; `/resume` brings back any earlier conversation or opens a picker. `/rewind` (also `/checkpoint` or `/undo`) rolls back the conversation, the code, or both to an earlier point. `/btw` asks a side question that is not added to the conversation, and `/recap` gives a one-line summary of the session.

### Running work in parallel

Several commands turn one session into many. `/subtask <task>` spawns a forked subagent that inherits the whole conversation, works in the background and reports back into this conversation. `/fork` instead copies the conversation into a separate background session while you keep working here. `/background` detaches the current session to run as a background agent and frees the terminal; `/stop` stops a background session you are attached to, and `/tasks` shows background work, including finished subagents. `/goal <condition>` makes Claude keep working across turns until the condition is met.

### Planning and reviewing code

`/plan` has Claude write a plan before it starts, for example `/plan fix the auth bug`. `/diff` shows the changes in your working tree, including Claude's edits. `/review` (an alias of `/code-review`) reviews the current diff or a PR, branch or path, with effort levels from `low` to `max` and flags such as `--fix` and `--comment`. `/code-review ultra`, also reachable as `/ultrareview`, runs a deep multi-agent review in a cloud sandbox. `/security-review` checks the diff between your branch and the origin default branch for problems like injection, auth issues and data exposure. `/init` writes a starter `CLAUDE.md`, and can carry over Codex or Gemini CLI configuration through `/import`.

### Models, effort and cost

`/model` switches models and saves the choice as your default (press `s` in the picker to switch for this session only). `/effort` sets the effort level from `low` to `xhigh` or `max`, where `max` is session-only. `/fast` toggles fast mode, even mid-turn. `/usage` (aliases `/cost` and `/stats`) shows session cost, plan limits and activity. The page also notes that the advisor tool behind `/advisor` is deprecated and turns off in January 2027.

### Extending Claude Code

`/mcp` manages MCP servers, and `/mcp reconnect all` retries every server that failed or needs sign-in. `/plugin` installs and toggles plugins and `/reload-plugins` applies changes without a restart. `/skills` lists skills and lets you sort them by token count, `/reload-skills` picks up skills changed on disk, and `/skill-doctor` shows what each skill costs in context and how often it is used, which helps you decide what to turn off. `/hooks` shows hook configuration and `/memory` edits `CLAUDE.md` files and auto memory.

### Remote and cloud

`/remote-control` (alias `/rc`) lets you drive this session from claude.ai, `/teleport` pulls a cloud session into your terminal, and `/desktop` continues the session in the desktop app. `/schedule` sets up cloud scheduled tasks conversationally, and `/autofix-pr` starts a cloud session that watches the current branch's PR and pushes fixes when CI fails or reviewers comment. `/install-github-app` sets up the Claude GitHub App and optional Actions workflows.

### Configuration and the rest

`/config` opens settings, and `/config key=value` sets one directly, which also works in non-interactive `-p` mode. `/permissions` manages allow, ask and deny rules and shows recent auto mode denials. `/statusline` configures the status line from a description, `/theme` and `/color` change the look, and `/terminal-setup` installs a Shift+Enter newline binding in editors such as VS Code and Cursor. For troubleshooting there are `/status`, `/help`, `/changelog` and `/bug`. `/heapdump` writes a memory snapshot, but the page warns not to share the `.heapsnapshot` file because it contains your conversation and credentials; share only the diagnostics JSON. Finally, bundled skills such as `/debug` can appear in the slash menu, but they are skills, not built-in commands.

## Key takeaways

- A custom command is a skill: its `description` (plus `when_to_use`, capped at 1,536 characters together) decides whether Claude finds and uses it, so lead with the main use case.
- `disable-model-invocation` keeps a command manual-only, while `user-invocable: false` hides it and makes it background knowledge; `paths` limits automatic loading to matching files.
- Tool grants, model and effort set in frontmatter are scoped to the invoking turn, and `context: fork` runs the command in a subagent.
- For daily work, learn the context commands (`/context`, `/compact`, `/clear`, `/rewind`, `/branch`) and the review commands (`/plan`, `/diff`, `/review`, `/security-review`).
- `/subtask`, `/fork` and `/background` are three different ways to parallelize: a subagent that reports back, a separate background copy, or the current session moved to the background.
