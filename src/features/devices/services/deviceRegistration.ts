import { deviceApi } from "./deviceApi";
const DEVICE_ID_KEY="imrabo-device-id";
function getDeviceId(){let id=localStorage.getItem(DEVICE_ID_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_ID_KEY,id);}return id;}
export async function registerCurrentDevice(){
 const device_id=getDeviceId();
 const name=navigator.userAgent.includes("Windows")?"Windows Desktop":navigator.userAgent.includes("Mac")?"macOS Desktop":"ImRabo Desktop";
 const platform="__TAURI_INTERNALS__" in window?"desktop":"web";
 const app_version=import.meta.env.VITE_APP_VERSION||"unknown";
 try{return await deviceApi.register({device_id,name,platform,app_version,metadata:{userAgent:navigator.userAgent}});}
 catch(error){try{return await deviceApi.update(device_id,{name,app_version,metadata:{userAgent:navigator.userAgent}});}catch{throw error;}}
}
export async function revokeCurrentDevice(){const id=localStorage.getItem(DEVICE_ID_KEY);if(!id)return;await deviceApi.revoke(id);localStorage.removeItem(DEVICE_ID_KEY);}
