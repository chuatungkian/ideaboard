import {icon} from './icons.js?v=0.6.6';
import {mountOrganisation} from './org-ui.js?v=0.6.6';
import {orgRole,staff,tenantBoardRole,inWorkspace,aiPermitted} from './org-model.js?v=0.6.3';
import {mountAI} from './ai-ui.js?v=0.6.6';
import {mountVisual,isVisualLayout} from './visual.js?v=0.6.6';
import {mountGeography} from './geo.js?v=0.6.6';
import {coordinates} from './visual-model.js?v=0.6.3';
import {templates,rich,roleFor,scopedSections,filteredPosts,boardPreviewPosts,xlsx,qrSvg} from './features.js?v=0.6.5';
import {layouts,colors,id,now,board,post,escapeHtml as e,safeUrl,visiblePosts,csv,randomDisplayName,withoutBoard} from './model.js?v=0.6.6';
import * as db from './backend.js?v=0.6.3';
import {themes,labels,boardColors,fontSizes,initialTheme,storeTheme,applyTheme,colorVars} from './theme.js?v=0.6.3';
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal');
let appearance=initialTheme(localStorage,matchMedia('(prefers-color-scheme: dark)').matches);
function syncAppearance(){applyTheme(document.documentElement,appearance);const toggle=$('#mode-toggle');if(toggle){toggle.innerHTML=icon(appearance.dark?'sun':'moon');toggle.setAttribute('aria-pressed',String(appearance.dark));toggle.setAttribute('aria-label',appearance.dark?'Switch to light mode':'Switch to dark mode');toggle.title=toggle.getAttribute('aria-label')}const scheme=$('#scheme-select');if(scheme)scheme.value=appearance.scheme;const size=$('#font-size');if(size)size.value=String(appearance.fontSize);document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--page').trim()}
function changeAppearance(next){appearance=storeTheme(localStorage,{...appearance,...next});syncAppearance();syncNavMenus()}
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
let workspace=null;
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
function writer(b){return !b.frozen&&(owner(b)||role(b)==='writer'&&(!b.deadline||Date.parse(b.deadline)>Date.now()))}
const sections=b=>!online||b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid()))?b.sections:scopedSections(b,rows('board_members'),uid());
const contentSections=b=>{const scoped=online&&!(b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid())))&&rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name;return scoped?sections(b):[...sections(b),'']};
const sectionPicker=(b,value)=>{const opts=contentSections(b);return opts.length===1&&opts[0]===''?'<input type="hidden" name="section" value="">':'<label>Section<select name="section">'+opts.map(v=>'<option value="'+e(v)+'" '+(v===value?'selected':'')+'>'+e(v||'No section')+'</option>').join('')+'</select></label>'};
const fieldLabels=b=>(b.fields||[]).map(x=>typeof x==='string'?x:x.label);
let visualBusy=false,visualCleanup=null,aiCleanup=null;
function closeAI(){aiCleanup?.();aiCleanup=null}
const aiAccount=()=>!online||Boolean(db.user()&&!db.user().is_anonymous);
const canAI=b=>aiAccount()&&(b?admin(b)&&b.ai_enabled===true&&aiPermitted(b,data):!workspace||canCreate()&&aiPermitted({organisation_id:workspace},data));
const visualHistory=new Map();
let filters={},realtime=false,syncBusy=false,unread=0,recorder=null,recorded=null,recordStream=null;
const postsFor=(b,q=query)=>filteredPosts(data.posts,b,q,uid(),owner(b),filters);
async function refresh(notify=false){if(!online||syncBusy||modal.open||visualBusy)return;syncBusy=true;try{const sessionId=uid(),next=await db.load();if(!online||uid()!==sessionId||visualBusy)return;if(JSON.stringify(next)!==JSON.stringify(data)){const added=next.posts.filter(p=>!data.posts.some(x=>x.id===p.id)&&p.user_id!==uid()).length;data=next;if(workspace&&!rows('organisations').some(o=>o.id===workspace&&!o.archived))workspace=null;if(active&&!current())active=null;if(added)unread+=added;render();if(notify&&added)toast(added+' new post(s)')}}catch(err){if(notify)toast('Cloud sync failed: '+err.message)}finally{syncBusy=false}}
function connect(){db.startRealtime(()=>refresh(true),ok=>{realtime=ok;if(!modal.open)render()})}
async function remote(table,method,filter,obj){if(!online)throw Error('Sign in to use this collaboration feature');const result=await db.request(table,method,filter,obj);if(method!=='DELETE'&&Array.isArray(result)&&result.length===0)throw Error('Permission denied or record unavailable');data=await db.load();render()}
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
function head(){
 const state=online?(realtime?'Live workspace':'Cloud workspace · fallback sync'):'Local workspace · this browser only';
 const join=navMenu('join','Join','<span>Join</span>'+icon('chevron-down'),button('Join board','join','type="button"')+button('Join organisation','join-org','type="button"'),'nav-join');
 const settings=navMenu('appearance','Appearance settings',icon('settings'),'<div class="nav-panel-title">Appearance</div><div class="appearance-controls"><label class="scheme-label">Colour scheme<select id="scheme-select" aria-label="Colour scheme">'+themes.map(s=>'<option value="'+s+'">'+labels[s]+'</option>').join('')+'</select></label><label class="size-label">Font size<select id="font-size" aria-label="Font size">'+fontSizes.map(n=>'<option value="'+n+'">'+n+'%</option>').join('')+'</select></label><div class="nav-theme-row"><span>Dark mode</span><button type="button" id="mode-toggle" class="mode-toggle" data-act="mode" aria-label="Switch to dark mode" aria-pressed="false">' +icon('moon')+'</button></div></div><div class="nav-panel-status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'"></span>'+e(state)+'</div>','nav-appearance');
 const switcher=online?navMenu('workspace','Switch workspace: '+workspaceName(),icon('grid')+'<span class="nav-workspace-name">'+e(workspaceName())+'</span>'+icon('chevron-down'),'<div class="nav-panel-title">Workspaces</div>'+button('Personal workspace','workspace','type="button" data-id="" '+(!workspace?'aria-current="true"':''),!workspace?'active':'')+rows('organisations').filter(o=>!o.archived).map(o=>button(e(o.name),'workspace','type="button" data-id="'+e(o.id)+'" '+(workspace===o.id?'aria-current="true"':''),workspace===o.id?'active':'')).join('')+button('Manage organisations','organisations','type="button"'),'nav-workspace'):'';
 const account=online?navMenu('account','Account menu',icon('user'),'<div class="nav-panel-title">'+e(db.user()?.is_anonymous?'Guest account':db.user()?.email||'Account')+'</div>'+button('Manage organisations','organisations','type="button"')+button('Sign out','auth','type="button"'),'nav-account'):button(db.cloud?'Sign in':'Cloud setup','auth','type="button"','primary nav-signin');
 const notifications=online?button(icon('bell')+(unread?'<span class="nav-unread">'+Math.min(unread,99)+'</span>':''),'notifications','type="button" aria-label="'+e('Notifications'+(unread?' ('+unread+' unread)':''))+'" title="Notifications"','nav-notifications'):'';
 return '<header class="compact-header"><div class="header-start"><button type="button" class="brand" data-act="home" aria-label="ideaBoard home"><span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="wordmark" aria-hidden="true"><span class="brand-i">i</span>deaBoard</span></button></div>'+switcher+'<div class="header-actions"><span class="connection-status" title="'+e(state)+'" aria-label="'+e(state)+'" role="status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'" aria-hidden="true"></span><span class="connection-label">'+e(state)+'</span></span>'+join+settings+notifications+account+'</div></header>';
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
  create:async o=>{const saved=await writeVisual(b,null,{...o,id:o.id||id()});record(null,saved);render();return saved.id},
  update:async(o,patch)=>{const saved=await writeVisual(b,o,{...o,...patch});record(o,saved);render();return saved},
  remove:async o=>{await writeVisual(b,o,null);if(mine(o))record(o,null);else stack.redo.length=0;render()},
  undo:async()=>{const item=stack.undo.at(-1);if(!item)return;const objId=(item.before||item.after).id,cur=rows('visual_objects').find(o=>o.id===objId)||null;if(!sameVisual(cur,item.expected))throw Error('Cannot undo an object changed by another collaborator');item.expected=await writeVisual(b,cur,item.before);stack.undo.pop();adoptExpected(stack.undo,objId,item.expected);stack.redo.push(item);render()},
  redo:async()=>{const item=stack.redo.at(-1);if(!item)return;const objId=(item.before||item.after).id,cur=rows('visual_objects').find(o=>o.id===objId)||null;if(!sameVisual(cur,item.expected))throw Error('Cannot redo an object changed by another collaborator');item.expected=await writeVisual(b,cur,item.after);stack.redo.pop();adoptExpected(stack.redo,objId,item.expected);stack.undo.push(item);render()}
 };
}

function render(){visualCleanup?.();visualCleanup=null;let b=current();app.innerHTML=head()+(b?boardView(b):dashboard());syncAppearance();syncSidebar();syncNavMenus();hydrateMedia(app);if(b&&b.layout==='Freeform')bindDrag(b);if(b&&b.layout==='Columns')bindColumns(b);if(b&&slide<0&&isVisualLayout(b.layout))visualCleanup=mountVisual($('#visual-surface'),b,visualRows(b),visualContext(b));if(b&&slide<0&&b.layout==='Map')visualCleanup=mountGeography($('#geo-surface'),b,postsFor(b),{canWrite:writer(b),add:coords=>editPost(b,null,sections(b)[0],coords),view:pid=>action('view',{dataset:{id:pid}}),error:toast})}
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
function dashboard(){let list=data.boards.filter(b=>inWorkspace(b,workspace)&&(filter==='Archived'?b.archived:!b.archived)&&(filter!=='Favourites'||b.favorite)&&[b.title,b.description].join(' ').toLowerCase().includes(query.toLowerCase()));return '<div class="shell'+(sidebarCollapsed?' sidebar-collapsed':'')+'"><aside id="workspace-sidebar" aria-label="Workspace navigation"><div class="sidebar-heading"><span class="label sidebar-title">Workspace</span>'+button(icon('chevron-left','sidebar-toggle-icon'),'sidebar-toggle','id="sidebar-toggle" type="button" aria-controls="workspace-sidebar-content" aria-expanded="'+!sidebarCollapsed+'" aria-label="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'" title="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'"','sidebar-toggle')+'</div><nav id="workspace-sidebar-content" aria-label="Workspace destinations">'+(online?'<div class="sidebar-group sidebar-workspaces">'+sidebarLink('Personal','home','workspace','data-id=""',!workspace)+rows('organisations').filter(o=>!o.archived).map(o=>sidebarLink(o.name,organisationInitials(o.name),'workspace','data-id="'+e(o.id)+'"',workspace===o.id,true)).join('')+sidebarLink('Organisations','building','organisations')+'</div>':'')+'<div class="sidebar-group">'+[['All boards','grid'],['Favourites','star'],['Archived','archive']].map(([n,icon])=>sidebarLink(n,icon,'filter','data-value="'+n+'"',filter===n)).join('')+'</div><div class="sidebar-group sidebar-resources"><div class="label">Resources</div>'+sidebarLink('Setup & roadmap','compass','roadmap')+(canAI(null)?sidebarLink('AI studio','spark','ai-studio'):'')+'</div>'+'</nav></aside><main><div class="hero"><div><h1>'+e(workspace?rows('organisations').find(o=>o.id===workspace)?.name||'Organisation':'Your ideas visible')+'</h1><p>Organise thoughts, spark conversations and create together.</p>'+(!canCreate()?'':'<div class="hero-actions">'+button('+ Create board','new','','primary')+button('Templates','templates')+'</div>')+'</div><div class="art" aria-hidden="true"><span class="note">'+icon('spark')+'</span><span class="note">'+icon('pen')+'</span><span class="note">'+icon('check')+'</span></div></div><div class="sectionhead"><h2>'+e(filter)+'</h2><input id="search" placeholder="Search boards…" value="'+e(query)+'" aria-label="Search boards"></div><div class="tiles">'+list.map(b=>'<article class="tile"><div class="thumb" style="'+colorVars(b.color)+'" data-act="open" data-id="'+e(b.id)+'" role="button" tabindex="0" aria-label="Open '+e(b.title)+'" aria-describedby="tile-preview-'+e(b.id)+'"><div class="tile-preview-content" id="tile-preview-'+e(b.id)+'">'+boardSnippet(b)+'</div></div><div class="tilebody"><h3 data-act="open" data-id="'+e(b.id)+'" tabindex="0">'+e(b.title)+'</h3><p>'+e(b.description||'No description')+'</p><div class="tilebottom"><span>'+e(b.layout)+' · '+data.posts.filter(p=>p.board_id===b.id).length+' posts</span><span class="tile-actions">'+button(b.favorite?'★':'☆','favorite','data-id="'+b.id+'" aria-label="Toggle favourite"','small ghost')+button('•••','manage','data-id="'+b.id+'" aria-label="Board management"','small ghost')+'</span></div></div></article>').join('')+'</div>'+(list.length?'':'<div class="empty">No boards found.</div>')+'</main></div>'}
function card(p,b){let comments=data.comments.filter(c=>c.post_id===p.id), count=data.reactions.filter(r=>r.post_id===p.id).length, url=safeUrl(p.url);return '<article class="post" data-post="'+p.id+'" draggable="'+(b.layout==='Columns'&&writer(b)&&(owner(b)||mine(p)))+'" style="'+colorVars(p.color)+(b.layout==='Freeform'?'left:'+Number(p.x||0)+'px;top:'+Number(p.y||0)+'px':'')+'"><div class="postmeta"><span>'+e(p.author)+' · '+new Date(p.created_at).toLocaleDateString()+(p.pinned?' · Pinned':'')+(p.status==='pending'?' · Pending approval':'')+'</span>'+((owner(b)||mine(p))&&!b.frozen?button('•••','postmenu','data-id="'+p.id+'" aria-label="Post options"','small ghost'):'')+'</div><h3>'+e(p.title||'Untitled')+'</h3><p>'+rich(p.body)+'</p>'+extras(p,b)+(url?(/\.(png|jpe?g|gif|webp|avif)([?#]|$)/i.test(url)?'<img src="'+e(url)+'" alt="Post attachment" loading="lazy">':/\.(mp4|webm|ogv|m4v)([?#]|$)/i.test(url)?'<video class="linked-video" controls playsinline preload="metadata" src="'+e(url)+'"></video>':'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">Open attachment ↗</a>'):'')+(p.location?'<p class="inline-icon">'+icon('pin')+e(p.location)+'</p>':'')+(owner(b)&&p.status==='pending'?button('Approve','approve','data-id="'+p.id+'"','small'):'')+'<div class="postfooter">'+(b.reactions?button('♡ '+count,'react','data-id="'+p.id+'" '+(!writer(b)?'disabled':''),'small'):'')+(b.comments?button('Comment '+comments.length,'comment','data-id="'+p.id+'" '+(!writer(b)?'disabled':''),'small'):'')+'</div>'+comments.map(c=>'<div class="comment"><strong>'+e(c.author)+'</strong> · '+e(c.body)+'</div>').join('')+'</article>'}
function boardView(b){let ps=postsFor(b);let can=writer(b), isOwner=owner(b), add=can?button(b.submissions_only?'Open submission form':'+ New post','add','','primary'):'';let content='';
if(slide>=0){let p=ps[slide];content='<div class="slides">'+(p?card(p,b):'<div class="empty">No posts</div>')+'</div><div class="actions" style="justify-content:center">'+button('← Previous','prev',''+(slide<=0?'disabled':''))+e((ps.length?slide+1:0)+' / '+ps.length)+button('Next →','next',slide>=ps.length-1?'disabled':'')+button('Exit slideshow','present')+'</div>'}
else if(b.layout==='Columns'){const named=sections(b), orphan=p=>!named.includes(p.section), group=(name,list)=>'<section class="column" data-section="'+e(name)+'"><div class="column-heading"><h2>'+e(name||'Unsectioned')+' <span class="muted">'+list.length+'</span></h2>'+(name&&admin(b)&&!b.frozen?button('×','section-delete','data-section="'+e(name)+'" aria-label="Delete column '+e(name)+'" title="Delete column"','small ghost'):'')+'</div><div class="cards">'+list.map(p=>card(p,b)).join('')+'</div>'+(can?button('+ Add post','add','data-section="'+e(name)+'"','cardadd'):'')+'</section>';content='<div class="columns">'+named.map(n=>group(n,ps.filter(p=>p.section===n))).join('')+(ps.some(orphan)?group('',ps.filter(orphan)):'')+(admin(b)&&!b.frozen?button('+ Add column','section','','section-add'):'')+'</div>'+(!named.length&&!ps.length?'<div class="empty">No columns or posts yet.</div>':'')}
else if(b.layout==='Table'){content='<div class="tablewrap"><table><thead><tr><th>Title</th><th>Response</th><th>Section</th><th>Author</th><th></th></tr></thead><tbody>'+ps.map(p=>'<tr><td>'+e(p.title)+'</td><td>'+e(p.body)+'</td><td>'+e(p.section)+'</td><td>'+e(p.author)+'</td><td>'+button('View','view','data-id="'+p.id+'"','small')+'</td></tr>').join('')+'</tbody></table></div>'}
else if(b.layout==='Freeform'){content='<div class="freeform">'+ps.map(p=>card(p,b)).join('')+'</div>'}
else if(isVisualLayout(b.layout)){content='<div id="visual-surface" class="visual-workspace"></div><details class="visual-posts"><summary>Board posts ('+ps.length+')</summary><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></details>'}
else if(b.layout==='Map'){content='<div id="geo-surface" class="geo-workspace"></div><div class="cards geo-cards">'+ps.map(p=>card(p,b)+(p.location?'<a href="https://www.openstreetmap.org/search?query='+encodeURIComponent(p.location)+'" target="_blank" rel="noopener noreferrer">View named location ↗</a>':'')).join('')+'</div>'}
else{content='<div class="'+b.layout.toLowerCase()+'"><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></div>'}
return '<div class="boardhead"><div class="actions">'+button('← Boards','home','','small ghost')+'<span class="muted">'+e(b.layout)+(b.frozen?' · Frozen':'')+'</span></div><h1>'+e(b.title)+'</h1><p>'+e(b.description)+'</p><div class="toolbar">'+add+(admin(b)?'<select id="layout" aria-label="Board layout" '+(b.frozen?'disabled':'')+'>'+select(layouts,b.layout)+'</select>'+button('Settings','settings'):'')+button('Share','share')+button('Present','present')+button('Export','export') +button('Insights','insights')+button('Activity','activity')+(aiAccount()&&admin(b)?button('AI studio','ai-studio'):'')+(owner(b)?button('Moderation','moderation'):'')+(host(b)?button('Members','members'):'')+button('Filters','filters')+'<input id="search" placeholder="Search posts…" value="'+e(query)+'" aria-label="Search posts"></div></div><div class="boardcontent" style="'+colorVars(b.color)+'">'+content+(ps.length||b.layout==='Columns'||isVisualLayout(b.layout)||b.layout==='Map'?'':'<div class="empty">No posts yet.</div>')+'</div>'}
const templateLayout=title=>({'Visual brainstorm':'Whiteboard','Concept map':'Mind Map','Geography exploration':'Map'})[title]||'Columns';
function templatePreview(title,layout){
 const sections=templates[title];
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
function dialog(title,form,submit,fn){closeAI();modal.innerHTML='<div class="modalhead"><h2>'+e(title)+'</h2>'+button('✕','close','','small ghost')+'</div><form id="form">'+form+(submit?'<button class="primary" type="submit">'+e(submit)+'</button>':'')+'</form>';if(!modal.open)modal.showModal();hydrateMedia(modal);$('#form').onsubmit=async ev=>{ev.preventDefault();try{await fn(new FormData(ev.target));modal.close();render()}catch(err){toast(err.message)}}}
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
function extras(p,b){const options=p.poll||[],votes=rows('poll_votes').filter(v=>v.post_id===p.id),feedback=rows('teacher_feedback').filter(f=>f.post_id===p.id);return (p.publish_at&&Date.parse(p.publish_at)>Date.now()?'<p class="muted">Scheduled: '+e(new Date(p.publish_at).toLocaleString())+'</p>':'')+Object.entries(p.answers||{}).filter(([k])=>fieldLabels(b).includes(k)).map(([k,v])=>'<p><strong>'+e(k)+':</strong> '+e(v)+'</p>').join('')+(p.media_path?attachmentPreview(p)+button('Open '+e(p.media_name||'media'),'media','data-id="'+p.id+'" type="button"'):'')+(options.length?'<div class="poll">'+options.map((v,i)=>button(e(v)+' · '+votes.filter(x=>x.choice===i).length,'vote','data-id="'+p.id+'" data-choice="'+i+'" '+(!writer(b)?'disabled':''),'small')).join('')+'</div>':'')+feedback.map(f=>'<p class="feedback"><strong>Private teacher feedback</strong> '+e(f.body)+'</p>').join('')+(owner(b)&&online?button('Private feedback','feedback','data-id="'+p.id+'"','small'):'')}
const inp=(name,label,value='',type='text')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'"></label>';
const area=(name,label,value='')=>'<label>'+label+'<textarea name="'+name+'">'+e(value)+'</textarea></label>';
const pick=(name,label,items,val)=>'<label>'+label+'<select name="'+name+'">'+select(items,val)+'</select></label>';
const check=(name,label,val)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(val?'checked':'')+'>'+label+'</label>';
async function mutate(table,method,obj){if(online){const payload={...obj};if(method==='POST'){if(table==='boards')payload.owner_id=uid();else payload.user_id=uid()}const result=await db.request(table,method,method==='POST'?'':'?id=eq.'+encodeURIComponent(obj.id),method==='DELETE'?undefined:payload);if(method!=='DELETE'&&!result.length)throw Error('Permission denied or record unavailable');data=await db.load()}else{let arr=data[table]||(data[table]=[]);if(method==='POST')arr.push(obj);else if(method==='PATCH')Object.assign(arr.find(x=>x.id===obj.id),obj);else data[table]=arr.filter(x=>x.id!==obj.id);save()}render()}
let lastDisplayName='';
function nextDisplayName(previous=lastDisplayName){lastDisplayName=randomDisplayName(previous);return lastDisplayName}
function confirmBoardDeletion(b){
 if(!b||!host(b))throw Error('Only the board owner or organisation administrator may delete this board.');
 dialog('Delete board?','<div class="board-delete-warning" id="board-delete-confirm"><strong>'+e(b.title)+'</strong><p>This permanently removes the board, its posts, comments, votes, and canvas content. Its joining codes and access will stop working. Archive instead if you want to keep it.</p>'+(online?'<small>Uploaded files become inaccessible through the board; stored file objects may remain in private storage.</small>':'')+'</div><label class="check"><input type="checkbox" name="delete-confirm" required> I understand this cannot be undone.</label>'+button('Cancel','close','type="button"'),'Delete board permanently',async f=>{
  if(!f.has('delete-confirm'))throw Error('Confirm permanent deletion first.');
  const currentBoard=rows('boards').find(x=>x.id===b.id);if(!currentBoard||!host(currentBoard))throw Error('Board unavailable or permission denied.');
  const submit=$('#form').querySelector('button[type="submit"]');submit.disabled=true;
  try{
   if(online){const removed=await db.request('boards','DELETE','?id=eq.'+encodeURIComponent(b.id));if(!Array.isArray(removed)||!removed.some(x=>x.id===b.id))throw Error('Board was not deleted. Check your permissions or reload.')}
   data=withoutBoard(data,b.id);save();
   localStorage.removeItem('ib-draft:'+uid()+':'+b.id);visualHistory.delete(uid()+':'+b.id);
   if(active===b.id){active=null;query='';filters={};slide=-1;history.replaceState(null,'',location.pathname)}
   toast('Board deleted');
  }finally{submit.disabled=false}
 });
}
const fieldRow=(label='')=>'<div class="field-editor-row"><input name="field-label" aria-label="Custom field label" placeholder="Field name" value="'+e(label)+'"><button type="button" class="small" data-remove-field aria-label="Remove field '+e(label||'new')+'">Remove</button></div>';
function editBoard(b){let isNew=!b; b=b||board();if(isNew){b={...b,...workspaceScope()};b.color=boardColors[appearance.scheme];}dialog(isNew?'Create a board':'Board settings',inp('title','Board title',b.title)+area('description','Description',b.description)+pick('layout','Layout',layouts,b.layout)+inp('color','Background',b.color,'color')+pick('visibility','Cloud access',['private','read','write'],b.visibility)+check('comments','Allow comments',b.comments)+check('reactions','Allow reactions',b.reactions)+check('moderation','Require approval for guest posts',b.moderation)+check('frozen','Freeze board',b.frozen)+check('blind','Blind submissions (reveal after submitting)',b.blind)+check('submissions_only','Submission-only form',b.submissions_only)+check('ai_enabled','Allow administrator AI tools on this board (BYOK)',b.ai_enabled)+inp('deadline','Submission deadline',localDate(b.deadline),'datetime-local')+'<fieldset class="field-editor"><legend>Custom fields</legend><div id="field-rows">'+fieldLabels(b).map(fieldRow).join('')+'</div><button type="button" id="add-field">+ Add field</button><small class="muted">Remove a field and save to hide it. Existing responses are retained.</small></fieldset>' +(!isNew?button('Manage sections','sections-manage','type="button"')+(host(b)?button('Delete board','board-delete','type="button" data-id="'+e(b.id)+'"','danger-button'):''):''),'Save board',async f=>{const obj={...b,title:f.get('title').trim()||'Untitled board',description:f.get('description'),layout:f.get('layout'),color:f.get('color'),visibility:f.get('visibility'),comments:f.has('comments'),reactions:f.has('reactions'),moderation:f.has('moderation'),frozen:f.has('frozen'),blind:f.has('blind'),submissions_only:f.has('submissions_only'),ai_enabled:f.has('ai_enabled'),deadline:f.get('deadline')?new Date(f.get('deadline')).toISOString():null,fields:[...new Set(f.getAll('field-label').map(v=>v.trim()).filter(Boolean))].map(label=>({label}))};await mutate('boards',isNew?'POST':'PATCH',obj);active=obj.id;query='';if(!online&&obj.visibility!=='private')toast('Access settings only apply in cloud mode')});$('#add-field').onclick=()=>{$('#field-rows').insertAdjacentHTML('beforeend',fieldRow());$('#field-rows').lastElementChild.querySelector('input').focus()};$('#field-rows').onclick=ev=>{if(ev.target.closest('[data-remove-field]'))ev.target.closest('.field-editor-row').remove()}}
const lines=v=>String(v||'').split(/\n/).map(x=>x.trim()).filter(Boolean);
const localDate=v=>v?new Date(Date.parse(v)-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
function editPost(b,p,section,preset={}){resetRecording();let isNew=!p,key='ib-draft:'+uid()+':'+b.id;const draft=isNew?JSON.parse(localStorage.getItem(key)||'null'):null;p=p||{...post(b.id,section??sections(b)[0]??''),...draft,...preset,author:draft?.author||nextDisplayName()};if(section!==undefined&&isNew)p.section=section;if(!contentSections(b).includes(p.section))p.section=contentSections(b)[0]??'';const fields=fieldLabels(b);
dialog(isNew?'New submission':'Edit post',inp('title','Title',p.title)+'<div class="formatbar">'+button('Bold','bold','type="button"')+button('Italic','italic','type="button"')+'</div>'+area('body','Your ideas',p.body)+'<div class="display-name-row">'+inp('author','Display name',p.author)+(isNew?button('↻','random-name','type="button" aria-label="Generate another display name" title="Generate another display name"','name-regenerate'):'')+'</div>'+sectionPicker(b,p.section)+inp('url','Attachment URL (https)',p.url,'url')+inp('location','Location (optional)',p.location)+(b.layout==='Map'||p.lat!=null||p.lng!=null?'<div class="geo-fields"><label>Latitude<input type="number" name="lat" step="any" min="-85.05113" max="85.05113" value="'+e(p.lat??'')+'"></label><label>Longitude<input type="number" name="lng" step="any" min="-180" max="180" value="'+e(p.lng??'')+'"></label></div>':'')+inp('color','Card colour',p.color,'color')+fields.map((label,i)=>inp('field'+i,e(label),(p.answers||{})[label]||'')).join('')+area('poll','Poll choices (one per line; optional)',(p.poll||[]).join('\n'))+inp('publish','Schedule publication',localDate(p.publish_at),'datetime-local')+(online?'<label>File or media (20 MB maximum)<input type="file" name="file"></label><label>Camera<input name="camera" type="file" accept="image/*" capture="environment"></label><label>Voice recording<input name="voice" type="file" accept="audio/*" capture></label><div class="formatbar">'+button('Record voice','record','type="button"')+'<span id="record-state" role="status"></span></div>':'')+(isNew?'<small class="muted">Draft auto-saves on this device.</small>':''),'Publish',async f=>{let obj={...p,title:f.get('title'),body:f.get('body'),author:f.get('author')||'Anonymous',section:f.get('section'),url:safeUrl(f.get('url')),location:f.get('location'),...(f.has('lat')?coordinates(f.get('lat'),f.get('lng')):{}),color:f.get('color'),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null};if(isNew){obj.status=b.moderation&&!owner(b)?'pending':'approved';obj.position=Date.now()/1000;obj.x=20+(data.posts.filter(x=>x.board_id===b.id).length%3)*270;obj.y=20+Math.floor(data.posts.filter(x=>x.board_id===b.id).length/3)*250}if(recorder?.state==='recording')throw Error('Stop recording before publishing');const file=recorded||['file','camera','voice'].map(n=>f.get(n)).find(x=>x?.size);if(online&&file)Object.assign(obj,await db.upload(b.id,file));await mutate('posts',isNew?'POST':'PATCH',obj);if(isNew)localStorage.removeItem(key);resetRecording()});if(isNew)$('#form').oninput=()=>{const f=new FormData($('#form'));localStorage.setItem(key,JSON.stringify({...Object.fromEntries(['title','body','author','section','url','location','color','lat','lng'].filter(n=>f.has(n)).map(n=>[n,f.get(n)])),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null}))}}
function bindColumns(b){if(!writer(b))return;document.querySelectorAll('.column .post').forEach(el=>{el.ondragstart=ev=>ev.dataTransfer.setData('text/plain',el.dataset.post)});document.querySelectorAll('.column').forEach(el=>{el.ondragover=ev=>ev.preventDefault();el.ondrop=ev=>{ev.preventDefault();const p=data.posts.find(x=>x.id===ev.dataTransfer.getData('text/plain'));if(!p||p.board_id!==b.id||!(owner(b)||mine(p)))return;const before=ev.target.closest('.post'),target=before&&data.posts.find(x=>x.id===before.dataset.post);mutate('posts','PATCH',{id:p.id,section:el.dataset.section,position:target?(target.position||0)-0.001:Date.now()/1000}).catch(err=>toast(err.message))}})}
function bindDrag(b){if(!writer(b))return;document.querySelectorAll('.freeform .post').forEach(el=>{let p=data.posts.find(x=>x.id===el.dataset.post);if(!owner(b)&&!mine(p))return;el.onpointerdown=ev=>{if(ev.target.closest('button,a,input'))return;let x=ev.clientX,y=ev.clientY,ox=p.x,oy=p.y;el.setPointerCapture(ev.pointerId);el.onpointermove=mv=>{el.style.left=Math.max(0,ox+mv.clientX-x)+'px';el.style.top=Math.max(0,oy+mv.clientY-y)+'px'};el.onpointerup=()=>{el.onpointermove=null;el.onpointerup=null;mutate('posts','PATCH',{id:p.id,x:parseInt(el.style.left),y:parseInt(el.style.top)}).catch(err=>toast(err.message))}}})}
function download(name,content,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function joinDialog(code=''){dialog('Join a board',inp('code','Joining code',code)+(!online?check('guest','Continue as guest',true):''),'Join',async f=>{const code=f.get('code').trim().toUpperCase();if(!/^([A-Z0-9]{8}|[A-F0-9]{32})$/.test(code))throw Error('Enter the 8-character joining code (or a legacy 32-character code)');if(!online){if(!db.cloud)throw Error('Cloud setup required');if(!f.has('guest'))throw Error('Sign in first or choose guest');await db.guest();try{data=await db.load();online=true;active=null;connect();render()}catch(err){await db.logout();throw err}}const result=await db.join(code);data=await db.load();active=typeof result==='string'?result:result?.board_id||result?.[0]?.board_id||result?.[0];if(!current())throw Error('Board unavailable');workspace=current().organisation_id||null;query='';history.replaceState(null,'',location.pathname+'#'+active);if(current().submissions_only&&writer(current()))setTimeout(()=>editPost(current()),0)})}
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
async function action(a,el){let b=current(),p=data.posts.find(x=>x.id===el?.dataset.id),target=data.boards.find(x=>x.id===el?.dataset.id);switch(a){
case 'nav-menu':navOpen=navOpen===el.dataset.menu?null:el.dataset.menu;syncNavMenus();return;
case 'sidebar-toggle':sidebarCollapsed=!sidebarCollapsed;localStorage.setItem('ib-sidebar-collapsed',String(sidebarCollapsed));syncSidebar();return;
case 'workspace':workspace=el.dataset.id||null;active=null;query='';filter='All boards';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'organisations':openOrganisation();return;
case 'join-org':joinOrganisation();return;
case 'mode':changeAppearance({dark:!appearance.dark});return;
case 'home':if(current())workspace=current().organisation_id||null;active=null;query='';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'filter':filter=el.dataset.value;query='';break;
case 'open':active=el.dataset.id;workspace=target?.organisation_id||null;query='';filters={};slide=-1;break;
case 'new':if(!canCreate())throw Error('Staff access or a registered personal account is required');editBoard();return;
case 'settings':if(!admin(b))throw Error('Administrator access required');editBoard(b);return;
case 'favorite':if(!admin(target))throw Error('Only administrators can change board favourites');await mutate('boards','PATCH',{id:target.id,favorite:!target.favorite});return;
case 'manage':if(!admin(target))throw Error('Administrator access required');dialog(target.title,button('Edit settings','manageedit','data-id="'+target.id+'" type="button"')+button('Duplicate board','duplicate','data-id="'+target.id+'" type="button"')+button(target.archived?'Restore':'Archive','archive','data-id="'+target.id+'" type="button"')+(host(target)?button('Delete board','board-delete','data-id="'+e(target.id)+'" type="button"','danger-button'):''),null);return;
case 'board-delete':confirmBoardDeletion(target);return;
case 'random-name':{const input=$('#form [name="author"]');if(input){input.value=nextDisplayName(input.value);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()}return;}
case 'manageedit':modal.close();editBoard(target);return;
case 'duplicate':modal.close();let sourceVisual=visualRows(target);let copy={...target,id:id(),title:target.title+' (copy)',created_at:now(),favorite:false,archived:false};await mutate('boards','POST',copy);for(let x of data.posts.filter(x=>x.board_id===target.id&&x.status==='approved')){await mutate('posts','POST',{...x,id:id(),board_id:copy.id,user_id:uid(),media_path:'',media_name:'',media_type:''})}const remap=new Map();for(const o of sourceVisual.filter(o=>o.kind!=='connector')){const newId=id();remap.set(o.id,newId);await mutate('visual_objects','POST',{...visualPayload(o),id:newId,board_id:copy.id})}for(const o of sourceVisual.filter(o=>o.kind==='connector'&&remap.has(o.payload.from)&&remap.has(o.payload.to)))await mutate('visual_objects','POST',{...visualPayload(o),id:id(),board_id:copy.id,payload:{from:remap.get(o.payload.from),to:remap.get(o.payload.to)}});return;
case 'archive':modal.close();await mutate('boards','PATCH',{id:target.id,archived:!target.archived});return;
case 'add':editPost(b,null,el.dataset.section);return;
case 'sections-manage':if(!admin(b)||b.frozen)throw Error('Board admin access required on an unfrozen board');dialog('Manage sections','<p>Changes to sections are saved separately from board settings. Removing a section preserves its posts and canvas objects.</p>'+b.sections.map(n=>'<div class="field-editor-row"><strong>'+e(n)+'</strong>'+button('Delete','section-delete','type="button" data-section="'+e(n)+'" aria-label="Delete column '+e(n)+'"')+'</div>').join('')+button('+ Add '+(b.layout==='Columns'?'column':'section'),'section','type="button"'),null,()=>{});return;
case 'section':if(!admin(b)||b.frozen)throw Error('Board admin access required');{const label=b.layout==='Columns'?'column':'section';dialog('New '+label,inp('name',label==='column'?'Column name':'Section name'),'Add '+label,async f=>{let s=f.get('name').trim();if(!s||s.length>300||b.sections.includes(s))throw Error('Choose a unique name (1–300 characters)');await mutate('boards','PATCH',{id:b.id,sections:[...b.sections,s]})});return;}
case 'section-delete':{if(!admin(b)||b.frozen)throw Error('Board admin access required');const name=el.dataset.section;if(!name||!b.sections.includes(name))throw Error('Section unavailable');dialog('Remove '+name,'<p>Posts and canvas objects in this section will move to the unsectioned area. Scoped members and active joining codes must be removed or reassigned first.</p>','Remove section',async()=>{if(online){await db.request('rpc/remove_board_section','POST','',{bid:b.id,section_name:name});data=await db.load()}else{for(const t of ['posts','visual_objects'])for(const o of rows(t))if(o.board_id===b.id&&o.section===name)o.section='';b.sections=b.sections.filter(s=>s!==name);save()}visualHistory.delete(uid()+':'+b.id);if(filters.section===name)delete filters.section;toast('Section removed; content preserved')});return;}
case 'postmenu':dialog('Post options',button('Edit','postedit','data-id="'+p.id+'" type="button"')+(owner(b)?button(p.pinned?'Unpin':'Pin','pin','data-id="'+p.id+'" type="button"'):'')+button('Delete post','postdelete','data-id="'+p.id+'" type="button"'),null);return;
case 'postedit':modal.close();editPost(b,p);return;
case 'postdelete':modal.close();if(confirm('Delete this post?'))await mutate('posts','DELETE',{id:p.id});return;
case 'pin':modal.close();await mutate('posts','PATCH',{id:p.id,pinned:!p.pinned});return;
case 'approve':await mutate('posts','PATCH',{id:p.id,status:'approved'});if(modal.open)modal.close();return;
case 'view':dialog('Post',card(p,b),null);return;
case 'react':{let r=data.reactions.find(r=>r.post_id===p.id&&r.user_id===uid());await mutate('reactions',r?'DELETE':'POST',r?{id:r.id}:{id:id(),post_id:p.id,user_id:uid()});return}
case 'comment':dialog('Add comment',inp('author','Name','Me')+area('body','Comment'),'Submit',async f=>{if(!f.get('body').trim())throw Error('Write a comment first');await mutate('comments','POST',{id:id(),post_id:p.id,author:f.get('author'),body:f.get('body'),created_at:now()})});return;
case 'share':if(online){shareDialog(b);return}dialog('Share board','<p class="muted">'+(online?'Users must sign in and have access. Set access in Settings.':'Local boards cannot be shared across devices. Configure Supabase first.')+'</p><input readonly value="'+e(location.origin+location.pathname+'#'+b.id)+'">'+button('Copy link','copy','type="button"'),null);return;
case 'copy':await navigator.clipboard.writeText(location.origin+location.pathname+'#'+b.id);toast('Link copied');return;
case 'present':slide=slide<0?0:-1;break;
case 'next':slide++;break;
case 'prev':slide=Math.max(0,slide-1);break;
case 'export':dialog('Export board',button('Excel workbook','xlsx','type="button"')+button('CSV spreadsheet','csv','type="button"')+button('JSON backup','json','type="button"')+button('Print / Save as PDF','print','type="button"'),null);return;
case 'csv':download('ideaboard.csv',csv(postsFor(b)),'text/csv');return;
case 'json':{let posts=postsFor(b);download('ideaboard.json',JSON.stringify({board:b,posts,visual_objects:visualRows(b),comments:data.comments.filter(c=>posts.some(p=>p.id===c.post_id)),reactions:data.reactions.filter(c=>posts.some(p=>p.id===c.post_id))},null,2),'application/json');return}
case 'print':modal.close();print();return;
case 'insights':{let posts=filteredPosts(data.posts,b,'',uid(),owner(b));dialog('Board insights','<p><strong>'+posts.length+'</strong> posts</p><p><strong>'+new Set(posts.map(p=>p.user_id||p.author)).size+'</strong> contributors</p><p><strong>'+data.comments.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> comments</p><p><strong>'+data.reactions.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> reactions</p><h3>Posts per contributor</h3>'+Object.entries(posts.reduce((acc,p)=>(acc[p.author]=(acc[p.author]||0)+1,acc),Object.create(null))).map(([name,n])=>'<p>'+e(name)+' · '+n+'</p>').join(''),null);return}
case 'auth':closeAI();if(online){online=false;workspace=null;realtime=false;unread=0;visualHistory.clear();await db.logout();data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();active=null;break}if(!db.cloud){dialog('Connect Supabase','<p>Configure the public project URL and key in config.js, then run the SQL migration. See README.md. Local data is not uploaded automatically.</p>',null);return}dialog('Cloud sign in',inp('email','Email','','email')+inp('password','Password','','password')+check('signup','Create account instead',false),'Continue',async f=>{let s=await db.login(f.get('email'),f.get('password'),f.has('signup'));if(!s.access_token){toast('Check your email to confirm your account');return}try{data=await db.load();online=true;connect()}catch(err){await db.logout();throw err}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null});return;
case 'xlsx':download('ideaboard.xlsx',xlsx(postsFor(b),b),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return;
case 'join':closeAI();joinDialog();return;
case 'templates':templateGallery();return;
case 'filters':dialog('Advanced filters',pick('section','Section',['',...sections(b)],filters.section||'')+pick('status','Status',['','approved','pending'],filters.status||'')+inp('author','Author contains',filters.author||''),'Apply',async f=>{filters=Object.fromEntries(f)});return;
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
case 'media':{const url=await db.mediaUrl(p.media_path),src=e(url),tag=p.media_type?.startsWith('image/')?'img':p.media_type?.startsWith('audio/')?'audio':p.media_type?.startsWith('video/')?'video':'';dialog('Media attachment',(tag==='img'?'<img class="preview-media" src="'+src+'" alt="Attachment">':tag?'<'+tag+' class="preview-media" controls src="'+src+'"></'+tag+'>':'')+'<a href="'+src+'" target="_blank" rel="noopener noreferrer">Open or download '+e(p.media_name)+'</a>',null);return}
case 'record':await toggleRecording(el);return;
case 'bold':case 'italic':{let input=$('#form textarea[name="body"]'),mark=a==='bold'?'**':'__';input.setRangeText(mark+input.value.slice(input.selectionStart,input.selectionEnd)+mark,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();return}
case 'roadmap':dialog('Release roadmap','<p>Collaboration, classroom, visual workspaces, BYOK AI and institutional workspaces are available. See README for deployment and testing.</p>',null);return;
case 'ai-studio':openAI(b);return;
case 'close':closeAI();resetRecording();modal.close();return;
}render()}
document.addEventListener('click',ev=>{let el=ev.target.closest('[data-act]');if(navOpen&&(!ev.target.closest('.nav-menu')||(el&&!['nav-menu','mode'].includes(el.dataset.act))))closeNavMenu();if(!el)return;ev.preventDefault();action(el.dataset.act,el).catch(err=>toast(err.message))});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&navOpen){ev.preventDefault();closeNavMenu(true);return}if(ev.key==='Enter'&&ev.target.matches('[data-act]:not(button)'))ev.target.click()});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){query=ev.target.value;let pos=ev.target.selectionStart;render();$('#search').focus();$('#search').setSelectionRange(pos,pos)}});
document.addEventListener('change',ev=>{if(ev.target.id==='font-size'){changeAppearance({fontSize:Number(ev.target.value)});return}if(ev.target.id==='scheme-select'){changeAppearance({scheme:ev.target.value});return}if(ev.target.id==='layout')mutate('boards','PATCH',{id:active,layout:ev.target.value}).catch(err=>toast(err.message))});
globalThis.addEventListener?.('resize',syncNavMenus);
modal.addEventListener?.('cancel',()=>{closeAI();resetRecording()});
modal.addEventListener?.('close',()=>{if(!modal.open){closeAI();mediaObservers.get(modal)?.disconnect()}});
syncAppearance();
try{data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();data.visual_objects||=[];save();if(db.cloud&&location.hash.includes('access_token='))await db.acceptAuthCallback();else if(db.cloud&&/^#(?:error|error_code)=/.test(location.hash))await db.acceptAuthCallback();if(db.cloud&&db.user()){data=await db.load();online=true;connect()}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null}catch(err){online=false;toast(err.message)}render();if(location.hash.startsWith('#join='))joinDialog(location.hash.slice(6));if(location.hash.startsWith('#orgjoin='))joinOrganisation(location.hash.slice(9));setInterval(()=>refresh(true),5000);

