---
title: "Inside Strands Factory: how the Strands team runs an autonomous software factory"
date: 2026-12-18
summary: "How Strands Factory splits credentials from a persistent sandbox, lets one orchestrator delegate to fresh-context subagents, uses a critic to decide when work is done, and built a Rust SDK from a well-defined spec."
tags: [agents, software-factory, security, aws]
topic: ai
source_id: "web:https://strandsagents.com/blog/introducing-strands-factory"
source_url: "https://strandsagents.com/blog/introducing-strands-factory"
source_type: article
source_title: "Strands Factory: how we build software with autonomous agents"
source_author: "Arron Bailiss and Murat Kaan Meral"
---

*Lesson from the article [Strands Factory: how we build software with autonomous agents](https://strandsagents.com/blog/introducing-strands-factory) by Arron Bailiss and Murat Kaan Meral.*

Arron Bailiss and Murat Kaan Meral describe Strands Factory, the open-source reference architecture the Strands team uses for its own software development. A software factory, in their definition, is an autonomous agent system that does development work: events, schedules and people trigger it, its sessions are durable so it can work on one task for hours, and it takes on as much of the lifecycle as it can, from triage and bug reproduction to fixes, reviews and codebase upkeep. It is built on the Strands Harness and Harness SDK and runs in your own AWS account on Amazon Bedrock AgentCore Runtime. The team's own deployment, an agent called Strandly, built the Rust version of the Strands Harness and Harness SDK released alongside it.

## What it does and where you reach it

You ask in plain language wherever you already work: a mention on a GitHub issue or pull request, a Slack message, a chat in the terminal, or an editor connected over ACP or MCP. The agent works out what kind of job it is, does the work in its own sandbox, and replies in the same place. On Strands it reviews pull requests, reproduces bug reports, triages issues, turns issues into pull requests with tests, ports changes between the SDK languages, checks dependency bumps and drafts release notes. Its reviews test behaviour rather than just reading code: when it suspects a problem it runs the same experiment against the base and head commits, and when it suggests a replacement test it first confirms that test passes on the branch.

Every surface has its own small ingress service that checks who is calling before a request reaches the agent. Sessions are durable and scoped: each issue, pull request, Slack thread and web chat has its own session, and the harness summarises old turns and offloads large tool results so a session can run for a very long time. Team facts and preferences live in long-term memory (AgentCore Memory), and each person also has personal memory that follows them across Slack, the web app, the CLI and their editor.

Scheduling is also done in plain language, for example "every weekday at 9:00, triage new issues". The agent creates the schedule and can schedule follow-ups for itself. The team's deployment runs a daily review of its own activity, a daily check for new models from supported providers, a daily parity sync between SDK languages, daily Dependabot reviews and a weekly test-suite simplification.

## Credentials in one runtime, commands in another

The central security decision is to run the agent and its sandbox as two separate runtimes. The agent runtime holds the GitHub token, the configuration secret, sessions and memory, and has no shell. Every command the model writes runs in the sandbox runtime, which has a shell, git and a workspace, and is where untrusted code such as build scripts and installed packages runs. Nothing in the sandbox can read the token or change the agent's sessions and memory, and if no sandbox is configured the agent refuses to start rather than run commands next to its credentials.

Keeping credentials out of the sandbox is what allows the sandbox to be generous. It started as a microVM, but builds kept running out of disk, so it moved to persistent EC2 instances managed by AgentCore Runtime: each session gets its own instance with a 40 GiB encrypted volume that survives between turns. One debug build of the Rust harness writes about 5 GB of artifacts before any test runs. The sandbox has internet access for clones and package installs, and in their deployment can call Bedrock models because agent tests need a model. If it needs to push branches, it can be given a separate git token limited to chosen repositories, never the agent's own.

## The agent as an outside contributor

Strandly's GitHub account has roughly the standing of an outside contributor. It is not an organisation member, cannot push to or administer the repositories, and on the main SDK repository has only triage rights to label and assign issues. To change code it pushes to its own fork and opens a pull request, which a maintainer must approve. A bad run can still post a misleading comment or open an unwanted pull request, but GitHub's permissions make it impossible to change code on any branch. The authors say this is what let them give the agent a real shell, long sessions and hours of unsupervised work. On top of that, every GitHub write is checked against an allow-list of repositories and operations, and a separate job audits what the account did.

## The model decides how to delegate

There is no workflow graph. One orchestrating agent decides when to delegate, to how many subagents, and on which model tier: a small fast model, its own model, or the strongest model at maximum effort. Subagents are built from the same code, prompt and sandbox, plus a role that usually narrows their tools. They run in the background: starting one returns a task id immediately, so the orchestrator stays responsive and can read code, answer follow-ups or send out more work while reports come back.

Subagents start with no inherited context. The orchestrator writes a short brief and puts anything larger in files in the shared workspace. This costs time, because each subagent builds its own picture of the code, but it pays off for reviews: a reviewer that has read the author's reasoning tends to agree with it. Roles are defined by skills and can remove tools, so the code reviewer has no write or edit tools and the adversarial tester has no GitHub tool and only reports what it broke. With programmatic tool calling the agent can also write a short Python script that chains and loops over tools, with only the printed output returning to its context, and it can fan out one brief per changed module in a single step. Subagent reports still return to the orchestrator, which is told to synthesise rather than relay them and to check the riskiest claims against the code itself.

## The agent does not decide when it is done

When the agent stops, a goal loop hands the work to a critic: a second agent with the same tools and sandbox whose job is to judge whether the goal is met. The critic verifies claims for itself, reading files, rerunning tests and asking GitHub whether the pull request exists, then passes the work or sends the agent back with the specific requirement it missed, for up to three attempts. Its criteria come from skills: a skill is a folder that can hold a procedure, subagent roles and a `GOALS.md` of acceptance criteria. The factory ships 14 skills, including code-review, implement, bug-verify, first-response and port. The goal loop makes tasks slower, which the authors accept because nobody is waiting on each reply and reliability matters more.

## What made the Rust build work

The factory built the Rust Harness and SDK: an agent loop, four model providers, context management, tools and a harness. The lesson the authors draw is that low ambiguity matters more than low complexity. Size was not the hard part; what mattered was that correctness was clear and cheap to check.

The existing Python and TypeScript SDKs served as the specification, and their test suites, ported as the build went and extended with live tests against Bedrock, Bedrock Mantle, Anthropic and OpenAI, decided whether the work was right. The two authors spent several days on the design with the factory running on the strongest models, using two human-written internal Rust SDKs and several AI-written ones as references. The result was a spec of nearly 20,000 words: mission, hard constraints, 77 binding decisions, architecture, working process and 14 build phases. The build itself then ran on cheaper, faster models, and because tests judged the output, it could be run several times on different models and compared.

The factory logged every decision it made on its own and every deviation from the spec, with context, options and choice: 291 decisions in all. People across AWS reviewed every one and revised 24, about 8%, and the factory was rerun with the changes. Within each of the 14 phases the orchestrator split independent modules across subagents and reran checks before accepting their work; at the end of each phase three independent reviewer agents checked correctness, API design and behaviour against the spec, and every verified finding was fixed before moving on. Because a build this long does not fit in one session, the agent scheduled a fresh session every nine hours, and each new session worked out where things stood by reading the branch, not by relying on memory. Finally, people reviewed and used the SDK internally before release, since tests only check what someone thought to test.

The post also mentions other factories on Strands: an AWS Emulator written entirely by three agent teams (fidelity-test writers checked against real AWS, testers replaying against the emulator, and fixers behind a merge gate), and an internal factory the AWS Quick team uses for production features.

## Where it goes next

Today a maintainer approves every change. The next step is risk classification: deterministic rules first (author, size, whether it touches dependencies, CI or agent instructions, whether it removes or skips tests), then a small fast model with in-context examples for changes that pass them. Low-risk changes from maintainers would merge automatically, with the scope widened step by step. The factory already learns from feedback: its long-term memory includes what maintainers said about earlier proposals, it is told not to re-raise anything already declined, and a daily job reviews its own last 24 hours. The team also tracks every time a human had to step in. The goal is for the factory to propose changes to its own skills, goals and prompts, tested with Strands Evals' agent optimisation, and sent to a maintainer like any other change.

The authors stress that the project is experimental: the agent has a real shell, open internet and a GitHub token, so its safety depends on a dedicated AWS account, a restricted GitHub account and branch protection. It deploys as AWS CDK stacks, and they recommend starting on one repository with a narrow job such as issue triage or dependency reviews.

## Key takeaways

- Separate the runtime that holds credentials and state from the sandbox that runs commands; that separation is what makes a large, internet-connected, persistent sandbox safe.
- Give the agent outside-contributor permissions and require human approval through branch protection, so mistakes stay recoverable regardless of what the agent does.
- Let one orchestrator delegate to fresh-context subagents with narrowed roles, and keep it responsible for verifying and synthesising their reports.
- Do not let the agent decide when it is done: a critic with skill-defined acceptance criteria checks the work independently.
- Factories succeed when correctness is unambiguous and cheap to check: existing implementations and tests as the spec, logged decisions reviewed by people, phase gates and fresh sessions that read state from the branch.
