import {readRecent,rememberRecent,recentlyViewed} from './recent-boards.js?v=0.10.1';
import {patchRecord,pollDelay,realtimeEligible} from './phase9h-sync.js?v=0.9.2';
import {createSharedText} from './phase9-crdt.js?v=0.9.2';
import {createLearning} from './phase9-learning.js?v=0.9.0';
import {coalesce} from './phase9-infra.js?v=0.9.0';
import {createPhase8} from './phase8.js?v=0.9.2';
import {classroom,personalSnapshot,offlineState,storeOffline,offlineData,queuePost} from './phase8-model.js?v=0.8.0';
import {readLocalBoards,transferCandidates,transferPayload} from './local-transfer.js?v=0.8.0';
import {createVault} from './ai-vault.js?v=0.6.3';
import {attachments,appearanceStyle,validColor,tags,sanitizeHTML,plainHTML,linkCard,contentExtras,importRows,menuPlacement,richFonts,richSizes} from './phase7.js?v=0.8.0';
import {parseCsv,parseXlsx} from './org-backup.js?v=0.8.0';
import {icon} from './icons.js?v=0.10.2';
import {mountOrganisation} from './org-ui.js?v=0.9.2';
import {orgRole,staff,tenantBoardRole,inWorkspace,aiPermitted} from './org-model.js?v=0.6.3';
import {mountAI} from './ai-ui.js?v=0.9.2';
import {mountVisual,isVisualLayout} from './visual.js?v=0.9.2';
import {mountGeography} from './geo.js?v=0.8.0';
import {coordinates} from './visual-model.js?v=0.8.0';
import {templates,rich,roleFor,scopedSections,filteredPosts,gridDropRank,boardPreviewPosts,xlsx,qrSvg} from './features.js?v=0.8.0';
import {layouts,colors,id,now,board,post,escapeHtml as e,safeUrl,visiblePosts,csv,randomDisplayName,withoutBoard} from './model.js?v=0.9.0';
import * as db from './backend.js?v=0.9.2';
import {themes,labels,boardColors,fontSizes,initialTheme,storeTheme,applyTheme,colorVars} from './theme.js?v=0.8.0';
let linkPeek=null,peekAnchor=null,peekPinned=false,peekTimer=null;
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal');
let appearance=initialTheme(localStorage,matchMedia('(prefers-color-scheme: dark)').matches);
function syncAppearance(){applyTheme(document.documentElement,appearance);const toggle=$('#mode-toggle');if(toggle){toggle.innerHTML=icon(appearance.dark?'sun':'moon');toggle.setAttribute('aria-pressed',String(appearance.dark));toggle.setAttribute('aria-label',appearance.dark?'Switch to light mode':'Switch to dark mode');toggle.title=toggle.getAttribute('aria-label')}const scheme=$('#scheme-select');if(scheme)scheme.value=appearance.scheme;const size=$('#font-size');if(size)size.value=String(appearance.fontSize);document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--page').trim()}
function changeAppearance(next){appearance=storeTheme(localStorage,{...appearance,...next});syncAppearance();syncNavMenus();positionBoardMenus()}
let sidebarCollapsed=localStorage.getItem('ib-sidebar-collapsed')==='true';
function syncSidebar(){
 const sidebar=$('#workspace-sidebar-content'),shell=$('.shell'),toggle=$('#sidebar-toggle');
 if(!sidebar||!shell||!toggle)return;
 shell.classList.toggle('sidebar-collapsed',sidebarCollapsed);
 toggle.setAttribute('aria-expanded',String(!sidebarCollapsed));
 const label=sidebarCollapsed?'Expand sidebar':'Collapse sidebar';
 toggle.setAttribute('aria-label',label);toggle.title=label;
}
let navOpen=null;
function syncNavMenus(){
 const triggers=document.querySelectorAll?.('.nav-trigger')||[];
 let found=false;
 for(const trigger of triggers){
  const key=trigger.dataset.menu,open=navOpen===key;
  const panel=$('#nav-panel-'+key);
  trigger.setAttribute('aria-expanded',String(open));
  if(panel)panel.hidden=!open;
  if(open)found=true;
 }
 if(navOpen&&!found)navOpen=null;
 const header=$('.compact-header');
 if(header?.getBoundingClientRect)document.documentElement.style.setProperty('--nav-bottom',Math.ceil(header.getBoundingClientRect().bottom)+'px');
}
function closeNavMenu(focus=false){
 const previous=navOpen;navOpen=null;syncNavMenus();
 if(focus&&previous)$('#nav-trigger-'+previous)?.focus();
}
let workspace=null,offlineActive=false,flushing=false;
let data={boards:[],posts:[],comments:[],reactions:[],visual_objects:[]}, active=null, query='', filter='All boards', slide=-1, online=false;
const uid=()=>online?db.user()?.id:'local';
function seed(){let b=board('Team brainstorming');b.sections=['Ideas','Questions','Next steps'];b.description='A space to share, question and build on ideas.';let c=board('Learning reflections','Grid');c.sections=['Ideas'];c.color=colors[2];c.description='What did we learn today?';let d=board('Project roadmap','Timeline');d.color=colors[3];d.description='Milestones and next steps';return {boards:[b,c,d],posts:[post(b.id,'Ideas','Start with a question','What is one thing we can do better together?'),post(b.id,'Questions','What might get in the way?','Share a challenge or something we should explore.'),post(c.id,'Ideas','A moment of discovery','Share something that changed your thinking.')],comments:[],reactions:[],visual_objects:[]}}
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',3500)}
function save(){if(!online)localStorage.setItem('ideaboard-v1',JSON.stringify(data))}
function current(){return data.boards.find(b=>b.id===active)}
const rows=t=>data[t]||[];
const role=b=>!online?'owner':tenantBoardRole(b,data,uid());
const canCreate=()=>!online||!db.user()?.is_anonymous&&(!workspace||staff(orgRole(data,workspace,uid())));
const workspaceScope=()=>online&&workspace?{organisation_id:workspace}:{};
const host=b=>role(b)==='owner'||Boolean(b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid())));
const admin=b=>['owner','admin'].includes(role(b));
function owner(b){return ['owner','admin','moderator'].includes(role(b))}
function writer(b){return !b.frozen&&(owner(b)||role(b)==='writer'&&!['paused','ended'].includes(classroom(b).status)&&(!b.deadline||Date.parse(b.deadline)>Date.now()))}
const sections=b=>!online||b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid()))?b.sections:scopedSections(b,rows('board_members'),uid());
const contentSections=b=>{const scoped=online&&!(b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid())))&&rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name;return scoped?sections(b):[...sections(b),'']};
const sectionPicker=(b,value)=>{const opts=contentSections(b);return opts.length===1&&opts[0]===''?'<input type="hidden" name="section" value="">':'<label>Section<select name="section">'+opts.map(v=>'<option value="'+e(v)+'" '+(v===value?'selected':'')+'>'+e(v||'No section')+'</option>').join('')+'</select></label>'};
const fieldLabels=b=>(b.fields||[]).map(x=>typeof x==='string'?x:x.label);
let visualBusy=false,visualCleanup=null,aiCleanup=null;
function closeAI(){aiCleanup?.();aiCleanup=null}
const aiAccount=()=>!online||Boolean(db.user()&&!db.user().is_anonymous);
const canAI=b=>aiAccount()&&(b?admin(b)&&b.ai_enabled===true&&aiPermitted(b,data):!workspace||canCreate()&&aiPermitted({organisation_id:workspace},data));
const visualHistory=new Map();
let boardViewMode=localStorage.getItem('ib-board-view')==='list'?'list':'grid',boardSelectionMode=false,boardSelection=new Set(),renameDraft=null;
let selected=new Set(),quickSection=null,quickDraft=null,boardUndo=[],boardRedo=[],replaying=false;
let filters={},realtime=false,syncBusy=false,dataEpoch=0,syncFailures=0,unread=0,recorder=null,recorded=null,recordStream=null;
const postsFor=(b,q=query)=>filteredPosts(data.posts,b,q,uid(),owner(b),filters).filter(p=>!filters.bookmarked||phase8.own(p.id,'bookmark'));
async function refresh(notify=false){if(!online||syncBusy||modal.open||visualBusy||renameDraft||offlineActive||!navigator.onLine)return;syncBusy=true;try{const sessionId=uid(),bid=active,epoch=dataEpoch,next=bid?await db.loadBoard(bid,data):await db.load();if(!online||uid()!==sessionId||bid!==active||epoch!==dataEpoch||visualBusy||renameDraft||modal.open)return;syncFailures=0;if(JSON.stringify(next)!==JSON.stringify(data)){const added=next.posts.filter(p=>!data.posts.some(x=>x.id===p.id)&&p.user_id!==uid()).length;const followed=new Set(rows('post_interactions').filter(x=>x.kind==='follow'&&x.value===true&&x.user_id===uid()).map(x=>x.post_id)),aliases=next.posts.filter(p=>p.user_id===uid()).map(p=>'@'+p.author.toLowerCase());const replies=next.comments.filter(c=>c.user_id!==uid()&&!data.comments.some(x=>x.id===c.id)&&(followed.has(c.post_id)||aliases.some(a=>String(c.body).toLowerCase().includes(a)))).length;data=next;refreshOfflineCopies();if(workspace&&!rows('organisations').some(o=>o.id===workspace&&!o.archived))workspace=null;if(active&&!current())active=null;if(added||replies)unread+=added+replies;render();if(notify&&replies)toast(replies+' new followed comment(s) or mentions');if(notify&&added){toast(added+' new post(s)');if(document.hidden&&'Notification' in window&&Notification.permission==='granted')navigator.serviceWorker?.ready.then(reg=>reg.showNotification('ideasBoard',{body:added+' new post(s)'})).catch(()=>{})}}}catch(err){syncFailures=Math.min(5,syncFailures+1);if(notify&&syncFailures===1)toast('Cloud sync interrupted; retrying')}finally{syncBusy=false}}
let realtimeRefresh,liveBoard=null;
function connect(){realtimeRefresh?.cancel();realtimeRefresh=coalesce(()=>refresh(true),450);liveBoard=null;db.stopRealtime();realtime=false;if(!db.optimized())db.startRealtime(realtimeRefresh,ok=>{realtime=ok;if(!modal.open&&!visualBusy&&!renameDraft)render()})}
function setPresenceSize(count,bid){if(!db.optimized()||!online||active!==bid)return;const target=realtimeEligible(count,bid)?bid:null;if(target===liveBoard)return;liveBoard=target;db.stopRealtime();realtime=false;if(target)db.startRealtime(realtimeRefresh,ok=>{if(liveBoard!==target||active!==target)return;realtime=ok;if(!modal.open&&!visualBusy&&!renameDraft)render()},target)}
async function reloadCurrent(){dataEpoch++;const account=uid(),bid=active,next=bid?await db.loadBoard(bid,data):await db.load();if(account!==uid()||bid!==active)throw Error('Workspace changed');data=next;refreshOfflineCopies();return data}
async function remote(table,method,filter,obj){if(!online)throw Error('Sign in to use this collaboration feature');const account=uid(),result=await db.request(table,method,filter,obj);if(account!==uid())throw Error('Session ended');if(method!=='DELETE'&&Array.isArray(result)&&result.length===0)throw Error('Permission denied or record unavailable');await reloadCurrent();render()}
function mine(p){return !online||p.user_id===uid()}
const actionIcons={new:'plus',templates:'template',add:'plus',section:'plus',settings:'settings',share:'share',present:'present',export:'export',insights:'chart',activity:'history','ai-studio':'spark',moderation:'shield',members:'users',filters:'filter','board-delete':'trash',postdelete:'trash',postedit:'edit',duplicate:'copy',archive:'archive',manageedit:'edit',invite:'plus',copy:'copy','invite-copy':'copy','invite-code-copy':'copy','invite-revoke':'trash',comment:'comment',record:'mic',approve:'check',prev:'chevron-left',next:'chevron-right'};
function button(text,act,extra='',cls=''){
 let glyph='',body=text,accessible=null;
 if(act==='close'&&text==='✕'){glyph='close';body='';accessible='✕'}
 else if(act==='close'){glyph='close'}
 else if(act==='postmenu'||act==='manage'){glyph='more';body=''}
 else if(act==='favorite'){glyph=text==='★'?'star-fill':'star';body=''}
 else if(act==='react'){glyph='heart';body=String(text).replace(/^♡\s*/,'');accessible=text}
 else if(act==='random-name'){glyph='refresh';body=''}
 else if(act==='section-delete'){glyph='trash';body=''}
 else if(act==='home'&&String(text).startsWith('←')){glyph='arrow-left';body=String(text).replace(/^←\s*/,'');accessible=text}
 else if(actionIcons[act]&&!String(text).includes('<')){glyph=actionIcons[act];if(String(text).startsWith('+ ')){body=String(text).slice(2);accessible=text}else if(act==='prev'||act==='next'){body=String(text).replace(/^←\s*|\s*→$/g,'');accessible=text}}
 if(glyph){cls+=' icon-button';if(accessible&&!extra.includes('aria-label='))extra+=' aria-label="'+e(accessible)+'"';if(act==='close')extra+=' title="Close"';body=icon(glyph)+(body?'<span>'+body+'</span>':'')}
 return '<button class="'+cls+'" data-act="'+act+'" '+extra+'>'+body+'</button>';
}
function navMenu(key,label,content,body,cls=''){
 return '<div class="nav-menu '+cls+'"><button type="button" id="nav-trigger-'+key+'" class="nav-trigger" data-act="nav-menu" data-menu="'+key+'" aria-label="'+e(label)+'" title="'+e(label)+'" aria-expanded="false" aria-controls="nav-panel-'+key+'">'+content+'</button><div id="nav-panel-'+key+'" class="nav-panel" hidden>'+body+'</div></div>';
}
function workspaceName(){return workspace?rows('organisations').find(o=>o.id===workspace)?.name||'Organisation':'Personal workspace'}
function localCandidates(){return online&&db.user()&&!db.user().is_anonymous?transferCandidates(readLocalBoards(localStorage),rows('boards'),uid()):[]}
function transferBanner(){const count=localCandidates().filter(x=>!x.imported).length;return count&&!workspace?'<div class="local-transfer-banner"><div><strong>'+count+' local board'+(count===1?'':'s')+' available</strong><p>Copy boards from this browser to your cloud workspace.</p></div>'+button('Upload local boards','local-transfer','','primary')+'</div>':''}
function openLocalTransfer(){
 const accountId=uid(),snapshot=readLocalBoards(localStorage),candidates=localCandidates();
 if(!online||db.user()?.is_anonymous)throw Error('Sign in to a registered account first');
 if(!candidates.length){toast('No local boards on this browser');return}
 const cards=candidates.map(({board:b,posts,objects,imported})=>'<label class="transfer-board-row"><input type="checkbox" name="local_board" value="'+e(b.id)+'" '+(imported?'disabled':'')+'><span class="transfer-board-swatch" style="'+colorVars(b.color)+'"></span><span><strong>'+e(b.title)+'</strong><small>'+e(b.layout)+' · '+posts+' post'+(posts===1?'':'s')+(objects?' · '+objects+' canvas objects':'')+(b.archived?' · Archived':'')+'</small></span><span class="transfer-state">'+(imported?'Uploaded':'')+'</span></label>').join('');
 let busy=false;
 dialog('Upload local boards','<p>Choose boards to copy into your personal cloud workspace. Your local originals will remain on this browser.</p><label class="transfer-select-all"><input type="checkbox" id="transfer-all"> Select all available</label><div class="transfer-board-list">'+cards+'</div><label class="transfer-select-all"><input type="checkbox" name="retain_access"> Keep existing Read/Write visibility settings (may grant other registered users access)</label><p class="muted">Unchecked: boards transfer as private. Posts, settings and canvas objects are copied. Sharing invitations are not transferred.</p><p id="transfer-progress" role="status" aria-live="polite"></p>','Upload selected boards',async f=>{
  if(busy)throw Error('Upload in progress');
  const ids=f.getAll('local_board');if(!ids.length)throw Error('Select at least one board');
  const form=$('#form'),status=$('#transfer-progress'),submit=form.querySelector('[type="submit"]');
  busy=true;submit.disabled=true;modal.dataset.transferring='true';const close=modal.querySelector('[data-act="close"]');if(close)close.disabled=true;let completed=0;const failures=[];
  try{
   for(const bid of ids){
    if(!online||uid()!==accountId)throw Error('Account changed; upload stopped');
    const box=Array.from(form.querySelectorAll('[name="local_board"]')).find(x=>x.value===bid);
    const row=box.closest('.transfer-board-row');status.textContent='Uploading '+(completed+failures.length+1)+' of '+ids.length+'…';
    try{const result=await db.request('rpc/transfer_local_board','POST','',{backup:transferPayload(snapshot,bid),retain_access:f.has('retain_access')});
     if(!result?.board_id)throw Error('Cloud did not confirm the upload');
     box.checked=false;box.disabled=true;row.querySelector('.transfer-state').textContent='Uploaded';completed++;
    }catch(err){row.querySelector('.transfer-state').textContent='Failed';failures.push((snapshot.boards.find(b=>b.id===bid)?.title||'Board')+': '+err.message)}
   }
   data=await db.load();workspace=null;active=null;query='';filter='All boards';history.replaceState(null,'',location.pathname+location.search);
   if(failures.length){status.textContent=completed+' uploaded. '+failures.join('; ');throw Error('Some boards could not be uploaded. Retry the remaining selections.')}
   toast(completed+' board'+(completed===1?'':'s')+' uploaded to your personal workspace');
  }finally{busy=false;submit.disabled=false;delete modal.dataset.transferring;if(close)close.disabled=false}
 });
 $('#transfer-all').onchange=ev=>{for(const box of $('#form').querySelectorAll('[name="local_board"]:not(:disabled)'))box.checked=ev.target.checked};
}
function head(){
 const state=online?(offlineActive?'Offline cloud copy':realtime?'Live workspace':'Cloud workspace · fallback sync'):'Local workspace · this browser only';
 const join=navMenu('join','Join','<span>Join</span>'+icon('chevron-down'),button('Join board','join','type="button"')+button('Join organisation','join-org','type="button"'),'nav-join');
 const settings=navMenu('appearance','Appearance settings',icon('settings'),'<div class="nav-panel-title">Appearance</div><div class="appearance-controls"><label class="scheme-label">Colour scheme<select id="scheme-select" aria-label="Colour scheme">'+themes.map(s=>'<option value="'+s+'">'+labels[s]+'</option>').join('')+'</select></label><label class="size-label">Font size<select id="font-size" aria-label="Font size">'+fontSizes.map(n=>'<option value="'+n+'">'+n+'%</option>').join('')+'</select></label><div class="nav-theme-row"><span>Dark mode</span><button type="button" id="mode-toggle" class="mode-toggle" data-act="mode" aria-label="Switch to dark mode" aria-pressed="false">' +icon('moon')+'</button></div></div><div class="nav-panel-status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'"></span>'+e(state)+'</div>','nav-appearance');
 const switcher=online?navMenu('workspace','Switch workspace: '+workspaceName(),icon('grid')+'<span class="nav-workspace-name">'+e(workspaceName())+'</span>'+icon('chevron-down'),'<div class="nav-panel-title">Workspaces</div>'+button('Personal workspace','workspace','type="button" data-id="" '+(!workspace?'aria-current="true"':''),!workspace?'active':'')+rows('organisations').filter(o=>!o.archived).map(o=>button(e(o.name),'workspace','type="button" data-id="'+e(o.id)+'" '+(workspace===o.id?'aria-current="true"':''),workspace===o.id?'active':'')).join('')+button('Manage organisations','organisations','type="button"'),'nav-workspace'):'';
 const account=online?navMenu('account','Account menu',icon('user'),'<div class="nav-panel-title">'+e(db.user()?.is_anonymous?'Guest account':db.user()?.email||'Account')+'</div>'+(localCandidates().length?button('Upload local boards','local-transfer','type="button"'):'')+button('Manage organisations','organisations','type="button"')+button('Sign out','auth','type="button"'),'nav-account'):button(db.cloud?'Sign in':'Cloud setup','auth','type="button"','primary nav-signin');
 const info=button(icon('circle-alert'),'about','type="button" aria-label="About ideasBoard" title="About ideasBoard and getting started" aria-haspopup="dialog"','nav-info');
 const notifications=online?button(icon('bell')+(unread?'<span class="nav-unread">'+Math.min(unread,99)+'</span>':''),'notifications','type="button" aria-label="'+e('Notifications'+(unread?' ('+unread+' unread)':''))+'" title="Notifications"','nav-notifications'):'';
 return '<header class="compact-header"><div class="header-start"><button type="button" class="brand" data-act="home" aria-label="ideasBoard home"><span class="mark" aria-hidden="true"><i>'+icon('sun','brand-sun')+'</i><i></i><i></i><i></i></span><span class="wordmark" aria-hidden="true"><span class="brand-i">i</span>deasBoard</span></button></div>'+switcher+'<div class="header-actions"><span class="connection-status" title="'+e(state)+'" aria-label="'+e(state)+'" role="status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'" aria-hidden="true"></span><span class="connection-label">'+e(state)+'</span></span>'+join+settings+info+notifications+account+'</div></header>';
}
function aboutIdeasBoard(){
 const version=document.querySelector('meta[name="application-version"]')?.content||'';
 const features=[
 ['grid','Flexible boards','Choose from 11 layouts, including columns, grid, timeline, map, whiteboard and mind map.'],
 ['users','Live collaboration','Share boards with joining codes or QR codes, invite collaborators and participate as a guest where permitted.'],
 ['edit','Create and respond','Format posts, upload files and media, record audio, comment, react and run polls.'],
 ['shield','Teaching and moderation','Use submission forms, blind submissions, deadlines, private feedback, groups, access permissions and moderation.'],
 ['chart','Organise and review','Search, filter, use templates, review participation, and export board data. Manage shared workspaces and organisations.'],
 ['spark','AI studio','Use optional AI tools with your own API key and selected provider/model. No central AI key is supplied.']
 ];
 const steps=[
 ['Create or join a board','Choose Create board for a blank workspace, Templates for a starting layout, or Join if you have a code.'],
 ['Add your ideas','Click New post or Add post. Enter a title, write your ideas, and attach media if needed. Publish when ready.'],
 ['Share and collaborate','Sign in for cloud boards. Open Share, create an invitation, and send the joining code or QR code with the appropriate access role.'],
 ['Make it yours','Open Settings to change board layout, colour or permissions. Use the top-right gear to adjust your appearance, theme and font size.']
 ];
 dialog('About ideasBoard','<div class="about-info"><p class="about-intro">ideasBoard is a flexible collaboration platform for teaching, learning, brainstorming and team projects. Capture ideas, organise contributions and create together in one shared space.</p><section class="about-creator" aria-labelledby="about-creator-title"><div class="about-creator-icon">'+icon('user')+'</div><div><h3 id="about-creator-title">Created by Tung Kian</h3><a href="mailto:chua_tung_kian@moe.edu.sg">chua_tung_kian@moe.edu.sg</a></div></section><section aria-labelledby="about-features-title"><h3 id="about-features-title">Explore the features</h3><div class="about-features">'+features.map(([glyph,title,description])=>'<div class="about-feature"><span class="about-feature-icon" aria-hidden="true">'+icon(glyph)+'</span><div><h4>'+e(title)+'</h4><p>'+e(description)+'</p></div></div>').join('')+'</div></section><section aria-labelledby="about-start-title"><h3 id="about-start-title">Get started</h3><ol class="about-steps">'+steps.map(([title,description])=>'<li><div><strong>'+e(title)+'</strong><p>'+e(description)+'</p></div></li>').join('')+'</ol></section><div class="about-note">'+icon('shield')+'<p><strong>Local and cloud boards.</strong> Without signing in, locally created boards stay in this browser. Sign in to create cloud boards, share with others or upload selected local boards. Sharing depends on the board’s access settings.</p></div><div class="about-footer"><span>ideasBoard'+(version?' · v'+e(version):'')+'</span>'+button('Got it','close','type="button"','primary')+'</div></div>',null);
}
function select(items,value){return items.map(v=>'<option '+(v===value?'selected':'')+'>'+e(v)+'</option>').join('')}
function visualRows(b){return rows('visual_objects').filter(o=>o.board_id===b.id&&contentSections(b).includes(o.section))}
const visualFields=['kind','section','x','y','w','h','z','color','body','payload'];
function visualPayload(o){return Object.fromEntries(visualFields.map(k=>[k,o[k]]))}
function visualStack(b){const k=uid()+':'+b.id;if(!visualHistory.has(k))visualHistory.set(k,{undo:[],redo:[]});return visualHistory.get(k)}
function canVisualWrite(b){return writer(b)&&(!b.moderation||owner(b))}
function sameVisualContent(a,b){return !a&&!b||!!a&&!!b&&a.id===b.id&&JSON.stringify(visualPayload(a))===JSON.stringify(visualPayload(b))}
function sameVisual(a,b){return sameVisualContent(a,b)&&(!a||a.updated_at===b.updated_at)}
function adoptExpected(history,objectId,saved){const item=[...history].reverse().find(x=>(x.before||x.after).id===objectId);if(item&&sameVisualContent(item.expected,saved))item.expected=saved}
async function writeVisual(b,before,after){
 if(!canVisualWrite(b))throw Error('Canvas is read-only');
 const currentRow=before?rows('visual_objects').find(o=>o.id===before.id):null;
 if(before&&!sameVisual(currentRow,before))throw Error('Object changed in another session. Try again after sync.');
 if(before&&!owner(b)&&!mine(before))throw Error('Only the object author or board manager may edit it');
 let saved=null;
 if(online){
  const filter=before?'?id=eq.'+encodeURIComponent(before.id)+'&updated_at=eq.'+encodeURIComponent(before.updated_at):'';
  const result=await db.request('visual_objects',before?(after?'PATCH':'DELETE'):'POST',filter,after?(before?visualPayload(after):{...visualPayload(after),id:after.id,board_id:b.id,user_id:uid()}):undefined);
  if(!Array.isArray(result)||!result.length)throw Error('Object changed, was removed or permission was denied. Refresh and retry.');
  saved=after?result[0]:null;
 }else if(after){saved={...(before||{id:after.id,board_id:b.id,user_id:uid(),created_at:now()}),...visualPayload(after),updated_at:now()}}
 const objectId=(before||after).id;data.visual_objects=rows('visual_objects').filter(o=>o.id!==objectId);if(saved)data.visual_objects.push(saved);save();
 return saved;
}
function visualContext(b){
 const stack=visualStack(b),record=(before,after)=>{stack.undo.push({before,after,expected:after});if(stack.undo.length>100)stack.undo.shift();stack.redo.length=0};
 return {sections:contentSections(b),canWrite:canVisualWrite(b),canEdit:o=>owner(b)||mine(o),canUndo:stack.undo.length>0,canRedo:stack.redo.length>0,busy:flag=>visualBusy=flag,error:toast,
  batch:async changes=>{if(!canVisualWrite(b)||!changes.length||changes.length>100)throw Error('Select up to 100 editable objects');for(const {object} of changes){if(!sameVisual(rows('visual_objects').find(o=>o.id===object.id),object)||!owner(b)&&!mine(object))throw Error('Object changed or permission denied')}
   let results;if(online){results=await db.request('rpc/phase9_visual_batch','POST','',{bid:b.id,changes:changes.map(({object,patch})=>({id:object.id,expected:object.updated_at,patch}))});if(results.length!==changes.length)throw Error('Batch update incomplete')}else results=changes.map(({object,patch})=>({...object,...patch,updated_at:now()}));for(const saved of results){const before=changes.find(c=>c.object.id===saved.id).object;data.visual_objects=data.visual_objects.map(o=>o.id===saved.id?saved:o);record(before,saved)}save();render();return results},
  history:async o=>{const versions=online?await db.request('visual_versions','GET','?object_id=eq.'+encodeURIComponent(o.id)+'&board_id=eq.'+encodeURIComponent(b.id)+'&order=created_at.desc&limit=50'):stack.undo.filter(x=>x.before?.id===o.id).map(x=>({snapshot:x.before,created_at:x.before.updated_at})).reverse();dialog('Object version history',versions.length?'<label>Choose version<select name="version">'+versions.map((v,i)=>'<option value="'+i+'">'+e(new Date(v.created_at).toLocaleString())+' — '+e(String(v.snapshot.body||v.snapshot.kind).slice(0,60))+'</option>').join('')+'</select></label>':'<p>No earlier versions available.</p>',versions.length?'Restore selected version':null,async f=>{const v=versions[Number(f.get('version'))]?.snapshot;if(!v)throw Error('Version unavailable');const saved=await writeVisual(b,o,{...o,...visualPayload(v),section:o.section,kind:o.kind});record(o,saved);render()})},
  create:async o=>{const saved=await writeVisual(b,null,{...o,id:o.id||id()});record(null,saved);render();return saved.id},
  update:async(o,patch)=>{const saved=await writeVisual(b,o,{...o,...patch});record(o,saved);render();return saved},
  remove:async o=>{await writeVisual(b,o,null);if(mine(o))record(o,null);else stack.redo.length=0;render()},
  undo:async()=>{const item=stack.undo.at(-1);if(!item)return;const objId=(item.before||item.after).id,cur=rows('visual_objects').find(o=>o.id===objId)||null;if(!sameVisual(cur,item.expected))throw Error('Cannot undo an object changed by another collaborator');item.expected=await writeVisual(b,cur,item.before);stack.undo.pop();adoptExpected(stack.undo,objId,item.expected);stack.redo.push(item);render()},
  redo:async()=>{const item=stack.redo.at(-1);if(!item)return;const objId=(item.before||item.after).id,cur=rows('visual_objects').find(o=>o.id===objId)||null;if(!sameVisual(cur,item.expected))throw Error('Cannot redo an object changed by another collaborator');item.expected=await writeVisual(b,cur,item.after);stack.redo.pop();adoptExpected(stack.redo,objId,item.expected);stack.undo.push(item);render()}
 };
}

let focusBoard=null,lastVisit=null;
function recordBoardVisit(b){
 const account=uid(),scope=b?.organisation_id||null;
 const visit=b&&account?JSON.stringify([account,scope,b.id]):null;
 if(visit&&visit!==lastVisit)rememberRecent(localStorage,account,scope,b.id);
 lastVisit=visit;
}
function syncFocusMode(){const enabled=!!current()&&focusBoard===active;app.classList?.toggle('is-focus-mode',enabled);const toggle=$('#focus-mode-toggle');if(toggle){toggle.setAttribute('aria-pressed',String(enabled));toggle.innerHTML=icon(enabled?'minimize':'maximize')+'<span>'+(enabled?'Exit focus':'Focus')+'</span>';toggle.title=enabled?'Exit focus mode':'Focus mode';toggle.setAttribute('aria-label',toggle.title)}}
function render(){if(focusBoard!==active)focusBoard=null;if(liveBoard&&liveBoard!==active){db.stopRealtime();liveBoard=null;realtime=false}hideLinkPeek();visualCleanup?.();visualCleanup=null;let b=current();recordBoardVisit(b);if(renameDraft&&renameDraft.id!==b?.id)renameDraft=null;app.innerHTML=b?'<div class="board-chrome">'+head()+boardNavigation(b)+'</div>'+boardView(b):head()+dashboard();syncAppearance();syncSidebar();syncNavMenus();syncFocusMode();if(!b&&matchMedia('(max-width:700px)').matches)$('#workspace-sidebar-content .sidebar-link[aria-current=true][data-act=filter]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});hydrateMedia(app);if(b&&b.layout==='Freeform')bindDrag(b);if(b&&b.layout==='Columns')bindColumns(b);if(b&&b.layout==='Grid'&&slide<0)bindGrid(b);if(b&&slide<0&&isVisualLayout(b.layout))visualCleanup=mountVisual($('#visual-surface'),b,visualRows(b),visualContext(b));phase8.mount(b);if(b&&slide<0&&b.layout==='Map')visualCleanup=mountGeography($('#geo-surface'),b,postsFor(b),{canWrite:writer(b),add:coords=>editPost(b,null,sections(b)[0],coords),view:pid=>action('view',{dataset:{id:pid}}),error:toast})}
function sidebarLink(label,glyph,act,extra='',active=false,monogram=false){
 return button('<span class="sidebar-icon'+(monogram?' sidebar-monogram':'')+'" aria-hidden="true">'+(monogram?e(glyph):icon(glyph))+'</span><span class="sidebar-link-label">'+e(label)+'</span>',act,'type="button" aria-label="'+e(label)+'" title="'+e(label)+'" '+(active?'aria-current="true" ':'')+extra,'sidebar-link'+(active?' active':''));
}
function organisationInitials(name){return Array.from(String(name||'Organisation').trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]||'').join('').toUpperCase()).slice(0,2).join('')||'O'}
function boardSnippet(b){
 const scoped=online&&!(b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid())))?rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name:null;
 const posts=boardPreviewPosts(data.posts,b,uid(),owner(b),scoped);
 const clean=value=>Array.from(String(value||'').replace(/\*\*|__/g,'').replace(/\s+/g,' ').trim()).slice(0,160).join('');
 if(!posts.length)return '<span class="tile-preview-empty">No published posts yet</span>';
 return '<div class="tile-post-snippets '+(posts.length===1?'single':'')+'">'+posts.map(p=>'<div class="tile-post-snippet"><strong>'+e(clean(p.title)||'Untitled post')+'</strong><span>'+e(clean(p.body)||clean(p.media_name)||clean(p.url)||'')+'</span></div>').join('')+'</div>';
}
function visibleBoards(){const eligible=data.boards.filter(b=>inWorkspace(b,workspace)&&(filter==='Archived'?b.archived:!b.archived)&&(filter!=='Favourites'||b.favorite)&&[b.title,b.description].join(' ').toLowerCase().includes(query.toLowerCase()));return filter==='Recent boards'?recentlyViewed(eligible,readRecent(localStorage,uid(),workspace)):eligible}
function resetBoardSelection(){boardSelection.clear();boardSelectionMode=false}
function dashboard(){const list=visibleBoards(),deletable=list.filter(host),ids=new Set(deletable.map(b=>b.id));for(const id of boardSelection)if(!ids.has(id))boardSelection.delete(id);
 const modeButton=(value,label,glyph)=>button(icon(glyph),'board-view-mode','type="button" data-value="'+value+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(boardViewMode===value)+'"','small board-view-button');
 const viewControls='<div class="dashboard-view-controls">'+modeButton('grid','Grid view','grid')+modeButton('list','List view','list-bullets')+(deletable.length||boardSelectionMode?button(boardSelectionMode?'Done':'Select boards','board-select-mode','type="button" aria-pressed="'+boardSelectionMode+'"','small'):'')+'</div>';
 const bulkControls=boardSelectionMode?'<div class="board-bulk-controls"><label class="board-select-all"><input type="checkbox" id="select-visible-boards" '+(deletable.length&&deletable.every(b=>boardSelection.has(b.id))?'checked':'')+(!deletable.length?' disabled':'')+'> Select all visible</label><span class="muted" role="status">'+boardSelection.size+' selected</span>'+button('Delete selected ('+boardSelection.size+')','board-bulk-delete','type="button" '+(!boardSelection.size?'disabled':''),'small danger-button')+'</div>':'';
 return '<div class="shell'+(sidebarCollapsed?' sidebar-collapsed':'')+'"><aside id="workspace-sidebar" aria-label="Workspace navigation"><div class="sidebar-heading"><span class="label sidebar-title">Workspace</span>'+button(icon('chevron-left','sidebar-toggle-icon'),'sidebar-toggle','id="sidebar-toggle" type="button" aria-controls="workspace-sidebar-content" aria-expanded="'+!sidebarCollapsed+'" aria-label="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'" title="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'"','sidebar-toggle')+'</div><nav id="workspace-sidebar-content" aria-label="Workspace destinations">'+(online?'<div class="sidebar-group sidebar-workspaces">'+sidebarLink('Personal','home','workspace','data-id=""',!workspace)+rows('organisations').filter(o=>!o.archived).map(o=>sidebarLink(o.name,organisationInitials(o.name),'workspace','data-id="'+e(o.id)+'"',workspace===o.id,true)).join('')+sidebarLink('Organisations','building','organisations')+'</div>':'')+'<div class="sidebar-group">'+[['All boards','grid'],['Recent boards','history'],['Favourites','star'],['Archived','archive']].map(([n,icon])=>sidebarLink(n,icon,'filter','data-value="'+n+'"',filter===n)).join('')+'</div><div class="sidebar-group sidebar-resources"><div class="label">Resources</div>'+sidebarLink('Setup & roadmap','compass','roadmap')+(canAI(null)?sidebarLink('AI studio','spark','ai-studio'):'')+'</div>'+'</nav></aside><main><div class="hero"><div><h1>'+e(workspace?rows('organisations').find(o=>o.id===workspace)?.name||'Organisation':'Your ideas visible')+'</h1><p>Organise thoughts, spark conversations and create together.</p>'+(!canCreate()?'':'<div class="hero-actions">'+button('+ Create board','new','','primary')+button('Templates','templates')+'</div>')+'</div><div class="art" aria-hidden="true"><span class="note">'+icon('spark')+'</span><span class="note">'+icon('pen')+'</span><span class="note">'+icon('check')+'</span></div></div>'+transferBanner()+'<div class="sectionhead"><h2>'+e(filter)+'</h2><input id="search" placeholder="Search boards…" value="'+e(query)+'" aria-label="Search boards">'+viewControls+'</div>'+bulkControls+'<div class="tiles '+(boardViewMode==='list'?'tiles-list':'')+'">'+list.map(b=>'<article class="tile '+(boardSelection.has(b.id)?'tile-selected':'')+'" data-board-id="'+e(b.id)+'">'+(boardSelectionMode&&host(b)?'<label class="board-tile-select"><input type="checkbox" data-select-board="'+e(b.id)+'" aria-label="Select board '+e(b.title)+'" '+(boardSelection.has(b.id)?'checked':'')+'></label>':'')+'<div class="thumb" style="'+colorVars(b.color)+appearanceStyle(b)+'" data-act="open" data-id="'+e(b.id)+'" role="button" tabindex="0" aria-label="Open '+e(b.title)+'" aria-describedby="tile-preview-'+e(b.id)+'"><div class="tile-preview-content" id="tile-preview-'+e(b.id)+'">'+boardSnippet(b)+'</div></div><div class="tilebody"><h3 data-act="open" data-id="'+e(b.id)+'" tabindex="0">'+e(b.title)+'</h3><p>'+e(b.description||'No description')+'</p><div class="tilebottom"><span>'+e(b.layout)+' · '+data.posts.filter(p=>p.board_id===b.id).length+' posts</span><span class="tile-actions">'+button(b.favorite?'★':'☆','favorite','data-id="'+b.id+'" aria-label="Toggle favourite"','small ghost')+button('•••','manage','data-id="'+b.id+'" aria-label="Board management"','small ghost')+'</span></div></div></article>').join('')+'</div>'+(list.length?'':'<div class="empty">'+(filter==='Recent boards'&&!query?'Boards you open will appear here.':'No boards found.')+'</div>')+'</main></div>'}
function card(p,b){let comments=data.comments.filter(c=>c.post_id===p.id), count=data.reactions.filter(r=>r.post_id===p.id).length, url=safeUrl(p.url);return '<article class="post '+e(['compact','wide'].includes(p.presentation?.size)?p.presentation.size:'')+' '+e(['outline','dashed','accent'].includes(p.presentation?.border)?'border-'+p.presentation.border:'')+'" data-post="'+p.id+'" draggable="'+(b.layout==='Grid'?canMoveGrid(b,p):b.layout==='Columns'&&slide<0&&writer(b)&&(owner(b)||mine(p)))+'" style="'+colorVars(p.color)+(b.layout==='Freeform'?'left:'+Number(p.x||0)+'px;top:'+Number(p.y||0)+'px':'')+'"><div class="postmeta"><span>'+e(p.author)+' · '+new Date(p.created_at).toLocaleDateString()+(p.pinned?' · Pinned':'')+(p.archived?' · Archived':'')+(p.status==='pending'?' · Pending approval':'')+'</span>'+((writer(b)&&(owner(b)||mine(p)))?'<label class="select-post" title="Select post"><input type="checkbox" aria-label="Select '+e(p.title||'post')+'" data-select-post="'+p.id+'" '+(selected.has(p.id)?'checked':'')+'></label>':'')+((b.layout==='Grid'?canMoveGrid(b,p):b.layout==='Columns'&&slide<0&&writer(b)&&(owner(b)||mine(p)))?'<span class="touch-drag" tabindex="0" role="button" title="Drag to move'+(b.layout==='Grid'?'; arrow keys reorder':'')+'" aria-label="Move '+e(p.title||'post')+'">⠿</span>':'')+((owner(b)||mine(p))&&!b.frozen?button('•••','postmenu','data-id="'+p.id+'" aria-label="Post options"','small ghost'):'')+'</div><h3>'+e(p.title||'Untitled')+'</h3><div class="rich-body">'+(p.body_html?sanitizeHTML(p.body_html):rich(p.body))+'</div>'+contentExtras(p)+extras(p,b)+(url?(/\.(png|jpe?g|gif|webp|avif)([?#]|$)/i.test(url)?'<img src="'+e(url)+'" alt="Post attachment" loading="lazy">':/\.(mp4|webm|ogv|m4v)([?#]|$)/i.test(url)?'<video class="linked-video" controls playsinline preload="metadata" src="'+e(url)+'"></video>':linkCard(url)):'')+(p.location?'<p class="inline-icon">'+icon('pin')+e(p.location)+'</p>':'')+phase8.card(p,b)+phase8.grade(p,b)+(owner(b)&&p.status==='pending'?button('Approve','approve','data-id="'+p.id+'"','small'):'')+'<div class="postfooter">'+(b.reactions?button('♡ '+count,'react','data-id="'+p.id+'" '+(!writer(b)?'disabled':''),'small'):'')+(b.comments?button('Comment '+comments.length,'comment','data-id="'+p.id+'" '+(!writer(b)?'disabled':''),'small'):'')+'</div>'+comments.map(c=>'<div class="comment '+(c.parent_id?'p8-reply':'')+'"><strong>'+e(c.author)+'</strong> · '+e(c.body)+phase8.commentReply(c,b)+'</div>').join('')+'</article>'}
function positionBoardMenus(){
 const v=globalThis.visualViewport,root=document.documentElement;
 const viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||root.clientWidth,height:v?.height||root.clientHeight};
 for(const menu of (document.querySelectorAll?.('.board-menu[open]')||[])){
  const trigger=menu.querySelector('summary'),panel=menu.querySelector('.board-menu-panel');
  if(!trigger||!panel)continue;
  const anchor=trigger.getBoundingClientRect();
  if(anchor.bottom<viewport.top||anchor.top>viewport.top+viewport.height){menu.open=false;continue}
  panel.style.width='';panel.style.maxWidth=Math.max(0,viewport.width-24)+'px';panel.style.maxHeight='none';
  const rect=panel.getBoundingClientRect(),placement=menuPlacement(anchor,{width:rect.width,height:rect.height},viewport);
  Object.assign(panel.style,{left:placement.left+'px',top:placement.top+'px',width:placement.width+'px',maxHeight:placement.maxHeight+'px'});
 }
}
let boardToolbarExpanded=localStorage.getItem('ib-board-toolbar-expanded')==='true';
function boardTool(label,act,glyph,extra='',cls='',accessible=label){
 return '<button type="button" class="board-tool '+cls+'" data-act="'+act+'" aria-label="'+e(accessible)+'" title="'+e(accessible)+'" '+extra+'>'+icon(glyph)+'<span class="board-tool-label">'+e(label)+'</span></button>';
}
function boardMenu(label,items,glyph){
 return '<details class="board-menu"><summary aria-label="'+e(label)+'" title="'+e(label)+'">'+icon(glyph)+'<span class="board-tool-label">'+e(label)+'</span>'+icon('chevron-down','board-tool-chevron')+'</summary><div class="board-menu-panel">'+items+'</div></details>';
}
function boardToolbar(b,can){
 const glyphs={Columns:'template',Wall:'grid',Grid:'grid',Table:'layers',Freeform:'select',Rows:'layers',Timeline:'history',Stream:'list-bullets',Map:'globe',Whiteboard:'pen','Mind Map':'mind'};
 const primary=(can?boardTool(b.submissions_only?'Open submission form':'+ New post','add','plus','','primary'):'')+(admin(b)?boardTool(b.layout,'board-layout',glyphs[b.layout]||'grid','id="layout-trigger" aria-haspopup="dialog" '+(b.frozen?'disabled':''),'board-layout-trigger','Board layout: '+b.layout)+boardTool('Settings','settings','settings'):'')+boardTool('Share','share','share');
 const collab=boardMenu('Collaborate',button('Activity','activity')+(owner(b)?button('Moderation','moderation'):'') +(host(b)?button('Members','members'):'')+phase8.collaborate(b)+learning.menu()+sharedText.menu(),'users');
 const tools=boardMenu('Tools',button('Present','present')+button('Export','export')+button('Insights','insights')+button('Connection diagnostics','connection-diagnostics')+(aiAccount()&&admin(b)?button('AI studio','ai-studio'):'')+(admin(b)&&can?button('Import posts','import-posts'):'')+button('Fullscreen','fullscreen')+button('Keyboard shortcuts','shortcuts')+phase8.tools(),'layers');
 const history=can?boardTool('Undo edit','board-undo','undo',boardUndo.some(x=>x.board===b.id&&x.account===uid())?'':'disabled')+boardTool('Redo edit','board-redo','redo',boardRedo.some(x=>x.board===b.id&&x.account===uid())?'':'disabled'):'';
 const toggleLabel=boardToolbarExpanded?'Collapse board toolbar':'Expand board toolbar';
 return '<nav id="board-toolbar" class="toolbar phase7-toolbar board-toolbar '+(boardToolbarExpanded?'is-expanded':'is-compact')+'" aria-label="Board actions"><div class="board-tool-group">'+primary+'</div><div class="board-tool-group">'+collab+tools+'</div>'+(history?'<div class="board-tool-group board-history">'+history+'</div>':'')+'<div class="board-toolbar-search"><div class="board-search-wrap">'+icon('search')+'<input id="search" placeholder="Search posts…" value="'+e(query)+'" aria-label="Search posts"></div>'+boardTool('Filters','filters','filter')+'</div>'+(selected.size?boardTool('Selected ('+selected.size+')','bulk','check','','primary board-selected'):'')+button(icon(boardToolbarExpanded?'chevron-up':'chevron-down'),'board-toolbar-toggle','type="button" id="board-toolbar-toggle" aria-expanded="'+boardToolbarExpanded+'" aria-label="'+toggleLabel+'" title="'+toggleLabel+'"','board-toolbar-toggle')+'</nav>';
}
function toggleBoardToolbar(){
 boardToolbarExpanded=!boardToolbarExpanded;localStorage.setItem('ib-board-toolbar-expanded',String(boardToolbarExpanded));
 const toolbar=$('#board-toolbar'),toggle=$('#board-toolbar-toggle');if(!toolbar||!toggle)return;
 toolbar.classList.toggle('is-expanded',boardToolbarExpanded);toolbar.classList.toggle('is-compact',!boardToolbarExpanded);
 const label=boardToolbarExpanded?'Collapse board toolbar':'Expand board toolbar';toggle.setAttribute('aria-expanded',String(boardToolbarExpanded));toggle.setAttribute('aria-label',label);toggle.title=label;toggle.innerHTML=icon(boardToolbarExpanded?'chevron-up':'chevron-down');positionBoardMenus();
}
function quickForm(b,section){
 if(quickSection!==section)return button('+ Quick post','quick-add','data-section="'+e(section)+'"','cardadd');
 if(!quickDraft||quickDraft.boardId!==b.id||quickDraft.section!==section)quickDraft={boardId:b.id,section,title:'',body:'',author:nextDisplayName()};
 return '<form class="quick-post" data-quick="'+e(section)+'"><div class="display-name-row quick-name-row"><label>Display name<input name="author" aria-label="Display name" placeholder="Your name or pseudonym" maxlength="120" value="'+e(quickDraft.author)+'"></label>'+button('↻','random-name','type="button" aria-label="Generate another display name" title="Generate another display name"','name-regenerate')+'</div><input name="title" placeholder="Title" aria-label="Quick post title" value="'+e(quickDraft.title)+'"><textarea name="body" placeholder="Your idea…" aria-label="Quick post body" required>'+e(quickDraft.body)+'</textarea><div class="actions"><button class="primary" type="submit">Post</button>'+button('Full editor','add','data-section="'+e(section)+'" type="button"')+button('Cancel','quick-cancel','type="button"')+'</div></form>';
}
function clearQuickPost(){quickSection=null;quickDraft=null}

function columnPref(b,name){try{return JSON.parse(localStorage.getItem('ib-column:'+uid()+':'+b.id+':'+name)||'{}')}catch{return {}}}
function boardNavigation(b){return '<nav class="board-navigation actions" aria-label="Board navigation">'+button('← Boards','home','','small ghost')+'<span class="muted">'+e(b.layout)+(b.frozen?' · Frozen':'')+'</span>'+button(icon('maximize')+'<span>Focus</span>','focus-mode','type="button" id="focus-mode-toggle" aria-label="Focus mode" title="Focus mode" aria-pressed="false"','small focus-mode-toggle')+'</nav>'}
function boardTitle(b){
 if(renameDraft?.id===b.id)return '<form id="rename-board-form" class="board-rename-form"><input name="title" aria-label="Board title" maxlength="300" value="'+e(renameDraft.title)+'" required>'+'<button type="submit" class="small primary" aria-label="Save board title" title="Save title">'+icon('check')+'</button>'+button(icon('close'),'rename-cancel','type="button" aria-label="Cancel rename" title="Cancel rename"','small ghost')+'</form>';
 return '<h1>'+(!admin(b)?e(b.title):'<button type="button" data-act="rename-board" title="Click to rename board" class="board-title-button"><span>'+e(b.title)+'</span>'+icon('edit')+'</button>')+'</h1>';
}
function boardView(b){let ps=postsFor(b);let can=writer(b), isOwner=owner(b);let content='';
if(slide>=0){let p=ps[slide];content='<div class="slides">'+(p?card(p,b):'<div class="empty">No posts</div>')+'</div><div class="actions" style="justify-content:center">'+button('← Previous','prev',''+(slide<=0?'disabled':''))+e((ps.length?slide+1:0)+' / '+ps.length)+button('Next →','next',slide>=ps.length-1?'disabled':'')+button('Exit slideshow','present')+'</div>'}
else if(b.layout==='Columns'){const named=sections(b), orphan=p=>!named.includes(p.section), group=(name,list)=>'<section class="column '+(columnPref(b,name).collapsed?'column-collapsed':'')+'" style="--column-width:'+Math.min(600,Math.max(220,Number(columnPref(b,name).width)||300))+'px" data-section="'+e(name)+'"><div class="column-heading"><h2>'+e(name||'Unsectioned')+' <span class="muted">'+list.length+'</span></h2>'+button(columnPref(b,name).collapsed?'Expand':'Collapse','column-collapse','data-section="'+e(name)+'"','small ghost')+(name&&admin(b)&&!b.frozen?button('Edit','column-edit','data-section="'+e(name)+'"','small ghost'):'')+(name&&admin(b)&&!b.frozen?button('×','section-delete','data-section="'+e(name)+'" aria-label="Delete column '+e(name)+'" title="Delete column"','small ghost'):'')+'</div><div class="cards">'+list.map(p=>card(p,b)).join('')+'</div>'+(can?'<div class="column-compose">'+button('+ Add post','add','data-section="'+e(name)+'"','cardadd')+(b.submissions_only?'':quickForm(b,name))+'</div>':'')+'</section>';content='<div class="columns">'+named.map(n=>group(n,ps.filter(p=>p.section===n))).join('')+(ps.some(orphan)?group('',ps.filter(orphan)):'')+(admin(b)&&!b.frozen?button('+ Add column','section','','section-add'):'')+'</div>'+(!named.length&&!ps.length?'<div class="empty">No columns or posts yet.</div>':'')}
else if(b.layout==='Table'){content='<div class="tablewrap"><table><thead><tr><th>Title</th><th>Response</th><th>Section</th><th>Author</th><th></th></tr></thead><tbody>'+ps.map(p=>'<tr><td>'+e(p.title)+'</td><td>'+e(p.body)+'</td><td>'+e(p.section)+'</td><td>'+e(p.author)+'</td><td>'+button('View','view','data-id="'+p.id+'"','small')+'</td></tr>').join('')+'</tbody></table></div>'}
else if(b.layout==='Freeform'){content='<div class="freeform">'+ps.map(p=>card(p,b)).join('')+'</div>'}
else if(isVisualLayout(b.layout)){content='<div id="visual-surface" class="visual-workspace"></div><details class="visual-posts"><summary>Board posts ('+ps.length+')</summary><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></details>'}
else if(b.layout==='Map'){content='<div id="geo-surface" class="geo-workspace"></div><div class="cards geo-cards">'+ps.map(p=>card(p,b)+(p.location?'<a href="https://www.openstreetmap.org/search?query='+encodeURIComponent(p.location)+'" target="_blank" rel="noopener noreferrer">View named location ↗</a>':'')).join('')+'</div>'}
else{content='<div class="'+b.layout.toLowerCase()+'"><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></div>'}
return '<div class="boardhead">'+boardTitle(b)+'<p>'+e(b.description)+'</p>'+boardToolbar(b,can)+phase8.ribbon(b)+'</div><div class="boardcontent" style="'+colorVars(b.color)+appearanceStyle(b)+'">'+(b.presentation?.cover&&safeUrl(b.presentation.cover)?'<img class="board-cover" alt="Board cover" referrerpolicy="no-referrer" src="'+e(safeUrl(b.presentation.cover))+'">':'')+content+(can&&b.layout!=='Columns'&&!b.submissions_only?quickForm(b,contentSections(b)[0]||''):'')+(ps.length||b.layout==='Columns'||isVisualLayout(b.layout)||b.layout==='Map'?'':'<div class="empty">No posts yet.</div>')+'</div>'}

const templateLayout=title=>({'Visual brainstorm':'Whiteboard','Concept map':'Mind Map','Geography exploration':'Map'})[title]||'Columns';
function templatePreview(title,layout){
 const sections=templates[title]||['Ideas','Questions','Next steps'];
 const toolbar='<div class="template-mini-toolbar"><span></span><span></span><span></span><i></i></div>';
 let preview='';
 if(layout==='Columns'){
  preview='<div class="template-mini-columns" style="--template-cols:'+sections.length+'">'+sections.map((name,i)=>'<div class="template-mini-column"><b>'+e(name)+'</b><div class="template-mini-post"><i></i><i></i></div>'+(i===0&&sections.length<4?'<div class="template-mini-post"><i></i><i></i></div>':'')+'<div class="template-mini-add">+</div></div>').join('')+'</div>';
 }else if(layout==='Whiteboard'){
  preview='<div class="template-mini-canvas"><span class="mini-sticky sticky-one"></span><span class="mini-sticky sticky-two"></span><span class="mini-sticky sticky-three"></span><span class="mini-drawing"></span></div>';
 }else if(layout==='Mind Map'){
  preview='<div class="template-mini-mindmap"><i class="mind-line mind-line-a"></i><i class="mind-line mind-line-b"></i><i class="mind-line mind-line-c"></i><span class="mind-node mind-root">Concept</span><span class="mind-node mind-a">Idea</span><span class="mind-node mind-b">Detail</span><span class="mind-node mind-c">Link</span></div>';
 }else{
  preview='<div class="template-mini-map"><i class="map-land land-one"></i><i class="map-land land-two"></i><i class="map-land land-three"></i><i class="map-road road-one"></i><i class="map-road road-two"></i><span class="mini-map-pin pin-one"></span><span class="mini-map-pin pin-two"></span><span class="mini-map-pin pin-three"></span><div class="mini-map-zoom">+<br>−</div></div>';
 }
 return '<div class="template-preview" aria-hidden="true">'+toolbar+preview+'</div>';
}
const layoutDescriptions={
 Wall:'Staggered masonry cards',Columns:'Group posts into sections',Grid:'Aligned grid of cards',Table:'Posts in a spreadsheet-style table',Freeform:'Position cards anywhere',Rows:'Horizontal strip of posts',Timeline:'Posts along a horizontal line',Stream:'Single vertical feed',Map:'Posts pinned to locations',Whiteboard:'Draw and arrange notes', 'Mind Map':'Connect ideas and branches'
};
function layoutPreview(layout){
 if(['Columns','Map','Whiteboard','Mind Map'].includes(layout))return templatePreview(layout==='Columns'?'Brainstorming':null,layout);
 const toolbar='<div class="template-mini-toolbar"><span></span><span></span><span></span><i></i></div>';
 const post=(variant='')=>'<div class="layout-mini-post '+variant+'"><i></i><i></i><i></i></div>';
 let content='';
 if(layout==='Wall')content='<div class="layout-mini-wall">'+[0,1,2].map((_,i)=>'<div>'+post(i===1?'tall':'')+post(i===0?'tall':'')+'</div>').join('')+'</div>';
 if(layout==='Grid')content='<div class="layout-mini-grid">'+Array.from({length:6},()=>post()).join('')+'</div>';
 if(layout==='Table')content='<div class="layout-mini-table"><div class="mini-table-heading"><i></i><i></i><i></i></div>'+Array.from({length:5},()=>'<div><i></i><i></i><i></i></div>').join('')+'</div>';
 if(layout==='Freeform')content='<div class="layout-mini-freeform">'+post('free-a')+post('free-b')+post('free-c')+'</div>';
 if(layout==='Rows'||layout==='Timeline')content='<div class="layout-mini-horizontal '+(layout==='Timeline'?'has-timeline':'')+'">'+[0,1,2].map(()=>post()).join('')+'</div>';
 if(layout==='Stream')content='<div class="layout-mini-stream">'+[0,1,2].map(()=>post()).join('')+'</div>';
 return '<div class="template-preview layout-preview" aria-hidden="true">'+toolbar+content+'</div>';
}
function layoutGallery(value){
 const options=layouts.map(layout=>'<label class="template-card layout-card" data-layout="'+e(layout)+'"><input type="radio" name="layout" value="'+e(layout)+'" aria-label="'+e(layout)+'" '+(layout===value?'checked':'')+' required>'+layoutPreview(layout)+'<span class="layout-card-title"><span>'+e(layout)+'</span><span class="layout-card-check" aria-hidden="true">'+icon('check')+'</span></span><span class="template-card-layout">'+e(layoutDescriptions[layout])+'</span></label>').join('');
 return '<fieldset class="layout-picker"><legend>Layout</legend><div class="template-gallery-header layout-gallery-header"><p>Choose how posts are arranged.</p><div class="template-gallery-controls"><button type="button" id="layouts-prev" aria-label="Previous layouts" title="Previous layouts">'+icon('chevron-left')+'</button><button type="button" id="layouts-next" aria-label="Next layouts" title="Next layouts">'+icon('chevron-right')+'</button></div></div><div id="layout-gallery" class="template-gallery layout-gallery" aria-label="Board layout previews">'+options+'</div></fieldset>';
}
function bindLayoutGallery(){
 const gallery=$('#layout-gallery'),prev=$('#layouts-prev'),next=$('#layouts-next');if(!gallery||!prev||!next)return;
 const refresh=()=>{prev.disabled=gallery.scrollLeft<=2;next.disabled=gallery.scrollLeft+gallery.clientWidth>=gallery.scrollWidth-2};
 const reveal=(card,behavior='smooth')=>{if(!card)return;const a=gallery.getBoundingClientRect(),b=card.getBoundingClientRect();let shift=0;if(b.left<a.left+4)shift=b.left-a.left-4;else if(b.right>a.right-4)shift=b.right-a.right+4;if(shift)gallery.scrollBy({left:shift,behavior})};
 prev.onclick=()=>gallery.scrollBy({left:-Math.max(150,gallery.clientWidth*.75),behavior:'smooth'});
 next.onclick=()=>gallery.scrollBy({left:Math.max(150,gallery.clientWidth*.75),behavior:'smooth'});
 gallery.addEventListener('scroll',refresh,{passive:true});
 gallery.addEventListener('change',ev=>{if(ev.target.matches('input[name="layout"]'))reveal(ev.target.closest('.layout-card'))});
 reveal(gallery.querySelector('input:checked')?.closest('.layout-card'),'instant');refresh();
}
function changeBoardLayout(b){
 if(!b||!admin(b)||b.frozen)throw Error('Board administrator access is required on an unfrozen board.');
 const boardId=b.id;
 dialog('Change board layout',layoutGallery(b.layout),'Apply layout',async f=>{
  const live=current(),layout=f.get('layout');
  if(!live||live.id!==boardId||!admin(live)||live.frozen)throw Error('Board access changed or the board is frozen.');
  if(!layouts.includes(layout))throw Error('Choose a valid layout.');
  if(layout!==live.layout){
   slide=-1;clearQuickPost();
   await mutate('boards','PATCH',{id:boardId,layout});
  }
 });
 bindLayoutGallery();
}
function templateGallery(){
 const cards=Object.keys(templates).map((title,i)=>{const layout=templateLayout(title);return '<label class="template-card"><input type="radio" name="template" value="'+e(title)+'" aria-label="'+e(title)+' — '+e(layout)+'" '+(i===0?'checked':'')+' required>'+templatePreview(title,layout)+'<span class="template-card-name">'+e(title)+'</span><span class="template-card-layout">'+e(layout)+'</span></label>'}).join('');
 dialog('Board templates','<div class="template-gallery-header"><p>Choose a layout. Preview cards illustrate how posts will appear.</p><div class="template-gallery-controls"><button type="button" id="templates-prev" aria-label="Previous templates" title="Previous templates">'+icon('chevron-left')+'</button><button type="button" id="templates-next" aria-label="Next templates" title="Next templates">'+icon('chevron-right')+'</button></div></div><div id="template-gallery" class="template-gallery" role="group" aria-label="Board template previews">'+cards+'</div>','Create board',async f=>{const title=f.get('template');if(!Object.hasOwn(templates,title))throw Error('Choose a template');const obj={...board(title,templateLayout(title)),...workspaceScope(),sections:templates[title],color:boardColors[appearance.scheme]};await mutate('boards','POST',obj);active=obj.id});
 const gallery=$('#template-gallery'),previous=$('#templates-prev'),next=$('#templates-next');
 const refresh=()=>{previous.disabled=gallery.scrollLeft<=2;next.disabled=gallery.scrollLeft+gallery.clientWidth>=gallery.scrollWidth-2};
 previous.onclick=()=>gallery.scrollBy({left:-Math.max(180,gallery.clientWidth*.8),behavior:'smooth'});
 next.onclick=()=>gallery.scrollBy({left:Math.max(180,gallery.clientWidth*.8),behavior:'smooth'});
 gallery.addEventListener('scroll',refresh,{passive:true});
 gallery.addEventListener('change',ev=>{if(ev.target.matches('input[name="template"]'))ev.target.closest('.template-card').scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})});
 refresh();
}
function dialog(title,form,submit,fn){hideLinkPeek();closeAI();modal.dataset.studioPanel=['New submission','Edit post'].includes(title)?'editor':['Recent activity','Activity and audit log','Board settings'].includes(title)?'drawer':'dialog';modal.innerHTML='<div class="modal-scroll"><div class="modalhead"><h2>'+e(title)+'</h2>'+button('✕','close','','small ghost')+'</div><form id="form">'+form+(submit?'<button class="primary" type="submit">'+e(submit)+'</button>':'')+'</form></div>';if(!modal.open)modal.showModal();hydrateMedia(modal);$('#form').onsubmit=async ev=>{ev.preventDefault();try{await fn(new FormData(ev.target));modal.close();render()}catch(err){toast(err.message)}}}
const mediaObservers=new WeakMap();
function attachmentPreview(p){
 const type=String(p.media_type||'').toLowerCase(),name=p.media_name||'Attachment';
 const image=type.startsWith('image/')||(!type&&/\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(name));
 const video=type.startsWith('video/')||(!type&&/\.(mp4|webm|mov|m4v|ogv)$/i.test(name));
 if(!image&&!video)return '';
 return '<div class="post-media" data-media-path="'+e(p.media_path)+'" aria-label="'+e(name)+'">'+(image?'<img alt="'+e(name)+'" loading="lazy" decoding="async" draggable="false">':'<video controls playsinline preload="metadata" aria-label="'+e(name)+'" draggable="false"></video>')+'<span class="media-state muted" role="status">Loading preview…</span></div>';
}
function hydrateMedia(root){
 mediaObservers.get(root)?.disconnect();
 if(typeof root.querySelectorAll!=='function')return;
 const boxes=root.querySelectorAll('.post-media[data-media-path]');
 const load=async box=>{
  if(!box.isConnected||!online)return;
  const media=box.querySelector('img,video'),status=box.querySelector('.media-state');
  if(!media||box.dataset.loading)return;box.dataset.loading='true';
  const fail=()=>{if(!box.isConnected)return;media.hidden=true;status.hidden=false;status.textContent='Preview unavailable; open the attachment.'};
  const ready=()=>{if(!box.isConnected)return;status.hidden=true;media.hidden=false};
  media.addEventListener('error',fail,{once:true});
  media.addEventListener(media.tagName==='IMG'?'load':'loadeddata',ready,{once:true});
  if(media.tagName==='VIDEO')media.addEventListener('loadedmetadata',()=>{if(!media.isConnected)return;ready();if(!media.paused)return;try{if(media.duration>0.15)media.currentTime=0.1}catch{}},{once:true});
  try{const url=await db.mediaUrl(box.dataset.mediaPath);if(!box.isConnected)return;media.src=url+(media.tagName==='VIDEO'?'#t=0.1':'')}catch{fail()}
 };
 if(!('IntersectionObserver' in window)){boxes.forEach(load);return}
 const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);load(entry.target)}},{rootMargin:'150px'});
 mediaObservers.set(root,observer);boxes.forEach(box=>observer.observe(box));
}
function extras(p,b){const options=p.poll||[],votes=rows('poll_votes').filter(v=>v.post_id===p.id),feedback=rows('teacher_feedback').filter(f=>f.post_id===p.id);return (p.publish_at&&Date.parse(p.publish_at)>Date.now()?'<p class="muted">Scheduled: '+e(new Date(p.publish_at).toLocaleString())+'</p>':'')+Object.entries(p.answers||{}).filter(([k])=>fieldLabels(b).includes(k)).map(([k,v])=>'<p><strong>'+e(k)+':</strong> '+e(v)+'</p>').join('')+attachments(p).map((a,i)=>attachmentPreview(a)+button('Open '+e(a.media_name||'media'),'media','data-id="'+p.id+'" data-attachment="'+i+'" type="button"')).join('')+(options.length&&phase8.mode(p)==='legacy'?'<div class="poll">'+options.map((v,i)=>button(e(v)+' · '+votes.filter(x=>x.choice===i).length,'vote','data-id="'+p.id+'" data-choice="'+i+'" '+(!writer(b)?'disabled':''),'small')).join('')+'</div>':'')+phase8.enhancedPoll(p,b)+feedback.map(f=>'<p class="feedback"><strong>Private teacher feedback</strong> '+e(f.body)+'</p>').join('')+(owner(b)&&online?button('Private feedback','feedback','data-id="'+p.id+'"','small'):'')}
const inp=(name,label,value='',type='text')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'"></label>';
const area=(name,label,value='')=>'<label>'+label+'<textarea name="'+name+'">'+e(value)+'</textarea></label>';
const pick=(name,label,items,val)=>'<label>'+label+'<select name="'+name+'">'+select(items,val)+'</select></label>';
const check=(name,label,val)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(val?'checked':'')+'>'+label+'</label>';
async function mutate(table,method,obj){const old=rows(table).find(x=>x.id===obj.id),keys=Object.keys(obj).filter(k=>['title','body','body_html','presentation','author','section','position','x','y','color','archived','pinned','layout','description','sections','url','location','lat','lng','answers','poll','publish_at'].includes(k)),record=!replaying&&method==='PATCH'&&old&&['posts','boards'].includes(table)&&keys.length&&(!keys.includes('sections')||JSON.stringify([...old.sections].sort())===JSON.stringify([...obj.sections].sort()))&&Object.keys(obj).every(k=>k==='id'||keys.includes(k))?{table,board:table==='boards'?obj.id:old.board_id,account:uid(),id:obj.id,before:Object.fromEntries(keys.map(k=>[k,structuredClone(old[k]??(k==='archived'?false:k==='presentation'?{}:null))])),after:Object.fromEntries(keys.map(k=>[k,structuredClone(obj[k])]))}:null;if(online&&offlineActive){if(table!=='posts')throw Error('This action requires a connection');const state=offlineState(localStorage,uid());const payload={...obj,...(method==='POST'?{user_id:uid()}:{})};queuePost(state,method,payload,old);storeOffline(localStorage,uid(),state);data=offlineData(state);toast('Change queued for cloud sync');render();return}if(online){const payload={...obj};if(method==='POST'){if(table==='boards')payload.owner_id=uid();else payload.user_id=uid()}const result=await db.request(table,method,method==='POST'?'':'?id=eq.'+encodeURIComponent(obj.id)+(table==='posts'&&method==='PATCH'&&old?.updated_at?'&updated_at=eq.'+encodeURIComponent(old.updated_at):''),method==='DELETE'?undefined:payload);if(method!=='DELETE'&&!result.length)throw Error(table==='posts'&&method==='PATCH'?'Post changed elsewhere or access was denied. Close editor and reopen to retry.':'Permission denied or record unavailable');dataEpoch++;if(db.optimized()&&['posts','comments','reactions'].includes(table)){patchRecord(data,table,method,obj,result);refreshOfflineCopies()}else{if(table==='boards'&&method==='POST'){data=await db.load();refreshOfflineCopies()}else await reloadCurrent()}}else{let arr=data[table]||(data[table]=[]);if(method==='POST')arr.push(obj);else if(method==='PATCH')Object.assign(arr.find(x=>x.id===obj.id),obj);else data[table]=arr.filter(x=>x.id!==obj.id);save()}if(record){boardUndo.push(record);boardUndo=boardUndo.slice(-60);boardRedo=[]}render()}
let lastDisplayName='';
function nextDisplayName(previous=lastDisplayName){lastDisplayName=randomDisplayName(previous);return lastDisplayName}
async function deleteOneBoard(id){
 const currentBoard=rows('boards').find(x=>x.id===id);if(!currentBoard||!host(currentBoard))throw Error('Board unavailable or permission denied.');
 if(online){const removed=await db.request('boards','DELETE','?id=eq.'+encodeURIComponent(id));if(!Array.isArray(removed)||!removed.some(x=>x.id===id))throw Error('Board was not deleted. Check your permissions or reload.')}
 data=withoutBoard(data,id);save();localStorage.removeItem('ib-draft:'+uid()+':'+id);visualHistory.delete(uid()+':'+id);boardSelection.delete(id);
 if(active===id){active=null;query='';filters={};slide=-1;history.replaceState(null,'',location.pathname)}
}
function confirmBoardDeletion(b){if(!b||!host(b))throw Error('Only the board owner or organisation administrator may delete this board.');confirmBoardsDeletion([b])}
function confirmBoardsDeletion(boards){
 if(!boards.length||boards.some(b=>!host(b)))throw Error('Only the board owner or organisation administrator may delete these boards.');
 const single=boards.length===1,items=single?'<strong>'+e(boards[0].title)+'</strong>':'<ul class="delete-board-list">'+boards.map(b=>'<li>'+e(b.title)+'</li>').join('')+'</ul>';
 dialog(single?'Delete board?':'Delete '+boards.length+' boards?','<div class="board-delete-warning" id="board-delete-confirm">'+items+'<p>This permanently removes '+(single?'the board':'these boards')+', including posts, comments, votes and canvas content. Joining codes and access will stop working. Archive instead if you want to keep the content.</p>'+(online?'<small>Uploaded files become inaccessible through the board; stored file objects may remain in private storage.</small>':'')+'</div><label class="check"><input type="checkbox" name="delete-confirm" required> I understand this cannot be undone.</label>'+button('Cancel','close','type="button"'),single?'Delete board permanently':'Delete '+boards.length+' boards permanently',async f=>{
 if(!f.has('delete-confirm'))throw Error('Confirm permanent deletion first.');
 if(boards.some(b=>!rows('boards').some(x=>x.id===b.id&&host(x))))throw Error('One or more boards are no longer available or you no longer have permission.');
 const submit=$('#form').querySelector('button[type="submit"]');submit.disabled=true;
 const failed=[];let removed=0;
 try{for(const b of boards){try{await deleteOneBoard(b.id);removed++}catch(err){failed.push({title:b.title,message:err.message})}}
 if(!removed&&failed.length)throw Error(failed[0].message);
 if(!failed.length)resetBoardSelection();
 toast(failed.length?removed+' deleted; '+failed.length+' failed: '+failed[0].title+' — '+failed[0].message:single?'Board deleted':removed+' boards deleted');
 }finally{submit.disabled=false}
 });
}
const fieldRow=(label='')=>'<div class="field-editor-row"><input name="field-label" aria-label="Custom field label" placeholder="Field name" value="'+e(label)+'"><button type="button" class="small" data-remove-field aria-label="Remove field '+e(label||'new')+'">Remove</button></div>';
function editBoard(b){let isNew=!b; b=b||board();if(isNew){b={...b,...workspaceScope()};b.color=boardColors[appearance.scheme];}dialog(isNew?'Create a board':'Board settings',(isNew&&!online?'<div class="local-board-notice"><strong>Local board · this browser only</strong><p>Sign in to share across devices. After signing in, choose Upload local boards to copy this board to your cloud workspace.</p></div>':'')+inp('title','Board title',b.title)+area('description','Description',b.description)+layoutGallery(b.layout)+inp('color','Background',b.color,'color')+inp('gradient','Gradient end colour (hex, optional)',b.presentation?.gradient||'')+inp('cover','Cover image HTTPS URL (optional)',b.presentation?.cover||'','url')+pick('visibility','Cloud access',['private','read','write'],b.visibility)+check('comments','Allow comments',b.comments)+check('reactions','Allow reactions',b.reactions)+check('moderation','Require approval for guest posts',b.moderation)+check('frozen','Freeze board',b.frozen)+check('blind','Blind submissions (reveal after submitting)',b.blind)+check('submissions_only','Submission-only form',b.submissions_only)+check('ai_enabled','Allow administrator AI tools on this board (BYOK)',b.ai_enabled)+inp('deadline','Submission deadline',localDate(b.deadline),'datetime-local')+'<fieldset class="field-editor"><legend>Custom fields</legend><div id="field-rows">'+fieldLabels(b).map(fieldRow).join('')+'</div><button type="button" id="add-field">+ Add field</button><small class="muted">Remove a field and save to hide it. Existing responses are retained.</small></fieldset>' +(!isNew?button('Manage sections','sections-manage','type="button"')+(host(b)?button('Delete board','board-delete','type="button" data-id="'+e(b.id)+'"','danger-button'):''):''),'Save board',async f=>{const obj={...b,title:f.get('title').trim()||'Untitled board',description:f.get('description'),layout:f.get('layout'),color:f.get('color'),presentation:{...(b.presentation||{}),gradient:validColor(f.get('gradient')),cover:safeUrl(f.get('cover'))},visibility:f.get('visibility'),comments:f.has('comments'),reactions:f.has('reactions'),moderation:f.has('moderation'),frozen:f.has('frozen'),blind:f.has('blind'),submissions_only:f.has('submissions_only'),ai_enabled:f.has('ai_enabled'),deadline:f.get('deadline')?new Date(f.get('deadline')).toISOString():null,fields:[...new Set(f.getAll('field-label').map(v=>v.trim()).filter(Boolean))].map(label=>({label}))};await mutate('boards',isNew?'POST':'PATCH',obj);active=obj.id;query='';if(!online&&obj.visibility!=='private')toast('Access settings only apply in cloud mode')});bindLayoutGallery();$('#add-field').onclick=()=>{$('#field-rows').insertAdjacentHTML('beforeend',fieldRow());$('#field-rows').lastElementChild.querySelector('input').focus()};$('#field-rows').onclick=ev=>{if(ev.target.closest('[data-remove-field]'))ev.target.closest('.field-editor-row').remove()}}
const lines=v=>String(v||'').split(/\n/).map(x=>x.trim()).filter(Boolean);
const localDate=v=>v?new Date(Date.parse(v)-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const richFormats=[
 ['bold','Bold','bold'],['italic','Italic','italic'],['underline','Underline','underline'],['strikeThrough','Strike','strike'],
 ['insertUnorderedList','Bullets','list-bullets'],['insertOrderedList','Numbers','list-numbers'],['formatBlock','Heading','heading'],['createLink','Link','link']
];
const richToggleCommands=new Set(['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList']);
const alignCommands={left:'justifyLeft',center:'justifyCenter',right:'justifyRight',justify:'justifyFull'};
function richEditor(p){
 const format=([cmd,label,glyph])=>button(icon(glyph),'format','type="button" data-command="'+cmd+'" aria-label="'+label+'" title="'+label+'" '+(richToggleCommands.has(cmd)?'aria-pressed="false"':''),'rich-tool');
 const group=items=>'<div class="rich-toolbar-group">'+items.map(format).join('')+'</div>';
 const block=(label,act,glyph)=>button(glyph,act,'type="button" aria-label="'+label+'" title="'+label+'"','rich-tool');
 const menu=(kind,label,placeholder,opts)=>'<select class="rich-select rich-'+kind+'" data-rich-format="'+kind+'" aria-label="'+label+'" title="'+label+'"><option value="">'+placeholder+'</option>'+opts.map(([v,t])=>'<option value="'+e(v)+'">'+e(t)+'</option>').join('')+'</select>';
 const fontControls='<div class="rich-toolbar-group">'+menu('fontName','Font type','Font',richFonts.map(f=>[f,f]))+menu('fontSize','Font size','Size',richSizes.map((v,i)=>[String(i+1),v]))+'</div>';
 const colourControls='<div class="rich-toolbar-group">'+block('Text colour','rich-colour','<span class="rich-colour-mark" aria-hidden="true">A</span>')+block('Text highlighting','rich-highlight','<span class="rich-highlight-mark" aria-hidden="true">'+icon('pen')+'</span>')+'</div>';
 const alignment='<div class="rich-toolbar-group">'+menu('alignment','Text alignment','Align',[['left','Left'],['center','Centre'],['right','Right'],['justify','Justify']])+'</div>';
 return '<div class="rich-field"><label id="rich-label">Your ideas</label><div class="rich-editor-shell"><div class="rich-toolbar" role="group" aria-label="Text formatting">'+fontControls+group(richFormats.slice(0,4))+colourControls+alignment+group(richFormats.slice(4,7))+group(richFormats.slice(7))+'<div class="rich-toolbar-group">'+block('Save block','save-block',icon('bookmark'))+block('Use block','use-block',icon('layers'))+'</div></div><div id="rich-panel" class="rich-panel" hidden></div><div id="rich-editor" contenteditable="true" role="textbox" aria-labelledby="rich-label" aria-multiline="true">'+(p.body_html?sanitizeHTML(p.body_html):rich(p.body))+'</div></div></div><input type="hidden" name="body" value="'+e(p.body)+'"><input type="hidden" name="body_html" value="'+e(p.body_html||'')+'">';
}
function syncRich(){const node=$('#rich-editor');if(!node)return;const html=sanitizeHTML(node.innerHTML);$('#form [name=body_html]').value=html;$('#form [name=body]').value=node.innerText||plainHTML(html)}
function rememberRichSelection(){
 const node=$('#rich-editor'),selection=document.getSelection?.();if(!modal.open||!node||!selection?.rangeCount)return;
 const range=selection.getRangeAt(0);if(!node.contains(range.commonAncestorContainer))return;
 node.richRange=range.cloneRange();
 for(const ctl of document.querySelectorAll('.rich-toolbar [aria-pressed]')){
  try{ctl.setAttribute('aria-pressed',String(document.queryCommandState(ctl.dataset.command)))}catch{}
 }
}
function restoreRichSelection(){
 const node=$('#rich-editor');if(!node)return null;
 const range=node.richRange;node.focus();const selection=document.getSelection();
 if(range&&node.contains(range.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(range)}
 else if(!selection.rangeCount||!node.contains(selection.getRangeAt(0).commonAncestorContainer)){const end=document.createRange();end.selectNodeContents(node);end.collapse(false);selection.removeAllRanges();selection.addRange(end)}
 return node;
}
function richChanged(node){syncRich();node.dispatchEvent(new Event('input',{bubbles:true}));rememberRichSelection()}
function formatRich(cmd,value=null){
 const node=$('#rich-editor');if(!node)return;
 rememberRichSelection();
 if(cmd==='createLink'){const r=node.richRange, target=r?.startContainer;const a=(target?.nodeType===1?target:target?.parentElement)?.closest('a[href]');openRichPanel(a&&node.contains(a)?'edit-link':'link',a);return}
 if(cmd==='formatBlock')value='h2';
 const valid=richFormats.some(([key])=>key===cmd)||cmd==='fontName'&&richFonts.includes(value)||cmd==='fontSize'&&/^[1-7]$/.test(value)||['foreColor','hiliteColor'].includes(cmd)&&(validColor(value)||value==='transparent')||Object.values(alignCommands).includes(cmd);
 if(!valid)return;
 restoreRichSelection();
 // Legacy font elements are converted to safe span styles on save.
 if(cmd==='hiliteColor'){document.execCommand('styleWithCSS',false,true);document.execCommand('hiliteColor',false,value);document.execCommand('styleWithCSS',false,false)}
 else document.execCommand(cmd,false,value);
 richChanged(node);
}
const blockKey=()=> 'ib-blocks:'+uid()+':'+(workspace||'personal');
function readRichBlocks(){try{const list=JSON.parse(localStorage.getItem(blockKey())||'[]');return Array.isArray(list)?list.filter(x=>typeof x?.name==='string'&&typeof x.html==='string').slice(-20):[]}catch{return []}}
function openRichPanel(kind,link=null){
 const node=$('#rich-editor'),panel=$('#rich-panel');if(!node||!panel)return;rememberRichSelection();panel.dataset.kind=kind;node.richLink=kind==='edit-link'?link:null;
 const apply=(label)=>button(label,'rich-apply','type="button"','primary small');
 const cancel=button('Cancel','rich-cancel','type="button"','small');
 let body='';
 if(kind==='link'||kind==='edit-link'){const selected=link?.textContent||node.richRange?.toString()||'';body='<label>Link URL<input id="rich-link-url" type="url" value="'+e(link?.getAttribute('href')||'')+'" placeholder="https://example.com"></label><label>Link text<input id="rich-link-text" value="'+e(selected)+'" placeholder="Optional display text"></label><div class="actions">'+apply(kind==='edit-link'?'Save link':'Insert link')+cancel+'</div>'}
 if(kind==='colour'||kind==='highlight')body='<div class="rich-colour-row"><label>'+(kind==='colour'?'Text colour':'Highlight colour')+'<input id="rich-colour-picker" type="color" value="'+(kind==='colour'?'#24446a':'#fff59d')+'"></label>'+apply('Apply')+(kind==='highlight'?button('Remove highlight','rich-unhighlight','type="button"','small'):'')+cancel+'</div>';
 if(kind==='save'){syncRich();body='<label>Block name<input id="rich-block-name" maxlength="80" placeholder="Name this content block"></label><small class="muted">Save the editor’s content on this device for reuse.</small><div class="actions">'+apply('Save block')+cancel+'</div>'}
 if(kind==='use'){const blocks=readRichBlocks();body=blocks.length?'<label>Saved content block<select id="rich-block-pick">'+blocks.map((x,i)=>'<option value="'+i+'">'+e(x.name)+'</option>').join('')+'</select></label><div class="actions">'+apply('Insert block')+cancel+'</div>':'<p>No saved blocks yet. Write some content and select Save block to create one.</p><div class="actions">'+cancel+'</div>'}
 panel.innerHTML=body+'<small class="rich-panel-error" role="status" hidden></small>';panel.hidden=false;panel.querySelector('input,select,button')?.focus();
}
function closeRichPanel(restore=true){const panel=$('#rich-panel');if(!panel)return;panel.hidden=true;panel.innerHTML='';delete panel.dataset.kind;if($('#rich-editor'))$('#rich-editor').richLink=null;if(restore)restoreRichSelection()}
function applyRichPanel(){
 const panel=$('#rich-panel'),node=$('#rich-editor');if(!panel||!node)return;const kind=panel.dataset.kind,error=panel.querySelector('.rich-panel-error');
 try{
  if(kind==='edit-link'){
   const a=node.richLink,href=safeUrl($('#rich-link-url').value.trim());if(!href)throw Error('Enter a valid HTTP or HTTPS URL.');
   if(!a||!node.contains(a))throw Error('This link is no longer available.');
   const label=$('#rich-link-text').value.trim()||href;
   a.setAttribute('href',href);a.setAttribute('target','_blank');a.setAttribute('rel','noopener noreferrer');
   if(label!==a.textContent)a.textContent=label;
   closeRichPanel(false);node.focus();const r=document.createRange();r.selectNodeContents(a);r.collapse(false);const sel=document.getSelection();sel.removeAllRanges();sel.addRange(r);richChanged(node);
  }else if(kind==='link'){
   const href=safeUrl($('#rich-link-url').value.trim());if(!href)throw Error('Enter a valid HTTP or HTTPS URL.');
   const original=node.richRange?.toString()||'',label=$('#rich-link-text').value.trim()||original||href;
   closeRichPanel();
   if(original&&label===original)document.execCommand('createLink',false,href);
   else document.execCommand('insertHTML',false,'<a href="'+e(href)+'" target="_blank" rel="noopener noreferrer">'+e(label)+'</a>');
   richChanged(node);
  }else if(kind==='colour'||kind==='highlight'){
   const value=$('#rich-colour-picker').value;closeRichPanel();formatRich(kind==='colour'?'foreColor':'hiliteColor',value);
  }else if(kind==='save'){
   const name=$('#rich-block-name').value.trim();if(!name)throw Error('Enter a block name.');
   syncRich();const html=$('#form [name=body_html]').value;if(!plainHTML(html).trim())throw Error('Write some content before saving a block.');
   const blocks=readRichBlocks();blocks.push({name:name.slice(0,80),html});localStorage.setItem(blockKey(),JSON.stringify(blocks.slice(-20)));closeRichPanel();toast('Block saved on this device');
  }else if(kind==='use'){
   const block=readRichBlocks()[Number($('#rich-block-pick')?.value)];if(!block)throw Error('No saved block selected.');
   closeRichPanel();document.execCommand('insertHTML',false,sanitizeHTML(block.html));richChanged(node);toast('Block inserted');
  }
 }catch(err){if(error?.isConnected){error.hidden=false;error.textContent=err.message}else toast(err.message)}
}
// Link peek: no remote requests until the viewer explicitly chooses to load the page.
function hideLinkPeek(){clearTimeout(peekTimer);linkPeek?.remove();linkPeek=null;peekAnchor=null;peekPinned=false}
function richAnchor(target){return target?.closest?.('#rich-editor a[href], .rich-body a[href]')}
function placeLinkPeek(){
 if(!linkPeek||!peekAnchor?.isConnected){hideLinkPeek();return}
 const r=peekAnchor.getBoundingClientRect(),v=visualViewport||{offsetLeft:0,offsetTop:0,width:innerWidth,height:innerHeight};
 const left=v.offsetLeft,top=v.offsetTop,right=left+v.width,bottom=top+v.height;
 if(r.bottom<top||r.top>bottom||r.right<left||r.left>right){hideLinkPeek();return}
 const width=Math.max(1,Math.min(320,v.width-24));linkPeek.style.width=width+'px';linkPeek.style.maxHeight='none';const height=linkPeek.offsetHeight;
 let x=r.right+8,y=r.top;
 if(x+width>right-12)x=r.left-width-8;
 if(x<left+12){x=Math.max(left+12,Math.min(r.left,right-width-12));y=r.bottom+8;if(y+height>bottom-12&&r.top-height-8>=top+12)y=r.top-height-8}
 y=Math.max(top+12,Math.min(y,bottom-height-12));
 Object.assign(linkPeek.style,{left:x+'px',top:y+'px',width:width+'px',maxHeight:Math.max(32,bottom-y-12)+'px'});
}
function unlinkRichAnchor(a){
 const node=$('#rich-editor');if(!node?.contains(a))return;
 const r=document.createRange();r.selectNodeContents(a);const sel=document.getSelection();node.focus();sel.removeAllRanges();sel.addRange(r);
 document.execCommand('unlink',false,null);
 if(node.contains(a))a.replaceWith(...a.childNodes);
 richChanged(node);
}
function showLinkPeek(a,pinned=false){
 const href=safeUrl(a?.getAttribute('href')||'');if(!href)return;
 if(peekAnchor===a&&linkPeek){peekPinned=peekPinned||pinned;clearTimeout(peekTimer);return}
 hideLinkPeek();peekAnchor=a;peekPinned=pinned;const editable=!!a.closest('#rich-editor');
 const url=new URL(href),p=document.createElement('div');linkPeek=p;p.className='link-peek';p.setAttribute('role','group');p.setAttribute('aria-label','Link preview');
 p.innerHTML='<div class="link-peek-head"><strong>'+e(url.hostname)+'</strong><button type="button" aria-label="Close link preview" title="Close link preview">'+icon('close')+'</button></div><div class="link-peek-title">'+e(a.textContent.trim()||url.hostname)+'</div><div class="link-peek-url">'+e(href)+'</div><div class="link-peek-actions"><a class="link-peek-open" href="'+e(href)+'" target="_blank" rel="noopener noreferrer">Open link ↗</a><button type="button" data-peek="preview">Preview page</button>'+(editable?'<button type="button" data-peek="edit">Edit link</button><button type="button" data-peek="remove">Remove link</button>':'')+'</div>';
 (editable&&modal.open?modal:document.body).append(p);
 if(typeof p.showPopover==='function'){p.setAttribute('popover','manual');try{p.showPopover()}catch{p.removeAttribute('popover')}}
 p.querySelector('[aria-label="Close link preview"]').onclick=hideLinkPeek;
 p.querySelector('[data-peek="preview"]').onclick=ev=>{ev.currentTarget.disabled=true;const frame=document.createElement('iframe');frame.src=href;frame.title='External page preview';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';p.append(frame);const note=document.createElement('small');note.textContent='Some websites block embedded previews. Use Open link if needed.';p.append(note);placeLinkPeek()};
 if(editable){
  p.querySelector('[data-peek="edit"]').onclick=()=>{hideLinkPeek();openRichPanel('edit-link',a)};
  p.querySelector('[data-peek="remove"]').onclick=()=>{hideLinkPeek();unlinkRichAnchor(a)};
 }
 p.addEventListener('pointerenter',()=>clearTimeout(peekTimer));p.addEventListener('pointerleave',()=>{if(!peekPinned)peekTimer=setTimeout(hideLinkPeek,240)});
 placeLinkPeek();
}
document.addEventListener('pointerover',ev=>{const a=richAnchor(ev.target);if(!a||a.contains(ev.relatedTarget))return;if(peekPinned)return;clearTimeout(peekTimer);peekTimer=setTimeout(()=>showLinkPeek(a),180)});
document.addEventListener('pointerout',ev=>{const a=richAnchor(ev.target);if(!a||a.contains(ev.relatedTarget)||linkPeek?.contains(ev.relatedTarget)||peekPinned)return;clearTimeout(peekTimer);peekTimer=setTimeout(hideLinkPeek,240)});
document.addEventListener('focusin',ev=>{const a=richAnchor(ev.target);if(a&&!a.closest('#rich-editor'))showLinkPeek(a)});
document.addEventListener('click',ev=>{const a=richAnchor(ev.target);if(a?.closest('#rich-editor')){ev.preventDefault();rememberRichSelection();showLinkPeek(a,true)}else if(!linkPeek?.contains(ev.target)&&!a)hideLinkPeek()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&linkPeek){ev.preventDefault();hideLinkPeek()}});
document.addEventListener('scroll',ev=>{if(linkPeek&&(!ev.target?.nodeType||!linkPeek.contains(ev.target)))placeLinkPeek()},true);
globalThis.addEventListener?.('resize',()=>{if(linkPeek)placeLinkPeek()});
modal.addEventListener?.('close',hideLinkPeek);
function drawingEditor(p){return '<details class="drawing-tools"><summary>Draw, crop or annotate an image</summary><p>Choose an image, set crop bounds in percent, then draw on the canvas.</p><input id="draw-image" type="file" accept="image/*" aria-label="Image to crop"><div class="crop-inputs">'+[['x',0],['y',0],['w',100],['h',100]].map(([n,v])=>'<label>'+n.toUpperCase()+' (%)<input type="number" min="0" max="100" id="crop-'+n+'" value="'+v+'"></label>').join('')+'</div><button type="button" id="crop-apply">Apply crop</button><canvas id="draw-canvas" width="640" height="360" aria-label="Drawing canvas"></canvas><div class="actions"><label>Pen colour<input id="draw-color" type="color" value="#24446a"></label><button type="button" id="draw-clear">Clear</button><button type="button" id="draw-save">Save drawing</button></div><input id="post-drawing-data" type="hidden" value="'+e(p.presentation?.drawing||'')+'"><small id="drawing-status" role="status">'+(p.presentation?.drawing?'Drawing saved':'')+'</small></details>'}
function bindEditor(){const node=$('#rich-editor');if(!node)return;node.addEventListener('input',syncRich);$('.rich-toolbar').addEventListener('mousedown',ev=>{rememberRichSelection();if(ev.target.closest('[data-command]'))ev.preventDefault()});$('.rich-toolbar').addEventListener('change',ev=>{const command=ev.target.dataset.richFormat,value=ev.target.value;if(!command||!value)return;formatRich(command==='alignment'?alignCommands[value]:command,command==='alignment'?null:value);ev.target.value=''});node.addEventListener('paste',ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData.getData('text/plain'));syncRich()});syncRich();
 const canvas=$('#draw-canvas'),ctx=canvas.getContext('2d');let image=null,down=false;const clear=()=>{ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height)};clear();
 const data=$('#post-drawing-data');if(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.value)){const im=new Image();im.onload=()=>ctx.drawImage(im,0,0,640,360);im.src=data.value}
 $('#draw-image').onchange=()=>{let f=$('#draw-image').files[0];if(!f||f.size>20*1024*1024){toast('Choose an image under 20 MB');return}const url=URL.createObjectURL(f),im=new Image();im.onload=()=>{image=im;URL.revokeObjectURL(url);$('#crop-apply').click()};im.onerror=()=>{URL.revokeObjectURL(url);toast('Cannot open image')};im.src=url};
 $('#crop-apply').onclick=()=>{if(!image)return;const number=k=>Math.max(0,Math.min(100,Number($('#crop-'+k).value)||0)),x=number('x'),y=number('y'),w=Math.min(100-x,number('w')),h=Math.min(100-y,number('h'));if(!w||!h){toast('Crop must have positive width and height');return}clear();let iw=image.naturalWidth*w/100,ih=image.naturalHeight*h/100,ratio=Math.min(640/iw,360/ih);ctx.drawImage(image,image.naturalWidth*x/100,image.naturalHeight*y/100,iw,ih,(640-iw*ratio)/2,(360-ih*ratio)/2,iw*ratio,ih*ratio)};
 const pos=ev=>{const r=canvas.getBoundingClientRect();return [(ev.clientX-r.left)*640/r.width,(ev.clientY-r.top)*360/r.height]};canvas.onpointerdown=ev=>{canvas.setPointerCapture(ev.pointerId);down=true;ctx.beginPath();ctx.moveTo(...pos(ev))};canvas.onpointermove=ev=>{if(!down)return;ctx.strokeStyle=$('#draw-color').value;ctx.lineWidth=4;ctx.lineCap='round';ctx.lineTo(...pos(ev));ctx.stroke()};canvas.onpointerup=canvas.onpointercancel=()=>down=false;
 $('#draw-clear').onclick=()=>{clear();data.value='';$('#drawing-status').textContent='Drawing cleared'};$('#draw-save').onclick=()=>{let png=canvas.toDataURL('image/png');if(png.length>=300000){toast('Drawing too detailed for inline storage; use an uploaded image instead.');return}data.value=png;$('#drawing-status').textContent='Drawing saved'};
}
function columnSettings(b,name){const pref=columnPref(b,name);dialog('Column settings',inp('name','Column name',name)+inp('width','Width (220–600 px)',pref.width||300,'number')+pick('move','Position',['Keep position','Move left','Move right'],'Keep position'),'Save',async f=>{let next=f.get('name').trim();if(!next||next.length>300||next!==name&&b.sections.includes(next))throw Error('Choose a unique column name');if(next!==name){if(online){await db.request('rpc/rename_board_section','POST','',{bid:b.id,old_name:name,new_name:next});data=await db.load()}else{for(const t of ['posts','visual_objects'])for(const row of rows(t))if(row.board_id===b.id&&row.section===name)row.section=next;b.sections=b.sections.map(n=>n===name?next:n);save()}}const live=current(),names=[...live.sections],i=names.indexOf(next),j=i+(f.get('move')==='Move left'?-1:f.get('move')==='Move right'?1:0);if(i>=0&&j>=0&&j<names.length&&i!==j){[names[i],names[j]]=[names[j],names[i]];await mutate('boards','PATCH',{id:b.id,sections:names})}localStorage.setItem('ib-column:'+uid()+':'+b.id+':'+next,JSON.stringify({...pref,width:Math.min(600,Math.max(220,Number(f.get('width'))||300))}));})}
async function undoBoard(b,redo){const from=redo?boardRedo:boardUndo,to=redo?boardUndo:boardRedo,idx=from.findLastIndex(x=>x.board===b.id&&x.account===uid());if(idx<0)return;const op=from[idx];if(online)data=await db.load();const row=rows(op.table).find(r=>r.id===op.id),expected=redo?op.before:op.after;const normalize=v=>JSON.stringify(v??null);if(!row||Object.entries(expected).some(([k,v])=>normalize(row[k]??(k==='archived'?false:k==='presentation'?{}:null))!==normalize(v)))throw Error('Content changed since that action; undo would overwrite a newer edit.');replaying=true;try{await mutate(op.table,'PATCH',{id:op.id,...(redo?op.after:op.before)});from.splice(idx,1);to.push(op)}finally{replaying=false;render()}}
function bulkDialog(b){const list=data.posts.filter(p=>selected.has(p.id)&&p.board_id===b.id&&writer(b)&&(owner(b)||mine(p)));if(!list.length){selected.clear();render();return}dialog('Selected posts ('+list.length+')',pick('operation','Action',['Move','Colour','Archive','Restore','Delete'],'Move')+sectionPicker(b,'')+inp('color','Colour','#ffffff','color')+'<small>Changes apply only to posts you can edit. Deletion is permanent.</small>','Apply',async f=>{const op=f.get('operation');if(op==='Delete'&&!confirm('Permanently delete '+list.length+' posts?'))return;let done=0;try{for(const p of list){await mutate('posts',op==='Delete'?'DELETE':'PATCH',op==='Delete'?{id:p.id}:{id:p.id,...(op==='Move'?{section:f.get('section')}:op==='Colour'?{color:f.get('color')}:{archived:op==='Archive'})});selected.delete(p.id);done++}}finally{toast(done+' of '+list.length+' posts updated')}})}
function importDialog(b){dialog('Import posts','<p>CSV or XLSX, first sheet. Use Title, Body, Author, Section, Link and Tags columns. Unknown sections become unsectioned. Maximum 250 posts.</p><label>Spreadsheet<input type="file" name="sheet" accept=".csv,.xlsx" required></label>','Preview',async f=>{const file=f.get('sheet');if(!file?.size||file.size>8_000_000)throw Error('Choose a spreadsheet under 8 MB');const matrix=/\.xlsx$/i.test(file.name)?await parseXlsx(new Uint8Array(await file.arrayBuffer()),32):parseCsv(await file.text()),list=importRows(matrix,contentSections(b));if(!list.length)throw Error('No posts found');setTimeout(()=>dialog('Import '+list.length+' posts',list.slice(0,10).map(p=>'<p><strong>'+e(p.title||'Untitled')+'</strong> '+e(p.body.slice(0,120))+'</p>').join('')+'<small>Only the first 10 rows are previewed.</small>','Import',async()=>{let done=0;try{for(const item of list){await mutate('posts','POST',{...post(b.id,item.section,item.title,item.body),...item,author:item.author||nextDisplayName(),position:Date.now()/1000+done/1000,status:b.moderation&&!owner(b)?'pending':'approved'});done++}}finally{toast(done+' of '+list.length+' posts imported')}}),0)})}
function editPost(b,p,section,preset={}){resetRecording();let isNew=!p,key='ib-draft:'+uid()+':'+b.id;const fromQuick=isNew&&Object.hasOwn(preset,'author'),draft=isNew&&!fromQuick?JSON.parse(localStorage.getItem(key)||'null'):null;p=p||{...post(b.id,section??sections(b)[0]??''),...draft,...preset,author:preset.author||draft?.author||nextDisplayName()};if(section!==undefined&&isNew)p.section=section;if(!contentSections(b).includes(p.section))p.section=contentSections(b)[0]??'';const fields=fieldLabels(b);
dialog(isNew?'New submission':'Edit post',inp('title','Title',p.title)+richEditor(p)+'<div class="display-name-row">'+inp('author','Display name',p.author)+(isNew?button('↻','random-name','type="button" aria-label="Generate another display name" title="Generate another display name"','name-regenerate'):'')+'</div>'+sectionPicker(b,p.section)+inp('url','Attachment URL (https)',p.url,'url')+inp('location','Location (optional)',p.location)+(b.layout==='Map'||p.lat!=null||p.lng!=null?'<div class="geo-fields"><label>Latitude<input type="number" name="lat" step="any" min="-85.05113" max="85.05113" value="'+e(p.lat??'')+'"></label><label>Longitude<input type="number" name="lng" step="any" min="-180" max="180" value="'+e(p.lng??'')+'"></label></div>':'')+inp('color','Card colour',p.color,'color')+pick('card-size','Card size',['standard','compact','wide'],p.presentation?.size||'standard')+pick('card-border','Border',['plain','outline','dashed','accent'],p.presentation?.border||'plain')+inp('tags','Tags (comma separated)',(p.presentation?.tags||[]).join(', '))+area('equation','Equation (LaTeX, optional)',p.presentation?.equation||'')+pick('language','Code language',['JavaScript','Python','SQL','HTML','Text'],p.presentation?.language||'Text')+area('code','Code snippet (optional)',p.presentation?.code||'')+drawingEditor(p)+fields.map((label,i)=>inp('field'+i,e(label),(p.answers||{})[label]||'')).join('')+area('poll','Poll choices (one per line; optional)',(p.poll||[]).join('\n'))+pick('poll_mode','Poll voting mode',['legacy','anonymous','multiple'],p.presentation?.poll_mode||'legacy')+inp('publish','Schedule publication',localDate(p.publish_at),'datetime-local')+(online&&!offlineActive?'<label>File or media (20 MB maximum)<input type="file" name="file" multiple><small>Up to 10 attachments, 20 MB each.</small></label><label>Camera<input name="camera" type="file" accept="image/*" capture="environment"></label><label>Voice recording<input name="voice" type="file" accept="audio/*" capture></label><div class="formatbar">'+button('Record voice','record','type="button"')+(canAI(b)?button('Transcribe audio (BYOK)','transcribe-audio','type="button"'):'')+'<span id="record-state" role="status"></span></div>':'')+(attachments(p).length?'<fieldset><legend>Existing attachments</legend>'+attachments(p).map((a,i)=>check('keep-'+i,e(a.media_name||'Attachment'),true)).join('')+'</fieldset>':'')+(isNew?'<small class="muted">Draft auto-saves on this device.</small>':''),'Publish',async f=>{let obj={...p,title:f.get('title'),body:f.get('body'),body_html:sanitizeHTML(f.get('body_html')),presentation:{...(p.presentation||{}),size:f.get('card-size'),border:f.get('card-border'),tags:tags(f.get('tags')),equation:f.get('equation').slice(0,800),language:f.get('language'),code:f.get('code').slice(0,20000),drawing:$('#post-drawing-data').value,...(f.get('poll_mode')!=='legacy'||p.presentation?.poll_mode?{poll_mode:f.get('poll_mode')}:{})},author:f.get('author')||'Anonymous',section:f.get('section'),url:safeUrl(f.get('url')),location:f.get('location'),...(f.has('lat')?coordinates(f.get('lat'),f.get('lng')):{}),color:f.get('color'),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null};if(isNew){obj.status=b.moderation&&!owner(b)?'pending':'approved';obj.position=Date.now()/1000;obj.x=20+(data.posts.filter(x=>x.board_id===b.id).length%3)*270;obj.y=20+Math.floor(data.posts.filter(x=>x.board_id===b.id).length/3)*250}if(recorder?.state==='recording')throw Error('Stop recording before publishing');const files=[...f.getAll('file'),f.get('camera'),f.get('voice'),recorded].filter(x=>x?.size);obj.attachments=attachments(p).filter((a,i)=>f.has('keep-'+i));if(obj.attachments.length+files.length>10)throw Error('Maximum 10 attachments');if(online)for(const file of files)obj.attachments.push(await db.upload(b.id,file));Object.assign(obj,obj.attachments.find(a=>String(a.media_path||'').split('/')[1]===(isNew?uid():p.user_id))||{media_path:'',media_name:'',media_type:''});await mutate('posts',isNew?'POST':'PATCH',isNew?obj:{id:p.id,...Object.fromEntries(Object.entries(obj).filter(([k,v])=>k!=='id'&&JSON.stringify(v)!==JSON.stringify(p[k])))});if(isNew)localStorage.removeItem(key);if(fromQuick)clearQuickPost();resetRecording()});bindEditor();if(isNew)$('#form').oninput=()=>{const f=new FormData($('#form'));localStorage.setItem(key,JSON.stringify({...Object.fromEntries(['title','body','body_html','author','section','url','location','color','lat','lng'].filter(n=>f.has(n)).map(n=>[n,f.get(n)])),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null}))}}
function canMoveGrid(b,p){return b?.layout==='Grid'&&slide<0&&p?.board_id===b.id&&writer(b)&&(owner(b)||mine(p))&&(!b.moderation||owner(b)||p.status==='pending')}
function gridTarget(grid,ev){const card=ev.target?.closest?.('.post')||document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.post');if(!card||!grid.contains(card))return null;const rect=card.getBoundingClientRect(),multi=getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length>1;return {card,after:multi?ev.clientX>rect.left+rect.width/2:ev.clientY>rect.top+rect.height/2}}
function clearGridDrop(){document.querySelectorAll('.grid .post.drop-before,.grid .post.drop-after,.grid .post.dragging').forEach(el=>el.classList.remove('drop-before','drop-after','dragging'))}
async function moveGridPost(b,pid,targetId,after){
 const p=rows('posts').find(x=>x.id===pid),t=rows('posts').find(x=>x.id===targetId);
 if(!canMoveGrid(b,p)||!t||t.board_id!==b.id||p.id===t.id)return;
 if(Boolean(p.pinned)!==Boolean(t.pinned)){toast('Pinned posts stay above unpinned posts');return}
 const position=gridDropRank(postsFor(b),pid,targetId,after);if(position==null)return;
 await mutate('posts','PATCH',{id:pid,position});
}
function bindGrid(b){
 const grid=$('.boardcontent > .grid > .cards');if(!grid||!writer(b))return;
 let dragging=null;grid.querySelectorAll('.post[draggable=true]').forEach(card=>{
 card.ondragstart=ev=>{const p=rows('posts').find(x=>x.id===card.dataset.post);if(!canMoveGrid(b,p)||ev.target.closest('a,button,input,textarea,select,video')){ev.preventDefault();return}dragging=card.dataset.post;ev.dataTransfer.setData('text/plain',dragging);ev.dataTransfer.effectAllowed='move';card.classList.add('dragging')};
 card.ondragend=()=>{dragging=null;clearGridDrop()};
 });
 grid.ondragover=ev=>{if(!dragging)return;ev.preventDefault();ev.dataTransfer.dropEffect='move';grid.querySelectorAll('.drop-before,.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));const hit=gridTarget(grid,ev);if(hit&&hit.card.dataset.post!==dragging)hit.card.classList.add(hit.after?'drop-after':'drop-before')};
 grid.ondrop=ev=>{if(!dragging)return;ev.preventDefault();const pid=dragging,hit=gridTarget(grid,ev);dragging=null;clearGridDrop();if(hit)moveGridPost(b,pid,hit.card.dataset.post,hit.after).catch(err=>toast(err.message))};
}
function bindColumns(b){if(!writer(b))return;document.querySelectorAll('.column .post').forEach(el=>{el.ondragstart=ev=>ev.dataTransfer.setData('text/plain',el.dataset.post)});document.querySelectorAll('.column').forEach(el=>{el.ondragover=ev=>ev.preventDefault();el.ondrop=ev=>{ev.preventDefault();const p=data.posts.find(x=>x.id===ev.dataTransfer.getData('text/plain'));if(!p||p.board_id!==b.id||!(owner(b)||mine(p))||!contentSections(b).includes(el.dataset.section))return;const before=ev.target.closest('.post'),target=before&&data.posts.find(x=>x.id===before.dataset.post);mutate('posts','PATCH',{id:p.id,section:el.dataset.section,position:target?(target.position||0)-0.001:Date.now()/1000}).catch(err=>toast(err.message))}})}
function bindDrag(b){if(!writer(b))return;document.querySelectorAll('.freeform .post').forEach(el=>{let p=data.posts.find(x=>x.id===el.dataset.post);if(!owner(b)&&!mine(p))return;el.onpointerdown=ev=>{if(ev.target.closest('button,a,input'))return;let x=ev.clientX,y=ev.clientY,ox=p.x,oy=p.y;el.setPointerCapture(ev.pointerId);el.onpointermove=mv=>{el.style.left=Math.max(0,ox+mv.clientX-x)+'px';el.style.top=Math.max(0,oy+mv.clientY-y)+'px'};el.onpointerup=()=>{el.onpointermove=null;el.onpointerup=null;mutate('posts','PATCH',{id:p.id,x:parseInt(el.style.left),y:parseInt(el.style.top)}).catch(err=>toast(err.message))}}})}
function download(name,content,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function joinDialog(code=''){dialog('Join a board',inp('code','Joining code',code)+(!online?check('guest','Continue as guest',true):''),'Join',async f=>{const code=f.get('code').trim().toUpperCase();if(!/^([A-Z0-9]{8}|[A-F0-9]{32})$/.test(code))throw Error('Enter the 8-character joining code (or a legacy 32-character code)');if(!online){if(!db.cloud)throw Error('Cloud setup required');if(!f.has('guest'))throw Error('Sign in first or choose guest');await db.guest();try{const result=await db.join(code),bid=typeof result==='string'?result:result?.board_id||result?.[0]?.board_id||result?.[0];data=await db.loadBoard(bid,{boards:[],posts:[],comments:[],reactions:[],visual_objects:[]});if(!data.boards.some(b=>b.id===bid))throw Error('Board unavailable');online=true;active=bid;workspace=current()?.organisation_id||null;query='';connect();history.replaceState(null,'',location.pathname+'#'+active);if(current().submissions_only&&writer(current()))setTimeout(()=>editPost(current()),0);return}catch(err){await db.logout();throw err}}const result=await db.join(code);data=await db.load();active=typeof result==='string'?result:result?.board_id||result?.[0]?.board_id||result?.[0];if(!current())throw Error('Board unavailable');workspace=current().organisation_id||null;query='';history.replaceState(null,'',location.pathname+'#'+active);if(current().submissions_only&&writer(current()))setTimeout(()=>editPost(current()),0)})}
function inviteQR(code){const link=location.origin+location.pathname+'#join='+code;try{return qrSvg(link)}catch{return qrSvg(code)}}
function shareDialog(b){dialog('Share board', '<p>Board link (existing access required)</p><input readonly value="'+e(location.origin+location.pathname+'#'+b.id)+'">'+button('Copy board link','copy','type="button"')+(host(b)?button('Create joining code','invite','type="button"')+rows('board_invites').filter(i=>i.board_id===b.id).map(i=>'<div class="invite share-invite"><small class="invite-meta">'+e(i.role)+' · '+e(i.section_name||'All sections')+'</small><section class="invite-code-block"><h3>Joining code</h3><strong class="invite-code">'+e(i.code)+'</strong>'+button('Copy joining code','invite-code-copy','type="button" data-code="'+e(i.code)+'"')+'</section><section class="invite-qr-block"><h3>Scan QR code</h3>'+inviteQR(i.code)+button('Copy invitation link','invite-copy','type="button" data-code="'+e(i.code)+'"')+'</section>'+button('Revoke','invite-revoke','type="button" data-id="'+i.id+'"')+'</div>').join(''):''),null)}
function inviteDialog(b){dialog('New joining code',pick('role','Role',['writer','reader','moderator','admin'],'writer')+pick('scope','Breakout group',['',...b.sections],'')+inp('expires','Expires',localDate(new Date(Date.now()+7*86400000).toISOString()),'datetime-local'),'Create',async f=>{if(f.get('scope')&&['admin','moderator'].includes(f.get('role')))throw Error('Breakout scopes require writer or reader access');await remote('board_invites','POST','',{board_id:b.id,role:f.get('role'),section_name:f.get('scope')||null,expires_at:new Date(f.get('expires')||Date.now()+7*86400000).toISOString()});setTimeout(()=>shareDialog(b),0)})}
function membersDialog(b){dialog('Board members',button('Create invitation','invite','type="button"')+rows('board_members').filter(m=>m.board_id===b.id).map(m=>'<div class="invite"><strong>'+e(m.role)+'</strong> '+e(m.section_name||'All sections')+'<small>'+e(m.user_id)+'</small>'+button('Change access','member-edit','type="button" data-user="'+m.user_id+'"')+button('Remove','member-remove','type="button" data-user="'+m.user_id+'"')+'</div>').join(''),null)}
function activityFeed(b){const ps=data.posts.filter(p=>!b||p.board_id===b.id),events=[...ps.map(p=>({at:p.created_at,text:'Post: '+(p.title||'Untitled')+' · '+p.author})),...data.comments.filter(c=>ps.some(p=>p.id===c.post_id)).map(c=>({at:c.created_at,text:'Comment by '+c.author})),...rows('teacher_feedback').filter(f=>ps.some(p=>p.id===f.post_id)).map(f=>({at:f.created_at,text:'Private feedback available'}))];return events.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,50).map(x=>'<p>'+e(x.text)+'<br><small>'+e(new Date(x.at).toLocaleString())+'</small></p>').join('')||'<p>No activity yet.</p>'}
function resetRecording(){if(recorder?.state==='recording')recorder.stop();recordStream?.getTracks().forEach(t=>t.stop());recordStream=null;recorder=null;recorded=null}
async function toggleRecording(el){if(recorder?.state==='recording'){recorder.stop();el.textContent='Record again';return}if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder)throw Error('Microphone recording is unavailable; use the audio upload instead');recordStream=await navigator.mediaDevices.getUserMedia({audio:true});if(!modal.open){recordStream.getTracks().forEach(t=>t.stop());return}const mime=['audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime){recordStream.getTracks().forEach(t=>t.stop());throw Error('No supported audio recording format')}const stream=recordStream,mr=new MediaRecorder(stream,{mimeType:mime}),chunks=[];recorder=mr;mr.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data)};mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(recorder!==mr)return;recorded=new File(chunks,'voice.'+mime.split('/')[1],{type:mime});const state=$('#record-state');if(state)state.textContent='Recording ready · '+Math.ceil(recorded.size/1024)+' KB'};mr.start();el.textContent='Stop recording';$('#record-state').textContent='Recording…'}
function openOrganisation(){
 if(!online)throw Error('Sign in to manage organisation workspaces');
 dialog('Organisation workspace','<div id="org-root"></div>',null);$('#form').onsubmit=ev=>ev.preventDefault();
 mountOrganisation($('#org-root'),{data:()=>data,uid:uid(),guest:db.user()?.is_anonymous,workspace:()=>workspace,request:db.request,refresh:async()=>{data=await db.load();render()},toast,download,open:(oid,bid)=>{workspace=oid||null;active=bid||null;filter='All boards';query='';filters={};slide=-1;modal.close();render()}});
}
function joinOrganisation(code=''){
 dialog('Join an organisation',inp('code','Organisation invitation code',code)+inp('name','Display name','')+(!online?check('guest','Continue as guest',true):''),'Join',async f=>{
 const code=String(f.get('code')).trim().toLowerCase();if(!/^[a-f0-9]{32}$/.test(code))throw Error('Enter the 32-character invitation code');
 if(!online){if(!db.cloud||!f.has('guest'))throw Error('Sign in first or continue as guest');await db.guest();try{data=await db.load();online=true;connect()}catch(err){await db.logout();throw err}}
 workspace=await db.request('rpc/join_organisation','POST','',{input_code:code,member_name:f.get('name')});data=await db.load();active=null;query='';filter='All boards';history.replaceState(null,'',location.pathname);
 });
}
function openAI(b){
 if(!aiAccount())throw Error('AI tools are for registered board administrators, not guests.');
 if(!canAI(b))throw Error('Enable administrator AI tools in Board settings first.');
 const scope=uid(),boardId=b?.id,orgId=b?.organisation_id||workspace;
 const allowed=()=>uid()===scope&&aiAccount()&&(!boardId?canAI(null):Boolean(rows('boards').find(x=>x.id===boardId&&canAI(x))));
 async function authorize(){
  if(!allowed())throw Error('AI access is no longer available.');
  if(online&&orgId&&!boardId){const liveData=await db.load();if(!aiPermitted({organisation_id:orgId},liveData)||!staff(orgRole(liveData,orgId,scope)))throw Error('Organisation AI access changed.');}
  if(online&&boardId){
   const liveData=await db.load();
   const live=liveData.boards.find(x=>x.id===boardId);if(!live||live.ai_enabled!==true||!aiPermitted(live,liveData)||!['owner','admin'].includes(tenantBoardRole(live,liveData,scope)))throw Error('Board AI access changed. Reopen the board.');
  }
 }
 const assertBoard=async()=>{await authorize();const live=rows('boards').find(x=>x.id===boardId);if(!live||!writer(live))throw Error('Board is read-only or unavailable.');return live};
 const posts=b?rows('posts').filter(p=>p.board_id===b.id&&contentSections(b).includes(p.section)&&p.status==='approved'&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now())):[];
 const comments=b?rows('comments').filter(c=>posts.some(p=>p.id===c.post_id)):[];
 dialog('AI studio','<div id="ai-studio-root" aria-label="AI workspace"></div>',null);$('#form').onsubmit=ev=>ev.preventDefault();
 aiCleanup=mountAI($('#ai-studio-root'),{scope,board:b,posts,comments,allowed,authorize,canUpload:online&&Boolean(b),canFeedback:online&&Boolean(b),
  createPlan:async(plan,kind)=>{await authorize();const obj={...board(plan.title,kind==='mindmap'?'Mind Map':plan.layout),...(orgId?{organisation_id:orgId}:{}),description:plan.description||'',sections:kind==='mindmap'?['Concepts']:plan.sections,color:boardColors[appearance.scheme],ai_enabled:false};await mutate('boards','POST',obj);if(kind==='mindmap'){const ids=new Map(plan.nodes.map(n=>[n.id,id()])),nodes=plan.nodes.map((n,i)=>({id:ids.get(n.id),board_id:obj.id,section:'Concepts',kind:'node',x:80+(i%3)*270,y:80+Math.floor(i/3)*140,w:210,h:90,z:i+1,color:'#dce5f2',body:n.label,payload:{}})),edges=plan.edges.map((edge,i)=>({id:id(),board_id:obj.id,section:'Concepts',kind:'connector',x:0,y:0,w:1,h:1,z:i,color:'#dce5f2',body:'',payload:{from:ids.get(edge.from),to:ids.get(edge.to)}}));if(online){try{for(const group of [nodes,edges])if(group.length)await db.request('visual_objects','POST','',group.map(o=>({...o,user_id:scope})));data=await db.load()}catch(err){data=await db.load();active=obj.id;modal.close();closeAI();render();toast('Board created; some concepts could not be added. '+err.message);return}}else{data.visual_objects.push(...nodes,...edges);save()}}active=obj.id;query='';filters={};slide=-1;modal.close();closeAI();render();toast('Reviewed private board created.');},
  openPoll:async plan=>{const live=await assertBoard();editPost(live,null,sections(live)[0],{title:plan.title,body:plan.body,poll:plan.choices,url:'',location:'',lat:null,lng:null})},
  openPost:async text=>{const live=await assertBoard();editPost(live,null,sections(live)[0],{title:'AI-assisted draft',body:String(text).slice(0,4000),poll:[],url:'',location:'',lat:null,lng:null})},
  openFeedback:async(postId,text)=>{await authorize();const live=rows('posts').find(p=>p.id===postId&&p.board_id===boardId&&p.status==='approved');if(!online||!live)throw Error('Response unavailable.');dialog('Review private AI-assisted feedback',area('body','Feedback',String(text).slice(0,4000)),'Send private feedback',async f=>{await authorize();if(!f.get('body').trim())throw Error('Write feedback first.');await remote('teacher_feedback','POST','',{post_id:postId,author_id:scope,body:f.get('body')})})},
  attachImage:async blob=>{const live=await assertBoard();if(!online)throw Error('Sign in to attach media.');editPost(live,null,sections(live)[0],{title:'AI-generated illustration',body:'',poll:[],url:'',location:'',lat:null,lng:null});recorded=new File([blob],'ai-illustration.png',{type:'image/png'});toast('Image attached to draft. Review, then publish.')}
 });
}
async function action(a,el){if(a.startsWith('p9text-')){await sharedText.action(a.slice(7),el);return}if(a.startsWith('p9-')){await learning.action(a.slice(3),el);return}if(a.startsWith('p8-')){await phase8.action(a.slice(3),el);return}let b=current(),p=data.posts.find(x=>x.id===el?.dataset.id),target=data.boards.find(x=>x.id===el?.dataset.id);switch(a){
case 'transcribe-audio':{if(!canAI(b))throw Error('AI admin access required');const audio=recorded||Array.from($('#form [name=file]')?.files||[]).find(f=>f.type.startsWith('audio/'))||$('#form [name=voice]')?.files[0];if(!audio||audio.size>20*1024*1024)throw Error('Select or record an audio file under 20 MB first.');const pass=prompt('Unlock your existing BYOK vault to transcribe audio.');if(!pass)return;const vault=createVault(uid());let requestId;try{await vault.unlock(pass);const profile=vault.read().profiles.openai;if(!profile?.key)throw Error('Configure an OpenAI BYOK profile in AI studio first.');const model=prompt('OpenAI transcription model ID','whisper-1');if(!model)return;if(!/^[a-zA-Z0-9._-]{1,100}$/.test(model))throw Error('Invalid model ID');if(!confirm('Send this audio to OpenAI for transcription using your own key and provider billing?'))return;if(!canAI(current())||current()?.id!==b.id||!modal.open)throw Error('AI access changed');requestId=await vault.reserve({provider:'openai',model,task:'transcription'});const form=new FormData();form.append('file',audio,audio.name||'recording.webm');form.append('model',model);const response=await fetch('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+profile.key},body:form,signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('Transcription failed (HTTP '+response.status+')');const result=await response.json();if(!canAI(current())||current()?.id!==b.id||!$('#rich-editor'))throw Error('Editor closed or access changed');const node=$('#rich-editor'),para=document.createElement('p');para.textContent=String(result.text||'').slice(0,30000);node.append(para);syncRich();node.dispatchEvent(new Event('input',{bubbles:true}));await vault.finish(requestId,'success');toast('Transcription inserted into post')}catch(err){if(requestId)await vault.finish(requestId,'error').catch(()=>{});throw err}finally{vault.lock()}return}
case 'column-collapse':{const name=el.dataset.section,pref=columnPref(b,name);localStorage.setItem('ib-column:'+uid()+':'+b.id+':'+name,JSON.stringify({...pref,collapsed:!pref.collapsed}));render();return}
case 'column-edit':if(!admin(b)||b.frozen)throw Error('Board admin access required');columnSettings(b,el.dataset.section);return;
case 'quick-add':quickDraft=null;quickSection=el.dataset.section;render();document.querySelector('.quick-post textarea')?.focus();return;
case 'quick-cancel':clearQuickPost();render();return;
case 'bulk':bulkDialog(b);return;
case 'post-archive':if(!writer(b)||!(owner(b)||mine(p)))throw Error('Post edit access required');modal.close();await mutate('posts','PATCH',{id:p.id,archived:!p.archived});return;
case 'board-undo':await undoBoard(b,false);return;
case 'board-redo':await undoBoard(b,true);return;
case 'focus-mode':focusBoard=focusBoard===active?null:active;syncFocusMode();return;
case 'fullscreen':if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error('Fullscreen is unavailable on this device');return;
case 'shortcuts':dialog('Keyboard shortcuts','<p>N — New post</p><p>Ctrl / Cmd + Z — Undo reversible edit</p><p>Ctrl / Cmd + Shift + Z — Redo</p><p>Esc — Close dialog or exit fullscreen</p><p>Shortcuts are disabled while typing.</p>',null);return;
case 'import-posts':if(!admin(b)||!writer(b))throw Error('Board administrator access required');importDialog(b);return;
case 'youtube':if(!/^[\w-]{11}$/.test(el.dataset.video))return;dialog('YouTube video','<iframe class="document-preview" src="https://www.youtube-nocookie.com/embed/'+e(el.dataset.video)+'" title="YouTube video" allow="fullscreen; encrypted-media; picture-in-picture" referrerpolicy="no-referrer" allowfullscreen></iframe>',null);return;
case 'save-block':openRichPanel('save');return;
case 'use-block':openRichPanel('use');return;
case 'rich-colour':openRichPanel('colour');return;
case 'rich-highlight':openRichPanel('highlight');return;
case 'rich-cancel':closeRichPanel();return;
case 'rich-unhighlight':closeRichPanel();formatRich('hiliteColor','transparent');return;
case 'rich-apply':applyRichPanel();return;
case 'nav-menu':navOpen=navOpen===el.dataset.menu?null:el.dataset.menu;syncNavMenus();return;
case 'sidebar-toggle':sidebarCollapsed=!sidebarCollapsed;localStorage.setItem('ib-sidebar-collapsed',String(sidebarCollapsed));syncSidebar();return;
case 'workspace':resetBoardSelection();selected.clear();clearQuickPost();workspace=el.dataset.id||null;active=null;query='';filter='All boards';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'organisations':openOrganisation();return;
case 'join-org':joinOrganisation();return;
case 'mode':changeAppearance({dark:!appearance.dark});return;
case 'connection-diagnostics':{const m=db.metrics.snapshot();dialog('Connection diagnostics','<p>Local session · no personal information is sent.</p><p>Requests: '+m.requests+' · Errors: '+m.errors+' · p95 request time: '+m.p95+' ms</p><p>Sync: '+(db.optimized()?(realtime?'Scoped live sync':'Adaptive delta polling'):'Compatibility / local mode')+'</p><p>Retry level: '+syncFailures+'</p>',null);return}
case 'home':if(online&&!offlineActive){dataEpoch++;db.stopRealtime();liveBoard=null;realtime=false;data=await db.load()}resetBoardSelection();selected.clear();clearQuickPost();if(current())workspace=current().organisation_id||null;active=null;query='';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'filter':resetBoardSelection();filter=el.dataset.value;query='';break;
case 'open':resetBoardSelection();selected.clear();clearQuickPost();if(online&&!offlineActive){dataEpoch++;db.stopRealtime();liveBoard=null;realtime=false;data=await db.loadBoard(el.dataset.id,data);if(!data.boards.some(b=>b.id===el.dataset.id))throw Error('Board access changed')}active=el.dataset.id;workspace=target?.organisation_id||null;query='';filters={};slide=-1;break;
case 'new':if(!canCreate())throw Error('Staff access or a registered personal account is required');editBoard();return;
case 'board-view-mode':if(!['grid','list'].includes(el.dataset.value))return;boardViewMode=el.dataset.value;localStorage.setItem('ib-board-view',boardViewMode);break;
case 'board-select-mode':boardSelectionMode=!boardSelectionMode;boardSelection.clear();break;
case 'board-bulk-delete':confirmBoardsDeletion(visibleBoards().filter(x=>boardSelection.has(x.id)&&host(x)));return;
case 'rename-board':if(!b||!admin(b))throw Error('Administrator access required');renameDraft={id:b.id,title:b.title};render();$('#rename-board-form input')?.focus();$('#rename-board-form input')?.select();return;
case 'rename-cancel':renameDraft=null;render();return;
case 'board-toolbar-toggle':toggleBoardToolbar();return;
case 'board-layout':changeBoardLayout(b);return;
case 'settings':if(!admin(b))throw Error('Administrator access required');editBoard(b);return;
case 'favorite':if(!admin(target))throw Error('Only administrators can change board favourites');await mutate('boards','PATCH',{id:target.id,favorite:!target.favorite});return;
case 'manage':if(!admin(target))throw Error('Administrator access required');dialog(target.title,button('Edit settings','manageedit','data-id="'+target.id+'" type="button"')+button('Duplicate board','duplicate','data-id="'+target.id+'" type="button"')+button(target.archived?'Restore':'Archive','archive','data-id="'+target.id+'" type="button"')+(host(target)?button('Delete board','board-delete','data-id="'+e(target.id)+'" type="button"','danger-button'):''),null);return;
case 'board-delete':confirmBoardDeletion(target);return;
case 'random-name':{const input=el.closest('form')?.querySelector('[name="author"]');if(input){input.value=nextDisplayName(input.value);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()}return;}
case 'manageedit':modal.close();editBoard(target);return;
case 'duplicate':modal.close();let sourceVisual=visualRows(target);let copy={...target,id:id(),title:target.title+' (copy)',created_at:now(),favorite:false,archived:false,local_source_id:null};await mutate('boards','POST',copy);for(let x of data.posts.filter(x=>x.board_id===target.id&&x.status==='approved')){await mutate('posts','POST',{...x,id:id(),board_id:copy.id,user_id:uid(),media_path:'',media_name:'',media_type:'',attachments:[]})}const remap=new Map();for(const o of sourceVisual.filter(o=>o.kind!=='connector')){const newId=id();remap.set(o.id,newId);await mutate('visual_objects','POST',{...visualPayload(o),id:newId,board_id:copy.id})}for(const o of sourceVisual.filter(o=>o.kind==='connector'&&remap.has(o.payload.from)&&remap.has(o.payload.to)))await mutate('visual_objects','POST',{...visualPayload(o),id:id(),board_id:copy.id,payload:{...o.payload,from:remap.get(o.payload.from),to:remap.get(o.payload.to)}});return;
case 'archive':modal.close();await mutate('boards','PATCH',{id:target.id,archived:!target.archived});return;
case 'add':{const form=el.closest('.quick-post');if(form){const f=new FormData(form);editPost(b,null,el.dataset.section,{title:String(f.get('title')||''),body:String(f.get('body')||''),body_html:'',author:String(f.get('author')||'').trim()||nextDisplayName()})}else editPost(b,null,el.dataset.section);return;}
case 'sections-manage':if(!admin(b)||b.frozen)throw Error('Board admin access required on an unfrozen board');dialog('Manage sections','<p>Changes to sections are saved separately from board settings. Removing a section preserves its posts and canvas objects.</p>'+b.sections.map(n=>'<div class="field-editor-row"><strong>'+e(n)+'</strong>'+button('Delete','section-delete','type="button" data-section="'+e(n)+'" aria-label="Delete column '+e(n)+'"')+'</div>').join('')+button('+ Add '+(b.layout==='Columns'?'column':'section'),'section','type="button"'),null,()=>{});return;
case 'section':if(!admin(b)||b.frozen)throw Error('Board admin access required');{const label=b.layout==='Columns'?'column':'section';dialog('New '+label,inp('name',label==='column'?'Column name':'Section name'),'Add '+label,async f=>{let s=f.get('name').trim();if(!s||s.length>300||b.sections.includes(s))throw Error('Choose a unique name (1–300 characters)');await mutate('boards','PATCH',{id:b.id,sections:[...b.sections,s]})});return;}
case 'section-delete':{if(!admin(b)||b.frozen)throw Error('Board admin access required');const name=el.dataset.section;if(!name||!b.sections.includes(name))throw Error('Section unavailable');dialog('Remove '+name,'<p>Posts and canvas objects in this section will move to the unsectioned area. Scoped members and active joining codes must be removed or reassigned first.</p>','Remove section',async()=>{if(online){await db.request('rpc/remove_board_section','POST','',{bid:b.id,section_name:name});data=await db.load()}else{for(const t of ['posts','visual_objects'])for(const o of rows(t))if(o.board_id===b.id&&o.section===name)o.section='';b.sections=b.sections.filter(s=>s!==name);save()}visualHistory.delete(uid()+':'+b.id);if(filters.section===name)delete filters.section;toast('Section removed; content preserved')});return;}
case 'postmenu':dialog('Post options',button(p.archived?'Restore post':'Archive post','post-archive','data-id="'+p.id+'" type="button"')+button('Edit','postedit','data-id="'+p.id+'" type="button"')+(owner(b)?button(p.pinned?'Unpin':'Pin','pin','data-id="'+p.id+'" type="button"'):'')+button('Delete post','postdelete','data-id="'+p.id+'" type="button"'),null);return;
case 'postedit':modal.close();editPost(b,p);return;
case 'postdelete':modal.close();if(confirm('Delete this post?'))await mutate('posts','DELETE',{id:p.id});return;
case 'pin':modal.close();await mutate('posts','PATCH',{id:p.id,pinned:!p.pinned});return;
case 'approve':await mutate('posts','PATCH',{id:p.id,status:'approved'});if(modal.open)modal.close();return;
case 'view':dialog('Post',card(p,b),null);return;
case 'react':{let r=data.reactions.find(r=>r.post_id===p.id&&r.user_id===uid());await mutate('reactions',r?'DELETE':'POST',r?{id:r.id}:{id:id(),post_id:p.id,user_id:uid()});return}
case 'comment':dialog('Add comment',inp('author','Name','Me')+area('body','Comment'),'Submit',async f=>{if(!f.get('body').trim())throw Error('Write a comment first');await mutate('comments','POST',{id:id(),post_id:p.id,author:f.get('author'),body:f.get('body'),created_at:now()})});return;
case 'share':if(online){shareDialog(b);return}dialog('Share board','<p class="muted">'+(online?'Users must sign in and have access. Set access in Settings.':'This board is saved only in this browser profile. Its link does not grant access on another device or browser. Sign in before creating a shareable cloud board. After sign-in, select Upload local boards to copy existing boards.')+'</p><input readonly value="'+e(location.origin+location.pathname+'#'+b.id)+'">'+button('Copy link','copy','type="button"'),null);return;
case 'copy':await navigator.clipboard.writeText(location.origin+location.pathname+'#'+b.id);toast('Link copied');return;
case 'present':slide=slide<0?0:-1;break;
case 'next':slide++;break;
case 'prev':slide=Math.max(0,slide-1);break;
case 'export':dialog('Export board',button('Excel workbook','xlsx','type="button"')+button('CSV spreadsheet','csv','type="button"')+button('JSON backup','json','type="button"')+button('Print / Save as PDF','print','type="button"'),null);return;
case 'csv':download('ideaboard.csv',csv(postsFor(b)),'text/csv');return;
case 'json':{let posts=postsFor(b);download('ideaboard.json',JSON.stringify({board:b,posts,visual_objects:visualRows(b),comments:data.comments.filter(c=>posts.some(p=>p.id===c.post_id)),reactions:data.reactions.filter(c=>posts.some(p=>p.id===c.post_id))},null,2),'application/json');return}
case 'print':modal.close();print();return;
case 'insights':{let posts=filteredPosts(data.posts,b,'',uid(),owner(b));dialog('Board insights','<p><strong>'+posts.length+'</strong> posts</p><p><strong>'+new Set(posts.map(p=>p.user_id||p.author)).size+'</strong> contributors</p><p><strong>'+data.comments.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> comments</p><p><strong>'+data.reactions.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> reactions</p><h3>Posts per contributor</h3>'+Object.entries(posts.reduce((acc,p)=>(acc[p.author]=(acc[p.author]||0)+1,acc),Object.create(null))).map(([name,n])=>'<p>'+e(name)+' · '+n+'</p>').join(''),null);return}
case 'local-transfer':openLocalTransfer();return;
case 'auth':clearQuickPost();selected.clear();boardUndo=[];boardRedo=[];closeAI();if(online){const offline=offlineState(localStorage,uid());if(offline.queue.length&&!confirm('Sign out and discard unsynced offline changes from this device?'))return;localStorage.removeItem('ib-offline:'+uid());offlineActive=false;online=false;workspace=null;realtime=false;unread=0;visualHistory.clear();await db.logout();data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();active=null;break}if(!db.cloud){dialog('Connect Supabase','<p>Configure the public project URL and key in config.js, then run the SQL migration. See README.md. Local data is not uploaded automatically.</p>',null);return}dialog('Cloud sign in',inp('email','Email','','email')+inp('password','Password','','password')+check('signup','Create account instead',false),'Continue',async f=>{let s=await db.login(f.get('email'),f.get('password'),f.has('signup'));if(!s.access_token){toast('Check your email to confirm your account');return}try{data=await db.load();online=true;connect()}catch(err){await db.logout();throw err}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null;if(localCandidates().some(x=>!x.imported))setTimeout(()=>{if(!modal.open&&online)openLocalTransfer()},0)});return;
case 'xlsx':download('ideaboard.xlsx',xlsx(postsFor(b),b),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return;
case 'join':closeAI();joinDialog();return;
case 'templates':templateGallery();return;
case 'filters':dialog('Advanced filters',pick('section','Section',['',...sections(b)],filters.section||'')+pick('status','Status',['','approved','pending'],filters.status||'')+inp('author','Author contains',filters.author||'')+pick('archived','Post archive',['false','true'],filters.archived||'false')+check('bookmarked','Bookmarked posts only',filters.bookmarked),'Apply',async f=>{filters=Object.fromEntries(f)});return;
case 'activity':dialog('Activity and audit log',activityFeed(b)+(owner(b)?'<h3>Audit records</h3>'+rows('board_audit').filter(x=>x.board_id===b.id).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).map(x=>'<p>'+e(x.action)+' · '+e(new Date(x.created_at).toLocaleString())+'</p>').join(''):''),null);return;
case 'notifications':unread=0;render();dialog('Recent activity',activityFeed(),null);return;
case 'members':if(!host(b))throw Error('Board owner required');membersDialog(b);return;
case 'member-edit':{if(!host(b))throw Error('Board owner required');let m=rows('board_members').find(x=>x.board_id===b.id&&x.user_id===el.dataset.user);modal.close();dialog('Change member access',pick('role','Role',['writer','reader','moderator','admin'],m.role)+pick('scope','Breakout group',['',...b.sections],m.section_name||''),'Save',async f=>remote('board_members','PATCH','?board_id=eq.'+b.id+'&user_id=eq.'+m.user_id,{role:f.get('role'),section_name:f.get('scope')||null}));return}
case 'member-remove':if(!confirm('Remove this member? Revoke their joining codes too if necessary.'))return;await remote('board_members','DELETE','?board_id=eq.'+b.id+'&user_id=eq.'+el.dataset.user);modal.close();return;
case 'invite':modal.close();inviteDialog(b);return;
case 'invite-revoke':await remote('board_invites','DELETE','?id=eq.'+el.dataset.id);modal.close();shareDialog(b);return;
case 'invite-code-copy':await navigator.clipboard.writeText(el.dataset.code);toast('Joining code copied');return;
case 'invite-copy':await navigator.clipboard.writeText(location.origin+location.pathname+'#join='+el.dataset.code);toast('Invitation link copied');return;
case 'moderation':dialog('Moderation queue',data.posts.filter(x=>x.board_id===b.id&&x.status==='pending').map(x=>card(x,b)).join('')||'<p>No pending posts.</p>',null);return;
case 'feedback':modal.close();dialog('Private teacher feedback',area('body','Feedback'),'Send',async f=>remote('teacher_feedback','POST','',{post_id:p.id,author_id:uid(),body:f.get('body')}));return;
case 'vote':{const choice=Number(el.dataset.choice),prior=rows('poll_votes').find(x=>x.post_id===p.id&&x.user_id===uid());if(online)await remote('poll_votes',prior?'PATCH':'POST',prior?'?post_id=eq.'+p.id+'&user_id=eq.'+uid():'',prior?{choice}:{post_id:p.id,user_id:uid(),choice});else{data.poll_votes=rows('poll_votes').filter(x=>x!==prior);data.poll_votes.push({post_id:p.id,user_id:uid(),choice});save();render()}return}
case 'media':{p=attachments(p)[Number(el.dataset.attachment)||0];if(!p)throw Error('Attachment unavailable');const url=await db.mediaUrl(p.media_path),src=e(url),tag=p.media_type?.startsWith('image/')?'img':p.media_type?.startsWith('audio/')?'audio':p.media_type?.startsWith('video/')?'video':'';dialog('Media attachment',(tag==='img'?'<img class="preview-media" src="'+src+'" alt="Attachment">':tag?'<'+tag+' class="preview-media" controls src="'+src+'"></'+tag+'>':p.media_type==='application/pdf'?'<iframe class="document-preview" sandbox src="'+src+'" title="PDF document"></iframe>':'')+'<a href="'+src+'" target="_blank" rel="noopener noreferrer">Open or download '+e(p.media_name)+'</a>',null);return}
case 'record':await toggleRecording(el);return;
case 'format':formatRich(el.dataset.command);return;
case 'about':aboutIdeasBoard();return;
case 'roadmap':dialog('Release roadmap','<p>Collaboration, classroom, visual workspaces, BYOK AI and institutional workspaces are available. See README for deployment and testing.</p>',null);return;
case 'ai-studio':openAI(b);return;
case 'close':closeAI();resetRecording();modal.close();return;
}render()}
document.addEventListener('click',ev=>{for(const menu of (document.querySelectorAll?.('.board-menu[open]')||[]))if(!menu.contains(ev.target)||ev.target.closest('[data-act]'))menu.open=false;let el=ev.target.closest('[data-act]');if(navOpen&&(!ev.target.closest('.nav-menu')||(el&&!['nav-menu','mode'].includes(el.dataset.act))))closeNavMenu();if(!el)return;ev.preventDefault();action(el.dataset.act,el).catch(err=>toast(err.message))});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.closest?.('#rich-panel input')){ev.preventDefault();applyRichPanel();return}if(ev.key==='Escape'&&ev.target.closest?.('#rich-panel')){ev.preventDefault();closeRichPanel();return}if(ev.key==='Escape'&&document.querySelector?.('.board-menu[open]')){const menu=document.querySelector('.board-menu[open]');menu.open=false;menu.querySelector('summary')?.focus();ev.preventDefault();return}if(ev.key==='Escape'&&navOpen){ev.preventDefault();closeNavMenu(true);return}if(ev.key==='Enter'&&ev.target.matches('[data-act]:not(button)'))ev.target.click()});
document.addEventListener('selectionchange',rememberRichSelection);
document.addEventListener('input',ev=>{if(ev.target.closest?.('.quick-post')&&quickDraft&&['author','title','body'].includes(ev.target.name)){quickDraft[ev.target.name]=ev.target.value;return}if(ev.target.closest?.('#rename-board-form')&&renameDraft){renameDraft.title=ev.target.value;return}if(ev.target.id==='search'){query=ev.target.value;let pos=ev.target.selectionStart;render();$('#search').focus();$('#search').setSelectionRange(pos,pos)}});
document.addEventListener('change',ev=>{const boardId=ev.target.dataset?.selectBoard;if(boardId&&boardSelectionMode){if(ev.target.checked&&visibleBoards().some(b=>b.id===boardId&&host(b)))boardSelection.add(boardId);else boardSelection.delete(boardId);render();return}if(ev.target.id==='select-visible-boards'){boardSelection.clear();if(ev.target.checked)visibleBoards().filter(host).forEach(b=>boardSelection.add(b.id));render();return}const picked=ev.target.dataset?.selectPost;if(picked){if(ev.target.checked)selected.add(picked);else selected.delete(picked);render();return}if(ev.target.id==='font-size'){changeAppearance({fontSize:Number(ev.target.value)});return}if(ev.target.id==='scheme-select'){changeAppearance({scheme:ev.target.value});return}});
globalThis.addEventListener?.('resize',syncNavMenus);
globalThis.addEventListener?.('resize',positionBoardMenus);
globalThis.addEventListener?.('scroll',positionBoardMenus,{passive:true});
globalThis.visualViewport?.addEventListener('resize',positionBoardMenus);
globalThis.visualViewport?.addEventListener('scroll',positionBoardMenus);
document.addEventListener('toggle',ev=>{if(ev.target.matches?.('.board-menu[open]'))positionBoardMenus()},true);
modal.addEventListener?.('cancel',ev=>{if(modal.dataset.transferring){ev.preventDefault();return}closeAI();resetRecording()});
modal.addEventListener?.('close',()=>{if(!modal.open){delete modal.dataset.studioPanel;closeAI();mediaObservers.get(modal)?.disconnect()}});
function refreshOfflineCopies(){if(!online||offlineActive||db.user()?.is_anonymous)return;try{const state=offlineState(localStorage,uid());if(!Object.keys(state.snapshots).length)return;for(const bid of Object.keys(state.snapshots)){try{state.snapshots[bid]=personalSnapshot(data,bid,uid())}catch{delete state.snapshots[bid]}}storeOffline(localStorage,uid(),state)}catch{/* Storage quota does not block normal cloud operations. */}}
function offlineDialog(b){if(!online||db.user()?.is_anonymous)throw Error('Sign in to a registered account first');const state=offlineState(localStorage,uid()),cached=!!state.snapshots[b.id];dialog('Offline access','<p>Private, personally owned boards only. Browser storage keeps a readable copy on this device; avoid shared computers. Files and media require a connection.</p><p>'+state.queue.length+' queued edits · '+(cached?'This board is saved offline':'This board is not saved offline')+'</p>'+check('cache','Keep this board available offline',cached)+(state.queue.length?check('discard','Discard queued changes (cannot be undone)',false):''),'Save',async f=>{if(f.has('discard'))state.queue=[];if(f.has('cache')){if(!cached||!offlineActive)state.snapshots[b.id]=personalSnapshot(data,b.id,uid())}else{if(state.queue.some(q=>q.boardId===b.id))throw Error('Sync or discard pending edits first');delete state.snapshots[b.id]}storeOffline(localStorage,uid(),state);if(offlineActive)data=offlineData(state);toast('Offline preference saved')})}
async function restoreCloud(){if(!online||flushing||!navigator.onLine)return;flushing=true;const account=uid();try{const state=offlineState(localStorage,account);let fresh=await db.load();if(account!==uid())return;offlineActive=false;const failures=[];for(const q of [...state.queue]){if(account!==uid())return;try{const b=fresh.boards.find(b=>b.id===q.boardId&&b.owner_id===account&&!b.organisation_id&&b.visibility==='private');if(!b)throw Error('Board access changed');const existing=fresh.posts.find(p=>p.id===q.payload.id);if(q.method==='POST'&&existing){if(existing.board_id!==q.boardId||existing.user_id!==account)throw Error('Post identity conflict')}else if(q.method==='POST'){await db.request('posts','POST','',q.payload)}else{if(!existing||existing.updated_at!==q.base)throw Error('Post changed elsewhere; queued edit retained');const result=await db.request('posts','PATCH','?id=eq.'+encodeURIComponent(q.payload.id)+'&updated_at=eq.'+encodeURIComponent(q.base),q.payload);if(!result.length)throw Error('Edit conflict')}state.queue=state.queue.filter(x=>x!==q);storeOffline(localStorage,account,state)}catch(err){failures.push(err.message)}}const settled=await db.load();if(account!==uid())return;data=settled;refreshOfflineCopies();if(active&&!current())active=null;connect();render();toast(failures.length?'Some offline edits need review: '+failures[0]:'Cloud synchronised')}catch(err){toast('Cloud reconnect failed: '+err.message)}finally{flushing=false}}
function enterOffline(){if(!online)return;const state=offlineState(localStorage,uid());offlineActive=true;realtime=false;db.stopRealtime();data=offlineData(state);if(active&&!current())active=null;workspace=null;render();toast('Offline: saved private boards only')}
const sharedText=createSharedText({board:current,optimized:db.optimized,uid,online:()=>online,offline:()=>offlineActive,owner,writer,sections:contentSections,request:db.request,pages:async(t,q)=>{let out=[];for(let offset=0;;offset+=500){const batch=await db.request(t,'GET',q+'&limit=500&offset='+offset);out.push(...batch);if(batch.length<500)return out}},dialog,toast});
const learning=createLearning({board:current,boardTitle:bid=>data.boards.find(b=>b.id===bid)?.title||'Board',rows:k=>data[k]||(data[k]=[]),posts:b=>data.posts.filter(p=>p.board_id===b.id),uid,online:()=>online,offline:()=>offlineActive,owner,writer,sections:contentSections,request:db.request,pages:async(t,q)=>{let out=[];for(let offset=0;;offset+=500){const batch=await db.request(t,'GET',q+'&limit=500&offset='+offset);out.push(...batch);if(batch.length<500)return out}},dialog,toast,save});
const phase8=createPhase8({board:current,rows:k=>data[k]||(data[k]=[]),posts:b=>postsFor(b),uid,online:()=>online,realtime:()=>realtime,offline:()=>offlineActive,admin,owner,host,writer,scope:b=>rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name||'',request:db.request,dialog,toast,save,mutate,remote,download,offlineDialog,optimized:db.optimized,presenceChanged:setPresenceSize,reload:async()=>{if(online&&!offlineActive)await reloadCurrent();render()}});
globalThis.addEventListener?.('ib-upload-progress',ev=>toast('Uploading '+Math.round(ev.detail.bytes/ev.detail.total*100)+'%'));
globalThis.addEventListener?.('offline',enterOffline);globalThis.addEventListener?.('online',()=>{if(online)restoreCloud()});
if('serviceWorker' in navigator&&location.protocol?.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
syncAppearance();
try{data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();data.visual_objects||=[];save();if(db.cloud&&location.hash.includes('access_token='))await db.acceptAuthCallback();else if(db.cloud&&/^#(?:error|error_code)=/.test(location.hash))await db.acceptAuthCallback();if(db.cloud&&db.user()){try{data=await db.load();online=true;connect();refreshOfflineCopies();if(offlineState(localStorage,uid()).queue.length)setTimeout(restoreCloud,0)}catch(err){if(navigator.onLine)throw err;online=true;offlineActive=true;data=offlineData(offlineState(localStorage,uid()))}}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null}catch(err){online=false;toast(err.message)}render();if(location.hash.startsWith('#join='))joinDialog(location.hash.slice(6));if(location.hash.startsWith('#orgjoin='))joinOrganisation(location.hash.slice(9));let refreshTimer;function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(async()=>{try{await refresh(true)}finally{scheduleRefresh()}},db.optimized()?pollDelay({hidden:document.hidden,board:!!active,live:realtime,failures:syncFailures}):5000)}if(typeof window!=='undefined')scheduleRefresh();
const shareParams=new URLSearchParams(location.search);if(shareParams.has('share-title')||shareParams.has('share-text')||shareParams.has('share-url')){const eligible=data.boards.filter(writer);const title=shareParams.get('share-title')||'',body=shareParams.get('share-text')||'',url=safeUrl(shareParams.get('share-url'));history.replaceState(null,'',location.pathname);if(eligible.length)dialog('Share to ideasBoard','<label>Choose board<select name="destination">'+eligible.map(b=>'<option value="'+e(b.id)+'">'+e(b.title)+'</option>').join('')+'</select></label>'+inp('title','Title',title)+area('body','Text',body)+inp('url','Link',url,'url'),'Create draft',async f=>{const b=data.boards.find(b=>b.id===f.get('destination'));if(!b||!writer(b))throw Error('Board unavailable');active=b.id;workspace=b.organisation_id||null;setTimeout(()=>editPost(b,null,undefined,{title:f.get('title'),body:f.get('body'),url:safeUrl(f.get('url')),author:nextDisplayName()}),0)});else toast('Create a board before sharing content')}


document.addEventListener('submit',async ev=>{const rename=ev.target.closest('#rename-board-form');if(rename){ev.preventDefault();const b=current(),title=String(new FormData(rename).get('title')||'').trim();if(!b||!admin(b)||renameDraft?.id!==b.id||!title||title.length>300)return;const old=renameDraft;renameDraft=null;try{await mutate('boards','PATCH',{id:b.id,title})}catch(err){renameDraft=old;render();toast(err.message)}return}const f=ev.target.closest('.quick-post');if(!f)return;ev.preventDefault();const b=current();if(!b||!writer(b)||!contentSections(b).includes(f.dataset.quick)||b.submissions_only)return;const v=new FormData(f);try{await mutate('posts','POST',{...post(b.id,f.dataset.quick,v.get('title'),v.get('body')),author:String(v.get('author')||'').trim().slice(0,120)||nextDisplayName(),status:b.moderation&&!owner(b)?'pending':'approved',position:Date.now()/1000});clearQuickPost();render()}catch(err){toast(err.message)}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&renameDraft){ev.preventDefault();renameDraft=null;render();return}const handle=ev.target.closest?.('.grid .touch-drag');if(handle&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();const b=current(),pid=handle.closest('.post')?.dataset.post,p=rows('posts').find(x=>x.id===pid);if(canMoveGrid(b,p)){const list=postsFor(b).filter(x=>Boolean(x.pinned)===Boolean(p.pinned)),i=list.findIndex(x=>x.id===pid),after=['ArrowRight','ArrowDown'].includes(ev.key),target=list[i+(after?1:-1)];if(target)moveGridPost(b,pid,target.id,after).catch(err=>toast(err.message))}return}if(modal.open||!current()||ev.target.closest('input,textarea,select,[contenteditable]'))return;const b=current();if(!writer(b))return;if(ev.key.toLowerCase()==='n'&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();editPost(b)}if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();undoBoard(b,ev.shiftKey).catch(err=>toast(err.message))}});
document.addEventListener('pointerdown',ev=>{const handle=ev.target.closest('.touch-drag');if(!handle||ev.pointerType==='mouse')return;const pid=handle.closest('[data-post]')?.dataset.post,b=current(),p=data.posts.find(x=>x.id===pid);if(!b||!p||!writer(b)||!(owner(b)||mine(p)))return;ev.preventDefault();handle.setPointerCapture(ev.pointerId);if(b.layout==='Grid'){handle.onpointermove=mv=>{const grid=$('.boardcontent > .grid > .cards');if(!grid)return;grid.querySelectorAll('.drop-before,.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));const hit=gridTarget(grid,{target:document.elementFromPoint(mv.clientX,mv.clientY),clientX:mv.clientX,clientY:mv.clientY});if(hit&&hit.card.dataset.post!==pid)hit.card.classList.add(hit.after?'drop-after':'drop-before')};handle.onpointercancel=()=>{clearGridDrop();handle.onpointermove=handle.onpointerup=handle.onpointercancel=null}}handle.onpointerup=up=>{if(b.layout==='Grid'){const grid=$('.boardcontent > .grid > .cards'),hit=grid&&gridTarget(grid,{target:document.elementFromPoint(up.clientX,up.clientY),clientX:up.clientX,clientY:up.clientY});clearGridDrop();if(hit)moveGridPost(b,pid,hit.card.dataset.post,hit.after).catch(err=>toast(err.message));handle.onpointermove=handle.onpointerup=handle.onpointercancel=null;return}const col=document.elementFromPoint(up.clientX,up.clientY)?.closest('.column');if(col&&contentSections(b).includes(col.dataset.section))mutate('posts','PATCH',{id:pid,section:col.dataset.section,position:Date.now()/1000}).catch(err=>toast(err.message));handle.onpointerup=null}});
