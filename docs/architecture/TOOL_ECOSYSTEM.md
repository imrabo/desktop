# ImRabo Desktop Tool Ecosystem

## Unified tool connector model

Native capabilities and installed API/MCP integrations share the same `ToolConnectorDefinition` contract: connector identity, executor identity, tool metadata, availability, enablement, permissions, and input schema. There is no local/remote connector type. The executor identifier selects an implementation, and custom connector executors can provide discovery and execution without changing the tool model.

The Tools page and model function list consume the unified catalog. Agent permissions select from that same catalog. Connector dependencies remain prerequisite configuration, not a separate tool-function catalog. Existing native tool IDs, saved built-in enablement values, and legacy agent connector selections remain compatible.


## Native connector catalog

The desktop registry contains 61 built-in tool definitions (59 available native handlers and 2 intentionally unavailable legacy entries). Each tool is independently enableable, has a JSON input schema, and is filtered through the agent tool allowlist.

| Category | Count | Included capabilities |
| --- | ---: | --- |
| Productivity | 16 | Arithmetic and scientific calculators, date difference, text statistics and diff, JSON formatting, regex testing, UUID, SHA-256, Base64 and URL encoding/decoding |
| Workspace | 17 | Read, write, list, search contents and filenames, exact-fragment edit, create/delete directories, delete/copy/move/rename files, metadata |
| Memory | 6 | List, read, search, create, update and delete saved memory |
| Agent management | 7 | List agents, get agent details, run/delegate to an agent |
| System | 9 | Current date/time, system/environment hints, network status, desktop notifications, clipboard read/write, HTTPS URL open, plus two legacy unavailable definitions |
| Coding | 3 | Search source code, read source files and write source files in the managed workspace |
| Network | 2 | HTTPS request and HTTPS webhook trigger |
| Knowledge | 1 | Search text knowledge files in the managed workspace |
| **Total** | **61** | |

The registry currently has 59 executable native handlers. The legacy `http_get` and `run_command` entries remain unavailable and are not sent to model providers. The supported tool runner test suite exercises every executable catalog item, plus dispatcher-level tests for JSON argument parsing, enabled-state enforcement, and agent allowlist enforcement. Every built-in exposes an input schema and a structured output-schema contract.


### Agent delegation jobs

Delegated tasks run as background jobs with generated IDs, queued/running/succeeded/failed/cancelled states, cancellation via AbortController, and a bounded 100-entry persisted history. This is an in-process desktop job manager; active jobs do not survive application shutdown.

### Additional native utilities

- Unit conversion for common length, mass, volume, speed and temperature units.
- IANA time-zone formatting for an input timestamp.
- CSV parsing with quoted fields and escaped quotes.
- Workspace information lookup so an agent can discover the managed root path.
- Bounded file previews, SHA-256 file checksums and duplicate-file detection.

Text diff uses an ordered longest-common-subsequence comparison with a 2,000-line-per-input cap. Workspace content search traverses up to six directory levels and recognizes common source-code extensions.

## Runtime ownership

### Native connector executor

The installed Tauri application owns workspace file operations. All paths are relative to the app-managed workspace and are resolved with traversal and symlink-escape checks. File copy/move refuses to overwrite an existing destination. Directory deletion is deliberately non-recursive and therefore only succeeds for empty directories.

Productivity, text, encoding, hash, and date functions execute in the desktop application runtime. System information currently reports runtime/device hints exposed by the WebView; it does not claim to report true operating-system CPU, RAM, disk utilization or process tables.

Notification, clipboard and external URL operations depend on the platform WebView and operating-system permission state. Notifications require permission to have already been granted. Clipboard reads/writes can fail when the OS or WebView denies access.

### Web and browser

Web search and browser automation are provider capabilities, not hard-coded browser functions. Install a web/search connector or a browser MCP server to expose tools such as navigation, click, input, screenshot, download, upload and page extraction.

The connector registry classifies installed connector tools as Web or Browser when their configured connector category is set accordingly. Connector tools are dynamically discovered and remain individually enableable.

### Coding and development

The native coding tools currently operate on source files inside the managed workspace: search, read and write. Remote Git repository management should use a GitHub/GitLab connector. Local Git, shell commands, test/build/lint execution and arbitrary code execution require a separate sandboxed local execution runtime. The existing `run_command` definition is intentionally unavailable until that runtime and its approval controls exist.

### HTTPS, webhooks and MCP

- `http_request` supports GET, POST, PUT, PATCH and DELETE over public HTTPS URLs, with redirects rejected and response bodies bounded.
- `webhook_trigger` sends a JSON POST payload to an HTTPS endpoint.
- API connectors support manifest-defined HTTPS operations and credentials stored through the desktop secret manager.
- Connector manifests may specify a registered `executorId`; that executor provides discovery and execution without adding a local/remote connector type.
- MCP connectors use remote HTTP Streamable HTTP/SSE-style JSON-RPC, discover `tools/list`, and dispatch `tools/call`. MCP tools are registered dynamically.
- Authenticated or sensitive API/webhook calls should use a configured connector so credentials remain in the secret store rather than being included in model arguments.

## Not yet provided as native built-ins

The following capabilities require another runtime or connector and should not be represented as working native handlers yet:

- Browser automation, web search provider, scraping, browser upload/download and screenshot.
- Local Git CLI operations, shell/PowerShell, Python/JavaScript execution, build/test/lint/typecheck commands.
- True OS CPU/RAM/disk utilization, process management, launching/closing arbitrary applications and window management.
- Archive ZIP compression/extraction, full-text indexing/embedding/vector retrieval and knowledge import/export.
- Persistent agent task status, cancellation and execution history.

These should be added through a dedicated browser runtime, sandboxed local execution runtime, native OS integration, knowledge index service or persistent agent-job manager as appropriate. Do not add placeholder tools to the model function list until an execution handler and permission boundary exist.

## Permission and safety requirements

- Keep destructive workspace operations disabled by default.
- Keep network and webhook tools disabled by default.
- Enforce path restrictions in the native filesystem commands, not only in the UI.
- Use connector-scoped credentials; never pass raw stored secrets to model context.
- Reject non-HTTPS and local/private-network targets for generic network tools.
- Keep per-agent tool allowlists and reject calls outside the allowlist.
- Add explicit approval and audit logging before enabling privileged command execution.
