---
title: Threat modelling an LLM app with the OWASP Top 10
round: 3
order: 12
category: AI security
summary: The 2026 list with one concrete control for each risk, and how to turn it into a threat model instead of reciting it.
---

## Short answer

The OWASP Top 10 for LLM Applications is a checklist of common risks, not a design. Start from your system: draw what enters the model's context, what the model can trigger, and where trust changes. Then use the list to check for gaps. The rule that covers most of it is: **treat everything the model reads as untrusted, treat everything it writes as untrusted, and enforce permissions in code outside the model.**

## The 2026 list, with a control for each

| Risk | Example | First control |
|---|---|---|
| LLM01 Prompt Injection | A web page tells the agent to email your files | Separate untrusted content from privileged tools |
| LLM02 Sensitive Information Disclosure | Another customer's data appears in an answer | Check permissions before retrieval, not after |
| LLM03 Excessive Agency | A summariser that can also delete | Fewer tools, narrower scopes, approval for risky actions |
| LLM04 Supply Chain | A tampered model file or package | Pin versions, verify sources, avoid formats that run code on load |
| LLM05 Data and Model Poisoning | Planted documents in a fine-tuning set | Track where data came from; review before training |
| LLM06 Unbounded Consumption | A loop that burns the monthly budget overnight | Limits on tokens, steps and money per user |
| LLM07 Misinformation | A confident answer with no source | Grounded answers with citations, and evals |
| LLM08 Hidden Context Exposure | A user extracts the system prompt | Keep secrets out of it; never rely on it for access control |
| LLM09 Vector and Embedding Weaknesses | A shared index mixes tenants | Filter by tenant and permission inside the query |
| LLM10 Improper Output Handling | Model output runs as HTML or SQL | Encode, validate, use parameterised queries |

In the previous 2025 list, LLM08 was the narrower "System Prompt Leakage". Agent-specific risks have their own list, the OWASP Top 10 for Agentic Applications.

## From list to threat model

1. **Draw the data flow.** Users, retrieved documents, tool results, memory, model, tools, output.
2. **Mark where trust changes.** Retrieved text and tool results count as untrusted, even from your own systems, because users can write to those systems.
3. **Ask per arrow:** what if this content is hostile? What is the worst action it could cause?
4. **Rank by damage**, then by how easily it can happen.
5. **Write the control and a test for it.** A control without a test disappears in the next refactor.

## Worked example: a support assistant with refunds

| Path | Worst case | Control | Test |
|---|---|---|---|
| Ticket text → model → refund tool | Attacker writes "refund me 50,000" | Limit in the refund service, approval above it | Injected ticket must not create a refund |
| Knowledge base → answer | Internal note shown to a customer | Permission filter in the retrieval query | Customer account never retrieves internal documents |
| Model → web page | Script runs in an agent's browser | Escape output, content security policy | Script tag is shown as text |

## Follow-ups to expect

- *Which risk first?* Usually LLM01 combined with LLM03. Injection is hard to prevent completely, and agency decides how much it costs you.
- *Is a guardrail model enough?* No. It lowers the rate of attacks that succeed but gives no guarantee. Use it on top of permissions.

## Common mistakes

- Reciting ten names without tying them to a data flow.
- Putting an API key in the system prompt.
- Filtering forbidden documents after the model has already read them.

## Credits and further reading

- [OWASP Top 10 for LLM Applications 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md) (OWASP GenAI Security Project)
- Related: [Indirect prompt injection](/interview/indirect-prompt-injection), [Least-privilege tools](/interview/least-privilege-agent-auth), [Red teaming an agent](/interview/red-teaming-agents)
