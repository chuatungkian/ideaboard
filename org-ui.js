import {icon} from './icons.js?v=0.6.6';
import {backupCsv,backupXlsx,readOrganisationBackup} from './org-backup.js?v=0.6.3';
import {escapeHtml as e,board} from './model.js?v=0.6.3';
import {orgRows,orgRole,membership,staff,manager,orgMetrics,portableOrg,rosterNames,restorePatch} from './org-model.js?v=0.6.3';
const orgIcons={Overview:'chart',People:'users','Classes & teams':'users',Boards:'grid',Knowledge:'note',Governance:'shield','Export organisation':'export',Edit:'edit',Organise:'layers',Open:'arrow-right',Close:'close',Cancel:'close',Copy:'copy','Archive organisation':'archive','Restore organisation':'refresh'};
const btn=(label,action,extra='')=>'<button type="button" data-org="'+action+'" '+extra+'>'+(orgIcons[label]?icon(orgIcons[label])+'<span>'+e(label)+'</span>':e(label))+'</button>';
const field=(name,label,value='',type='text')=>'<label>'+e(label)+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'"></label>';
const area=(name,label,value='')=>'<label>'+e(label)+'<textarea name="'+name+'" rows="3">'+e(value)+'</textarea></label>';
const select=(name,label,items,value='')=>'<label>'+e(label)+'<select name="'+name+'">'+items.map(([id,label])=>'<option value="'+e(id)+'" '+(id===value?'selected':'')+'>'+e(label)+'</option>').join('')+'</select></label>';
const ck=(name,label,val)=>'<label class="org-check"><input name="'+name+'" type="checkbox" '+(val?'checked':'')+'> '+e(label)+'</label>';
const line=(title,detail,actions='')=>'<div class="org-line"><div><strong>'+e(title)+'</strong><small>'+e(detail)+'</small></div><div class="org-buttons">'+actions+'</div></div>';
const form=(action,body,label='Save',attrs='')=>'<div class="org-form" data-form="'+action+'" '+attrs+'>'+body+btn(label,'submit','class="primary"')+'</div>';
const date=s=>s?new Date(s).toLocaleString():'No expiry';
const opts=(rows,empty='None')=>[['',empty],...rows.map(r=>[r.id,r.name||r.title])];
const local=s=>s?new Date(new Date(s)-new Date(s).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const ISO=s=>s?new Date(s).toISOString():null;
const kindChoices=['resource','template','activity','decision','action','community'];
export function mountOrganisation(root,ctx){
 let tab='Overview',oid=ctx.workspace(),busy=false;
 const fresh=()=>ctx.data(), table=t=>orgRows(fresh(),t,oid), org=()=>fresh().organisations?.find(o=>o.id===oid), me=()=>membership(fresh(),oid,ctx.uid), role=()=>orgRole(fresh(),oid,ctx.uid), boards=()=>fresh().boards.filter(b=>b.organisation_id===oid), memberName=m=>m.display_name||m.user_id.slice(0,8);
 const tabs=['Overview','People','Classes & teams','Boards','Knowledge','Governance'];
 const load=async()=>{await ctx.refresh();render()};
 const request=async(t,m='GET',f='',body)=>{const r=await ctx.request(t,m,f,body);if(m!=='GET'&&Array.isArray(r)&&r.length===0)throw Error('No record changed; check access.');return r};
 const change=async(t,id,patch)=>request(t,'PATCH','?id=eq.'+encodeURIComponent(id),patch);
 const scoped=(t,m,body,filter='')=>request(t,m,filter,{organisation_id:oid,...body});
 function render(){
 const o=org(),isStaff=staff(role()),isAdmin=manager(role());
 let html='<div class="org-switch">'+select('workspace','Organisation', [['','Choose organisation'],...(fresh().organisations||[]).map(x=>[x.id,x.name+(x.archived?' (archived)':'')])],oid||'')+btn('Open workspace','open','class="primary"')+'</div>';
 html+='<details><summary>Create or join organisation</summary>'+(ctx.guest?'':form('create',field('name','Organisation name'),'Create organisation'))+form('join',field('code','Invitation code')+field('name','Your display name'),'Join organisation')+(ctx.guest?'':form('recover',field('name','New organisation name')+select('backup-format','Backup format',[['xlsx','Excel workbook (.xlsx)'],['csv','CSV spreadsheet (.csv)'],['json','Legacy JSON backup (.json)']],'xlsx')+'<label>IdeasBoard backup file<input type="file" name="backup" accept=".xlsx,.csv,.json"></label><p class="muted">Restores content into a new private organisation. Accounts, sharing permissions, media files, comments, feedback and AI keys are not restored.</p>','Recover into new organisation'))+'</details>';
 if(!o){root.innerHTML=html+'<p class="muted">Choose an organisation, or create or join one.</p>';return}
 html+='<h3>'+e(o.name)+'</h3><p class="muted">'+e(me()?.role||'Inactive')+(o.archived?' · Archived':'')+'</p>';
 if(o.archived){root.innerHTML=html+(manager(me()?.role)?btn('Restore organisation','restore-org'):'<p>Organisation archived.</p>');return}
 html+='<nav class="org-tabs" aria-label="Organisation sections">'+tabs.map(t=>btn(t,'tab','data-tab="'+e(t)+'" aria-pressed="'+(t===tab)+'"')).join('')+'</nav>';
 if(tab==='Overview'){
 const m=orgMetrics(fresh(),oid);html+='<div class="org-metrics">'+Object.entries({Members:m.members,'Active boards':m.activeBoards,Posts:m.posts,Contributors:m.contributors,Comments:m.comments,'Approved submissions':m.submissions}).map(([k,v])=>'<div><strong>'+v+'</strong><small>'+e(k)+'</small></div>').join('')+'</div><p class="muted">Counts reflect records visible to your role. AI usage is not collected.</p>';
 if(isStaff)html+='<h4>Class participation</h4>'+table('org_units').filter(u=>['class','breakout'].includes(u.kind)).map(u=>{const assigned=boards().filter(b=>b.unit_id===u.id),ids=new Set(assigned.map(b=>b.id));const ps=fresh().posts.filter(p=>ids.has(p.board_id)),enrolled=table('org_unit_members').filter(m=>m.unit_id===u.id);return '<details class="org-detail"><summary>'+e(u.name)+' · '+enrolled.length+' enrolled · '+ids.size+' boards · '+new Set(ps.map(p=>p.user_id)).size+' contributors</summary>'+assigned.map(b=>'<h4>'+e(b.title)+'</h4>'+enrolled.map(m=>{const p=ps.filter(p=>p.board_id===b.id&&p.user_id===m.user_id);return line(memberName(table('org_members').find(x=>x.user_id===m.user_id)||m),p.some(x=>x.status==='approved')?'Submitted':p.length?'Pending review':b.deadline&&Date.parse(b.deadline)<Date.now()?'Not submitted · deadline passed':'Not submitted')}).join('')).join('')+'</details>'}).join('');
 }
 if(tab==='People'){
 html+=table('org_members').map(m=>line(memberName(m),m.role+' · '+(m.suspended?'Suspended':date(m.expires_at)),isAdmin&&m.role!=='owner'?btn('Edit','member-edit','data-user="'+e(m.user_id)+'"')+btn(m.suspended?'Reactivate':'Suspend','member-toggle','data-user="'+e(m.user_id)+'"'):'' )).join('');
 if(isAdmin)html+='<h4>Invitations</h4>'+form('invite',select('role','Role',['member','teacher','admin','guest'].map(r=>[r,r]))+field('days','Valid for days (1–30)','7','number'),'Generate invitation')+table('org_invites').map(i=>line(i.role,date(i.expires_at)+' · '+i.code,btn('Copy code','copy','data-code="'+e(i.code)+'"')+btn('Revoke','revoke','data-id="'+i.id+'"'))).join('')+'<p class="muted">Send invitations directly to intended recipients. Guest invitations require the guest policy to be enabled.</p>';
 }
 if(tab==='Classes & teams'){
 if(isStaff)html+=form('unit',field('name','Name')+select('kind','Type',['department','team','class','breakout','community'].map(x=>[x,x])),'Create group');
 html+=table('org_units').map(u=>{const enrol=table('org_unit_members').filter(m=>m.unit_id===u.id),roster=table('org_roster').filter(m=>m.unit_id===u.id);return '<details class="org-detail"><summary>'+e(u.name)+' · '+e(u.kind)+'</summary>'+enrol.map(m=>line(memberName(table('org_members').find(x=>x.user_id===m.user_id)||m),'Enrolled',isStaff?btn('Remove','unenrol','data-unit="'+u.id+'" data-user="'+m.user_id+'"'):'' )).join('')+roster.map(r=>line(r.display_name,'Roster entry (not a linked account)',isStaff?btn('Remove','remove-roster','data-id="'+r.id+'"'):'' )).join('')+(isStaff?form('enrol',select('user','Active member',table('org_members').filter(m=>!m.suspended&&!enrol.some(x=>x.user_id===m.user_id)).map(m=>[m.user_id,memberName(m)])),'Enrol','data-unit="'+u.id+'"')+form('roster',area('names','Import roster names, one per line'),'Import names','data-unit="'+u.id+'"'):'')+'</details>'}).join('');
 }
 if(tab==='Boards'){
 if(isStaff)html+=form('folder',field('name','Name')+select('kind','Type',[['folder','Folder'],['collection','Collection']]),'Create folder / collection');
 html+='<div class="org-line"><strong>Board directory</strong>'+field('search','Search directory')+'</div>';
 html+=boards().map(b=>'<div class="org-board" data-search="'+e((b.title+' '+b.description).toLowerCase())+'">'+line(b.title,(b.archived?'Archived · ':'')+b.layout+(b.folder_id?' · '+(table('org_folders').find(f=>f.id===b.folder_id)?.name||'Folder'):'')+(b.unit_id?' · '+(table('org_units').find(f=>f.id===b.unit_id)?.name||'Group'):'') ,btn('Open','board','data-id="'+b.id+'"')+(isAdmin||b.owner_id===ctx.uid?btn('Organise','organise','data-id="'+b.id+'"'):'')+(isAdmin?btn('History','history','data-id="'+b.id+'"'):'') )+(isAdmin?'<label class="org-check"><input type="checkbox" data-board="'+b.id+'"> Select for batch action</label>':'')+'</div>').join('');
 if(isAdmin)html+=btn('Archive selected','batch-archive')+btn('Restore selected','batch-restore');
 }
 if(tab==='Knowledge'){
 if(isStaff)html+=form('resource',field('title','Title')+select('kind','Type',kindChoices.map(x=>[x,x]))+area('body','Content / activity instructions')+field('due','Due date','','date'),'Save entry');
 html+=table('org_resources').map(r=>'<details class="org-detail"><summary>'+e(r.title)+' · '+e(r.kind)+' · '+e(r.status)+'</summary><p class="org-content">'+e(r.body)+'</p>'+(r.due_at?'<p>Due '+e(date(r.due_at))+'</p>':'')+(isStaff?btn('Edit','resource-edit','data-id="'+r.id+'"')+btn(r.status==='done'?'Reopen':'Mark done','resource-status','data-id="'+r.id+'"')+btn('Archive','resource-archive','data-id="'+r.id+'"')+(['template','activity'].includes(r.kind)?btn('Create board','resource-board','data-id="'+r.id+'"'):''):'')+'</details>').join('');
 }
 if(tab==='Governance'){
 if(isAdmin){html+=form('policy',field('name','Organisation name',o.name)+ck('allow_guests','Allow external guest memberships',o.allow_guests)+ck('allow_ai','Allow board-level BYOK AI opt-in',o.allow_ai)+field('retention','Retention review period (days)',o.retention_days,'number'),'Save policies');
 const cutoff=Date.now()-o.retention_days*86400000;html+='<h4>Retention review</h4><p>'+boards().filter(b=>Date.parse(b.created_at)<cutoff).length+' board(s) older than the review period. No content is automatically deleted.</p>'+'<div class="org-form">'+select('export-format','Export format',[['xlsx','Excel workbook (.xlsx)'],['csv','CSV spreadsheet (.csv)']],'xlsx')+btn('Export organisation','export')+'</div>'+btn('Archive organisation','archive-org')+'<h4>Audit history</h4>'+table('org_audit').sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).map(a=>line(a.action,date(a.created_at)+' · '+(a.actor_id||'System'))).join('');}
 else html+='<p>Governance settings are restricted to organisation administrators.</p>';
 }
 root.innerHTML=html;
 }
 function editor(label,action,body,attrs=''){root.insertAdjacentHTML('beforeend','<section class="org-editor"><h4>'+e(label)+'</h4>'+form(action,body,'Save',attrs)+btn('Cancel','cancel')+'</section>');root.querySelector('.org-editor').scrollIntoView({block:'nearest'});}
 root.addEventListener('change',ev=>{if(ev.target.name==='workspace'){oid=ev.target.value||null;render()}});
 root.addEventListener('input',ev=>{if(ev.target.name==='search')root.querySelectorAll('[data-search]').forEach(x=>x.hidden=!x.dataset.search.includes(ev.target.value.toLowerCase()))});
 root.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-org]');if(!el||busy)return;ev.preventDefault();const a=el.dataset.org,d=el.dataset,container=el.closest('[data-form]'),v=n=>container?.querySelector('[name="'+n+'"]')?.value||'',checked=n=>Boolean(container?.querySelector('[name="'+n+'"]')?.checked);
 busy=true;root.setAttribute('aria-busy','true');root.querySelectorAll('button[data-org]').forEach(b=>b.disabled=true);try{
 if(a==='tab'){tab=d.tab;render();return}if(a==='cancel'){render();return}
 if(a==='open'){ctx.open(oid);return}if(a==='board'){ctx.open(oid,d.id);return}
 if(a==='copy'){await navigator.clipboard.writeText(d.code);ctx.toast('Code copied');return}
 if(a==='submit'){
 switch(container.dataset.form){
 case 'create':oid=await request('rpc/create_organisation','POST','',{org_name:v('name')});break;
 case 'recover':{const file=container.querySelector('[name="backup"]').files[0];if(!file)throw Error('Select an IdeasBoard backup file.');if(!v('name').trim())throw Error('Enter a new organisation name.');if(!confirm('Create a new private organisation from this export? Existing organisations will not change.'))return;const backup=await readOrganisationBackup(file,v('backup-format'));oid=await request('rpc/restore_organisation','POST','',{backup,new_name:v('name')});break}
 case 'join':oid=await request('rpc/join_organisation','POST','',{input_code:v('code'),member_name:v('name')});break;
 case 'invite':{const days=Number(v('days'));if(!Number.isInteger(days)||days<1||days>30)throw Error('Choose 1–30 days.');await scoped('org_invites','POST',{role:v('role'),expires_at:new Date(Date.now()+days*86400000-1000).toISOString()});break}
 case 'member':await request('org_members','PATCH','?organisation_id=eq.'+oid+'&user_id=eq.'+container.dataset.user,{role:v('role'),display_name:v('name'),expires_at:ISO(v('expiry'))});break;
 case 'unit':await scoped('org_units','POST',{name:v('name'),kind:v('kind')});break;
 case 'enrol':await scoped('org_unit_members','POST',{unit_id:container.dataset.unit,user_id:v('user')});break;
 case 'roster':{const names=rosterNames(v('names')).filter(n=>!table('org_roster').some(r=>r.unit_id===container.dataset.unit&&r.display_name===n));if(!names.length)throw Error('No new valid roster names.');await request('org_roster','POST','',names.map(display_name=>({organisation_id:oid,unit_id:container.dataset.unit,display_name})));break}
 case 'folder':await scoped('org_folders','POST',{name:v('name'),kind:v('kind')});break;
 case 'organise':{const b=boards().find(x=>x.id===container.dataset.id);await change('boards',b.id,{folder_id:v('folder')||null,unit_id:v('unit')||null,...(manager(role())&&v('owner')?{owner_id:v('owner')}:{})});break}
 case 'resource':await scoped('org_resources','POST',{kind:v('kind'),title:v('title'),body:v('body'),due_at:ISO(v('due'))});break;
 case 'edit-resource':await change('org_resources',container.dataset.id,{kind:v('kind'),title:v('title'),body:v('body'),due_at:ISO(v('due'))});break;
 case 'policy':await change('organisations',oid,{name:v('name'),allow_guests:checked('allow_guests'),allow_ai:checked('allow_ai'),retention_days:Number(v('retention'))});break;
 }
 }else if(a==='member-edit'){const m=table('org_members').find(x=>x.user_id===d.user);editor('Edit member','member',field('name','Display name',m.display_name)+select('role','Role',['admin','teacher','member','guest'].map(r=>[r,r]),m.role)+field('expiry','Membership expiry',local(m.expires_at),'datetime-local'),'data-user="'+m.user_id+'"');return}
 else if(a==='member-toggle'){const m=table('org_members').find(x=>x.user_id===d.user);await request('org_members','PATCH','?organisation_id=eq.'+oid+'&user_id=eq.'+d.user,{suspended:!m.suspended})}
 else if(a==='revoke')await request('org_invites','DELETE','?id=eq.'+d.id);
 else if(a==='unenrol')await request('org_unit_members','DELETE','?unit_id=eq.'+d.unit+'&user_id=eq.'+d.user);
 else if(a==='remove-roster')await request('org_roster','DELETE','?id=eq.'+d.id);
 else if(a==='organise'){const b=boards().find(x=>x.id===d.id);editor(b.title,'organise',select('folder','Folder / collection',opts(table('org_folders')),b.folder_id||'')+select('unit','Assigned class / team',opts(table('org_units')),b.unit_id||'')+(manager(role())?select('owner','Transfer ownership',[['','Keep current owner'],...table('org_members').filter(m=>staff(m.role)&&!m.suspended).map(m=>[m.user_id,memberName(m)])]):''),'data-id="'+b.id+'"');return}
 else if(a==='history'){root.insertAdjacentHTML('beforeend','<section class="org-editor"><h4>Board settings history</h4>'+table('org_board_versions').filter(v=>v.board_id===d.id).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,30).map(v=>line(v.snapshot.title,date(v.created_at),btn('Restore settings','restore-version','data-id="'+v.id+'"'))).join('')+btn('Close','cancel')+'</section>');root.querySelector('.org-editor').scrollIntoView({block:'nearest'});return}
 else if(a==='restore-version'){const version=table('org_board_versions').find(v=>v.id===d.id);if(confirm('Restore this board’s previous settings? Posts and canvas objects will not change.'))await change('boards',version.board_id,restorePatch(version.snapshot));else return}
 else if(a==='batch-archive'||a==='batch-restore'){const ids=[...root.querySelectorAll('[data-board]:checked')].map(x=>x.dataset.board);if(!ids.length)throw Error('Select boards first.');await request('boards','PATCH','?organisation_id=eq.'+oid+'&id=in.('+ids.join(',')+')',{archived:a==='batch-archive'})}
 else if(a==='resource-edit'){const r=table('org_resources').find(x=>x.id===d.id);editor('Edit knowledge entry','edit-resource',field('title','Title',r.title)+select('kind','Type',kindChoices.map(x=>[x,x]),r.kind)+area('body','Content / activity instructions',r.body)+field('due','Due date',r.due_at?.slice(0,10)||'','date'),'data-id="'+r.id+'"');return}
 else if(a==='resource-status'||a==='resource-archive'){const r=table('org_resources').find(x=>x.id===d.id);await change('org_resources',d.id,{status:a==='resource-archive'?'archived':r.status==='done'?'open':'done'})}
 else if(a==='resource-board'){const r=table('org_resources').find(x=>x.id===d.id);const b={...board(r.title),description:r.body,organisation_id:oid,owner_id:ctx.uid};await request('boards','POST','',b);await ctx.refresh();ctx.open(oid,b.id);return}
 else if(a==='export'){const snapshot=portableOrg(fresh(),oid);const format=root.querySelector('[name="export-format"]')?.value||'xlsx';ctx.download('ideaboard-organisation-'+oid+'.'+format,format==='csv'?backupCsv(snapshot):backupXlsx(snapshot),format==='csv'?'text/csv;charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return}
 else if(a==='archive-org'){if(!confirm('Archive organisation? All board access will be paused until restored.'))return;await change('organisations',oid,{archived:true})}
 else if(a==='restore-org')await change('organisations',oid,{archived:false});
 await load();ctx.toast('Saved');
 }catch(err){ctx.toast(err.message)}finally{busy=false;root.setAttribute('aria-busy','false');root.querySelectorAll('button[data-org]').forEach(b=>b.disabled=false)}
 });
 render();
}
