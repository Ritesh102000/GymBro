import { create } from 'zustand';
import { api } from './api';
import { deleteSecure, readSecure, saveSecure } from './storage';

type User={id:string;roles:string[]};
type Session={access_token:string;refresh_token:string;user:User};
type AuthState={user:User|null;accessToken:string|null;ready:boolean;hydrate:()=>Promise<void>;setSession:(session:Session)=>Promise<void>;logout:()=>Promise<void>};
export const useAuth=create<AuthState>((set)=>({
  user:null,accessToken:null,ready:false,
  hydrate:async()=>{const raw=await readSecure('session');if(!raw){set({ready:true});return;}try{const session=JSON.parse(raw) as Session;set({user:session.user,accessToken:session.access_token,ready:true});}catch{await deleteSecure('session');set({ready:true});}},
  setSession:async(session)=>{await saveSecure('session',JSON.stringify(session));set({user:session.user,accessToken:session.access_token,ready:true});},
  logout:async()=>{try{await api('/auth/logout',{method:'POST',idempotent:true,body:JSON.stringify({all_sessions:false}),skipRefresh:true});}finally{await deleteSecure('session');set({user:null,accessToken:null,ready:true});}},
}));
