import { readJson, writeJson } from "@/core/storage/json-store";
import type { ChatConversation, ChatMessage } from "../types/chat.types";
import { remoteConversationApi, type RemoteConversation } from "./remoteConversationApi";
import { remoteMessageApi, type RemoteMessage } from "./remoteMessageApi";

const STORAGE_KEY="conversations";
const LEGACY_KEY="imrabo.chat.messages.v1";
const EMPTY_STATE={conversations:[],projects:[]};
export interface ChatProject { id:string; name:string; createdAt:string; }
export interface ConversationState { conversations:ChatConversation[]; projects:ChatProject[]; }
let legacyMigration:Promise<ConversationState>|null=null;
let remoteSyncInFlight=false;
const hasCloudIdentity=()=>Boolean(localStorage.getItem("imrabo:workspace-id")&&localStorage.getItem("imrabo:user-id"));
function getWorkspaceId(){const id=Number(localStorage.getItem("imrabo:workspace-id"));return Number.isInteger(id)&&id>0?id:null;}
function getUserId(){const id=Number(localStorage.getItem("imrabo:user-id"));return Number.isInteger(id)&&id>0?id:null;}
function toLocal(remote:RemoteConversation,messages:RemoteMessage[]):ChatConversation {
 return {id:String(remote.id),title:remote.title,messages:messages.map(m=>({id:String(m.id),role:m.role==="tool"?"assistant":m.role as ChatMessage["role"],content:m.content,createdAt:m.created_at})),updatedAt:remote.updated_at,projectId:null};
}
function toRemoteMessage(message:ChatMessage,conversationId:number,workspaceId:number):RemoteMessage {
 return {id:Number(message.id)||0,conversation_id:conversationId,workspace_id:workspaceId,role:message.role,content:message.content,status:"completed",token_usage:{...(message.metrics??{})},metadata:{},created_at:message.createdAt};
}
async function syncConversationToCloud(conversation:ChatConversation){
 const workspaceId=getWorkspaceId(),userId=getUserId();
 if(!workspaceId||!userId||remoteSyncInFlight)return;
 remoteSyncInFlight=true;
 try{
  let remoteId=Number(conversation.id);
  if(!Number.isInteger(remoteId)||remoteId<=0){
   const agents=await import("@/features/agents/services/remoteAgentApi");
   const remoteAgents=await agents.remoteAgentApi.list();
   const preferred=remoteAgents.find(a=>a.is_default&&a.enabled)||remoteAgents.find(a=>a.enabled);
   if(!preferred)return;
   const created=await remoteConversationApi.create({workspace_id:workspaceId,agent_id:preferred.id,title:conversation.title||"New Chat",summary:"",created_by:userId});
   remoteId=created.id;
  }
  const existing=await remoteMessageApi.list();
  const remoteForConversation=existing.filter(m=>m.conversation_id===remoteId);
  const fingerprints=new Set(remoteForConversation.map(m=>`${m.role}| ${m.content} | ${m.created_at}`));
  for(const message of conversation.messages){
   const fingerprint=`${message.role}| ${message.content} | ${message.createdAt}`;
   if(fingerprints.has(fingerprint))continue;
   const role=message.role;
   await remoteMessageApi.create({conversation_id:remoteId,workspace_id:workspaceId,role,content:message.content,status:"completed",token_usage:{...(message.metrics??{})},metadata:{local_id:message.id,created_at:message.createdAt}});
  }
  await remoteConversationApi.update(remoteId,{title:conversation.title,last_message_at:conversation.updatedAt,message_count:conversation.messages.length});
 }catch(error){console.warn("Conversation cloud sync failed; local copy is retained.",error);}
 finally{remoteSyncInFlight=false;}
}
export async function loadConversationState():Promise<ConversationState>{
 const state=await readJson<ConversationState>(STORAGE_KEY,EMPTY_STATE);
 if(state.conversations.length){return state;}
 if(legacyMigration)return legacyMigration;
 try{
  const legacy=localStorage.getItem(LEGACY_KEY);
  const messages=legacy?JSON.parse(legacy) as ChatMessage[]:[];
  if(!messages.length)return state;
  legacyMigration=(async()=>{const migrated:ChatConversation={id:crypto.randomUUID(),title:titleFromMessages(messages),messages,updatedAt:new Date().toISOString(),projectId:null};const next={...state,conversations:[migrated]};await saveConversationState(next);return next;})();
  return await legacyMigration;
 }catch{return state;}finally{legacyMigration=null;}
}
export async function saveConversationState(state:ConversationState):Promise<void>{
 await writeJson(STORAGE_KEY,state);
 window.dispatchEvent(new CustomEvent("imrabo:conversations-changed",{detail:state}));
 const changed=state.conversations[0];
 if(changed&&hasCloudIdentity())void syncConversationToCloud(changed);
}
export function createConversation():ChatConversation{return{id:crypto.randomUUID(),title:"New conversation",messages:[],updatedAt:new Date().toISOString(),projectId:null};}
export function titleFromMessages(messages:ChatMessage[]):string{const first=messages.find(m=>m.role==="user");const normalized=(first?.content??"").replace(/\s+/g," ").trim();return normalized.length>48?`${normalized.slice(0,45)}…`:normalized||"New conversation";}
