---
title: "Agentic coding: a bounded tool-use loop with validation, permissions, retries and idempotency"
round: 6
order: 11
category: ML coding
summary: The control plane around a model, written in plain Python. Step and time budgets, schema checks, role-based tool access, loop detection, and retries that never repeat a side effect.
---

## Short answer

The model only proposes the next action; deterministic code decides whether it runs. A good answer keeps **permissions, budgets, retries and termination in code**, not in the prompt: validate arguments against a schema, check the caller's role, detect repeated identical calls, retry only transient errors with backoff, attach an **idempotency key** to side effects, and stop on a step or time limit with a clear status.

## Code

```python
import hashlib, json, time
from dataclasses import dataclass, field
from typing import Any, Callable

class TransientError(Exception): ...

@dataclass
class Tool:
    fn: Callable[..., Any]
    schema: dict[str, type]           # required argument names and types
    allowed_roles: set[str]
    side_effect: bool = False

@dataclass
class Budget:
    max_steps: int = 8
    max_repeats: int = 2              # same (tool, args) allowed this many times
    max_seconds: float = 60.0

def validate(args: dict, schema: dict[str, type]) -> None:
    missing = [k for k in schema if k not in args]
    extra = [k for k in args if k not in schema]
    wrong = [k for k, t in schema.items() if k in args and not isinstance(args[k], t)]
    if missing or extra or wrong:
        raise ValueError(f"invalid arguments: missing={missing} extra={extra} wrong_type={wrong}")

def call_with_retry(tool: Tool, args: dict, key: str, done: dict, attempts: int = 3):
    if tool.side_effect and key in done:          # idempotency: never repeat a side effect
        return done[key]
    for i in range(attempts):
        try:
            result = tool.fn(**args)
            if tool.side_effect:
                done[key] = result
            return result
        except TransientError:
            if i == attempts - 1:
                raise
            time.sleep(0.1 * 2 ** i)               # exponential backoff

def run_agent(llm_step, tools: dict[str, Tool], user_role: str, run_id: str, budget=Budget()):
    """llm_step(history) returns {"final": str} or {"tool": name, "args": {...}}."""
    history, seen, done = [], {}, {}
    start = time.monotonic()
    for step in range(budget.max_steps):
        if time.monotonic() - start > budget.max_seconds:
            return {"status": "timeout", "history": history}
        action = llm_step(history)
        if "final" in action:
            return {"status": "ok", "answer": action["final"], "history": history}
        name, args = action.get("tool"), action.get("args", {})
        tool = tools.get(name)
        if tool is None or user_role not in tool.allowed_roles:
            history.append({"error": f"tool '{name}' is not available"})
            continue
        sig = hashlib.sha256(json.dumps([name, args], sort_keys=True).encode()).hexdigest()
        seen[sig] = seen.get(sig, 0) + 1
        if seen[sig] > budget.max_repeats:
            return {"status": "loop_detected", "history": history}
        try:
            validate(args, tool.schema)
            result = call_with_retry(tool, args, key=f"{run_id}:{sig}", done=done)
            history.append({"tool": name, "args": args, "result": result})
        except (ValueError, TransientError) as e:
            history.append({"tool": name, "args": args, "error": str(e)})   # actionable error back to the model
    return {"status": "step_limit", "history": history}
```

## Tests worth writing

```python
tools = {"add": Tool(lambda a, b: a + b, {"a": int, "b": int}, {"user"})}

script = iter([{"tool": "add", "args": {"a": 1, "b": 2}}, {"final": "3"}])
assert run_agent(lambda h: next(script), tools, "user", "r1")["status"] == "ok"

# the model keeps calling the same tool with the same arguments
always_add = lambda h: {"tool": "add", "args": {"a": 1, "b": 2}}
assert run_agent(always_add, tools, "user", "r2")["status"] == "loop_detected"

# a role without access never reaches the tool
assert run_agent(always_add, tools, "guest", "r4", Budget(max_steps=2))["status"] == "step_limit"
```

## Points to say out loud

- **Errors go back to the model** in an actionable form ("missing b, a has the wrong type") so it can correct itself; unauthorised tools look like "not available" so you do not leak what exists.
- **Idempotency key = run ID + call signature**: after a crash and resume, a payment or email is not sent twice. In production the `done` map lives in durable storage, not memory.
- **Only transient errors are retried**; validation and permission errors are not.
- **Loop detection** by hashing (tool, arguments); a "no progress in K steps" check catches loops with changing arguments.
- **Statuses** (`ok`, `loop_detected`, `step_limit`, `timeout`) feed alerts and evals.
- Edge case: in Python `bool` is a subclass of `int`, so a strict schema check should reject `True` for an integer field.
- Production extras: a token and cost budget, human approval for risky tools, tracing every step, and running tools in a sandbox.

## Credits and further reading

This answer draws on the sources below. Credit for the original ideas goes to their authors.

- [ML coding: agentic AI coding problems](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLC/ml-coding.md) (AIMLInterviews)
- Related: ["Your agent is stuck in a loop at 3 AM"](/interview/agent-stuck-in-loop), [Least-privilege tools](/interview/least-privilege-agent-auth)
