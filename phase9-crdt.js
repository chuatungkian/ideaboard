import {retryDelay} from './phase9h-sync.js?v=0.9.2';
import {escapeHtml as e} from './model.js?v=0.9.0';
// Replicated growable array. Insertions are stable IDs ordered by Lamport clock,
// deletions are tombstones, and replay/arrival order cannot change the result.
export function mergeText(batches){
 const nodes=new Map(),deleted=new Set(),children=new Map();let clock=0;
 for(const batch of batches){for(const o of batch.operations||[]){if(o.type==='i'&&typeof o.id==='string'&&o.char&&Number.isSafeInteger(o.clock)){nodes.set(o.id,o);clock=Math.max(clock,o.clock)}else if(o.type==='d')deleted.add(o.id)}}
 for(const o of nodes.values()){const parent=o.after||'';if(!children.has(parent))children.set(parent,[]);children.get(parent).push(o)}
 for(const c of children.values())c.sort((a,b)=>b.clock-a.clock||(a.id<b.id?-1:a.id>b.id?1:0));
 const stack=[...(children.get('')||[])].reverse(),seen=new Set(),ids=[],chars=[];while(stack.length){const o=stack.pop();if(seen.has(o.id))continue;seen.add(o.id);if(!deleted.has(o.id)){ids.push(o.id);chars.push(o.char)}const c=children.get(o.id)||[];for(let i=c.length-1;i>=0;i--)stack.push(c[i])}
 return {text:chars.join(''),ids,clock}
}
export function editOperations(view,next,batchId){const prev=Array.from(view.text),chars=Array.from(next);let start=0,end=0;while(start<prev.length&&start<chars.length&&prev[start]===chars[start])start++;while(end<prev.length-start&&end<chars.length-start&&prev[prev.length-1-end]===chars[chars.length-1-end])end++;
 const ops=prev.slice(start,prev.length-end).map((_,i)=>({type:'d',id:view.ids[start+i]}));let parent=view.ids[start-1]||'',clock=view.clock;for(const char of chars.slice(start,chars.length-end)){const id=batchId+':'+ops.length;ops.push({type:'i',id,after:parent,char,clock:++clock});parent=id}if(ops.length>2000)throw Error('Edit in chunks of at most 2,000 characters');return ops}
const btn=(label,act,id='')=>'<button type="button" data-act="p9text-'+act+'" data-id="'+e(id)+'">'+e(label)+'</button>';
export function createSharedText(ctx){
 let current=null,interval=null,busy=false;const pending=new Map();
 const key=d=>ctx.uid()+':'+d.id;
 const docs=async()=>ctx.pages('shared_documents','?board_id=eq.'+encodeURIComponent(ctx.board().id)+'&order=created_at.desc');
 async function list(){if(!ctx.online()||ctx.offline())throw Error('Sign in and connect to use a shared document');const b=ctx.board(),account=ctx.uid(),list=await docs();if(ctx.uid()!==account||ctx.board()?.id!==b.id)return;
 ctx.dialog('Shared live text','<p>Plain-text collaborative drafting. Concurrent edits are merged character by character. Create a post separately when ready.</p>'+ (ctx.owner(b)?btn('Create document','new'):'')+list.map(d=>'<div class="p9-entry"><strong>'+e(d.title)+'</strong><small>'+e(d.section||'No section')+'</small>'+btn('Open document','open',d.id)+'</div>').join(''),null,()=>{})}
 function stop(){clearInterval(interval);clearTimeout(current?.sendTimer);interval=null;current=null}
 function renderState(s){if(current!==s)return;const ta=document.querySelector('#p9-shared-editor'),status=document.querySelector('#p9-shared-status');if(!ta)return;const next=mergeText([...s.batches.values(),...s.pending]);if(!s.composing&&ta.value!==next.text){const old=ta.value,caret=ta.selectionStart,oldEnd=ta.selectionEnd;const shift=next.text.length-old.length,anchor=Math.max(0,Math.min(next.text.length,caret+shift));ta.value=next.text;ta.setSelectionRange(anchor,Math.max(anchor,Math.min(next.text.length,oldEnd+shift)));s.view=next}else if(!s.composing)s.view=next;
 if(status)status.textContent=s.pending.length?'Unsynced edits: '+s.pending.length:(s.error?'Reconnecting…':'Synced · '+next.ids.length+' characters')}
 async function sync(s){if(s.busy||ctx.uid()!==s.account||ctx.board()?.id!==s.doc.board_id||ctx.offline())return;s.busy=true;let changed=false;try{
  if(ctx.optimized?.()){for(let page=0;page<10;page++){const incoming=[];for(const r of s.pending.slice(0,32)){const candidate=[...incoming,{id:r.id,operations:r.operations}];if(JSON.stringify(candidate).length>900000)break;incoming.push(candidate.at(-1))}const r=await ctx.request('rpc/phase9h_text','POST','',{did:s.doc.id,after_seq:s.cursor,incoming});if(ctx.uid()!==s.account||ctx.board()?.id!==s.doc.board_id)return;if(r?.version!==1||!Array.isArray(r.rows)||!Array.isArray(r.accepted)||!Number.isSafeInteger(r.cursor)||r.cursor<s.cursor)throw Error('Invalid text delta');for(const batch of [...r.rows,...r.accepted]){if(!s.batches.has(batch.id))changed=true;s.batches.set(batch.id,batch)}const n=s.pending.length;s.pending.splice(0,n,...s.pending.filter(x=>!s.batches.has(x.id)));changed||=n!==s.pending.length;s.cursor=r.cursor;if(!r.more)break}changed||=s.error;s.error=false;s.failures=0;s.nextSync=Date.now()+1500;return}

  const rem=await ctx.pages('shared_text_batches','?document_id=eq.'+encodeURIComponent(s.doc.id)+'&order=id.asc');if(ctx.uid()!==s.account||ctx.board()?.id!==s.doc.board_id)return;
  for(const r of rem)s.batches.set(r.id,r);s.pending.splice(0,s.pending.length,...s.pending.filter(r=>!s.batches.has(r.id)));
  for(const r of [...s.pending]){if(ctx.uid()!==s.account||ctx.board()?.id!==s.doc.board_id)return;const confirmed=await ctx.request('shared_text_batches','POST','',r);if(!confirmed?.length)throw Error('Could not synchronise text');s.batches.set(r.id,confirmed[0]);s.pending.splice(s.pending.indexOf(r),1)}
  s.error=false;changed=true;
 }catch(err){s.error=true;changed=true;s.failures++;s.nextSync=Date.now()+retryDelay(s.failures)}finally{s.busy=false;if(changed||!s.cursor)renderState(s)}}
 async function open(id){const d=(await docs()).find(x=>x.id===id);if(!d)throw Error('Document unavailable');stop();const account=ctx.uid(),s={doc:d,account,batches:new Map(),pending:pending.get(key(d))||[],view:{text:'',ids:[],clock:0},composing:false,busy:false,error:false,cursor:0,failures:0,nextSync:0,sendTimer:null};pending.set(key(d),s.pending);current=s;
  ctx.dialog(d.title,'<p id="p9-shared-status" role="status">Connecting…</p><label>Shared text<textarea id="p9-shared-editor" rows="12" maxlength="30000" '+(ctx.writer(ctx.board())?'':'readonly')+'></textarea></label><div class="p9-actions">'+btn('Copy text','copy')+btn('Back','home')+'</div>',null,()=>{});
  const ta=document.querySelector('#p9-shared-editor');ta.disabled=true;await sync(s);if(current!==s)return;ta.disabled=false;
  const changed=()=>{if(s.composing||current!==s)return;try{const id=crypto.randomUUID(),operations=editOperations(s.view,ta.value,id);if(!operations.length)return;const batch={id,document_id:d.id,board_id:d.board_id,user_id:s.account,operations};s.pending.push(batch);s.view=mergeText([...s.batches.values(),...s.pending]);renderState(s);if(ctx.optimized?.()){clearTimeout(s.sendTimer);s.sendTimer=setTimeout(()=>sync(s),300)}else sync(s)}catch(err){ctx.toast(err.message);ta.value=s.view.text}};
  ta.addEventListener('compositionstart',()=>s.composing=true);ta.addEventListener('compositionend',()=>{s.composing=false;changed()});ta.addEventListener('input',changed);
  interval=setInterval(()=>{if(ctx.uid()!==s.account||ctx.board()?.id!==s.doc.board_id){stop();return}if(!document.querySelector('#p9-shared-editor')&&!s.pending.length){stop();return}if(!ctx.optimized?.()||Date.now()>=s.nextSync)sync(s)},ctx.optimized?.()?Math.round(1500*(.85+.3*Math.random())):1500)
 }
 async function action(a,el){const id=el?.dataset.id;if(a==='home'){if(current?.pending.length)throw Error('Wait for unsynced edits to finish');stop();await list()}else if(a==='new'){const board=ctx.board();if(!ctx.owner(board))throw Error('Only managers can create documents');ctx.dialog('Create shared document','<label>Title<input name="title" maxlength="200" required></label><label>Section<select name="section">'+ctx.sections(board).map(s=>'<option value="'+e(s)+'">'+e(s||'No section')+'</option>').join('')+'</select></label>','Create',async f=>{await ctx.request('shared_documents','POST','',{board_id:board.id,owner_id:ctx.uid(),title:String(f.get('title')).trim(),section:f.get('section')});ctx.toast('Shared document created')})}else if(a==='open')await open(id);else if(a==='copy'){const ta=document.querySelector('#p9-shared-editor');if(!ta)return;await navigator.clipboard.writeText(ta.value);ctx.toast('Copied shared text')}}
 return {action,menu:()=>btn('Shared live text','home')};
}
