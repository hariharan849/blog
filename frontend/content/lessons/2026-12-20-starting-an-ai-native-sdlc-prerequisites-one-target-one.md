---
title: "Starting an AI-native SDLC: prerequisites, one target, one bottleneck"
date: 2026-12-20
summary: "A practical way to begin moving software delivery to AI: get one team ready, agree on a speed and a quality number, find the stage where work waits longest, and fix only that."
tags: [claude-code, sdlc, coding-agents, engineering-management]
topic: ai
source_id: "web:https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start"
source_url: "https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start"
source_type: article
source_title: "The path to an AI-native SDLC: where and how to start"
source_author: "Anthropic"
---

*Lesson from the article [The path to an AI-native SDLC: where and how to start](https://claude.com/resources/articles/the-path-to-an-ai-native-sdlc-where-and-how-to-start) by Anthropic.*

Anthropic's earlier AI-native SDLC playbook described the end state: every stage of the lifecycle (plan, design, build, test, deploy, maintain) enabled by AI, so that speeding up one stage does not just pile work up at the next. That last point is the whole problem. AI-assisted coding gets more work moving, and then it backs up at code review and at release evidence. This follow-up article, published December 17, 2026, answers the question leaders kept asking after the playbook: how do we actually start?

The answer is deliberately small. You do not change everything at once. You find the stage where work waits the longest, fix it with one team, measure, and then move on to the next one. Before that, one team has to meet a set of prerequisites.

## Before you begin: the prerequisites

You are ready to start when these are true for at least one team.

1. **The team uses Claude Code on real work every week.** The build phase comes first. If you are rolling it out for the first time, make setup effortless: Stripe deployed Claude Code to 1,370 engineers with a zero-configuration setup that worked immediately on every machine.
2. **Agents can read and check your codebase and ticket systems.** Start with a repo where Claude can act with full context, for example one with a repo map that a human has corrected and merged, and a short shared `CLAUDE.md`. Track every session there so you can later build evals from them. Claude should also reach the tools your team uses, internal or third-party. Check how features fit your stack before choosing tools: Code Review, for instance, is part of Claude Ship, which needs GitHub and a Team or Enterprise plan, and Claude Ship is not available with Zero Data Retention, the HIPAA configuration or customer-managed encryption keys. Know whether teams use Claude directly or through a cloud provider, and what must stay inside your network.
3. **Sessions export telemetry to a system you already monitor**, so you can see usage, cost and tool failures per team. This is how you will find bottlenecks, build the business case and catch technical problems early.
4. **Agents have limits before they get more autonomy.** Claude Code's sandbox restricts where shell commands can write and which sites they can reach; internally it cut permission prompts by 84%. Anthropic's own engineers work on remote VMs where agents can reach only an approved list of destinations.
5. **The technical basics are in place.** Tests and the build run with one command so Claude can check its own work. Any code check you keep repeating by hand becomes a verification skill. Claude can query at least one internal system through a tool your team designed, such as an MCP server, so it has real knowledge of your stack and domain.
6. **Someone owns it.** A directly responsible individual (DRI) or a team owns the rollout, and a senior leader has agreed to champion it.

## Step 1: Agree on overall targets

Engineering, security, product and release have to share the same targets, or they end up working at cross purposes. Stage-specific goals are fine, but one overall target keeps the effort focused.

**Pick one number for speed and one for quality.** The speed number exposes the bottleneck; the quality number makes sure the extra speed is not bought by lowering the integrity of what ships. A good target reads like this: in the next 30 days, cut median days from ticket to deploy from 20 to 15 with no increase in regression rate (reverted PRs divided by total merged PRs). The Claude Code team's own target was for most PRs to merge with at most one person involved, author included, without more reverts or incidents. Between June and September, merged PRs to the Claude Code codebase more than doubled while the share that had to be reverted fell by more than 40%. Intercom chose slightly different numbers: average PRs merged per person in R&D, and downtime caused by breaking changes.

PR counts are easy to get and give a directional sense of productivity, but they are imperfect. More organizations are moving to measures of "effective output" that try to capture the value of code delivered; Salesforce built one with Stanford that weighs each commit's quality, complexity and effort.

**Set your risk levels.** Ask a senior engineer and your control owner to sort recent changes into three lists, with a rationale for each: exploration, routine and critical. Base the sorting on regulation, the scope of impact, and your data on past incidents, reverts and fix-forwards. The point is blunt: if every change gets the same level of review, the bottleneck stays. The stated goal should be to move more changes toward needing fewer human approvals. That does not mean the company takes on more risk. It means reviewers concentrate on the risky changes and review lightens on low-risk ones as the data supports it. Stronger safeguards come first: put monitoring guardrails in place and use AI to reduce reviewers' load (for example with automated code review) before you reduce approvals. The Claude Code team used a classifier that flags risky changes from a description of the product and its risks (Claude Approvals, in beta, does this), and they also restructured code, such as slimming the CLI's startup path, to isolate risk in smaller components.

A person can still approve every change; the lists just tell them how closely to look, and the same migration can be low risk in one codebase and high risk in another. Block may merge a thousand agent-orchestrated PRs in a single migration, yet its head of AI capabilities says merges to main and deploys to production always stay with people.

**Build a small eval set.** Evals are test cases that define correct results for your team, and you already have them in your history. Anthropic built its reviewer's eval set from past PRs that caused incidents, along with their reverts and fix-forwards, with engineers who knew the code confirming each bug. Good starting material is incidents, reverts and fix-forwards; bugs that review missed; and review comments that found real problems. If you keep session transcripts, ask Claude to mine them: what tasks people gave it, where they corrected it, and which models, settings and costs were involved. The corrections make excellent test cases. Keep the first set small and the step short.

**Assign owners.** Most organizations need an executive sponsor across engineering, security and assurance who sets priorities and one approach for all teams; a product owner for specs and intent (what to build); a tech lead who writes the review policy; a security lead from day one (Claude Code's security tools run alongside your existing scanners, and `/security-review` plus the open-source security review GitHub Action work even without the managed products); and a platform engineer with a release or change manager to build and run the approval gates.

## Step 2: Find your bottleneck

The output of this step is one bottleneck, with an owner and a baseline. Map the path from idea to production and gather one to three months of data for each stage:

- **Plan:** request created to requirements approved (tracker).
- **Design:** requirements approved to spec approved (tracker or design docs).
- **Build and test:** ready to build to PR ready for review (tracker and PR history).
- **Deploy, CI:** CI triggered to final result, including queue time and reruns (CI history).
- **Deploy, review:** PR ready for review to required approvals complete (PR history).
- **Deploy, release:** PR merged to live in production (PR history and deploy logs).
- **Maintain:** problem detected to fix live in production (incident tracker and deploy logs).

Pick the stage with the longest wait, and make sure it has a willing owner with time reserved every week. Then place yourself on a simple maturity scale: **crawl**, where people prompt; **walk**, where people approve; and **run**, where people set limits and policies.

## What crawl, walk and run look like per stage

**Plan.** The usual problem is that ideas from customers and the field lose context or stall before a product owner decides. Crawl: a product owner drafts a PRD with Claude. Walk: someone asks Claude to draft an `intent.md` with a governed skill, and the product owner accepts or closes it. Run: the product org defines what an intent looks like and ships that definition as a plugin; Claude drafts `intent.md` as the product owner brings in context, and it is merged into the feature branch as the source of truth Claude Code works from.

**Design.** Detail gets lost between plan and design, security, compliance, brand and UX reviews are slow and still miss issues, and teams debate too long before there is anything to try. Crawl: an engineer writes a design doc with Claude, with impact assessments done separately. Walk: an accepted `intent.md` triggers Claude to write one `spec.md` covering requirements and design, applying the policies that security, compliance and privacy teams maintain. Run: plan more in PRs and prototypes than in design docs, which is what the Claude Code team now does; many internal users try the prototypes and the team acts on their feedback, and if Claude rates a launch low risk the team can approve its own security review.

**Build.** Engineers who must guide and approve every step can only juggle a few tasks, and quality varies. Crawl: the engineer agrees the approach with Claude before any code, including which files change and which tests run, then reviews each edit and command. Walk: Claude builds from `spec.md` in auto mode with shared skills, hooks and a well-kept `CLAUDE.md`. Run: engineers run several sessions at once, each in its own environment within set limits and with a clear definition of done.

**Test.** Defects surface late, so people check Claude's work repeatedly. Crawl: engineers run some checks before a PR, inconsistently. Walk: `CLAUDE.md` tells Claude to run build, tests and lint before calling the work done, fix what fails and show the results, with engineers stepping in only for decisions. Run: before a PR opens, Claude also runs verification loops such as `/code-review` to find bugs and `/verify` to check the change works in the app, and evals built from real tasks show whether changes to Claude's setup make its work better or worse.

**Deploy.** CI runs more tests than needed or waits for machines, and there are more PRs than people can review. Crawl: CI runs the same tests on every PR, and engineers review peers' PRs by hand and with Claude. Walk: Claude helps diagnose CI failures and reviews every PR against the team's `REVIEW.md`; engineers use a command like `/ship` to open a PR and let Claude address comments and failed checks; a code owner approves every PR; and a hook blocks Claude's deploy commands until a release manager approves. Run: test impact analysis picks which tests run per PR, PR Steward (beta) handles review feedback and failing checks, and Claude Approvals (beta) uses team-set rules and risk levels to decide who must approve and when Claude may approve.

**Maintain.** Urgent incidents wait for a human, and new vulnerabilities appear between scans. Crawl: people respond to alerts as they come, and scans run before releases or audits. Walk: when a metric leaves its normal range, a script starts Claude with read-only access; Claude investigates and writes an `intent.md`, and the on-call engineer decides to fix now, schedule or dismiss; Claude Security (beta) scans regularly and proposes patches for review. Run: for serious problems Claude opens a PR or starts a pre-approved runbook, Claude Tag is first responder in Slack under human guidance, and every fixed incident and vulnerability type becomes a new eval.

## Step 3: Fix the one bottleneck you picked

Apply the chosen solution to one real change, using your own code and controls, until it is in production and you can compare against the baseline.

One way to do this is a workshop where a pod of four to six people builds a feature together. Scope matters: one core feature on an existing repo with its product owner present. A PRD with eight features is too big; a one-person change is too small for a pod. Prepare early, because some items take longer than the workshop: real but masked example inputs with at least 10 acceptance cases and expected results; your policies and standards in the repo, each with a named owner; repo, CI and production-deploy access for everyone; security, SSO and connector approvals; and everyone in the same room, since remote work tends to collapse into one shared screen. Check the list together two days before. If documents or test cases are missing, change the use case rather than trying to create them during the workshop.

When you run the change, follow the crawl-walk-run progression for your stage. Prompt each step by hand first, then automate the steps that work reliably. Write a policy as a skill before you enforce it, and use a hook for any rule that has no exceptions.

Run any new agent in **shadow mode** first: grade it on your eval set, let it assess live changes without acting, and compare its output with your team's decisions. At Anthropic, new AI reviewers start this way, and people approve their comments until they trust them; Claude Approvals has an observe-only mode for the same reason. Shadow mode can continue after the first change ships, and the eval set should be rerun whenever you change a rule, a skill or the model.

## Compare, standardize and expand

Compare results to the baseline and record the gaps. Add more teams only if you hit the speed target while reverts stay flat. Once the first teams agree on a framework, leaders should back it and help new teams adopt it, because without one standard every team invents its own method. Use the same intent format, review policy and approval gates everywhere, and let teams choose how they work inside those limits and propose changes to the standard. Move private laptop setups into shared skills, plugins and managed settings so the whole company benefits, and give shared plugins clear owners, ideally two or three engineers from different teams, with at least one person holding authority over settings and plugins. Managed settings can then install the plugins for everyone.

The reward for all this is a new bottleneck. Fixing one stage usually exposes the next; Anthropic's Deputy CISO notes that test and CI is, in his experience, the most painful one for teams making this change. That is progress, not failure: each bottleneck removed is a step closer to a fully AI-native lifecycle.

## Common questions the article answers

**Must everything move to Markdown in git?** No. Keep your existing tools, choose one source of truth per artifact (spec, ticket), and link the copies, starting with a link from each record to its commit.

**Will we stop reading code?** For some code, probably, the same way few engineers read assembly today. Each organization should decide for itself.

**How do you make a codebase agent-friendly?** Agents need context and deterministic checks such as tests and lint. For actively changed apps, have Claude draft a repo map (main areas, how to build and test each, conventions, common pitfalls for newcomers) and have the owner correct and merge it. Legacy apps and monorepos also need current documentation Claude can reach, such as API docs, business rules and how key workflows run. If your test command takes more than about two minutes, find a faster subset for the area you are changing.

**Decades-old codebase?** The hardest case. Do not start on the most fragile system; begin with something small like test coverage, on-call triage or one migration.

**One giant monorepo?** It works with more careful setup: start in one package and launch Claude from that directory so it loads the local and root `CLAUDE.md`; give each area its own test and lint commands; block reads of generated and vendored code; add a code intelligence plugin so Claude finds symbols without scanning files; plan cross-package changes first and keep them in one session; and give the shared setup one owner.

**Work spread across many repos and tools?** Before adjusting review, connect Claude to the systems a change touches. Take one real change, list every place holding information about it, let Claude query each under current access rules, and test it with questions your senior engineers can answer. Wrong answers mean fixing the tool or deleting the stale document.

**Changes spanning several teams?** Give the spec a single owner; each team writes a sub-spec that links to it and states its responsibility; compare sub-specs for gaps and overlaps before building. A dedicated intent repo only makes sense when intent spans many repos.

## Key takeaways

- Do not transform the whole lifecycle at once: find the stage where work waits longest, fix it with one team, measure, then move to the next.
- Agree on exactly one speed metric and one quality metric (for example, ticket-to-deploy days with a flat revert rate) shared by engineering, security, product and release.
- Sort changes into exploration, routine and critical so review effort follows risk; add safeguards and AI review before you remove human approvals.
- Build a small eval set from your own incidents, reverts and missed bugs, and run every new agent in shadow mode against it before it acts.
- Standardize what works (intent format, review policy, approval gates, shared plugins with named owners), and expect a new bottleneck, often test and CI, once the first one is gone.
