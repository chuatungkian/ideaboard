// Browser-only encrypted BYOK vault. IndexedDB contains ciphertext, salt and IV, never plaintext keys.
const DB='ideaboard-ai-vault',STORE='vaults',VERSION=1,ITERATIONS=600000;
const enc=new TextEncoder(),dec=new TextDecoder();
const defaultState=()=>({profiles:{},active:'openai',dailyLimit:25,maxTokens:1600,history:[]});
export async function deriveKey(passphrase,salt){
 if(typeof passphrase!=='string'||passphrase.length<10)throw Error('Use a vault passphrase of at least 10 characters.');
 const material=await crypto.subtle.importKey('raw',enc.encode(passphrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptVault(key,scope,state,salt){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('IdeaBoard:v1:'+scope)},key,enc.encode(JSON.stringify(state)));
 return {version:VERSION,scope,salt,iv,ciphertext};
}
export async function decryptVault(key,scope,record){
 try{if(record.version!==VERSION||record.scope!==scope)throw Error();const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:enc.encode('IdeaBoard:v1:'+scope)},key,record.ciphertext);return JSON.parse(dec.decode(clear))}catch{throw Error('Unable to unlock vault. Check your passphrase.')}
}
async function open(){
 if(!globalThis.indexedDB||!globalThis.crypto?.subtle)throw Error('Secure IndexedDB storage requires a supported browser and HTTPS.');
 return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'scope'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Unable to open local AI vault.'));req.onblocked=()=>reject(Error('Close other IdeaBoard tabs and retry.'))});
}
async function transaction(method,scope,record){
 const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,method==='get'?'readonly':'readwrite'),store=tx.objectStore(STORE),req=method==='get'?store.get(scope):method==='delete'?store.delete(scope):store.put(record);tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(Error('Unable to access local AI vault.'))})}finally{db.close()}
}
export function createVault(scope){
 let key=null,salt=null,state=null,generation=0,write=Promise.resolve();
 const unlocked=()=>Boolean(key&&state);
 function requireOpen(){if(!unlocked())throw Error('Unlock the AI vault first.');return state}
 async function persist(){const epoch=generation,k=key,s=salt,snapshot=structuredClone(requireOpen());const operation=write.catch(()=>{}).then(async()=>{if(epoch!==generation)throw Error('Vault locked.');const rec=await encryptVault(k,scope,snapshot,s);if(epoch!==generation)throw Error('Vault locked.');await transaction('put',scope,rec)});write=operation;return operation}
 return {
  scope,unlocked,exists:async()=>Boolean(await transaction('get',scope)),
  async unlock(passphrase,create=false){const epoch=++generation;const record=await transaction('get',scope);if(create&&record)throw Error('Vault already exists. Unlock it instead.');if(!create&&!record)throw Error('Create a vault first.');const nextSalt=record?.salt||crypto.getRandomValues(new Uint8Array(16)),nextKey=await deriveKey(passphrase,nextSalt);const next=record?await decryptVault(nextKey,scope,record):defaultState();if(epoch!==generation)throw Error('Vault locked.');salt=nextSalt;key=nextKey;state=next;if(!record)await persist();},
  lock(){generation++;key=null;salt=null;state=null},
  async reset(){this.lock();await write.catch(()=>{});await transaction('delete',scope)},
  read(){return structuredClone(requireOpen())},
  async settings(patch){const s=requireOpen();if(patch.active)s.active=patch.active;if(patch.profile)s.profiles[patch.profile.provider]=patch.profile;if(patch.remove)delete s.profiles[patch.remove];if(patch.dailyLimit!==undefined)s.dailyLimit=Math.min(200,Math.max(1,Number(patch.dailyLimit)||25));if(patch.maxTokens!==undefined)s.maxTokens=Math.min(4096,Math.max(64,Number(patch.maxTokens)||1600));await persist()},
  async reserve({provider,model,task}){const s=requireOpen(),day=new Date().toISOString().slice(0,10);if(s.history.filter(x=>x.at.startsWith(day)).length>=s.dailyLimit)throw Error('Daily local request limit reached.');const id=crypto.randomUUID();s.history.unshift({id,at:new Date().toISOString(),provider,model,task,status:'started',input:0,output:0});s.history=s.history.slice(0,1000);await persist();return id},
  async finish(id,status,usage={}){const s=requireOpen(),row=s.history.find(x=>x.id===id);if(row){row.status=status;row.input=Number(usage.input)||0;row.output=Number(usage.output)||0;await persist()}},
 };
}
