import test from 'node:test';
import assert from 'node:assert/strict';
const values=new Map();
globalThis.sessionStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
globalThis.location={origin:'https://chuatungkian.github.io',pathname:'/ideate/',hash:''};
const db=await import('../backend.js');
const loc=hash=>({...location,hash,search:''});
test('signup sends exact redirect and does not create a session before email confirmation',async()=>{
 let called;globalThis.fetch=async(url,opts)=>{called={url,opts};return {ok:true,json:async()=>({user:{id:'pending'}})}};
 await db.login('qa@example.invalid','mock-password',true);
 assert.equal(new URL(called.url).searchParams.get('redirect_to'),'https://chuatungkian.github.io/ideate/');
 assert.equal(db.user(),undefined);assert.equal(values.has('ib-session'),false)
});
test('callback scrubs the fragment before validating token and establishes confirmed session',async()=>{
 let scrubbed=false;globalThis.fetch=async(url,options)=>{assert.ok(scrubbed);assert.match(url,/\/auth\/v1\/user$/);assert.equal(options.headers.Authorization,'Bearer fake-access');return {ok:true,json:async()=>({id:'confirmed'})}};
 const changed=await db.acceptAuthCallback(loc('#access_token=fake-access&refresh_token=fake-refresh&expires_in=3600&type=signup'),{replaceState(a,b,path){assert.equal(path,'/ideate/');scrubbed=true}});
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
test('password reset sends the exact redirect and leaves the workspace session untouched',async()=>{
 let calls=0;globalThis.fetch=async(url,opts)=>{calls++;assert.equal(new URL(url).pathname,'/auth/v1/recover');assert.equal(new URL(url).searchParams.get('redirect_to'),'https://chuatungkian.github.io/ideate/');assert.equal(opts.method,'POST');assert.deepEqual(JSON.parse(opts.body),{email:'qa@example.invalid'});return {ok:true,json:async()=>({})}};
 await db.requestPasswordReset(' qa@example.invalid ');assert.equal(calls,1);assert.equal(db.user(),undefined);assert.equal(values.has('ib-session'),false);
 await assert.rejects(()=>db.requestPasswordReset('bad'),/email address/);
});
test('recovery validates token, updates password and revokes isolated session',async()=>{
 let scrubbed=false,requests=[];globalThis.fetch=async(url,opts)=>{assert.ok(scrubbed);assert.equal(opts.headers.Authorization,'Bearer recovery-token');requests.push([new URL(url).pathname,opts.method]);if(opts.method==='PUT'){assert.deepEqual(JSON.parse(opts.body),{password:'new-good-password'});return {ok:true}}return {ok:true,json:async()=>({id:'recovery-user'})}};
 assert.equal(await db.acceptAuthCallback(loc('#access_token=recovery-token&refresh_token=fake-refresh&expires_in=3600&type=recovery'),{replaceState(){scrubbed=true}}),'recovery');
 assert.equal(db.hasPasswordRecovery(),true);assert.equal(db.user(),undefined);assert.equal(values.has('ib-session'),false);
 await assert.rejects(()=>db.completePasswordRecovery('short'),/at least 8/);
 await db.completePasswordRecovery('new-good-password');
 assert.deepEqual(requests,[['/auth/v1/user',undefined],['/auth/v1/user','PUT'],['/auth/v1/logout','POST']]);assert.equal(db.hasPasswordRecovery(),false);assert.equal(db.user(),undefined);
});
test('invalid recovery and expired session cannot set a password',async()=>{
 const hash='#access_token=bad&refresh_token=fake-refresh&expires_in=3600&type=recovery';const hist={replaceState(){}};
 globalThis.fetch=async()=>({ok:false,status:401});await assert.rejects(()=>db.acceptAuthCallback(loc(hash),hist),/expired or invalid/);assert.equal(db.hasPasswordRecovery(),false);
 globalThis.fetch=async(url,opts)=>opts.method==='PUT'?{ok:false,status:401,json:async()=>({})}:{ok:true,json:async()=>({id:'recovery'})};
 await db.acceptAuthCallback(loc(hash),hist);await assert.rejects(()=>db.completePasswordRecovery('new-good-password'),/invalid or expired/);assert.equal(db.hasPasswordRecovery(),false);
});

test('legacy and index entry points canonicalise to the allowlisted URL; local deployments remain relative',()=>{
 for(const pathname of ['/ideasboard/','/ideaboard/','/ideas/index.html','/ideas','/ideate/','/ideate/index.html']) assert.equal(db.redirectURL({origin:location.origin,pathname}),'https://chuatungkian.github.io/ideate/');
 assert.equal(db.redirectURL({origin:'http://localhost:8000',pathname:'/demo/index.html'}),'http://localhost:8000/demo/');
});
