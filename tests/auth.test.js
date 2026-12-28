import test from 'node:test';
import assert from 'node:assert/strict';
const values=new Map();
globalThis.sessionStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
globalThis.location={origin:'https://chuatungkian.github.io',pathname:'/ideasboard/',hash:''};
const db=await import('../backend.js');
const loc=hash=>({...location,hash,search:''});
test('signup sends exact redirect and does not create a session before email confirmation',async()=>{
 let called;globalThis.fetch=async(url,opts)=>{called={url,opts};return {ok:true,json:async()=>({user:{id:'pending'}})}};
 await db.login('qa@example.invalid','mock-password',true);
 assert.equal(new URL(called.url).searchParams.get('redirect_to'),'https://chuatungkian.github.io/ideasboard/');
 assert.equal(db.user(),undefined);assert.equal(values.has('ib-session'),false)
});
test('callback scrubs the fragment before validating token and establishes confirmed session',async()=>{
 let scrubbed=false;globalThis.fetch=async(url,options)=>{assert.ok(scrubbed);assert.match(url,/\/auth\/v1\/user$/);assert.equal(options.headers.Authorization,'Bearer fake-access');return {ok:true,json:async()=>({id:'confirmed'})}};
 const changed=await db.acceptAuthCallback(loc('#access_token=fake-access&refresh_token=fake-refresh&expires_in=3600&type=signup'),{replaceState(a,b,path){assert.equal(path,'/ideasboard/');scrubbed=true}});
 assert.equal(changed,true);assert.equal(db.user().id,'confirmed');assert.equal(JSON.parse(values.get('ib-session')).refresh_token,'fake-refresh')
});
test('logout invalidates local session and requests server revocation',async()=>{
 let url;globalThis.fetch=async(u)=>{url=u;return {ok:true}};await db.logout();assert.match(url,/logout\?scope=local$/);assert.equal(values.has('ib-session'),false);assert.equal(db.user(),undefined)
});
test('join links are untouched and malformed or error callbacks are scrubbed',async()=>{
 let count=0,hist={replaceState(){count++}};
 assert.equal(await db.acceptAuthCallback(loc('#join=123'),hist),false);
 await assert.rejects(()=>db.acceptAuthCallback(loc('#access_token=bad'),hist),/Incomplete/);
 await assert.rejects(()=>db.acceptAuthCallback(loc('#error=access_denied&error_description=Expired'),hist),/Expired/);
 assert.equal(count,2);assert.equal(values.has('ib-session'),false)
});
