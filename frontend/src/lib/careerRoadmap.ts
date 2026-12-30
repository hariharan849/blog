/**
 * The /roadmap/ai-architect page: my plan to grow from AI engineer into an
 * AI architect, as five skill tracks over 2027 plus the interview practice
 * that runs alongside them.
 *
 * This repository is public, so keep this file to skills and proof projects.
 * Anything about a job search (target companies, recruiters, offers) stays private.
 *
 * Each track has a matching goal in content/roadmap.json (same id) so the
 * roadmap page, the roadmap companion and the day planner all see it.
 */

export type TrackId = "data-engineering" | "evals" | "ai-security" | "harness" | "architect";

export type Module = {
  /** Week range inside the track, e.g. "Weeks 1–2". */
  when: string;
  title: string;
  topics: string[];
};

export type Track = {
  id: TrackId;
  step: string;
  name: string;
  quarter: string;
  /** One line: why an AI architect needs this. */
  why: string;
  modules: Module[];
  /** The thing I ship that proves the skill. */
  build: { title: string; text: string };
  /** How I know the track is done. */
  doneWhen: string[];
  /** Written answers on the Interview tab that drill this track. */
  practice: { label: string; href: string }[];
  /** A few primary references, not a reading list. */
  references: { label: string; href: string }[];
};

export const tracks: Track[] = [
  {
    id: "data-engineering",
    step: "01",
    name: "Data engineering for AI",
    quarter: "2027 Q1",
    why: "Every AI system is a data system first. Architects who can't design the pipelines end up with models fed by spreadsheets.",
    modules: [
      {
        when: "Weeks 1–2",
        title: "Modelling and storage",
        topics: [
          "Dimensional modelling, slowly changing dimensions",
          "Lakehouse tables: Apache Iceberg or Delta, partitioning, compaction",
          "Columnar formats (Parquet) and when DuckDB is enough",
        ],
      },
      {
        when: "Weeks 3–4",
        title: "Batch and streaming",
        topics: [
          "Spark / PySpark: joins, shuffles, skew",
          "Kafka basics, change data capture, exactly-once vs at-least-once",
          "Backfills and idempotent jobs",
        ],
      },
      {
        when: "Weeks 5–6",
        title: "Orchestration and quality",
        topics: [
          "Dagster or Airflow: assets, schedules, sensors",
          "dbt for transforms and tests",
          "Data contracts, freshness checks, lineage",
        ],
      },
      {
        when: "Weeks 7–8",
        title: "Data for LLM apps",
        topics: [
          "Chunking and embedding pipelines, incremental re-indexing",
          "Feature stores and point-in-time correctness",
          "PII detection and retention rules in the pipeline",
        ],
      },
    ],
    build: {
      title: "Rebuild the Daily Dose pipeline as a real data pipeline",
      text: "Raw items, cleaned items and lessons as separate tables with contracts and freshness checks, orchestrated with Dagster, and an embedding index that only re-embeds what changed.",
    },
    doneWhen: [
      "The pipeline runs on a schedule with data-quality checks that fail loudly",
      "I can whiteboard a batch + streaming design and defend each storage choice",
      "One System Design write-up on the blog about it",
    ],
    practice: [
      { label: "CDC and idempotent backfills", href: "/interview/cdc-idempotent-backfills" },
      { label: "Lakehouse table formats", href: "/interview/lakehouse-table-formats" },
      { label: "Data contracts and quality", href: "/interview/data-contracts-quality" },
      { label: "Airflow, Dagster and Prefect", href: "/interview/orchestration-airflow-dagster-prefect" },
      { label: "Incremental embedding pipelines", href: "/interview/incremental-embedding-pipeline" },
      { label: "Point-in-time features", href: "/interview/point-in-time-features" },
    ],
    references: [
      { label: "Designing Data-Intensive Applications (Kleppmann)", href: "https://dataintensive.net/" },
      { label: "Apache Iceberg docs", href: "https://iceberg.apache.org/docs/latest/" },
      { label: "Dagster docs", href: "https://docs.dagster.io/" },
    ],
  },
  {
    id: "evals",
    step: "02",
    name: "Evals",
    quarter: "2027 Q1",
    why: "You can't ship, compare or roll back an LLM feature without evals. This is the skill interviewers probe hardest for GenAI roles now.",
    modules: [
      {
        when: "Weeks 1–2",
        title: "Datasets and metrics",
        topics: [
          "Golden sets: sampling from real traffic, labelling guidelines",
          "Reference-based vs reference-free metrics",
          "RAG metrics: retrieval recall, faithfulness, answer relevance",
        ],
      },
      {
        when: "Weeks 3–4",
        title: "LLM-as-judge done properly",
        topics: [
          "Rubrics, pairwise vs pointwise grading",
          "Calibrating judges against human labels (agreement, Cohen's kappa)",
          "Position, length and self-preference bias",
        ],
      },
      {
        when: "Weeks 5–6",
        title: "Agent and trajectory evals",
        topics: [
          "Task success vs step-level grading",
          "Non-determinism: repeated runs, pass@k, confidence intervals",
          "Simulated users and tool mocks",
        ],
      },
      {
        when: "Weeks 7–8",
        title: "Evals in production",
        topics: [
          "Eval gates in CI, prompt and model versioning",
          "Online signals, A/B tests, drift alerts",
          "Tracing with OpenTelemetry GenAI conventions",
        ],
      },
    ],
    build: {
      title: "An eval suite and CI gate for the lesson writer",
      text: "A golden set of source posts, a calibrated judge for accuracy and clarity, and a GitHub Actions check that blocks a prompt change when scores drop.",
    },
    doneWhen: [
      "A prompt change on the blog can't merge without passing the eval gate",
      "My judge agrees with my own labels on at least 80% of a held-out set",
      "I can explain how I'd evaluate an agent nobody has evaluated before",
    ],
    practice: [
      { label: "Evaluating LLM and RAG systems", href: "/interview/llm-rag-evaluation" },
      { label: "Trajectory evals", href: "/interview/trajectory-evals" },
      { label: "Evaluating non-deterministic agents", href: "/interview/evaluating-nondeterministic-agents" },
      { label: "Eval gates in CI", href: "/interview/eval-gates-ci-prompt-versioning" },
    ],
    references: [
      { label: "Inspect (UK AISI eval framework)", href: "https://inspect.aisi.org.uk/" },
      { label: "promptfoo", href: "https://www.promptfoo.dev/docs/intro/" },
      { label: "OpenTelemetry GenAI semantic conventions", href: "https://opentelemetry.io/docs/specs/semconv/gen-ai/" },
    ],
  },
  {
    id: "ai-security",
    step: "03",
    name: "AI security",
    quarter: "2027 Q2",
    why: "Agents with tools are a new attack surface. In regulated industries the architect owns the threat model and the audit trail.",
    modules: [
      {
        when: "Weeks 1–2",
        title: "Threat landscape",
        topics: [
          "OWASP Top 10 for LLM Applications (2026 edition)",
          "MITRE ATLAS tactics, NIST AI Risk Management Framework",
          "Threat modelling an agent: assets, trust boundaries, tools",
        ],
      },
      {
        when: "Weeks 3–4",
        title: "Prompt injection and agency",
        topics: [
          "Direct vs indirect injection (documents, web pages, tool output)",
          "Least-privilege tools, human approval, sandboxed execution",
          "Data exfiltration paths: links, images, tool calls",
        ],
      },
      {
        when: "Weeks 5–6",
        title: "Data, models and supply chain",
        topics: [
          "PII handling, tenant isolation in RAG, output filtering",
          "Model and package supply chain: weights, pickles, MCP servers",
          "Secrets and identity for agents (short-lived, scoped credentials)",
        ],
      },
      {
        when: "Weeks 7–8",
        title: "Red teaming and governance",
        topics: [
          "Automated red teaming with garak and PyRIT",
          "Guardrail layers and their limits",
          "Model risk management and audit logs for regulated teams",
        ],
      },
    ],
    build: {
      title: "Threat model and red-team report for my own agent",
      text: "A written threat model of the Daily Dose pipeline and the harness from track 04, an automated red-team run, the fixes, and a before/after table, published as a post.",
    },
    doneWhen: [
      "Every tool my agents call has a written permission and a test that tries to abuse it",
      "I can walk through the OWASP LLM Top 10 with a real example for each",
      "The red-team report is on the blog",
    ],
    practice: [
      { label: "Indirect prompt injection", href: "/interview/indirect-prompt-injection" },
      { label: "Least-privilege agent auth", href: "/interview/least-privilege-agent-auth" },
      { label: "Production-safe agent design", href: "/interview/production-safe-agent-design" },
      { label: "Threat modelling with the OWASP Top 10", href: "/interview/owasp-llm-top-10" },
      { label: "MCP supply chain risk", href: "/interview/mcp-supply-chain" },
      { label: "Sandboxing agent code", href: "/interview/sandboxing-agent-code" },
      { label: "Red teaming agents", href: "/interview/red-teaming-agents" },
    ],
    references: [
      { label: "OWASP GenAI Security Project", href: "https://genai.owasp.org/" },
      { label: "MITRE ATLAS", href: "https://atlas.mitre.org/" },
      { label: "NIST AI RMF", href: "https://www.nist.gov/itl/ai-risk-management-framework" },
    ],
  },
  {
    id: "harness",
    step: "04",
    name: "Harness engineering",
    quarter: "2027 Q2",
    why: "The model is rented; the harness around it is what you build. Loops, tools, context and limits decide whether an agent is useful or expensive.",
    modules: [
      {
        when: "Weeks 1–2",
        title: "The agent loop",
        topics: [
          "Tool calling, stop conditions, step and token budgets",
          "Retries, timeouts, loop detection",
          "Structured outputs and validation",
        ],
      },
      {
        when: "Weeks 3–4",
        title: "Context engineering",
        topics: [
          "What goes in the window: system prompt, tools, memory, retrieved docs",
          "Compaction and summarisation, prompt caching",
          "Short-term vs long-term memory",
        ],
      },
      {
        when: "Weeks 5–6",
        title: "Tools and orchestration",
        topics: [
          "Designing tools an LLM can use well; MCP servers",
          "Sub-agents and planner/worker patterns",
          "Hooks and permission modes (learned from Claude Code)",
        ],
      },
      {
        when: "Weeks 7–8",
        title: "Running it in production",
        topics: [
          "Durable execution (Temporal-style) for long tasks",
          "Tracing, cost and latency dashboards",
          "Model routing and fallbacks through a gateway",
        ],
      },
    ],
    build: {
      title: "A small agent harness from scratch",
      text: "A research agent with its own loop, tools, memory and permission checks, no framework. Evals from track 02 and security tests from track 03 run against it in CI.",
    },
    doneWhen: [
      "The harness finishes a multi-step task within a fixed token budget",
      "Traces show every step, tool call and cost",
      "I can explain each design choice against an off-the-shelf framework",
    ],
    practice: [
      { label: "Bounded agent loop", href: "/interview/coding-bounded-agent-loop" },
      { label: "Agent stuck in a loop", href: "/interview/agent-stuck-in-loop" },
      { label: "Agent memory at scale", href: "/interview/agent-memory-at-scale" },
    ],
    references: [
      { label: "Anthropic: Building effective agents", href: "https://www.anthropic.com/engineering/building-effective-agents" },
      { label: "Model Context Protocol", href: "https://modelcontextprotocol.io/" },
      { label: "My Agentic SDLC setup", href: "/agentic-sdlc" },
    ],
  },
  {
    id: "architect",
    step: "05",
    name: "AI architect",
    quarter: "2027 Q3",
    why: "The step up: choosing between options, writing it down, and getting other teams to build on it.",
    modules: [
      {
        when: "Weeks 1–2",
        title: "Reference architectures",
        topics: [
          "RAG platform, agent platform, LLM gateway",
          "Multi-tenancy, quotas, isolation",
          "Build vs buy vs fine-tune",
        ],
      },
      {
        when: "Weeks 3–4",
        title: "Serving and cost",
        topics: [
          "vLLM, batching, KV cache, quantisation",
          "Cost models: tokens, GPUs, caching, routing to smaller models",
          "Latency budgets and SLOs",
        ],
      },
      {
        when: "Weeks 5–6",
        title: "Governance and platform",
        topics: [
          "Evals, security and observability as shared platform services",
          "Model lifecycle: approval, rollout, deprecation",
          "Responsible AI reviews and documentation",
        ],
      },
      {
        when: "Weeks 7–8",
        title: "Influence",
        topics: [
          "Design docs and ADRs that get decisions made",
          "Reviewing other teams' designs",
          "Roadmaps that tie AI work to business metrics",
        ],
      },
    ],
    build: {
      title: "Capstone: an AI platform reference architecture",
      text: "One long write-up that joins tracks 01 to 04 into a platform design, with ADRs for each big choice, a cost model and a rollout plan. Published on the System Design tab.",
    },
    doneWhen: [
      "The capstone write-up is published with at least five ADRs",
      "I can run a 45-minute GenAI system design interview end to end",
      "Someone else has reviewed the design and I've answered every comment",
    ],
    practice: [
      { label: "LLM gateway design", href: "/interview/llm-gateway-design" },
      { label: "RAG support assistant design", href: "/interview/rag-support-assistant-design" },
      { label: "vLLM and PagedAttention", href: "/interview/vllm-pagedattention" },
      { label: "LoRA vs fine-tuning vs RAG", href: "/interview/lora-vs-finetuning-vs-rag" },
    ],
    references: [
      { label: "System Design tab", href: "/system-design" },
      { label: "AWS Well-Architected: Generative AI Lens", href: "https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html" },
      { label: "Azure AI architecture center", href: "https://learn.microsoft.com/en-us/azure/architecture/ai-ml/" },
    ],
  },
];

/** Interview practice that runs alongside every track. */
export const interviewRhythm: { name: string; cadence: string; text: string }[] = [
  {
    name: "Coding",
    cadence: "3 × 45 min a week",
    text: "Medium-level data structures and algorithms in Python, timed, talking out loud. Plus one LLM-flavoured coding task a week (an agent loop, a rate limiter, a streaming parser).",
  },
  {
    name: "ML and GenAI system design",
    cadence: "1 mock a week from April",
    text: "Recommendation, search and ranking for classic ML; RAG, agents and LLM gateways for GenAI. Every design ends with evals, security and cost.",
  },
  {
    name: "Behavioural",
    cadence: "Story bank, refreshed monthly",
    text: "Eight stories with numbers: a design I led, a disagreement, a failure, a mentoring win, a deadline, ambiguity, customer impact, a hard trade-off.",
  },
  {
    name: "Portfolio",
    cadence: "One post per track",
    text: "Each track's build becomes a post here, so every interview has something concrete to point at.",
  },
];

/** The weekly time budget the plan assumes. */
export const weeklyBudget = [
  { label: "Learn", hours: 4 },
  { label: "Build", hours: 4 },
  { label: "Interview practice", hours: 3 },
];
