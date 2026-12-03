import { readJson, writeJson } from "@/core/storage/json-store";
import type { ChatConversation, ChatMessage } from "../types/chat.types";
import { remoteConversationApi, type RemoteConversation } from "./remoteConversationApi";
import { remoteMessageApi, type RemoteMessage } from "./remoteMessageApi";
import { remoteAgentApi } from "@/features/agents/services/remoteAgentApi";

const STORAGE_KEY="conversations";
const LEGACY_KEY="imrabo.chat.messages.v1";
const EMPTY_STATE:ConversationState={conversations:[],projects:[]};
export interface ChatProject {id:string;name:string;createdAt:string;}
export interface ConversationState {conversations:ChatConversation[];projects:ChatProject[];}
let legacyMigration:Promise<ConversationState>|null=null;
let syncQueue:Promise<void>=Promise.resolve();
const workspaceId=()=>{const id=Number(localStorage.getItem("imrabo:workspace-id"));return Number.isSafeInteger(id)&&id>0?id:null;};
const userId=()=>{const id=Number(localStorage.getItem("imrabo:user-id"));return Number.isSafeInteger(id)&&id>0?id:null;};
function toLocal(remote:RemoteConversation,messages:RemoteMessage[]):ChatConversation{
 return {id:String(remote.id),title:remote.title,messages:messages.map(m=>({id:String(m.id),role:m.role==="tool"?"assistant":m.role as ChatMessage["role"],content:m.content,createdAt:m.created_at,metrics:m.token_usage as ChatMessage["metrics"]})),updatedAt:remote.updated_at,projectId:null};
}
async function syncConversationToCloud(conversation:ChatConversation):Promise<void>{
 const wid=workspaceId(),uid=userId();if(!wid||!uid)return;
 let remoteId=Number(conversation.id);
 if(!Number.isSafeInteger(remoteId)||remoteId<=0){
  const agents=await remoteAgentApi.list();
  const preferred=agents.find(a=>a.is_default&&a.enabled)||agents.find(a=>a.enabled);
  if(!preferred)throw new Error("No enabled cloud agent is available for this workspace.");
  const created=await remoteConversationApi.create({workspace_id:wid,agent_id:preferred.id,title:conversation.title||"New Chat",summary:"",created_by:uid});
  remoteId=created.id;
 }
 const remoteMessages=await remoteMessageApi.list();
 const existing=remoteMessages.filter(m=>m.conversation_id===remoteId);
 const fingerprint=(role:string,content:string,createdAt:string)=>`${role}|\u0000${content}|\u0000${createdAt}`;
 const known=new Set(existing.map(m=>fingerprint(m.role,m.content,String(m.metadata?.created_at??m.created_at))));
 for(const message of conversation.messages){
  if(message.role==="system")continue;
  const key=fingerprint(message.role,message.content,message.createdAt);
  if(known.has(key))continue;
  await remoteMessageApi.create({conversation_id:remoteId,workspace_id:wid,role:message.role,content:message.content,status:"completed",token_usage:{...(message.metrics??{})},metadata:{local_id:message.id,created_at:message.createdAt}});
  known.add(key);
 }
 await remoteConversationApi.update(remoteId,{title:conversation.title,last_message_at:conversation.updatedAt,message_count:conversation.messages.filter(m=>m.role!=="system").length});
 if(String(remoteId)!==conversation.id){
  const state=await readJson<ConversationState>(STORAGE_KEY,EMPTY_STATE);
  await writeJson(STORAGE_KEY,{...state,conversations:state.conversations.map(c=>c.id===conversation.id?{...c,id:String(remoteId)}:c)});
 }
}
async function syncAllFromCloud(state:ConversationState):Promise<ConversationState>{
 const wid=workspaceId();if(!wid)return state;
 try{
  const [remoteConversations,remoteMessages]=await Promise.all([remoteConversationApi.list(),remoteMessageApi.list()]);
  const scoped=remoteConversations.filter(c=>c.workspace_id===wid);
  const mapped=scoped.map(c=>toLocal(c,remoteMessages.filter(m=>m.conversation_id===c.id).sort((a,b)=>a.created_at.localeCompare(b.created_at))));
  if(!mapped.length)return state;
  const localIds=new Set(state.conversations.filter(c=>!Number.isSafeInteger(Number(c.id))).map(c=>c.id));
  const localOnly=state.conversations.filter(c=>localIds.has(c.id));
  return {...state,conversations:[...localOnly,...mapped].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))};
 }catch(error){console.warn("Unable to load cloud conversations; using local cache.",error);return state;}
}
export async function loadConversationState():Promise<ConversationState>{
 let state=await readJson<ConversationState>(STORAGE_KEY,EMPTY_STATE);
 if(!state.conversations.length){
  if(legacyMigration)return legacyMigration;
  try{
   const legacy=localStorage.getItem(LEGACY_KEY);const messages=legacy?JSON.parse(legacy) as ChatMessage[]:[];
   if(messages.length){legacyMigration=(async()=>{const migrated:ChatConversation={id:crypto.randomUUID(),title:titleFromMessages(messages),messages,updatedAt:new Date().toISOString(),projectId:null};const next={...state,conversations:[migrated]};await writeJson(STORAGE_KEY,next);return next;})();state=await legacyMigration;}
  }catch{/* Existing local conversations remain available if legacy data is invalid. */}
  finally{legacyMigration=null;}
 }
 if(workspaceId()&&userId())state=await syncAllFromCloud(state);
 return state;
}
export async function saveConversationState(state:ConversationState):Promise<void>{
 await writeJson(STORAGE_KEY,state);
 window.dispatchEvent(new CustomEvent("imrabo:conversations-changed",{detail:state}));
 const latest=state.conversations[0];
 if(latest&&workspaceId()&&userId()){
  syncQueue=syncQueue.then(()=>syncConversationToCloud(latest)).catch(error=>console.warn("Conversation sync failed; local changes were retained.",error));
 }
}
export function createConversation():ChatConversation{return{id:crypto.randomUUID(),title:"New conversation",messages:[],updatedAt:new Date().toISOString(),projectId:null};}
export function titleFromMessages(messages:ChatMessage[]):string{const first=messages.find(m=>m.role==="user");const normalized=(first?.content??"").replace(/\s+/g," ").trim();return normalized.length>48?`${normalized.slice(0,45)}…`:normalized||"New conversation";}
