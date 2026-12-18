---
title: "A serverless job-search agent: Rust, GitHub Actions and a static PWA"
date: 2026-12-18
summary: "How job-finder runs a scheduled Rust agent on GitHub Actions, uses Groq web search and LLM scoring, and keeps all its data in one JSON file served from GitHub Pages."
tags: [agents, rust, github-actions, serverless]
topic: ai
source_id: "github:sandeep-miriyala/job-finder"
source_url: "https://github.com/sandeep-miriyala/job-finder"
source_type: repo
source_title: "sandeep-miriyala/job-finder"
source_author: "sandeep-miriyala"
---

*Architecture notes on the GitHub repository [sandeep-miriyala/job-finder](https://github.com/sandeep-miriyala/job-finder).*

job-finder is a personal job-hunting assistant built by Sandeep Miriyala. Four times a day it searches the web for new job postings that match a profile, scores them, drafts cover letters for the best ones, collects AI industry news, and publishes everything to a dashboard that installs as an app on a phone. What makes it worth studying is not the job search itself but the architecture: there is no server, no database and no cloud account beyond GitHub and a free LLM API key. A scheduled GitHub Action is the compute, GitHub Pages is both the web host and the database, and the browser holds the user's private state.

## The components

```text
 GitHub Actions (cron, hourly check)
        │  "has this time slot run today?"  ◄── reads live jobs.json
        ▼
 Rust agent (agent/src/main.rs, news.rs)
   ├─► Groq web search (gpt-oss + browser_search) ──► job candidates
   ├─► Google Alerts RSS (optional, no LLM)       ──► job candidates
   ├─► keyword score + Groq scoring / cover letters
   └─► Google News RSS ──► AI news + Groq briefing
        │
        ▼ writes site/jobs.json
 GitHub Pages (site/: index.html, sw.js, manifest, jobs.json)
        │
        ▼
 Browser PWA ── statuses in localStorage, Backup/Restore file
```

There are four pieces. `profile.json` at the repository root is the configuration: the candidate's summary, the list of search lines written like Google queries (`site:naukri.com .NET technical lead Hyderabad`), core and AI skills, preferred titles and locations, and limits such as maximum post age. The agent in `agent/` is a single Rust binary (Tokio, reqwest with rustls, serde, chrono-tz, regex) split into `main.rs` for jobs and `news.rs` for news. The site in `site/` is one static `index.html` dashboard with a service worker and web manifest so it works offline and installs as a PWA. The workflows in `.github/workflows/` run the agent (`job-agent.yml`), a quality gate with formatting, tests, Clippy and a dependency audit (`quality.yml`), and a daily fork and star report.

## One file as the database

The most unusual decision is where state lives. There is exactly one data file, `jobs.json`, and its source of truth is the copy already published on GitHub Pages. At the start of every run the agent downloads the live `jobs.json` (with a size cap), so jobs, run history and news from earlier runs carry over. It then adds new jobs, drops jobs older than the configured age and news older than seven days, and writes the file back into `site/` to be deployed with the page. Nothing is committed to the repository and no external store is needed.

The user's own progress (applied, interview, offer, rejected, edited letters) is deliberately not in that file, because the file is public. It lives in each browser's local storage. Moving it between devices is done with a Backup file and a Restore that merges per job, newest change wins.

## The run, step by step

A run starts by asking Groq which models the API key can use, so a retired model never breaks the agent. Search runs on the `gpt-oss` models with Groq's `browser_search` tool, falling back to the 20B model and then the Compound models when a daily quota is used up; a model that hits its daily limit is marked exhausted for the rest of the run instead of being retried. Scoring and letters run on Qwen models first, so the search models keep their tokens. If every model is exhausted, the run carries on with keyword scores alone.

Each run uses only a couple of the search lines and rotates through the rest on later runs, always including one LinkedIn line, so the whole list is covered every two days inside the free tier. The agent never calls job-board APIs or loads job-board pages itself; it only sees what the hosted search returns. Optional Google Alerts RSS feeds add more results without using any LLM tokens, and they are restricted to HTTPS Google Alerts URLs with redirects turned off.

Candidates are then cleaned: duplicates are removed by an ID derived from the URL, non-job pages are filtered out, relative dates like "3 days ago" are turned into real dates, old postings are dropped, and with `require_skill_match` jobs that mention none of the profile's skills are discarded. Every new job gets a deterministic keyword score, then an AI score with a reason and missing skills. Jobs scoring 60 or more get a drafted cover letter, and a recruiter email is picked up only if the posting itself shows one. Phone numbers are scrubbed from saved letters because the dashboard is public.

## Scheduling around an unreliable cron

GitHub often runs scheduled workflows late or skips them, and the design works around that instead of trusting it. The workflow fires every hour from 10:11 AM to 11:11 PM IST, and a cheap first job maps the current IST hour to one of four daily slots. It reads the `runs` log inside the live `jobs.json` and only starts the expensive Rust job if that slot has not run yet today. A dropped trigger is caught up an hour later, and a skipped check costs seconds. The build, Pages upload and deploy all happen in one job, with one retry of the deploy if GitHub's artifact service is slow, and the Rust build is cached on `Cargo.lock`.

The dashboard's "Find jobs now" button simply opens GitHub's own Run workflow page, so the static site never holds a token. It then polls `jobs.json` every 30 seconds until the new results appear.

## Key takeaways

- A scheduled CI job plus static hosting can replace a server and a database for small personal agents.
- Using the published output file as the system's state removes a whole storage layer, at the cost of making that data public, so private state moves to the browser.
- Make scheduled work idempotent: run checks often and decide from recorded state whether the real work is still needed.
- Design for free-tier limits: discover available models, rotate queries, fall back between models and degrade to non-LLM scoring.
- Keep secrets out of the front end entirely by reusing the platform's own UI (GitHub's Run workflow page) for privileged actions.
