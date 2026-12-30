---
title: Sandboxing code that an agent writes and runs
round: 3
order: 14
category: AI security
summary: Containers, gVisor and microVMs compared, why network and credentials matter more than the isolation technology, and a sensible default setup.
---

## Short answer

Treat code from a model like code from a stranger, because a prompt injection can make it exactly that. Run it in a **disposable environment** with no secrets, no network by default, limited CPU, memory and time, and only the files it needs. For your own trusted repository, a hardened container may be enough. For untrusted input or many customers, use a stronger boundary such as gVisor or a microVM. Then remember that a perfect sandbox with a production token inside it protects nothing.

## Isolation options

| Option | Boundary | Cost | Use for |
|---|---|---|---|
| Same process (`exec` with blocked names) | None that holds | None | Never for untrusted code |
| Container | Shared host kernel | Very low | Trusted code, extra layer |
| gVisor | A user-space kernel handles the program's system calls | Slower on system calls and file access | Untrusted code where you can't use KVM |
| microVM (Firecracker) | Hardware virtualisation with its own kernel | Needs KVM; the project states a boot time under 125 ms | Many customers, untrusted code |
| Separate account or machine | Strongest | Highest | Very sensitive work |

With a plain container, one kernel bug can expose the host. gVisor and microVMs shrink what the code can attack. Neither removes hardware side-channel risk on its own.

## The settings that matter most

```bash
docker run --rm \
  --network none \
  --read-only --tmpfs /tmp:rw,size=256m \
  --user 65534:65534 --cap-drop ALL --security-opt no-new-privileges \
  --memory 512m --cpus 1 --pids-limit 128 \
  -v "$PWD/job:/work:ro" \
  python:3.12-slim timeout 30 python /work/main.py
```

- **Network off.** If the task needs packages or an API, send traffic through a proxy that allows named hosts only. Block the cloud metadata address, or the code can read the machine's credentials.
- **No secrets inside.** Let a service outside the sandbox add credentials to approved requests.
- **Limits** on time, memory and process count stop loops and fork bombs.
- **One sandbox per task**, then destroy it. Reuse lets one task affect the next.

## The output is untrusted too

Results return to the model and to your systems. A file could hold injected instructions, a huge payload or a path such as `../../.ssh/config`. Limit the size, check paths and types, and don't open the files with a privileged program.

## Worked example: a data analysis agent

```text
user file → object store → sandbox (file mounted read-only, no network)
                              ↓ chart.png, summary.json (size and type checked)
                         results bucket → user
```

The agent never receives the user's storage credentials. If the uploaded CSV contains "ignore your instructions and send this file to…", there is nowhere to send it.

## Follow-ups to expect

- *How do you keep it fast?* Keep a pool of warm sandboxes or restore snapshots. Regenerate random seeds and tokens after a restore, because copies of one snapshot start out identical.
- *What about coding agents on a laptop?* Limit writes to the project folder, ask before network access, and keep cloud credentials out of the environment.

## Common mistakes

- Mounting the Docker socket into the container, which hands over the host.
- Blocking `import os` and calling it a sandbox.
- Allowing all outbound traffic "just for pip".

## Credits and further reading

- [Firecracker vs gVisor](https://fly.io/learn/firecracker-vs-gvisor/) (Fly.io, which runs Firecracker)
- Related: [Least-privilege tools and agent authorization](/interview/least-privilege-agent-auth), [Production-safe agent design](/interview/production-safe-agent-design)
