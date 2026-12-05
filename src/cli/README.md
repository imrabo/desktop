# ImRabo CLI

The CLI is a desktop companion. ImRabo Desktop must be running and signed in. The desktop process owns provider credentials and the managed workspace; the CLI does not store API keys or create a second authentication session.

## Run from source

Node.js 22 or later:

```sh
pnpm cli --help
pnpm cli status
pnpm cli doctor
pnpm cli agent list
pnpm cli models list
pnpm cli providers list
pnpm cli workspace ls
pnpm cli workspace search "invoice"
``

## Supported commands

- `imrabo --version`, `imrabo --help`
- `imrabo status`, `imrabo doctor`
- `imrabo agent list`
- `imrabo models list`, `imrabo models use <id>`
- `imrabo providers list`, `imrabo providers test <id>`
- `imrabo workspace ls [path]`, `workspace read <path>`, `workspace search <query>`
- `--json` for machine-readable output; `--verbose` for diagnostic traces

The `run` and `execution` command names are reserved in help but are not enabled in this first bridge release: executing the renderer's existing agent runtime requires an authenticated runtime session and persistent task manager. No fake success response is returned.

## Security

- Tauri binds to IPv4 loopback on an ephemeral port and writes a per-launch random bearer token to the current user's application config directory.
- Every bridge request must provide that token; request bodies are capped at 24 KiB.
- The CLI never reads or prints provider keys. Provider tests run inside the desktop process and use the existing Windows credential vault.
- Workspace access is restricted to relative paths inside the app-managed workspace. Absolute paths, traversal, and symlink escapes are rejected.
- There is no shell or arbitrary process execution.
- Account login/logout remains in the desktop UI; the current access-token/refresh-cookie flow is not a CLI-compatible persistent session contract.
