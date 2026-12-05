# Imrabo Desktop

Imrabo Desktop is the desktop application for the ImRabo AI workspace, built with React, TypeScript, Vite, and Tauri.

## Screenshots

The screenshot below shows the current desktop application interface.

![Imrabo Desktop](public/screenshots/HomePage.png)

## Tech stack

- React
- TypeScript
- Vite
- Tauri
- shadcn/ui

## Development

Install dependencies:

```bash
pnpm install
```

Start the development server:

```bash
pnpm dev
```

For desktop packaging and platform-specific commands, refer to the project scripts in `package.json` and the Tauri configuration under `src-tauri/`.

## Environment configuration

The desktop application reads its ImRabo backend URL from `VITE_PUBLIC_API_URL`.

Set this variable in the local build environment or CI environment. Do not hardcode the production API URL in source code, and do not commit real `.env` files or credentials.

Example local configuration:

```dotenv
VITE_PUBLIC_API_URL=https://your-imrabo-backend.example
VITE_APP_VERSION=0.1.11
```

The value is a public API origin, not a secret. The API base URL is compiled into the frontend at build time by Vite, so configure it separately for development, staging and production builds.

The desktop application uses customer authentication only. Administrator authentication, administrator user-management endpoints and global user listing are intentionally excluded from the customer UI.

## Windows command launcher

The Windows installer adds a lightweight `imrabo.cmd` launcher to the current user's PATH. Open a new Command Prompt after installation (or restart an existing terminal) and run:

```powershell
imrabo
imrabo --help
imrabo --version
```

- `imrabo` launches the installed desktop application.
- `imrabo --help` or `imrabo -h` displays launcher usage.
- `imrabo --version` or `imrabo -v` reads the installed executable's version metadata.

The launcher is a Windows command shim; it does not start a separate runtime, agent process, or background server. Other arguments are forwarded to the desktop executable, but the application does not currently interpret navigation or workspace arguments. The launcher and its PATH entry are removed when the application is uninstalled.
