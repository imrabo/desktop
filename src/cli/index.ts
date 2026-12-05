#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";

const VERSION = "0.1.12";
const APP_DATA = process.env.APPDATA || path.join(homedir(), ".config");
const BRIDGE_CONFIG = path.join(APP_DATA, "com.imrabo.desktop", "cli-bridge.json");
const HELP = `ImRabo CLI v${VERSION}

Usage: imrabo <command> [options]

Core:
  --version, -v             Show version
  --help, -h                Show help
  status                    Check desktop bridge
  doctor                    Diagnose desktop runtime
  run <prompt>              Run a task with the primary agent

Agents:
  agent list                List configured agents

Executions:
  execution list            List recent executions
  execution show <id>       Show execution details
  execution cancel <id>     Cancel execution

Models and providers:
  models list               List configured models
  models use <id>           Activate a model
  providers list            List providers (no secrets exposed)
  providers test <id>       Test a provider connection

Workspace:
  workspace ls [path]       List managed workspace files
  workspace read <path>     Read a managed workspace file
  workspace search <query>  Search workspace file names

Global:
  --json                    Return a JSON envelope
  --verbose                 Include diagnostic stack traces

Authentication is managed by the desktop app. Sign in there first.
`;

type BridgeConfig = { host: string; port: number; token: string };
type BridgeResponse = { success: boolean; data?: unknown; error?: string };

function output(value: unknown, json: boolean) {
  if (json) process.stdout.write(JSON.stringify({ success: true, data: value }, null, 2) + "\n");
  else process.stdout.write((typeof value === "string" ? value : JSON.stringify(value, null, 2)) + "\n");
}
function failure(error: unknown, json: boolean, verbose: boolean) {
  const message = error instanceof Error ? error.message : String(error);
  if (json) process.stderr.write(JSON.stringify({ success: false, error: message }) + "\n");
  else process.stderr.write(`imrabo: ${message}\n`);
  if (verbose && error instanceof Error && error.stack) process.stderr.write(error.stack + "\n");
  process.exitCode = 1;
}

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes("--json");
  const verbose = argv.includes("--verbose");
  const args = argv.filter((value) => value !== "--json" && value !== "--verbose");
  const [group, action, ...rest] = args;

  if (!group || ["help", "--help", "-h"].includes(group)) { process.stdout.write(HELP); return; }
  if (["--version", "-v", "version"].includes(group)) { process.stdout.write(VERSION + "\n"); return; }

  let command = "";
  let payload: Record<string, unknown> = {};
  switch (group) {
    case "status": command = "status"; break;
    case "doctor": command = "doctor"; break;
    case "run": {
      const prompt = args.slice(1).join(" ").trim();
      if (!prompt) throw new Error("Usage: imrabo run <prompt>");
      command = "agent.run";
      payload = { prompt, agentId: "default" };
      break;
    }
    case "agent":
      if (action !== "list") throw new Error("Usage: imrabo agent list");
      command = "agents.list";
      break;
    case "execution":
      if (action === "list") command = "exec.list";
      else if (action === "show" && rest[0]) { command = "exec.show"; payload = { id: rest[0] }; }
      else if (action === "cancel" && rest[0]) { command = "exec.cancel"; payload = { id: rest[0] }; }
      else throw new Error("Usage: imrabo execution <list|show|cancel> [id]");
      break;
    case "models":
      if (action === "list") command = "models.list";
      else if (action === "use" && rest[0]) { command = "model.use"; payload = { id: rest[0] }; }
      else throw new Error("Usage: imrabo models <list|use id>");
      break;
    case "providers":
      if (action === "list") command = "providers.list";
      else if (action === "test" && rest[0]) { command = "providers.test"; payload = { id: rest[0] }; }
      else throw new Error("Usage: imrabo providers <list|test id>");
      break;
    case "workspace":
      if (action === "ls") { command = "workspace.list"; payload = { path: rest.join(" ") }; }
      else if (action === "read" && rest.length) { command = "workspace.read"; payload = { path: rest.join(" ") }; }
      else if (action === "search" && rest.length) { command = "workspace.search"; payload = { query: rest.join(" ") }; }
      else throw new Error("Usage: imrabo workspace <ls [path]|read <path>|search <query>>");
      break;
    case "login":
    case "logout":
    case "whoami":
      throw new Error("Authentication is managed by ImRabo Desktop. Sign in using the desktop app.");
    default:
      throw new Error(`Unknown command "${group}". Run imrabo --help.`);
  }

  try {
    const raw = await readFile(BRIDGE_CONFIG, "utf8");
    const config = JSON.parse(raw) as BridgeConfig;
    if (config.host !== "127.0.0.1" || !Number.isInteger(config.port) || config.port < 1 || config.port > 65535 || typeof config.token !== "string") {
      throw new Error("Invalid CLI bridge configuration. Restart ImRabo Desktop.");
    }
    const response = await fetch(`http://127.0.0.1:${config.port}/v1/command`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-imrabo-token": config.token },
      body: JSON.stringify({ command, args: payload }),
      signal: AbortSignal.timeout(620_000),
    });
    const result = await response.json() as BridgeResponse;
    if (!response.ok || !result.success) throw new Error(result.error || `Desktop bridge failed with HTTP ${response.status}.`);
    output(result.data, json);
  } catch (error) {
    if (error instanceof Error && error.message.includes("ENOENT")) throw new Error("ImRabo Desktop is not running. Open it and retry.");
    throw error;
  }
}

main().catch((error) => failure(error, process.argv.includes("--json"), process.argv.includes("--verbose")));
