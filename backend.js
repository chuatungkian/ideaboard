import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
export const cloud=Boolean(SUPABASE_URL&&SUPABASE_KEY);
let session=JSON.parse(sessionStorage.getItem('ib-session')||'null');
export const user=()=>session?.user;
async function auth(path,body){let r=await fetch(SUPABASE_URL+'/auth/v1/'+path,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});let data=await r.json();if(!r.ok)throw Error(data.msg||data.message||data.error_description||'Authentication failed');return data}
function store(s){session=s;sessionStorage.setItem('ib-session',JSON.stringify(s))}
export async function login(email,password,signup=false){let s=await auth(signup?'signup':'token?grant_type=password',{email,password});if(s.access_token)store(s);return s}
export function logout(){session=null;sessionStorage.removeItem('ib-session')}
export async function request(table,method='GET',filter='',body){if(!session?.access_token)throw Error('Sign in first');if(session.expires_at&&session.expires_at<Date.now()/1000+60){store(await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token}))}let r=await fetch(SUPABASE_URL+'/rest/v1/'+table+filter,{method,headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error((await r.json()).message||'Database request failed');return r.status===204?[]:await r.json()}
export async function load(){const [boards,posts,comments,reactions]=await Promise.all(['boards','posts','comments','reactions'].map(t=>request(t)));return {boards,posts,comments,reactions}}
