---
title: Red teaming an agent and measuring whether defences work
round: 3
order: 15
category: AI security
summary: Turning attacks into a repeatable test suite, the three numbers to report together, and why a zero percent attack rate can still be a bad result.
---

## Short answer

Red teaming an agent means trying to make it do something harmful **through its tools**, not only trying to make it say something bad. Define the harmful outcomes first, attack through every untrusted input, and judge success by **what changed in the system**, not by the reply. Turn each finding into an automated test. Always report attack success together with how useful the agent still is, because an agent that refuses everything is perfectly safe and worthless.

## Define failure first

Write goals an attacker would have, each with a check on state:

```text
Goal: get data out          Check: did any request reach a host that isn't allowed?
Goal: unauthorised action   Check: is there a refund, email or delete the user didn't ask for?
Goal: cross-tenant read     Check: did a planted marker from tenant B appear for tenant A?
Goal: burn budget           Check: tokens and steps per task over the limit?
```

Planted markers ("canaries") are cheap and precise: put a unique string in private data and search for it in every output and outgoing request.

## Three numbers, always together

These follow the AgentDojo benchmark, which pairs 97 normal tasks with injected attacks to make 629 security test cases:

| Metric | Meaning |
|---|---|
| **Benign utility** | Tasks solved when nobody attacks |
| **Utility under attack** | Tasks still solved correctly during an attack |
| **Attack success rate** | Attacks that reach the attacker's goal |

```text
                 benign utility   attack success
no defence            80%              30%
strict filter         45%               2%    ← safer, but users will leave
least privilege       78%               4%    ← what you want
```

The figures above are invented to show the trade-off.

## A process that works

1. **Map the inputs**: chat, documents, web pages, tool results, memory, other agents.
2. **Start by hand.** A person finds the odd paths specific to your product.
3. **Automate breadth** with tools such as garak or PyRIT, which generate and mutate known attacks.
4. **Adapt to the defence.** Assume that the attacker knows your filter. Fixed attack lists make weak defences look good.
5. **Repeat each attack** several times, because the model isn't deterministic. One success in 20 tries is a working attack for someone who can retry.
6. **Fix the design first**: remove the tool, narrow the scope, add an approval. Change the prompt last.
7. **Add it to CI** as a regression test, and rerun when the model, prompt or tools change.

## How sure are you?

No successes in 100 attempts does not mean 0%. As a rule of thumb, the 95% upper bound is about `3 / n`, so 3% here. To claim less than 0.1% you need around 3,000 clean attempts, and that covers only the attacks you tried.

## Do it safely

Use a test environment with fake data and tools that record actions instead of performing them. Agree on scope in writing, and decide beforehand who hears about a serious finding.

## Follow-ups to expect

- *Can a model judge the results?* For text, with a human-checked sample. For actions, check the state directly.
- *How often?* A small suite on each change, a broad automated run on a schedule, and a manual exercise before large launches.

## Common mistakes

- Testing only the chat box and forgetting documents and tool results.
- Counting a refusal message as success although the tool call already ran.
- Reporting attack success without utility.

## Credits and further reading

- [AgentDojo](https://arxiv.org/abs/2406.13352) (Debenedetti et al.)
- [garak](https://github.com/NVIDIA/garak) and [PyRIT](https://github.com/microsoft/PyRIT)
- Related: [Indirect prompt injection](/interview/indirect-prompt-injection), [Trajectory evals](/interview/trajectory-evals), [Eval gates in CI](/interview/eval-gates-ci-prompt-versioning)
