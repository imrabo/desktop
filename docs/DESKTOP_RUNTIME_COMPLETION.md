# Desktop Runtime Completion Plan

This plan is the acceptance checklist for desktop runtime parity. A UI screen, stored configuration, mocked response, or successful compile does not count as an implemented runtime capability.

## Acceptance principles

- No fake success states. Unsupported transport or actions must report an explicit error.
- All secrets must use the Windows credential vault through a native command. Never store API keys, OAuth refresh tokens, or access tokens in JSON, localStorage, logs, or crash reports.
- Tool execution must be permission-gated, cancellable, auditable, and isolated from untrusted model output.
- Connector OAuth must use PKCE/state validation, callback allowlists, token refresh, revocation, and secret-vault storage.
- Native functionality must have unit tests plus Windows integration tests. E2E flows must verify user-visible outcomes.
- Keep browser preview mode clearly separated from packaged desktop capabilities.

## Feature acceptance checklist

### 1. Agent execution runtime
- [ ] Agent definition CRUD, validation, versioning, export/import.
- [ ] Runtime orchestrator with provider/model selection, system prompt, context budget, streaming, cancellation, timeout, retries and structured errors.
- [ ] Tool registry, JSON-schema validation, permission policies, approval UI, execution sandbox and audit events.
- [ ] Conversation/run persistence, checkpoints, resume and usage accounting.
- [ ] Integration tests against mock OpenAI-compatible providers and native runtime.

### 2. Sub-agent orchestration
- [ ] Parent/child run model with explicit delegation contracts and bounded depth.
- [ ] Parallel and sequential task execution with concurrency limits, deadlines and cancellation propagation.
- [ ] Scoped context handoff and result aggregation; no implicit access to parent secrets.
- [ ] Loop detection, token/cost budgets, failure isolation and trace tree.
- [ ] UI for child runs, status, logs, approvals and retry.

### 3. MCP transport and tool execution
- [ ] Streamable HTTP and SSE client with protocol negotiation and session lifecycle.
- [ ] STDIO child-process transport on Windows with controlled executable/argument configuration.
- [ ] Initialize, list tools/resources/prompts, invoke tools, progress, cancellation and reconnect.
- [ ] Per-server trust, tool allowlists, human approval and audit log.
- [ ] Transport conformance tests and hostile-server tests.

### 4. Connector marketplace and OAuth
- [ ] Public connector catalog contract and metadata validation.
- [ ] Install/uninstall, per-user configuration and health state.
- [ ] OAuth 2.1/PKCE callback handling, state/nonce checks, refresh, revoke and expiry handling.
- [ ] Connector execution adapter, scopes, rate limits and normalized errors.
- [ ] No client secrets embedded in the desktop binary; credentials in Windows vault only.

### 5. Secure Windows credential vault
- [ ] Replace JSON secret storage with Windows Credential Manager or DPAPI-backed native storage.
- [ ] Namespaced secret CRUD, access control, migration from legacy JSON and secure deletion.
- [ ] Never return secrets to frontend unless strictly needed for a one-time operation.
- [ ] Redaction tests for logs/errors and tamper/recovery tests.
- [ ] Verify release build behavior on supported Windows versions.

### 6. Complete memory/workspace experience
- [ ] Workspace picker and persisted workspace roots with safe path handling.
- [ ] File tree, create/rename/move/delete, editor, search, markdown preview and autosave.
- [ ] Memory CRUD, indexing, retrieval, citations/provenance, import/export and backup/restore.
- [ ] Atomic writes, file locking, watcher synchronization and recovery from interrupted writes.
- [ ] Traversal, symlink, oversized file and concurrent-write tests.

### 7. Notifications and scheduler
- [ ] Native Windows notifications with permission and deep-link routing.
- [ ] Durable scheduled jobs, recurrence/timezone handling, missed-run policy and retry.
- [ ] Startup recovery, cancellation, run history and delivery status.
- [ ] Quiet hours, user preferences and duplicate-delivery protection.
- [ ] Windows integration tests across restart/sleep/resume.

### 8. Voice and audio
- [ ] Audio capture/playback abstraction and device selection.
- [ ] Permission UX, push-to-talk, recording state and cancellation.
- [ ] Speech-to-text and text-to-speech provider adapters with streaming.
- [ ] Audio format conversion, interruption handling and privacy controls.
- [ ] Explicit user consent, no background recording, and device integration tests.

## Workflow dispatch

Use **Actions → Desktop Runtime Completion → Run workflow**. Choose a scope, optionally request an unsigned Windows installer, and enable security audits. The workflow validates current implementation; it does not mark a feature complete merely because checks pass.

## Definition of done

A feature is complete only when implementation, UI, native integration, security review, automated tests, Windows integration tests, documentation and CI evidence all pass. Update this checklist with PR links and test evidence before changing any checkbox to complete.

Current baseline: several features are only partially implemented or are UI/configuration scaffolds. Do not treat the presence of a route or a saved configuration as runtime parity.
