/**
 * The /agentic-sdlc page: the Claude Code plugins and skill packs I recommend,
 * mapped onto the phases of a software delivery cycle.
 *
 * Install commands are copied from each project's own README (checked 2026-12-20).
 * When a project changes its install steps, update `install` here.
 */

export type PhaseId = "lean" | "understand" | "plan" | "build" | "polish" | "review" | "ship" | "learn";

export type Plugin = {
  id: string;
  name: string;
  author: string;
  repo: string;
  /** One line: what it is. */
  tagline: string;
  /** Why I recommend it, in a sentence or two. */
  why: string;
  /** Shell commands (the `claude` CLI); the same works as /plugin inside a session. */
  install: string[];
  /** One-time setup after installing, if the plugin needs it. */
  setup?: { cmd?: string; text: string };
  /** The commands I actually reach for. */
  commands: { cmd: string; does: string }[];
  /** Things to know before installing. */
  note?: string;
  phases: PhaseId[];
};

export type Phase = {
  id: PhaseId;
  step: string;
  name: string;
  goal: string;
  /** The order I use the tools in during this phase. */
  flow: { plugin: string; cmd: string; does: string }[];
};

export const plugins: Plugin[] = [
  {
    id: "claude-official",
    name: "Claude official plugins",
    author: "Anthropic",
    repo: "https://github.com/anthropics/claude-plugins-official",
    tagline: "Anthropic's own plugins and skills: the base layer everything else sits on.",
    why: "Start here. They come from the people who build Claude Code, they follow its conventions, and the official marketplace is already set up, so there is nothing to trust beyond Anthropic.",
    install: [
      "claude plugin install feature-dev@claude-plugins-official",
      "claude plugin install code-review@claude-plugins-official",
      "claude plugin install pr-review-toolkit@claude-plugins-official",
      "claude plugin install security-guidance@claude-plugins-official",
      "claude plugin install frontend-design@claude-plugins-official",
      "claude plugin install commit-commands@claude-plugins-official",
      "claude plugin install claude-md-management@claude-plugins-official",
      "claude plugin install skill-creator@claude-plugins-official",
    ],
    commands: [
      { cmd: "feature-dev", does: "Explore the codebase, design the architecture, build, then review, with an agent for each step." },
      { cmd: "code-review", does: "Several review agents read a PR and only keep findings they are confident about." },
      { cmd: "pr-review-toolkit", does: "Focused reviewers for tests, error handling, type design and comments." },
      { cmd: "security-guidance", does: "Warns on risky edits and reviews the diff for security issues before you stop." },
      { cmd: "frontend-design", does: "Pushes UI work away from the generic AI look towards a real design." },
      { cmd: "commit-commands", does: "Commit, push and open a PR in one step." },
      { cmd: "claude-md-management", does: "Audits CLAUDE.md and saves what a session learned, so the next one starts smarter." },
      { cmd: "skill-creator", does: "Write your own skills and measure whether they help." },
    ],
    note: "Anthropic also publishes example and document skills (Word, Excel, PowerPoint, PDF): claude plugin marketplace add anthropics/skills, then claude plugin install document-skills@anthropic-agent-skills.",
    phases: ["build", "polish", "review", "ship", "learn"],
  },
  {
    id: "skillspector",
    name: "SkillSpector",
    author: "NVIDIA",
    repo: "https://github.com/NVIDIA/SkillSpector",
    tagline: "Security scanner for agent skills: is this skill safe to install?",
    why: "Skills run with implicit trust. NVIDIA's research found vulnerabilities in about a quarter of 31,000 public skills and likely malicious intent in 5%. SkillSpector checks a repo, folder or SKILL.md against 71 patterns (prompt injection, data exfiltration, supply chain, MCP tool poisoning) and gives a 0 to 100 risk score. I run it on every third-party pack on this page before installing it.",
    install: ["uv tool install --python 3.13 skillspector"],
    setup: { cmd: "skillspector scan <repo-url> --no-llm", text: "on each pack before you install it. --no-llm is static only and needs no API key." },
    commands: [
      { cmd: "skillspector scan <url> --no-llm", does: "Fast static scan of a Git repo, URL, zip, folder or single SKILL.md." },
      { cmd: "skillspector scan <dir>", does: "Adds an LLM semantic pass when a provider is configured (for example SKILLSPECTOR_PROVIDER=anthropic)." },
      { cmd: "--format sarif", does: "Report as JSON, Markdown or SARIF for CI." },
      { cmd: "skillspector baseline <dir>", does: "Accept known findings so re-scans show only new ones." },
    ],
    note: "Even static scans send dependency names and versions to OSV.dev for live CVE lookups; the semantic pass sends file contents to your model. A clean score lowers the risk, it does not prove a skill is safe.",
    phases: ["review"],
  },
  {
    id: "matt-pocock",
    name: "Matt Pocock's skills",
    author: "Matt Pocock",
    repo: "https://github.com/mattpocock/skills",
    tagline: "Small, composable skills for real engineering, not vibe coding.",
    why: "They keep you in control instead of owning the whole process. /grill-me alone is worth it: the agent interviews you until the plan has no open branches, before a line of code exists.",
    install: ["claude plugin install mattpocock-skills@claude-plugins-official"],
    setup: { cmd: "/setup-matt-pocock-skills", text: "once per repo: picks your issue tracker, triage labels and docs folder." },
    commands: [
      { cmd: "/grill-me", does: "Get interviewed about a plan until every decision is made." },
      { cmd: "/to-spec", does: "Turn the conversation into a spec on your issue tracker." },
      { cmd: "/to-tickets", does: "Split a spec into small tracer-bullet tickets with their blockers." },
      { cmd: "/implement", does: "Build the tickets with /tdd at agreed seams, then /code-review before committing." },
      { cmd: "/handoff", does: "Compact a long session into a note another agent can pick up." },
      { cmd: "/retro", does: "After a session, list what to fix in the agent's environment." },
    ],
    phases: ["plan", "build", "learn"],
  },
  {
    id: "egm",
    name: "Elephant-Goldfish Model (EGM)",
    author: "Google",
    repo: "https://github.com/google/elephant-goldfish-model",
    tagline: "Design with an elephant, review with a goldfish.",
    why: "The Elephant holds all your context and drafts the design doc. Goldfish reviewers read only the doc and its sources, without the conversation, so they catch the assumptions you stopped seeing. The best design review I have found.",
    install: [
      "claude plugin marketplace add google/elephant-goldfish-model",
      "claude plugin install egm@egm",
    ],
    commands: [
      { cmd: "/egm", does: "Start or resume the right workflow for your task." },
      { cmd: "/egm:egm-brainstorm", does: "Test an idea and write a concept brief." },
      { cmd: "/egm:egm-draft", does: "Turn the brief into a design document." },
      { cmd: "/egm:egm-review", does: "Fresh-context reviewers stress-test the design in five stages." },
      { cmd: "/egm:egm-drift-report", does: "Check whether the docs still match the code." },
    ],
    note: "Goldfish reviews need fresh subagents; if the agent cannot create them, EGM stops the review rather than faking it.",
    phases: ["plan", "learn"],
  },
  {
    id: "ponytail",
    name: "Ponytail",
    author: "Dietrich Gebert",
    repo: "https://github.com/DietrichGebert/ponytail",
    tagline: "Makes the agent think like the laziest senior dev in the room.",
    why: "Before writing code it climbs a ladder: does this need to exist, is it already in the codebase, the standard library, the platform, an installed dependency? Only then the minimum that works, plus a test for real logic. Less code, never less validation or security.",
    install: ["claude plugin marketplace add DietrichGebert/ponytail", "claude plugin install ponytail@ponytail"],
    commands: [
      { cmd: "/ponytail [lite | full | ultra | off]", does: "Set how hard it pushes back. Always on once installed." },
      { cmd: "/ponytail-review", does: "Review the diff like the dev who gets paged when it breaks." },
      { cmd: "/ponytail-audit", does: "The same review for the whole repo, most important first." },
      { cmd: "/ponytail-debt", does: "Collect deferred shortcut: comments into a ledger." },
    ],
    note: "It is always on. If an exploratory spike needs room, drop to /ponytail lite rather than uninstalling.",
    phases: ["build", "review"],
  },
  {
    id: "pstack",
    name: "pstack",
    author: "Lauren Tan (poteto), Cursor",
    repo: "https://github.com/cursor/plugins/tree/main/pstack",
    tagline: "Rigorous engineering playbooks: write less code, but code you can verify.",
    why: "One entry point, /poteto-mode, picks a playbook for the job (bug fix, perf, refactor, feature, shipping) and runs the right steps: reproduce first, root-cause, then prove the fix. It is what makes running several agents in parallel feel safe.",
    install: ["claude plugin marketplace add cursor/plugins", "claude plugin install pstack@cursor-plugins"],
    setup: { cmd: "/pstack:setup-pstack", text: "pick a reasoning budget and the models each role uses." },
    commands: [
      { cmd: "/pstack:poteto-mode", does: "Start any task that needs rigor; it chooses the playbook." },
      { cmd: "/pstack:how and /pstack:why", does: "Explain how something works or why it was built that way." },
      { cmd: "/pstack:tdd", does: "Test-driven loop for a change." },
      { cmd: "/pstack:architect", does: "Design a change with competing proposals before picking one." },
      { cmd: "/pstack:poteto-help", does: "Not sure which skill fits? Ask this." },
    ],
    note: "Third-party marketplaces do not auto-update in Claude Code. Turn it on under /plugin, Marketplaces, cursor-plugins. pstack also ships its own unslop skill for prose; call the UI one as /unslop:unslop to avoid the clash.",
    phases: ["build", "review"],
  },
  {
    id: "gstack",
    name: "gstack",
    author: "Garry Tan",
    repo: "https://github.com/garrytan/gstack",
    tagline: "Ship agent-written code you can trust: review, QA, a guard and PRs with evidence.",
    why: "Slash-command roles for the whole sprint. /office-hours pushes back on the idea, /review catches bugs that pass CI, /qa tests in a real browser and /gstack-ship opens a PR that shows what was checked. It publishes its evals, wins and losses.",
    install: ["claude plugin marketplace add garrytan/gstack", "claude plugin install gstack@gstack"],
    setup: { cmd: "/gstack:gstack-setup", text: "clones gstack and builds its tools; needs Git and Bun." },
    commands: [
      { cmd: "/office-hours", does: "Challenge the framing of a new idea and write a design doc." },
      { cmd: "/autoplan", does: "CEO, design and engineering review of the plan." },
      { cmd: "/review", does: "Read the diff for production bugs, fix the obvious ones, ask about the rest." },
      { cmd: "/qa", does: "Test the site, API or job, reproduce bugs, fix them, add a regression test." },
      { cmd: "/gstack-ship", does: "Tests, a review panel and a docs check, then a PR with the evidence." },
      { cmd: "/careful", does: "Guard that stops destructive shell commands." },
    ],
    note: "Start with four skills on a diff you already have: /review, /gstack-ship, /qa, /office-hours. Add the rest only if those earn their place.",
    phases: ["plan", "review", "ship"],
  },
  {
    id: "unslop",
    name: "unslop",
    author: "Damir Sokolovsky",
    repo: "https://github.com/heydamir/unslop",
    tagline: "Turns vibecoded, AI-looking UI into a designed interface.",
    why: "It audits the screen for slop first (purple gradients, glows, emoji labels, shouty copy, uneven spacing), proposes a direction from your product, then fixes it pass by pass like a designer's redline. Works on Next.js, React, Tailwind or plain HTML, even on a live URL.",
    install: ["claude plugin marketplace add heydamir/unslop", "claude plugin install unslop@heydamir"],
    commands: [
      { cmd: "/unslop this dashboard", does: "Audit, propose a direction, then fix in passes." },
      { cmd: "/unslop the hero of <url>", does: "Work from a live site when you only have a link." },
    ],
    note: "Snapshots of live sites and the before/after video need Playwright (and ffmpeg for video). On Claude Code with --marketplace support, one line does it: claude plugin install unslop --marketplace heydamir/unslop.",
    phases: ["polish"],
  },
  {
    id: "graphify",
    name: "Graphify",
    author: "Graphify Labs",
    repo: "https://github.com/Graphify-Labs/graphify",
    tagline: "Turns a codebase, its docs and schemas into a knowledge graph the agent queries instead of grepping.",
    why: "Code is parsed locally with tree-sitter, no LLM and nothing leaves the machine, and every edge says whether it was read from the source or inferred. On an unfamiliar repo or before touching a shared component, the agent asks the graph who calls what instead of reading file after file.",
    install: ["uv tool install graphifyy", "graphify install"],
    setup: { cmd: "/graphify .", text: "in Claude Code, from the repo root. Writes graph.html, GRAPH_REPORT.md and graph.json to graphify-out/." },
    commands: [
      { cmd: "/graphify .", does: "Build the graph for the whole project." },
      { cmd: "graphify query \"<question>\"", does: "Get only the part of the graph that answers a question." },
      { cmd: "graphify path A B", does: "Trace the shortest path between two things, such as an endpoint and storage." },
      { cmd: "graphify explain <name>", does: "Show one concept with everything it connects to." },
    ],
    note: "Needs Python 3.11.5 or newer and uv (or pipx install graphifyy). Code stays local; only the optional pass over docs, PDFs and media uses a model.",
    phases: ["understand"],
  },
  {
    id: "rtk",
    name: "RTK",
    author: "rtk-ai",
    repo: "https://github.com/rtk-ai/rtk",
    tagline: "Compresses test runs, diffs, logs and builds before the agent reads them.",
    why: "Install and forget. When the agent runs git status or the test suite, a hook runs it through RTK and the agent reads a short summary instead of pages of output, for 100+ commands in under 25 ms each. rtk gain shows what it saved.",
    install: ["brew install rtk", "rtk init -g --agent claude"],
    setup: { cmd: "rtk gain", text: "after restarting Claude Code; it should show the savings dashboard." },
    commands: [
      { cmd: "rtk gain", does: "Tokens saved, today and since install." },
      { cmd: "rtk discover", does: "Find commands that could have been compressed and were not." },
      { cmd: "rtk bypass <cmd>", does: "Run one command with its full, unfiltered output." },
    ],
    note: "Without Homebrew: curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh. A different project called rtk exists on crates.io; if rtk gain says command not found, you have the wrong one.",
    phases: ["lean"],
  },
  {
    id: "caveman",
    name: "Caveman",
    author: "Julius Brussee",
    repo: "https://github.com/JuliusBrussee/caveman",
    tagline: "Why use many token when few token do trick: shorter answers, smaller tool output.",
    why: "The agent answers in a few plain words while code, paths and errors stay exact. Long sessions get cheaper and replies get faster to read. /caveman-review gives one finding per line, which is how I want a review anyway.",
    install: ["claude plugin marketplace add JuliusBrussee/caveman", "claude plugin install caveman@caveman"],
    commands: [
      { cmd: "/caveman [off]", does: "Short replies; /ultracave goes shorter still." },
      { cmd: "/caveman-review", does: "One review finding per line, with the fix." },
      { cmd: "/caveman-commit", does: "A one-line Conventional Commit message." },
      { cmd: "/caveman-compress <file>", does: "Shrink a memory file such as CLAUDE.md, keeping a backup." },
      { cmd: "/caveman-stats", does: "Real token usage for this session." },
    ],
    note: "Caveman can also compress tool output, which overlaps with RTK. Run caveman status and keep only one tool rewriting command output. For long design docs or teaching, switch it off with /caveman off.",
    phases: ["lean", "review"],
  },
  {
    id: "headroom",
    name: "Headroom",
    author: "Headroom Labs",
    repo: "https://github.com/headroomlabs-ai/headroom",
    tagline: "Compresses everything the agent reads (tool output, logs, files, history) before it reaches the model.",
    why: "Where RTK shrinks shell output, Headroom sits in front of the API and compresses the whole context, with a different compressor for JSON, code and text. It runs on your machine, keeps the originals so the model can fetch them back, and headroom learn turns failed sessions into CLAUDE.local.md corrections.",
    install: ['uv tool install --python 3.13 "headroom-ai[all]"'],
    setup: { cmd: "headroom wrap claude", text: "start Claude Code through it each session; headroom unwrap claude undoes it." },
    commands: [
      { cmd: "headroom wrap claude", does: "Launch Claude Code with compression on." },
      { cmd: "headroom learn", does: "Mine failed sessions and write corrections to CLAUDE.local.md." },
      { cmd: "headroom proxy --port 8787", does: "Run it as a proxy for your own LLM apps." },
    ],
    note: "The wrap is per session: a plain claude start skips it. Measured savings are 21 to 57% of input tokens on agent tasks, little on prose.",
    phases: ["lean", "learn"],
  },
  {
    id: "task-observer",
    name: "Task Observer",
    author: "rebelytics",
    repo: "https://github.com/rebelytics/one-skill-to-rule-them-all",
    tagline: "The meta-skill that watches how you work and improves all your skills, itself included.",
    why: "It notices when you correct the agent, state a preference or repeat the same steps by hand, and logs it. From those notes it suggests fixes to existing skills and new skills to build. You approve every change, so the skill library gets better from real use instead of staying frozen.",
    install: ["npx skills@1.8.1 add rebelytics/one-skill-to-rule-them-all --skill task-observer -g"],
    setup: { text: "Add the session-start hook and the activation block from the repo's references/environments.md to CLAUDE.md. Installing alone under-triggers." },
    commands: [
      { cmd: "runs in the background", does: "Logs corrections, preferences and skill gaps while you work." },
      { cmd: "review its observations", does: "Turn the log into skill updates or new skills, one approval at a time." },
    ],
    note: "Pairs well with skill-creator from the official plugins: Task Observer finds what to change, skill-creator writes and tests it.",
    phases: ["learn"],
  },
];

export const phases: Phase[] = [
  {
    id: "lean",
    step: "00",
    name: "Always on: run lean",
    goal: "Spend fewer tokens in every phase: less output to read, shorter replies, less code written.",
    flow: [
      { plugin: "rtk", cmd: "automatic", does: "Command output is compressed before the agent reads it." },
      { plugin: "caveman", cmd: "/caveman", does: "Short answers, exact code." },
      { plugin: "ponytail", cmd: "always on", does: "Write only what the task needs." },
      { plugin: "headroom", cmd: "headroom wrap claude", does: "Compress the whole context on big sessions." },
    ],
  },
  {
    id: "understand",
    step: "01",
    name: "Understand the code",
    goal: "Know how the system fits together before deciding what to change.",
    flow: [
      { plugin: "graphify", cmd: "/graphify .", does: "Map the repo into a knowledge graph." },
      { plugin: "graphify", cmd: "graphify query", does: "Ask the graph instead of grepping." },
      { plugin: "pstack", cmd: "/pstack:how", does: "Explain how a part works, with evidence." },
    ],
  },
  {
    id: "plan",
    step: "02",
    name: "Idea and spec",
    goal: "Argue with the idea before writing code, and leave with a design someone else has attacked.",
    flow: [
      { plugin: "gstack", cmd: "/office-hours", does: "Push back on the framing." },
      { plugin: "matt-pocock", cmd: "/grill-me", does: "Close every open decision." },
      { plugin: "egm", cmd: "/egm", does: "Elephant drafts the design doc." },
      { plugin: "egm", cmd: "/egm:egm-review", does: "Goldfish reviewers attack it with fresh eyes." },
      { plugin: "matt-pocock", cmd: "/to-tickets", does: "Split the approved spec into tickets." },
    ],
  },
  {
    id: "build",
    step: "03",
    name: "Build",
    goal: "Write the least code that does the job, test-first where there is logic.",
    flow: [
      { plugin: "ponytail", cmd: "always on", does: "Reuse before writing anything new." },
      { plugin: "pstack", cmd: "/pstack:poteto-mode", does: "Pick the right playbook and verify as it goes." },
      { plugin: "matt-pocock", cmd: "/implement", does: "Work the tickets with /tdd." },
      { plugin: "claude-official", cmd: "feature-dev", does: "Guided build for a bigger feature." },
    ],
  },
  {
    id: "polish",
    step: "04",
    name: "Polish UI",
    goal: "Make the screen look designed, not generated.",
    flow: [
      { plugin: "claude-official", cmd: "frontend-design", does: "Start new UI from a real design direction." },
      { plugin: "unslop", cmd: "/unslop:unslop", does: "Audit and strip the AI look from what exists." },
    ],
  },
  {
    id: "review",
    step: "05",
    name: "Review",
    goal: "Find the bugs that pass CI before a user does.",
    flow: [
      { plugin: "gstack", cmd: "/review", does: "My default pass on every diff." },
      { plugin: "ponytail", cmd: "/ponytail-review", does: "What to cut, and risky code without a test." },
      { plugin: "claude-official", cmd: "security-guidance", does: "Security review on every change." },
      { plugin: "caveman", cmd: "/caveman-review", does: "Terse one-line findings for a quick pass." },
      { plugin: "claude-official", cmd: "code-review", does: "Multi-agent review on the PR itself." },
      { plugin: "skillspector", cmd: "skillspector scan", does: "Vet a new skill or plugin before installing it." },
    ],
  },
  {
    id: "ship",
    step: "06",
    name: "Test and ship",
    goal: "Prove it works in a real browser and open a PR that carries its own evidence.",
    flow: [
      { plugin: "gstack", cmd: "/qa", does: "Reproduce and fix bugs in a real browser." },
      { plugin: "gstack", cmd: "/careful", does: "Guard against destructive commands." },
      { plugin: "gstack", cmd: "/gstack-ship", does: "Tests, review panel, then the PR." },
    ],
  },
  {
    id: "learn",
    step: "07",
    name: "Learn and maintain",
    goal: "Make the next session better than this one.",
    flow: [
      { plugin: "matt-pocock", cmd: "/retro", does: "Fix what slowed the agent down." },
      { plugin: "claude-official", cmd: "claude-md-management", does: "Save what was learned into CLAUDE.md." },
      { plugin: "egm", cmd: "/egm:egm-drift-report", does: "Catch docs that no longer match the code." },
      { plugin: "task-observer", cmd: "always watching", does: "Turn my corrections into better skills." },
      { plugin: "matt-pocock", cmd: "/handoff", does: "Hand long work to a fresh agent." },
    ],
  },
];

/** My rules for running all of this without it turning into noise. */
export const groundRules: { title: string; body: string }[] = [
  {
    title: "Add one pack at a time",
    body: "Every plugin adds to the context the agent loads. Install the official plugins first, live with them for a week, then add the next pack only when you feel the gap it fills.",
  },
  {
    title: "Pick one default reviewer",
    body: "gstack, Ponytail, pstack, Caveman and the official plugins all review code. I use gstack's /review on every diff and keep the others for a second opinion on risky changes, not on every commit.",
  },
  {
    title: "Do not stack every compressor",
    body: "RTK, Caveman and Headroom all shrink what the agent reads. I start with RTK for command output and Caveman for the voice, and add Headroom only when sessions are still large. Run caveman status so only one tool rewrites command output.",
  },
  {
    title: "Watch for name clashes",
    body: "pstack and heydamir's unslop both have an unslop skill. When two plugins share a name, call it with the plugin prefix: /unslop:unslop for UI, /pstack:unslop for prose.",
  },
  {
    title: "Turn on auto-update deliberately",
    body: "Claude Code does not auto-update third-party marketplaces. Turn it on per marketplace under /plugin, or update by hand, so you know which version you are running.",
  },
  {
    title: "Scan before you install",
    body: "A plugin can run hooks, commands and MCP servers on your machine. Install from the original repo linked here, run SkillSpector on it first, read what it does, and remove what you stop using.",
  },
];

export const pluginById = (id: string) => plugins.find((p) => p.id === id);

/** Everything above as one paste-able block, in the order I recommend. */
export const fullInstall = plugins.flatMap((p) => [`# ${p.name}`, ...p.install, ...(p.setup ? [`# then: ${p.setup.cmd ?? p.setup.text}`] : []), ""]).join("\n").trim();
