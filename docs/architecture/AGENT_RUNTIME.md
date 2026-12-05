# ImRabo Desktop Agent Runtime

## Runtime ownership

The desktop runtime uses one main agent as the supervisor. It owns task planning, assignment, dependency management, retries, cancellation, verification, and the final user response. Agent definitions are reusable configuration; each task execution creates a separate run with isolated prompt context and usage accounting.

## Communication policy

- The supervisor may assign work to any enabled sub-agent definition.
- Sub-agents report only to the supervisor through structured task results and lifecycle events.
- Sub-agent-to-sub-agent communication is prohibited.
- Sub-agents cannot delegate, create, or spawn agents. The runtime forces `allowAgentDelegation: false` for every worker call.
- Workers receive only their own task, expected output, and concise reports from declared dependencies. Parent chat history and other worker transcripts are not forwarded.

## Scheduling and lifecycle

Tasks have stable IDs, an assigned agent definition, a prompt, optional dependencies, and a bounded retry count. The scheduler validates task IDs and dependency references, rejects cycles, runs ready tasks up to a bounded concurrency, and blocks dependents after a failed prerequisite.

Supported task states are queued, blocked, running, completed, failed, cancelled, and timed_out. Parent cancellation and timeout are propagated to active worker requests. Execution summaries are persisted in the desktop JSON store with bounded history.

## Model, tools, and budgets

Workers inherit the selected model by using the same model profile resolution path as the main agent. Each worker gets its own fresh context. Tool authorization remains enforced by the existing tool registry and agent allowlist; the worker cannot widen its configured tool permissions.

The parent budget caps task count, concurrency, retries, timeout, and aggregate reported prompt/completion tokens. Usage is recorded per worker and aggregated to the parent execution. Provider usage is used when available; missing usage is treated as zero rather than guessed.

## Verification boundary

Worker completion is not proof of correctness. The supervisor may supply a verification callback that reviews structured reports. The runtime returns `verified: false` when no verifier is supplied. The UI or main-agent flow must not claim independent verification unless that callback succeeds.

## Limitations

This is a local desktop execution coordinator, not a durable remote worker service. Persisted history survives normal app restarts, but in-flight tasks are not resumed after process termination. A future backend API can provide cross-device execution and server-managed recovery without changing the supervisor/task contract.
