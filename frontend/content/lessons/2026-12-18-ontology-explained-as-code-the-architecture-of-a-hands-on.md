---
title: "Ontology explained as code: the architecture of a hands-on knowledge-graph lab"
date: 2026-12-18
summary: "How the ontology-explained lab turns one story about a family and a company into nine runnable steps, from scattered facts to RDF, OWL, SHACL, SPARQL, GraphRAG and an MCP server for agents."
tags: [knowledge-graphs, ontology, graphrag, mcp]
topic: ai
source_id: "github:syedair/youtube-content/ontology-explained"
source_url: "https://github.com/syedair/youtube-content/tree/main/ontology-explained"
source_type: repo
source_title: "syedair/youtube-content: ontology-explained"
source_author: "syedair"
---

*Architecture notes on the GitHub repository [syedair/youtube-content: ontology-explained](https://github.com/syedair/youtube-content/tree/main/ontology-explained).*

`ontology-explained` is a folder in the `syedair/youtube-content` repository that accompanies the video "Why Your AI Agents Get It Wrong: Ontology Explained". Its argument is that an AI agent is smart but does not know your business, and that an ontology (a shared, machine-readable model of your things, their relationships and the rules about them) is how you give it that knowledge. The folder's `lab/` is built so that every idea in the video is one small program you can run yourself, offline, with nothing but `git` and `uv`. The way it achieves that is a good small example of how to structure a teaching codebase around a real technical stack.

## One story, nine steps

The lab follows two invented datasets. The Carter family (Grandma Rose and her relatives) lives in `data/carter/` as the messy sources a family really has: a census CSV, two spreadsheets, a family chat export, a passport, photo metadata. A fictional company, CloudNova, lives in `data/cloudnova/` as a SQL schema, name lists and five short business documents. Their ontologies are in `data/ontology/` (`family.ttl`, `cloudnova.ttl`) and their validation rules in `data/shapes/`.

Each episode directory `ep01_context` to `ep09_design` adds one layer on top of those datasets:

```text
 data/carter, data/cloudnova  (CSV, SQL, JSON, PDF)
        │  ep01 one ID per person      ep02 merge into RDF triples
        ▼
 RDF graph (rdflib) ── ep03 RDFS + OWL rules infer facts (owlrl)
        │            ── ep04 reasoner + SHACL validation (pyshacl)
        │            ── ep05 SPARQL, property-graph edges, networkx algorithms
        │            ── ep06 tables → graph (morph-kgc RML), Wikidata, one metric
        ▼
 ep07 context for AI: no context  vs  BM25 chunks  vs  graph facts
        └─► graph_mcp.py: MCP server with two SPARQL-backed tools ─► agent
 ep08 ontology CI, version diffs, provenance, SKOS     ep09 competency questions
```

Episode 1 shows five names for one grandmother across sources and fixes it with one identifier. Episode 2 merges two family files into one graph and prints it as Turtle, N-Triples and JSON-LD. Episode 3 adds meaning: RDFS classes let inference add facts nobody wrote, and OWL's `disjointWith` catches a typo that plain RDFS lets through. Episode 4 runs a reasoner to infer ancestors, uses SHACL to reject the ambiguous date 03/04/31, and adds a custom rule for grandparents. Episode 5 asks questions in SPARQL, contrasts a property-graph edge carrying details with a bare RDF triple, and runs centrality and shortest-path algorithms with networkx. Episode 6 maps relational tables into the graph with an RML mapping, enriches entities from Wikidata, and defines "active customer" once as a shared metric instead of three reports counting it three ways. It also uses SHACL as a gate on LLM extraction, rejecting an impossible start date the model produced from a PDF.

## The AI step: three kinds of context and an MCP server

Episode 7 is the part most relevant to agent builders. It asks one question, "Which employees built Cirrus AI solutions for healthcare customers, and who still needs HIPAA training?", in three ways. With no context the model cannot answer. With retrieval, the documents are cut into 16 paragraph chunks and ranked by a BM25 implementation written out in a few lines of `keyword_search.py`; the top chunks are about training and accounts, while the one sentence naming who led and reviewed the engagement scores zero because it shares no word with the question. With the graph, a SPARQL query returns exactly two facts, and the model answers correctly, including the distinction between the lead and the reviewer.

The final variant hands the model tools instead of facts. `graph_mcp.py` is a small MCP server with two tools, `people_on_projects(product, industry)` and `hipaa_training()`, each a parameterised SPARQL query over the same CloudNova graph. The step starts the server over stdio as a real MCP client, lists its tools, gives them to the model, executes each tool call through MCP and prints the trace. The same server can be attached to any MCP client on its own.

Episodes 8 and 9 cover running an ontology in production: CI that runs SHACL shapes and competency queries, a diff between two ontology versions, facts traced back to their source files, a SKOS taxonomy, and the design advice to write competency questions first and only then the rules that answer them.

## Shared code and deterministic output

Common code is small and lives in `lab/common/`: `io.py` for output formatting, the `--only` section filter and loading the CloudNova graph; `carter.py` for building the family graph; `ns.py` for namespaces; `sources.py` for API fetches and PDF text; and `llm.py`, a tiny client for model calls. The design principle running through all of them is that every step prints the same output every time, and each episode has an `expected.txt` to compare against. Each step ends its results with a one-line plain-English verdict marked ✓, ✗ or →.

That determinism comes from a record-and-replay layer. `LAB_LLM` defaults to `recorded`, which reads saved answers from `data/llm/` (including the agent's tool-calling turns in `ep07_agent.json`); setting it to `ollama` or `openai` calls a live OpenAI-compatible endpoint, and `LAB_RECORD=1` saves the new answer. `LAB_API` does the same for Wikidata with snapshots in `data/api/`. Local parts, such as the MCP server and SPARQL results, always run live, so only the non-deterministic edges are recorded.

Dependencies are pinned in `pyproject.toml` and `uv.lock` (rdflib, pySHACL, OWL-RL, networkx, morph-kgc, pypdf, the OpenAI client and the MCP SDK), and `check_setup.py` verifies the environment. The test suite in `lab/tests/` enforces the promises: it runs every step with a `sitecustomize.py` in `tests/netblock/` that blocks all sockets, proving the lab works fully offline, and it checks step output, verdicts, sources, the LLM client and the MCP server.

## Key takeaways

- Build a teaching codebase around one continuous story and one runnable step per idea, each with expected output to compare against.
- The progression from IDs to triples, rules, validation, queries and finally agent tools mirrors how a real knowledge graph earns its place.
- Graph facts retrieved by a precise query beat keyword-ranked chunks when the answer depends on relationships, and an MCP server is a thin way to expose those queries to any agent.
- Record and replay the non-deterministic edges (LLMs, web APIs) and test with the network blocked, so the whole project stays reproducible.
- Use SHACL shapes as gates, including on LLM-extracted data, so bad facts are rejected before they enter the graph.
