---
title: Context engineering and compaction
round: 3
order: 5
category: Agent memory and context
summary: The context window is a budget. What to put in it, what to load just in time, and how to compact long agent runs without losing the plot.
---

## Short answer

Context engineering is deciding **which tokens the model sees at each step**: instructions, tool definitions, retrieved knowledge, memory, conversation history and tool results. More is not better. Quality drops as context grows and relevant facts get buried, so keep the smallest set of high-signal tokens. **Compaction** is how long-running agents stay within that budget: summarise older history into a compact state, keep recent turns and critical facts verbatim, and continue.

## What competes for the window

| Part | Guidance |
|---|---|
| System prompt | Clear, specific, structured; stable so it caches |
| Tool definitions | Only the tools needed now; concise descriptions |
| Retrieved knowledge | Fewer, better chunks (reranked), with sources |
| Memory | Relevant facts for this task only |
| History | Recent turns verbatim, older turns summarised |
| Tool results | Trimmed; large outputs saved to files and referenced |

## Techniques

- **Just-in-time loading**: give the agent tools to search, list and read, instead of pasting everything up front. Keep lightweight references (file paths, IDs, URLs) in context.
- **Tool-result clearing**: once a tool result has been used, replace it with a short note.
- **Structured notes**: the agent maintains a to-do list or progress file outside the context and re-reads it, which survives compaction.
- **Sub-agents**: delegate a deep search to a sub-agent with a clean context; only its condensed findings return.
- **Cache-friendly layout**: stable content first, changing content last.

## Compaction

Triggered near a threshold (for example 70 to 80% of the window):

1. Keep the system prompt and tool definitions.
2. Summarise older turns into a structured state: goal, decisions made, constraints, open tasks, important identifiers (file names, ticket IDs, URLs), and known failures.
3. Keep the last few turns verbatim.
4. Continue from the compacted context.

What gets lost is usually small but critical: an exact error message, a user constraint stated once, or why an approach was rejected. Test compaction prompts with evals that check those facts survive.

## Measuring

- Task success versus context length.
- Tokens and cost per task.
- "Needle" checks inside your own long runs: does the agent still respect an instruction given early?

## Common mistakes

- Loading every tool from every MCP server into every call.
- Free-form summaries that drop identifiers and constraints.
- Treating a larger context window as a replacement for selection.
