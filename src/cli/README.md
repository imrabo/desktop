# ImRabo CLI

Desktop companion CLI. ImRabo Desktop must be running. Sign in and configure providers in the desktop application.

Run from source with Node.js 22:
```sh
pnpm cli --help
pnpm cli status
pnpm cli doctor
pnpm cli agent list
pnpm cli models list
pnpm cli providers list
pnpm cli workspace ls
``

Supported: version/help, status/doctor, agent list, models list/use, providers list/test, workspace ls/read/search. Use `--json` for machine output and `--verbose` for diagnostic traces.

Not enabled: account login/logout/whoami (the current desktop auth relies on an in-memory access token and refresh cookie), primary-agent execution and execution lifecycle (the renderer runtime and persistent task manager are not yet hosted by this bridge). Those are explicitly not claimed to work.

Security: the app binds to IPv4 loopback on an ephemeral port with a random 256-bit per-launch token. Requests are size-limited and token-authenticated. Provider secrets stay in the desktop credential vault. Workspace paths remain inside the managed workspace; traversal and symlink escapes are rejected. No shell execution is exposed.
