#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";

const VERSION="0.1.12";
const CONFIG=path.join(process.env.APPDATA||path.join(homedir(),".config"),"com.imrabo.desktop","cli-bridge.json");
const HELP=`ImRabo CLI v${VERSION}

Usage: imrabo <command> [options]
  --version, -v             Show version
  --help, -h                Show help
  status                    Check desktop bridge
  doctor                    Diagnose runtime
  agent list                List configured agents
  models list               List configured models
  models use <id>           Activate model profile
  providers list            List providers
  providers test <id>       Test provider connection
  workspace ls [path]       List managed workspace
  workspace read <path>     Read managed file
  workspace search <query>  Search workspace names
Global: --json, --verbose

Sign in and configure a model in ImRabo Desktop first.`;
type Config={host:string;port:number;token:string};type Result={success:boolean;data?:unknown;error?:string};
function fail(e:unknown,json:boolean,verbose:boolean){const message=e instanceof Error?e.message:String(e);process.stderr.write(json?JSON.stringify({success:false,error:message})+"\n":`imrabo: ${message}\n`);if(verbose&&e instanceof Error&&e.stack)process.stderr.write(e.stack+"\n");process.exitCode=1;}
async function main(){
 const argv=process.argv.slice(2),json=argv.includes("--json"),verbose=argv.includes("--verbose"),args=argv.filter(v=>v!=="--json"&&v!=="--verbose");
 const [group,action,...rest]=args;
 if(!group||["help","--help","-h"].includes(group)){process.stdout.write(HELP);return;}
 if(["--version","-v","version"].includes(group)){process.stdout.write(VERSION+"\n");return;}
 let command="",payload:Record<string,unknown>={};
 switch(group){
  case "status":command="status";break;
  case "doctor":command="doctor";break;
  case "agent":if(action!=="list")throw new Error("Usage: imrabo agent list");command="agents.list";break;
  case "models":if(action==="list")command="models.list";else if(action==="use"&&rest[0]){command="model.use";payload={id:rest[0]};}else throw new Error("Usage: imrabo models <list|use id>");break;
  case "providers":if(action==="list")command="providers.list";else if(action==="test"&&rest[0]){command="providers.test";payload={id:rest[0]};}else throw new Error("Usage: imrabo providers <list|test id>");break;
  case "workspace":if(action==="ls"){command="workspace.list";payload={path:rest.join(" ")};}else if(action==="read"&&rest.length){command="workspace.read";payload={path:rest.join(" ")};}else if(action==="search"&&rest.length){command="workspace.search";payload={query:rest.join(" ")};}else throw new Error("Usage: imrabo workspace <ls [path]|read <path>|search <query>>");break;
  case "run":case "execution":throw new Error("Agent run and execution lifecycle are not enabled in this initial bridge.");
  case "login":case "logout":case "whoami":throw new Error("Authentication is managed by ImRabo Desktop. Sign in there.");
  default:throw new Error(`Unknown command "${group}". Run imrabo --help.`);
 }
 try{
  const config=JSON.parse(await readFile(CONFIG,"utf8")) as Config;
  if(config.host!=="127.0.0.1"||!Number.isInteger(config.port)||config.port<1||config.port>65535||typeof config.token!=="string")throw new Error("Invalid CLI bridge config. Restart ImRabo Desktop.");
  const response=await fetch(`http://127.0.0.1:${config.port}/v1/command`,{method:"POST",headers:{"content-type":"application/json","x-imrabo-token":config.token},body:JSON.stringify({command,args:payload}),signal:AbortSignal.timeout(30_000)});
  const result=await response.json() as Result;if(!response.ok||!result.success)throw new Error(result.error||`Desktop bridge failed (${response.status}).`);
  process.stdout.write(json?JSON.stringify({success:true,data:result.data},null,2)+"\n":JSON.stringify(result.data,null,2)+"\n");
 }catch(e){if(e instanceof Error&&e.message.includes("ENOENT"))throw new Error("ImRabo Desktop is not running. Open it and retry.");throw e;}
}
main().catch(e=>fail(e,process.argv.includes("--json"),process.argv.includes("--verbose")));
