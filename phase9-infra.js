// Small dependency-free reliability primitives.
export function coalesce(task,delay=300,timers=globalThis){
 let timer=null,running=false,pending=false,cancelled=false;
 const schedule=()=>{if(cancelled)return;pending=true;if(!running){if(timer!==null)timers.clearTimeout(timer);timer=timers.setTimeout(run,delay)}};
 async function run(){timer=null;if(cancelled||running||!pending)return;pending=false;running=true;try{await task()}finally{running=false;if(pending)schedule()}}
 schedule.cancel=()=>{cancelled=true;pending=false;if(timer!==null)timers.clearTimeout(timer);timer=null};return schedule;
}
export const CHUNK=6*1024*1024;
const encode=v=>btoa(String.fromCharCode(...new TextEncoder().encode(String(v))));
export function storageEndpoint(base){const u=new URL(base);if(/^[a-z0-9]+\.supabase\.co$/.test(u.hostname))u.hostname=u.hostname.replace('.supabase.co','.storage.supabase.co');return new URL('/storage/v1/upload/resumable',u).href}
const offset=(r,size)=>{const raw=r.headers.get('Upload-Offset'),n=Number(raw);if(raw===null||!Number.isSafeInteger(n)||n<0||n>size)throw Error('Invalid upload offset');return n};
const retryable=r=>r.status===409||r.status===423||r.status===429||r.status>=500;
export async function resumableUpload({endpoint,file,path,headers,fetcher=fetch,progress=()=>{},sleep=ms=>new Promise(r=>setTimeout(r,ms)),active=()=>true}){
 const type=file.type.split(';')[0]||'application/octet-stream';
 const base=async()=>{if(!active())throw Error('Upload session ended');return {...await headers(),'Tus-Resumable':'1.0.0'}};
 const meta=Object.entries({bucketName:'ideaboard-media',objectName:path,contentType:type,cacheControl:'3600'}).map(([k,v])=>k+' '+encode(v)).join(',');
 const first=await fetcher(endpoint,{method:'POST',headers:{...await base(),'Upload-Length':String(file.size),'Upload-Metadata':meta,'x-upsert':'false'}});
 if(!first.ok)throw Error('Could not start resumable upload ('+first.status+')');
 const loc=first.headers.get('Location');if(!loc)throw Error('Upload URL missing');const target=new URL(loc,endpoint),origin=new URL(endpoint);if(target.origin!==origin.origin||!target.pathname.startsWith(origin.pathname+'/'))throw Error('Invalid upload destination');
 let pos=0,failures=0;
 while(pos<file.size){
  try{
   const end=Math.min(pos+CHUNK,file.size),r=await fetcher(target.href,{method:'PATCH',headers:{...await base(),'Content-Type':'application/offset+octet-stream','Upload-Offset':String(pos)},body:file.slice(pos,end)});
   if(!r.ok){if(!retryable(r))throw Object.assign(Error('Upload rejected ('+r.status+')'),{permanent:true});throw Error('Upload interrupted')}
   const next=offset(r,file.size);if(next<=pos||next>end)throw Error('Upload did not advance');pos=next;failures=0;progress(pos,file.size)
  }catch(err){
   if(err.permanent||!active()||++failures>5)throw err;
   await sleep(500*2**(failures-1));
   try{const r=await fetcher(target.href,{method:'HEAD',headers:await base()});if(r.ok){pos=offset(r,file.size);progress(pos,file.size)}else if(!retryable(r))throw Object.assign(Error('Upload session expired ('+r.status+')'),{permanent:true})}catch(e){if(e.permanent)throw e}
  }
 }
 return {media_path:path,media_type:type,media_name:file.name}
}
