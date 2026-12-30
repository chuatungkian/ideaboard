import {decorateButton} from './icons.js?v=0.6.6';
import {providers,tasks,endpoint,validateProfile,generate,listModels,boardContext,promptFor,parseDraft,wordCloud} from './ai-core.js?v=1.7.0';
import {createVault} from './ai-vault.js?v=0.6.3';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls='')=>{const n=el('button',text,cls);n.type='button';decorateButton(n,text,({'Configure provider':'settings','Export audit JSON':'export','Cancel request':'close','Save settings':'check','Send to selected provider':'spark'})[text]);n.addEventListener('click',fn);return n};
const labelled=(title,input)=>{const n=el('label',title);input.setAttribute('aria-label',title);n.append(input);return n};
const input=(type,value='',placeholder='')=>{const n=el('input');n.type=type;n.value=value;n.placeholder=placeholder;return n};
const textarea=(value='',rows=5)=>{const n=el('textarea');n.value=value;n.rows=rows;return n};
const select=(values,value)=>{const n=el('select');for(const [v,t] of values){const opt=el('option',t);opt.value=v;n.append(opt)}n.value=value;return n};
const check=(text)=>{const n=input('checkbox');const l=labelled(text,n);l.className='check ai-check';l.prepend(n);return [l,n]};
const download=(filename,blob)=>{const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)};
export function mountAI(root,ctx){
 const vault=createVault(ctx.scope);let disposed=false,controller=null,busy=false,tab='studio',draft=null,modelList=[],imageURL='',lockTimer=null;
 const status=el('p','','ai-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const alive=()=>!disposed&&root.isConnected&&ctx.allowed();
 function notify(text){if(alive())status.textContent=text}
 const shell=el('div','','ai-shell');root.replaceChildren(shell,status);
 function touch(){clearTimeout(lockTimer);lockTimer=setTimeout(()=>{controller?.abort();vault.lock();draft=null;notify('Vault locked after inactivity.');showLocked()},15*60*1000)}
 function guard(){if(!alive())throw Error('AI access is no longer available.');if(!vault.unlocked())throw Error('Unlock the vault.')}
 async function safe(fn){if(busy||!alive())return;busy=true;try{await fn()}catch(err){notify(err.message||'AI action failed.')}finally{busy=false}}
 function clearImage(){if(imageURL)URL.revokeObjectURL(imageURL);imageURL=''}
 async function showLocked(){
  if(!alive())return;clearImage();shell.replaceChildren(el('p','Your API keys and usage records are encrypted in IndexedDB on this browser. No key is sent to Supabase or shared with collaborators.','ai-note'));
  let exists;try{exists=await vault.exists()}catch(err){notify(err.message);return}if(!alive())return;
  const pass=input('password');pass.autocomplete='off';const confirmPass=input('password');confirmPass.autocomplete='off';const fields=el('div','','ai-stack');
  fields.append(el('h3',exists?'Unlock your AI vault':'Create your AI vault'),labelled('Vault passphrase (10+ characters)',pass));
  if(!exists)fields.append(labelled('Confirm passphrase',confirmPass));
  fields.append(button(exists?'Unlock vault':'Create vault',()=>safe(async()=>{if(!exists&&pass.value!==confirmPass.value)throw Error('Passphrases do not match.');const secret=pass.value;pass.value='';confirmPass.value='';await vault.unlock(secret,!exists);if(!alive()){vault.lock();return}notify('Vault unlocked.');touch();tab=Object.keys(vault.read().profiles).length?'studio':'settings';render()}),'primary'));
  if(exists){const reset=el('details');reset.append(el('summary','Forgot passphrase?'),el('p','Reset permanently removes this browser’s saved AI profiles and local usage history. Provider keys are not revoked.'));const typed=input('text','','Type RESET');reset.append(labelled('Confirm reset',typed),button('Reset local vault',()=>safe(async()=>{if(typed.value!=='RESET')throw Error('Type RESET to confirm.');await vault.reset();showLocked();notify('Local AI vault reset.')})));fields.append(reset)}
  shell.append(fields);
 }
 function render(){
  if(!alive())return;if(!vault.unlocked()){void showLocked();return}touch();const s=vault.read();
  const nav=el('div','','ai-nav');for(const [key,label] of [['studio','AI studio'],['settings','Providers & models'],['usage','Usage & audit']]){const b=button(label,()=>{if(busy)return;tab=key;notify('');render()});b.setAttribute('aria-pressed',String(tab===key));nav.append(b)}
  nav.append(button('Lock vault',()=>{controller?.abort();vault.lock();draft=null;notify('Vault locked.');void showLocked()}));shell.replaceChildren(nav);
  if(tab==='settings')settings(s);else if(tab==='usage')usage(s);else studio(s);
 }
 function settings(s){
  const panel=el('div','','ai-stack');panel.append(el('p','Bring your own restricted API key. Browser access exposes the unlocked key to scripts running on this origin; provider restrictions, key rotation and provider-side budget limits are strongly recommended. No central keys or proxy.','ai-note'));
  const provider=select(Object.entries(providers).map(([k,p])=>[k,p.label]),s.active),base=input('url'),model=input('text'),key=input('password');key.autocomplete='off';key.spellcheck=false;model.autocomplete='off';const list=el('datalist');list.id='ai-model-options';model.setAttribute('list',list.id);
  const endpointLabel=labelled('API base URL',base),keyLabel=labelled('Your API key (blank keeps saved key)',key),details=el('p','','ai-note'),stored=el('p','','ai-note'),confirm=check('I understand this key is stored encrypted locally and used directly with the selected endpoint.');
  const daily=input('number',s.dailyLimit);daily.min='1';daily.max='200';const max=input('number',s.maxTokens);max.min='64';max.max='4096';
  const models=select([['','Choose a discovered model']],''),modelLabel=labelled('Discovered models',models);modelLabel.hidden=true;models.onchange=()=>{if(models.value)model.value=models.value};
  function loadProfile(){const p=providers[provider.value],old=s.profiles[provider.value];base.value=old?.base||p.base;base.readOnly=!p.custom;model.value=old?.model||p.model;key.value='';confirm[1].checked=false;stored.textContent=old?(old.key?'Key saved in encrypted vault.':'Saved local endpoint (no key).'):'No saved profile.';keyLabel.firstChild.textContent=p.key?'Your API key (blank keeps saved key)':'Optional endpoint key (Ollama local can omit)';key.setAttribute('aria-label',keyLabel.firstChild.textContent);details.textContent=p.custom?'Use only an endpoint you trust. HTTPS is required except loopback HTTP. Browser CORS and local-network permissions must allow access.':'Requests go directly to '+p.base+'. Some providers block browser requests or recommend server-side keys.';modelLabel.hidden=true;list.replaceChildren()}
  provider.onchange=loadProfile;loadProfile();
  const savedProfile=()=>{
   const p=providers[provider.value],old=s.profiles[provider.value],candidate={provider:provider.value,base:base.value.trim(),model:model.value.trim(),key:key.value.trim()||old?.key||''};
   if(p.custom&&old&&endpoint(candidate)!==endpoint(old)&&!key.value.trim()&&old.key)throw Error('Endpoint changed. Re-enter the API key for the new endpoint.');
   validateProfile(candidate);return candidate
  };
  panel.append(labelled('Provider',provider),endpointLabel,details,keyLabel,stored,labelled('Model ID (manual or discovered)',model),list,modelLabel,confirm[0],labelled('Daily request limit (UTC, local)',daily),labelled('Max output tokens per text request',max));
  const bar=el('div','','ai-nav');bar.append(button('Save provider',()=>safe(async()=>{guard();if(!confirm[1].checked)throw Error('Acknowledge the local-key notice.');const profile=savedProfile();await vault.settings({profile,active:profile.provider,dailyLimit:daily.value,maxTokens:max.value});key.value='';notify('Provider saved. No network request was made.');render()}),'primary'),button('Discover models',()=>safe(async()=>{guard();if(!confirm[1].checked)throw Error('Acknowledge the local-key notice and endpoint.');const p=providers[provider.value],old=s.profiles[provider.value],profile={provider:provider.value,base:base.value.trim(),model:model.value.trim(),key:key.value.trim()||old?.key||''};if(p.custom&&old&&endpoint(profile)!==endpoint(old)&&!key.value.trim()&&old.key)throw Error('Re-enter a key for the changed endpoint.');validateProfile(profile,{model:false});notify('Requesting model list from '+endpoint(profile));controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);try{modelList=await listModels(profile,{signal:controller.signal});if(!alive())return;list.replaceChildren(...modelList.map(v=>{const o=el('option');o.value=v;return o}));models.replaceChildren(el('option','Choose a discovered model'));models.firstChild.value='';for(const v of modelList){const o=el('option',v);o.value=v;models.append(o)}modelLabel.hidden=false;notify(modelList.length+' model IDs retrieved. Choose one or enter a model manually.')}finally{clearTimeout(timer);controller=null}})),button('Remove saved profile',()=>safe(async()=>{guard();await vault.settings({remove:provider.value});key.value='';notify('Provider removed from local vault; revoke the key at its provider if needed.');render()})));
  panel.append(bar);shell.append(panel)
 }
 function usage(s){
  const today=new Date().toISOString().slice(0,10),rows=s.history.filter(r=>r.at.startsWith(today)),sum=k=>rows.reduce((n,r)=>n+(r[k]||0),0);
  const tiles=el('div','','ai-metrics');for(const [label,value] of [['Requests today',rows.length+' / '+s.dailyLimit],['Reported input tokens',sum('input')],['Reported output tokens',sum('output')]]){const c=el('div','','ai-metric');c.append(el('strong',String(value)),el('span',label));tiles.append(c)}
  shell.append(tiles,el('p','Local audit only, no prompts, responses or keys in the log. Counts include attempted requests. Provider billing may differ; use provider-side spend limits. Multiple tabs/devices are not a global quota. Model discovery is unmetered here.','ai-note'));
  const grid=el('div','','ai-audit');for(const r of s.history.slice(0,100)){const card=el('div','','ai-audit-row');card.append(el('strong',tasks[r.task]?.[0]||r.task),el('span',new Date(r.at).toLocaleString()+' · '+(providers[r.provider]?.label||r.provider)+' · '+r.model),el('span',r.status+' · '+r.input+' in / '+r.output+' out'));grid.append(card)}
  shell.append(grid,button('Export audit JSON',()=>download('ideas-ai-audit.json',new Blob([JSON.stringify(s.history,null,2)],{type:'application/json'}))));
 }
 function studio(s){
  const profileKeys=Object.keys(s.profiles).filter(k=>providers[k]);if(!profileKeys.length){shell.append(el('p','Save your own provider and model to begin.'),button('Configure provider',()=>{tab='settings';render()},'primary'));return}
  const panel=el('div','','ai-stack'),picker=select(profileKeys.map(k=>[k,providers[k].label+' · '+s.profiles[k].model]),profileKeys.includes(s.active)?s.active:profileKeys[0]);
  const task=select(Object.entries(tasks).map(([k,v])=>[k,v[0]]),ctx.initialInstructions?'summary':ctx.board?'summary':'board');
  const request=textarea(ctx.initialInstructions||'',4),source=select([['','All approved visible posts'],...ctx.posts.map((p,i)=>[p.id,'Response '+(i+1)+' · '+String(p.title||'Untitled').slice(0,70)])],'');
  const multi=el('select');multi.multiple=true;multi.size=4;for(const b of ctx.multiBoards||[]){const o=el('option',b.title);o.value=b.id;multi.append(o)}const multiLabel=labelled('Additional AI-enabled boards (select multiple)',multi);
  const include=check('Include de-identified approved board responses'),ack=check('I reviewed this exact preview and approve sending it to the selected provider.');const review=textarea('',8);review.readOnly=false;review.spellcheck=false;
  const previewInfo=el('p','','ai-note'),output=textarea('',10),results=el('div','','ai-results'),run=button('Send to selected provider',()=>safe(send),'primary'),cancel=button('Cancel request',()=>controller?.abort());cancel.disabled=true;
  let prepared=null,outputKind='text',sourceId='',sourceRefs=[];
  function invalidate(){prepared=null;ack[1].checked=false;run.disabled=true;review.value='';previewInfo.textContent='Prepare a preview first. Nothing is sent until you approve.'}
  for(const n of [picker,task,request,include[1],source,multi])n.addEventListener('input',invalidate);
  review.addEventListener('input',()=>{ack[1].checked=false;run.disabled=true});ack[1].onchange=()=>run.disabled=!ack[1].checked||!prepared||busy;
  async function preview(){guard();const profile=s.profiles[picker.value],kind=tasks[task.value][2];validateProfile(profile);if(kind==='image'&&profile.provider!=='openai')throw Error('Choose an OpenAI image-capable model profile for image generation.');if(kind==='image'&&!request.value.trim())throw Error('Describe the illustration.');if(kind==='feedback'&&(!ctx.board||!source.value||!include[1].checked))throw Error('Select one response and enable board context to draft feedback.');let context=include[1].checked&&kind!=='image'?boardContext(ctx.posts,ctx.comments,source.value):{text:'',count:0,total:0};const extra=[...multi.selectedOptions].map(o=>o.value);if(extra.length&&kind==='image')throw Error('Board context is not supported for image generation');if(extra.length&&kind==='feedback')throw Error('Private feedback must use only the selected response');if(extra.length){if(!ctx.multiContext)throw Error('Multi-board context unavailable');const others=await ctx.multiContext(extra.slice(0,5),Math.max(0,22000-context.text.length-30));context={text:('Current board\n'+context.text+'\n'+others.text).slice(0,22000),count:context.count+others.count,total:context.total+others.total,refs:[...(context.refs||[]),...(others.refs||[])]}}prepared={profile,task:task.value,kind,source:source.value,extra,refs:context.refs||[]};review.value=promptFor(task.value,request.value,context.text);previewInfo.textContent='Destination: '+endpoint(profile)+' · Model: '+profile.model+' · '+context.count+' of '+context.total+' eligible responses included. Review and remove any remaining personal information. The provider also receives a fixed safety instruction.';ack[1].checked=false;run.disabled=true;}
  async function send(){
   guard();await ctx.authorize();if(!prepared||!ack[1].checked)throw Error('Review and approve the preview first.');const p=prepared,exact=review.value;if(p.extra?.length)await ctx.authorizeMulti(p.extra.slice(0,5));ack[1].checked=false;run.disabled=true;cancel.disabled=false;notify('Sending to '+providers[p.profile.provider].label+'…');controller=new AbortController();let record,timer;
   try{await vault.settings({active:p.profile.provider});record=await vault.reserve({provider:p.profile.provider,model:p.profile.model,task:p.task});timer=setTimeout(()=>controller.abort(),90000);const out=await generate(p.profile,exact,{max:s.maxTokens,kind:p.kind,signal:controller.signal});if(!alive()||!vault.unlocked())return;await vault.finish(record,'success',out.usage);outputKind=p.kind;sourceId=p.source;sourceRefs=p.refs;draft=out;output.value=out.text||'';renderResult();notify('Draft ready. Review before applying or sharing.')}
   catch(err){if(record&&vault.unlocked())await vault.finish(record,'failed').catch(()=>{});throw err}finally{clearTimeout(timer);controller=null;cancel.disabled=true;run.disabled=true}
  }
  function renderResult(){clearImage();results.replaceChildren(el('h3','Review generated draft'));if(draft.image){const bytes=Uint8Array.from(atob(draft.image),c=>c.charCodeAt(0)),blob=new Blob([bytes],{type:'image/png'});imageURL=URL.createObjectURL(blob);const img=el('img');img.src=imageURL;img.alt='Generated educational illustration';img.className='ai-image';results.append(img,button('Download image',()=>download('ideaboard-illustration.png',blob)));if(ctx.board&&ctx.canUpload)results.append(button('Attach image to new post',()=>safe(async()=>{guard();await ctx.attachImage(blob)}),'primary'));return}
   results.append(el('p','Editable draft. AI outputs may be inaccurate or biased. Check evidence and remove inappropriate content.','ai-note'),labelled('AI draft',output));const bar=el('div','','ai-nav');
   bar.append(button('Download draft',()=>download('ideas-ai-draft.txt',new Blob([output.value],{type:'text/plain'}))));
   if(outputKind==='board'||outputKind==='mindmap')bar.append(button('Create reviewed private '+(outputKind==='mindmap'?'mind map':'board'),()=>safe(async()=>{guard();await ctx.createPlan(parseDraft(output.value,outputKind),outputKind)}),'primary'));
   else if(ctx.board&&outputKind==='poll')bar.append(button('Open reviewed poll draft',()=>safe(async()=>{guard();await ctx.openPoll(parseDraft(output.value,'poll'))}),'primary'));
   else if(ctx.board&&outputKind==='feedback'&&sourceId&&ctx.canFeedback)bar.append(button('Open private feedback draft',()=>safe(async()=>{guard();await ctx.openFeedback(sourceId,output.value)}),'primary'));
   else if(ctx.board)bar.append(button('Open new post draft',()=>safe(async()=>{guard();await ctx.openPost(output.value)}),'primary'));
   results.append(bar);if(ctx.openSource&&sourceRefs.length){const details=el('details');details.append(el('summary','Source posts in reviewed context'));for(const ref of sourceRefs)details.append(button(ref.label,()=>safe(async()=>{guard();await ctx.openSource(ref)})));results.append(details)}
  }
  panel.append(labelled('Provider and model',picker),labelled('AI task',task),labelled('Instructions, topic or rubric',request));
  if(ctx.board){
   panel.append(labelled('Response selection (optional)',source),include[0],el('p','Only approved, already-published posts are eligible. Names and common identifiers are redacted on a best-effort basis; attachments, locations, user IDs, custom fields and private feedback are excluded. Free text can still identify people. Never send sensitive student information.','ai-note'));
   const words=wordCloud(ctx.posts),local=el('details');local.append(el('summary','Local participation and word analysis (no API call)'));const metrics=el('div','','ai-metrics');for(const [label,value] of [['Approved posts',ctx.posts.length],['Contributors',new Set(ctx.posts.map(p=>p.user_id||p.author)).size],['Comments',ctx.comments.length]]){const tile=el('div','','ai-metric');tile.append(el('strong',String(value)),el('span',label));metrics.append(tile)}local.append(metrics);const wc=el('div','','ai-wordcloud');for(const [w,n] of words){const t=el('span',w+' · '+n);t.style.fontSize=(.85+Math.min(1,n/8))+'rem';wc.append(t)}local.append(wc);panel.append(local)
  }
  if((ctx.multiBoards||[]).length)panel.append(multiLabel,el('p','Only the selected boards, which must have administrator AI opt-in, are included in your review preview. Up to five additional boards.','ai-note'));
  panel.append(button('Prepare data preview',()=>safe(preview)),previewInfo,labelled('Exact data preview (editable)',review),ack[0],el('p','The request may incur provider charges. No automatic execution, publishing or provider fallback.','ai-note'));const bar=el('div','','ai-nav');bar.append(run,cancel);panel.append(bar,results);shell.append(panel);invalidate()
 }
 void showLocked();
 return ()=>{disposed=true;clearTimeout(lockTimer);controller?.abort();clearImage();vault.lock();draft=null;root.replaceChildren()};
}
