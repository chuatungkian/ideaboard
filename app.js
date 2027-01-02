import {boardInvitation,boardLinkAudience} from './ease-of-use.js?v=1.8.0';
import {publicationURL,validLink as validPublicationLink} from './publication-model.js?v=1.7.3';
import {createPublishingStudio} from './publishing-studio.js?v=1.7.4';
import {createKnowledgeHub} from './knowledge-hub.js?v=1.7.0';
import {createPhase19} from './phase19.js?v=1.7.0';
import {applyRules as phase19Rules} from './phase19-model.js?v=1.7.0';
import {sortBoards,readPins,togglePin,normalizeDesign,applyBoardDesign,boardFonts,visibleModes,previewPosts,validExpiry} from './effortless.js?v=1.7.0';
import {createPhase18,applyAccessibility} from './phase18.js?v=1.4.1';
import {createPhase17,recordLocalVersion} from './phase17.js?v=1.7.0';
import {densities,densityDescriptions,readDensity,writeDensity,needsExcerpt} from './phase16-model.js?v=1.3.0';
import {linkedPostPreviews,previewText,connectionTitle} from './post-preview.js?v=1.2.4';
import {knowledgeCounts} from './connected-knowledge.js?v=1.2.2';
import {published,sameWorkspace,hasUploads,copyPayload,localMirrorRows,postHash,parsePostHash} from './cross-board.js?v=1.2.1';
import {modes,modeDescriptions,templateGroups,contextualActions,readPreferences,setPreferences,searchCommands,allowedPins} from './phase14-model.js?v=1.2.0';
import {composePost} from './phase14-ui.js?v=1.8.0';
import {createPhase13} from './phase13-workspace.js?v=1.7.0';
import {boardContext} from './ai-core.js?v=1.7.0';
import {columnLabel,computeCell,parseClipboard,cellStyle,folderPath,safeSettings,contentBackup} from './phase12-model.js?v=1.1.0';
import {countryNames} from './atlas.js';
import {readBoundary} from './map-boundary.js?v=1.7.2';
import {bindPlaceSearch,mapPostCoordinates,placeZoom} from './map-places.js?v=1.7.2';
import {tableColumns,cellText,cellPatch} from './table-model.js';
import {readRecent,rememberRecent,recentlyViewed} from './recent-boards.js?v=0.10.1';
import {patchRecord,pollDelay,realtimeEligible} from './phase9h-sync.js?v=0.9.2';
import {createSharedText} from './phase9-crdt.js?v=1.7.0';
import {createLearning} from './phase9-learning.js?v=1.7.0';
import {coalesce} from './phase9-infra.js?v=0.9.0';
import {createPhase8} from './phase8.js?v=1.7.3';
import {classroom,personalSnapshot,offlineState,storeOffline,offlineData,queuePost} from './phase8-model.js?v=0.8.0';
import {readLocalBoards,transferCandidates,transferPayload} from './local-transfer.js?v=0.8.0';
import {createVault} from './ai-vault.js?v=0.6.3';
import {attachments,appearanceStyle,validColor,tags,sanitizeHTML,plainHTML,linkCard,contentExtras,importRows,menuPlacement,richFonts,richSizes} from './phase7.js?v=1.7.4';
import {parseCsv,parseXlsx} from './org-backup.js?v=1.7.3';
import {icon} from './icons.js?v=0.10.3';
import {mountOrganisation} from './org-ui.js?v=1.7.3';
import {orgRole,staff,tenantBoardRole,inWorkspace,aiPermitted} from './org-model.js?v=1.7.0';
import {mountAI} from './ai-ui.js?v=1.7.3';
import {mountVisual,isVisualLayout} from './visual.js?v=1.7.3';
import {focusMapPost,mountGeography} from './geo.js?v=1.7.2';
import {coordinates} from './visual-model.js?v=0.8.0';
import {templates,rich,roleFor,scopedSections,filteredPosts,comparePostOrder,gridDropRank,boardPreviewPosts,xlsx,xlsxRows,qrSvg} from './features.js?v=1.7.0';
import {layouts,colors,id,now,board,post,escapeHtml as e,safeUrl,appBaseURL,visiblePosts,csv,randomDisplayName,withoutBoard} from './model.js?v=1.7.4';
import * as db from './backend.js?v=1.8.0';
import {themes,labels,boardColors,fontSizes,backgroundStyles,backgroundLabels,artisticStyles,paletteLabels,initialTheme,storeTheme,applyTheme,colorVars} from './theme.js?v=1.4.7';
let linkPeek=null,peekAnchor=null,peekPinned=false,peekTimer=null;
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal');
let appearance=initialTheme(localStorage,matchMedia('(prefers-color-scheme: dark)').matches);
function syncAppearance(){applyTheme(document.documentElement,appearance);applyAccessibility();const toggle=$('#mode-toggle');if(toggle){toggle.innerHTML=icon(appearance.dark?'sun':'moon');toggle.setAttribute('aria-pressed',String(appearance.dark));toggle.setAttribute('aria-label',appearance.dark?'Switch to light mode':'Switch to dark mode');toggle.title=toggle.getAttribute('aria-label')}const scheme=$('#scheme-select');if(scheme)scheme.value=appearance.scheme;const size=$('#font-size');if(size)size.value=String(appearance.fontSize);const bg=$('#background-style');if(bg)bg.value=appearance.backgroundStyle;const intensity=$('#pattern-intensity');if(intensity){intensity.value=String(appearance.patternIntensity);intensity.disabled=appearance.backgroundStyle==='plain';}const amount=$('#pattern-intensity-value');if(amount)amount.textContent=appearance.patternIntensity+'%';const artControls=$('#artwork-controls');if(artControls)artControls.hidden=!artisticStyles.includes(appearance.backgroundStyle);const palette=$('#art-palette');if(palette)palette.value=appearance.artPalette;const weight=$('#stroke-weight');if(weight)weight.value=String(appearance.strokeWeight);const weightDisplay=$('#stroke-weight-value');if(weightDisplay)weightDisplay.textContent=appearance.strokeWeight+'%';document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--page').trim();mountBoardDesign(current())}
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
function toast(message,undo){
 const box=$('#toast');box.textContent=message;box.style.display='block';
 if(undo){
  const button=document.createElement('button');button.type='button';button.textContent='Undo';
  button.onclick=async()=>{button.disabled=true;try{
   if(typeof undo==='function')await undo();
   else{const b=current();if(!b)throw Error('Open the board to undo this change.');await undoBoard(b,false,undo)}
   toast('Change undone');
  }catch(err){toast(err.message)}};
  box.append(button);
 }
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.style.display='none',undo?12000:3500);
}
function save(){if(!online){localStorage.setItem('ideaboard-v1',JSON.stringify(data));scheduleLocalBackup()}}
function current(){return data.boards.find(b=>b.id===active)}
const rows=t=>data[t]||[];
const uiPrefs=()=>readPreferences(localStorage,uid(),workspace);
const updateUI=p=>setPreferences(localStorage,uid(),workspace,p);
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
let mirrorRequest=0;
async function refreshMirrors(){
 const panel=$('#post-mirror-panel'),b=current(),account=uid(),seq=++mirrorRequest;
 if(!panel||!b||slide>=0)return;
 if(online&&(offlineActive||!navigator.onLine)){panel.hidden=true;panel.replaceChildren();return}
 try{
  const result=online?await db.request('live_post_mirrors','GET','?board_id=eq.'+b.id+'&order=id.asc&limit=200'):localMirrorRows(rows('post_mirrors'),rows('posts'),rows('boards'),b.id);
  if(seq!==mirrorRequest||!panel.isConnected||current()?.id!==b.id||uid()!==account)return;
  const visible=result.filter(m=>contentSections(b).includes(m.section)&&(!query||[m.title,m.body,m.author].join(' ').toLowerCase().includes(query.toLowerCase()))&&(!filters.section||m.section===filters.section)&&filters.archived!=='true');
  const html=visible.length?'<h2>'+icon('link')+' Live mirrored posts <small>'+visible.length+'</small></h2><div class="mirror-grid">'+visible.map(m=>'<article class="mirror-card"><div class="mirror-meta"><span>'+icon('link')+' Live mirror · '+e(m.section||'Unsectioned')+'</span></div><h3>'+e(m.title||'Untitled')+'</h3><div class="rich-body">'+(m.body_html?sanitizeHTML(m.body_html):rich(m.body))+'</div><small>'+e(m.author||'')+'</small><div class="actions">'+button('Open original','cross-open','type="button" data-id="'+e(m.source_post)+'"')+(owner(b)&&writer(b)?button('Remove mirror','cross-remove','type="button" data-id="'+e(m.id)+'"'):'')+'</div></article>').join('')+'</div>':'';
  if(panel.innerHTML!==html)panel.innerHTML=html;panel.hidden=!visible.length;
 }catch(err){if(seq===mirrorRequest&&panel.isConnected){panel.replaceChildren();panel.hidden=true}}
}
let connectionCache=null,connectionRequest=0;
const previewOpenState=new Map();
function connectionButtons(p,b,expanded=false){return '<div class="ck-post-actions" data-connection-post="'+e(p.id)+'"><div class="ck-post-controls">'+(writer(b)&&(owner(b)||mine(p))&&published(p)?button(icon('link')+'<span>Connect</span>','cross-link','type="button" data-id="'+e(p.id)+'" aria-label="Add connection to '+e(p.title||'Untitled')+'" title="Add connection"','ck-connect-button'):'')+'<span class="ck-counts"></span></div><details class="p16-connection-details" hidden '+(expanded||(previewOpenState.get(uid()+':'+b.id+':'+p.id)??postDensity()==='expanded')?'open':'')+'><summary>Link previews</summary><div class="linked-previews" hidden></div></details></div>'}
function localConnectionData(ids){
 const boards=rows('boards').filter(x=>inWorkspace(x,workspace)&&!x.presentation?.recycle&&!x.archived),boardIds=new Set(boards.map(x=>x.id)),posts=rows('posts').filter(p=>boardIds.has(p.board_id)),visible=new Set(posts.map(p=>p.id));
 let links=[];try{links=JSON.parse(localStorage.getItem('ib-p13-local:knowledge_edges')||'[]')}catch{}
 links=links.filter(x=>visible.has(x.source_post)&&(visible.has(x.target_post)||boardIds.has(x.target_board)));
 const mirrors=rows('post_mirrors').filter(x=>visible.has(x.source_post)&&boardIds.has(x.board_id)&&posts.find(p=>p.id===x.source_post)?.board_id!==x.board_id);
 return {counts:knowledgeCounts(ids,links,mirrors),previews:linkedPostPreviews(ids,links,boards,posts)}
}
const previewFields='id,board_id,title,body,status,archived,publish_at,created_at';
async function linkedRows(table,field,ids,select,extra=''){
 const found=[];for(let i=0;i<ids.length;i+=40){const part=ids.slice(i,i+40).join(',');found.push(...await db.request(table,'GET','?'+field+'=in.('+part+')&select='+select+extra+'&limit=200'))}return found
}
async function cloudConnectionData(ids){
 let links=[],mirrors=[];
 for(let i=0;i<ids.length;i+=40){const part=ids.slice(i,i+40).join(',');const [a,z]=await Promise.all([db.request('knowledge_edges','GET','?or=(source_post.in.('+part+'),target_post.in.('+part+'))&select=id,source_post,target_post,target_board,target_document&limit=1000'),db.request('post_mirrors','GET','?source_post=in.('+part+')&select=id,source_post&limit=1000')]);links.push(...a);mirrors.push(...z)}
 links=[...new Map(links.map(x=>[x.id,x])).values()];
 const wanted=new Set(ids),targetIds=new Set(),boardIds=new Set(),docIds=new Set();
 // Bound preview lookups independently from connection counts.
 for(const edge of links){if(wanted.has(edge.source_post)){if(edge.target_post)targetIds.add(edge.target_post);if(edge.target_board)boardIds.add(edge.target_board);if(edge.target_document)docIds.add(edge.target_document)}if(wanted.has(edge.target_post))targetIds.add(edge.source_post)}
 const [targets,documents]=await Promise.all([linkedRows('posts','id',[...targetIds].slice(0,200),previewFields),linkedRows('shared_documents','id',[...docIds].slice(0,80),'id,board_id,title')]);
 const directBoards=[...boardIds].slice(0,80);
 const boards=await linkedRows('boards','id',[...new Set([...directBoards,...targets.map(p=>p.board_id),...documents.map(d=>d.board_id)])],'id,title,description,layout,color,archived,presentation,organisation_id');
 const visibleBoards=boards.filter(b=>inWorkspace(b,workspace)&&!b.archived&&!b.presentation?.recycle);
 const sampleBoards=directBoards.filter(id=>visibleBoards.some(b=>b.id===id));
 const samples=await linkedRows('posts','board_id',sampleBoards,previewFields,'&status=eq.approved&archived=eq.false&order=created_at.desc');
 const posts=[...new Map([...targets,...samples].map(p=>[p.id,p])).values()];
 return {counts:knowledgeCounts(ids,links,mirrors),previews:linkedPostPreviews(ids,links,visibleBoards,posts,3,documents)}
}
function linkedAction(x){return x.kind==='board'?'cross-preview-board':x.kind==='document'?'cross-preview-document':'cross-peek'}
function linkedAttrs(x){return ' type="button" data-id="'+e(x.id)+'" data-board="'+e(x.boardId)+'"'}
function linkedTitleButtons(list){return list.map(x=>button(icon(x.kind==='board'?'grid':x.kind==='document'?'edit':'link')+'<span>'+e(connectionTitle(x.title))+'</span>',linkedAction(x),linkedAttrs(x)+' aria-label="Connection: '+e(x.title)+'" title="'+e(x.title)+'"','ck-count ck-count-link ck-named-link')).join('')}
function linkedPreviewHTML(list){
 return list.map(x=>{const label=x.kind==='board'?'Linked board':x.kind==='document'?'Linked document':x.direction==='incoming'?'Linked from post':'Linked post';
 return '<button type="button" class="linked-preview" data-act="'+linkedAction(x)+'" data-id="'+e(x.id)+'" data-board="'+e(x.boardId)+'" aria-label="Open linked '+x.kind+' '+e(x.title)+'"><span class="linked-preview-meta">'+icon(x.kind==='board'?'grid':'file-text')+'<span>'+label+(x.kind==='board'&&x.layout?' · '+e(x.layout):'')+'</span>'+icon('arrow-right')+'</span><strong>'+e(previewText(x.title,110))+'</strong>'+(x.kind!=='board'?'<small>'+e(previewText(x.boardName,100))+'</small>':'')+(x.description?'<span class="linked-preview-description">'+e(previewText(x.description))+'</span>':'')+(x.samples.length?'<span class="linked-preview-samples">'+x.samples.map(p=>'<span><b>'+e(previewText(p.title,65))+'</b>'+(p.body?'<small>'+e(previewText(p.body,80))+'</small>':'')+'</span>').join('')+'</span>':'')+'</button>'}).join('')
}
async function refreshConnectionBadges(force=false){
 const b=current(),account=uid(),scope=workspace;if(!b)return;
 const nodes=[...document.querySelectorAll('.ck-post-actions[data-connection-post]:not(.linked-focus-card .ck-post-actions)')],ids=[...new Set(nodes.map(x=>x.dataset.connectionPost))].filter(id=>rows('posts').some(p=>p.id===id&&p.board_id===b.id)).slice(0,200);if(!ids.length)return;
 const key=account+':'+b.id+':'+ids.join(','),ticket=++connectionRequest;
 function apply(result){if(current()?.id!==b.id||uid()!==account||workspace!==scope||ticket!==connectionRequest)return;
 for(const node of document.querySelectorAll('.ck-post-actions[data-connection-post]:not(.linked-focus-card .ck-post-actions)')){const countsBox=node.querySelector('.ck-counts'),preview=node.querySelector('.linked-previews'),c=result.counts.get(node.dataset.connectionPost);if(!countsBox||!preview)continue;const pid=e(node.dataset.connectionPost),list=result.previews.get(node.dataset.connectionPost)||[],html=linkedTitleButtons(list)+(c?.connections?button(icon('more'),'cross-connections','type="button" data-id="'+pid+'" aria-label="Manage connections" title="Manage connections"','ck-count ck-manage-link'):'')+(c?.mirrors?button(icon('refresh')+'<span>'+c.mirrors+' live mirror'+(c.mirrors===1?'':'s')+'</span>','cross-connections','type="button" data-id="'+pid+'"','ck-count ck-count-mirror'):'');if(countsBox.innerHTML!==html)countsBox.innerHTML=html;const cards=linkedPreviewHTML(result.previews.get(node.dataset.connectionPost)||[]);if(preview.innerHTML!==cards)preview.innerHTML=cards;preview.hidden=!cards;const detail=preview.closest('.p16-connection-details');if(detail)detail.hidden=!cards}
 }
 const empty={counts:new Map(),previews:new Map()};
 if(!online){apply(localConnectionData(ids));return}if(offlineActive||!navigator.onLine){apply(empty);return}
 if(!force&&connectionCache?.key===key&&Date.now()-connectionCache.time<10000){try{apply(await connectionCache.promise)}catch{apply(empty)}return}
 const promise=cloudConnectionData(ids);
 connectionCache={key,time:Date.now(),promise};try{apply(await promise)}catch{if(connectionCache?.promise===promise)connectionCache=null;apply(empty)}
}
function crossDestination(p,kind){
 const source=current();if(!source||p?.board_id!==source.id||!published(p))throw Error('Choose a published post');
 if(online&&offlineActive)throw Error('Connect to the cloud first');
 const account=uid(),candidates=rows('boards').filter(b=>b.id!==source.id&&sameWorkspace(source,b)&&!b.archived&&!b.presentation?.recycle&&writer(b)&&(kind==='copy'||owner(b))&&(kind!=='move'||owner(source)));
 if(!candidates.length)throw Error('No eligible boards in this workspace');
 if(kind==='move'&&hasUploads(p))throw Error('Uploaded files are bound to the original board. Copy the text or use a live mirror instead.');
 const title={copy:'Copy to board',move:'Move to board',mirror:'Live mirror'}[kind];
 const note={copy:'Creates a separate post with content and poll choices. Files, comments, votes, feedback and board-specific answers are not copied.',move:'Moves the original post and its linked records (including comments, votes and feedback). Destination participants may gain access. Uploaded files cannot be moved.',mirror:'Shows the original content on another board, updating automatically. Viewers must have access to both boards; edit through Open original.'}[kind];
 dialog(title,'<p>'+e(note)+'</p><label>Destination board<select name="destination" required>'+candidates.map(b=>'<option value="'+e(b.id)+'">'+e(b.title)+'</option>').join('')+'</select></label><label>Destination section<select name="section"></select></label>'+(kind==='move'?'<label><input type="checkbox" name="confirm" required> I understand this changes where the original post is visible.</label>':''),title,async f=>{
 const dst=rows('boards').find(b=>b.id===f.get('destination')),section=String(f.get('section')||''),fresh=rows('posts').find(x=>x.id===p.id);
 if(uid()!==account||current()?.id!==source.id||!fresh||!published(fresh)||!dst||!candidates.some(b=>b.id===dst.id)||!contentSections(dst).includes(section)||!writer(dst))throw Error('Post or destination access changed');
 if(kind==='copy'){const payload=copyPayload(fresh,dst.id,section,id(),now(),dst.moderation&&!owner(dst));await mutate('posts','POST',payload,false)}
 else if(kind==='move'){
 if(!f.has('confirm')||!owner(source)||!owner(dst)||hasUploads(fresh))throw Error('Move is not permitted');
 const before={board_id:source.id,section:fresh.section,position:fresh.position??0,pinned:Boolean(fresh.pinned)};
 const patch={board_id:dst.id,section,position:Date.now()/1000,pinned:false};
 const moved=await moveBetweenBoards(fresh,patch);
 connectionCache=null;refreshConnectionBadges(true);
 toast('Post moved',async()=>{
  if(account!==uid()||offlineActive)throw Error('Reconnect with the same account to undo this move.');
  const original=rows('boards').find(b=>b.id===source.id),destination=rows('boards').find(b=>b.id===dst.id);
  if(!original||!destination||!owner(original)||!writer(original)||!owner(destination)||!writer(destination)||!contentSections(original).includes(before.section))throw Error('Board or section access changed.');
  const latest=online?moved:rows('posts').find(post=>post.id===moved.id);
  if(!latest||!online&&Object.keys(patch).some(key=>latest[key]!==patch[key]))throw Error('Post changed since the move.');
  await moveBetweenBoards(latest,before);connectionCache=null;render();
 });
 return;
 }else{
 if(!owner(dst)||!(owner(source)||mine(fresh))||!writer(source))throw Error('Source ownership and destination manager access required');
 const payload={id:id(),source_post:fresh.id,board_id:dst.id,section,user_id:uid()};
 if(online)await db.request('post_mirrors','POST','',payload);else{if(rows('post_mirrors').some(m=>m.source_post===fresh.id&&m.board_id===dst.id))throw Error('Already mirrored on this board');(data.post_mirrors||=[]).push(payload);save()}
 }
 connectionCache=null;refreshConnectionBadges(true);toast(title+' complete');
 });
 const select=$('#form [name=destination]'),sectionsSelect=$('#form [name=section]');const update=()=>{const dst=candidates.find(b=>b.id===select.value);sectionsSelect.innerHTML=contentSections(dst).map(v=>'<option value="'+e(v)+'">'+e(v||'No section')+'</option>').join('')};select.onchange=update;update();
}
async function moveBetweenBoards(post,patch){
 if(!online){const moved={...post,...patch};Object.assign(rows('posts').find(item=>item.id===post.id),patch);save();return moved}
 const result=await db.request('posts','PATCH','?id=eq.'+post.id+'&board_id=eq.'+post.board_id+(post.updated_at?'&updated_at=eq.'+encodeURIComponent(post.updated_at):''),patch);
 if(!result.length)throw Error('Post changed or access denied');
 await reloadCurrent();return result[0];
}
// A linked-post peek never changes active, workspace, board data, hash or history.
let peekRequest=0;
async function peekLinkedPost(el){
 const request=++peekRequest,wasOpen=modal.open,oldPanel=modal.firstElementChild;
 const account=uid(),bid=active,scope=workspace,sourceNode=el.closest('[data-connection-post]'),origin=sourceNode?.closest('[data-linked-origin]')?.dataset.linkedOrigin||sourceNode?.dataset.connectionPost,pid=el.dataset.id;
 if(!origin||!pid||!rows('posts').some(p=>p.id===origin&&p.board_id===bid))throw Error('Original post unavailable');
 if(pid===origin){await action('view',{dataset:{id:origin}});return}
 if(online&&(offlineActive||!navigator.onLine))throw Error('Connect to the cloud to preview this post');
 const target=online?(await db.request('posts','GET','?id=eq.'+encodeURIComponent(pid)+'&limit=1'))[0]:rows('posts').find(p=>p.id===pid);
 if(!published(target))throw Error('Post unavailable');
 const board=online?(await db.request('boards','GET','?id=eq.'+encodeURIComponent(target.board_id)+'&limit=1'))[0]:rows('boards').find(b=>b.id===target.board_id);
 if(!board||!inWorkspace(board,scope)||board.archived||board.presentation?.recycle)throw Error('Board unavailable');
 const connections=online?await cloudConnectionData([pid]).catch(()=>({previews:new Map()})):localConnectionData([pid]);
 if(request!==peekRequest||uid()!==account||active!==bid||workspace!==scope||!el.isConnected||modal.open!==wasOpen||wasOpen&&modal.firstElementChild!==oldPanel||online&&(offlineActive||!navigator.onLine))return;
 const list=connections.previews.get(pid)||[];
 const content=linkedReadCard(target,board,origin,list)+
 '<div class="linked-focus-actions">'+button(icon('arrow-right')+'<span>Open on its board</span>','cross-open','type="button" data-id="'+e(pid)+'"')+'</div>';
 dialog('Linked post',content,null);setPeekHeader(origin,'post-focus','Close linked post');
}
function linkedReadCard(target,board,origin,list=[],expand=false){
 const url=safeUrl(target.url),media=attachments(target);
 return '<article class="post linked-focus-card" data-post="'+e(target.id)+'" data-linked-origin="'+e(origin)+'" style="'+colorVars(target.color)+'">'+
 '<div class="linked-focus-meta"><span>'+e(board.title||'Board')+'</span><small>'+e(target.author||'')+(target.created_at?' · '+new Date(target.created_at).toLocaleDateString():'')+'</small></div>'+(expand&&published(target)?'<div class="linked-expand" data-connection-post="'+e(target.id)+'">'+button(icon('maximize'),'cross-peek','type="button" data-id="'+e(target.id)+'" aria-label="Focus linked post '+e(target.title||'Untitled')+'" title="Focus post"','small ghost')+'</div>':'')+'<h3>'+e(target.title||'Untitled')+'</h3><div class="rich-body">'+(target.body_html?sanitizeHTML(target.body_html):rich(target.body))+'</div>'+contentExtras(target)+
 Object.entries(target.answers||{}).filter(([k])=>fieldLabels(board).includes(k)).map(([k,v])=>'<p><strong>'+e(k)+':</strong> '+e(v)+'</p>').join('')+
 media.map(a=>attachmentPreview(a)||'<p class="muted">'+icon('file-text')+' '+e(a.media_name||'Attachment')+'</p>').join('')+
 (url?(/\.(png|jpe?g|gif|webp|avif)([?#]|$)/i.test(url)?'<img src="'+e(url)+'" alt="Post attachment" loading="lazy">':/\.(mp4|webm|ogv|m4v)([?#]|$)/i.test(url)?'<video class="linked-video" controls playsinline preload="metadata" src="'+e(url)+'"></video>':'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+e(url)+'</a>'):'')+
 (target.location?'<p class="inline-icon">'+icon('pin')+e(target.location)+'</p>':'')+
 (list.length?'<div class="ck-post-actions" data-connection-post="'+e(target.id)+'"><div class="ck-counts">'+linkedTitleButtons(list)+'</div><div class="linked-previews">'+linkedPreviewHTML(list)+'</div></div>':'')+'</article>';
}
function setPeekHeader(origin,kind,closeTitle){
 modal.dataset.studioPanel=kind;const head=modal.querySelector('.modalhead');head.classList.add('linked-focus-head');head.querySelector('button').title=closeTitle;
 head.insertAdjacentHTML('afterbegin',button(icon('arrow-left')+'<span>Back to original post</span>','view','type="button" data-id="'+e(origin)+'"','linked-back'));head.querySelector('.linked-back').focus();
}
let boardPeekCleanup=null;
function closeBoardPeek(){boardPeekCleanup?.();boardPeekCleanup=null}
async function peekPages(table,bid,extra=''){
 const all=[];for(let offset=0;;offset+=500){const batch=await db.request(table,'GET','?board_id=eq.'+encodeURIComponent(bid)+extra+'&order=id.asc&limit=500&offset='+offset);all.push(...batch);if(batch.length<500)return all}
}
async function peekLinkedBoard(el){
 const request=++peekRequest,wasOpen=modal.open,oldPanel=modal.firstElementChild,account=uid(),bid=active,scope=workspace,sourceNode=el.closest('[data-connection-post]'),origin=sourceNode?.closest('[data-linked-origin]')?.dataset.linkedOrigin||sourceNode?.dataset.connectionPost,targetId=el.dataset.id;
 if(!origin||!targetId||!rows('posts').some(p=>p.id===origin&&p.board_id===bid))throw Error('Original post unavailable');
 if(online&&(offlineActive||!navigator.onLine))throw Error('Connect to the cloud to preview this board');
 const target=online?(await db.request('boards','GET','?id=eq.'+encodeURIComponent(targetId)+'&limit=1'))[0]:rows('boards').find(b=>b.id===targetId);
 if(!target||!inWorkspace(target,scope)||target.archived||target.presentation?.recycle)throw Error('Board unavailable');
 const [raw,objects,mirrors,documents,members]=online?await Promise.all([
  peekPages('posts',targetId,'&archived=eq.false'),
  isVisualLayout(target.layout)?peekPages('visual_objects',targetId):[],
  peekPages('live_post_mirrors',targetId),
  peekPages('shared_documents',targetId,'&select=id,board_id,title'),
  db.request('board_members','GET','?board_id=eq.'+encodeURIComponent(targetId)+'&user_id=eq.'+encodeURIComponent(account)+'&limit=1')
 ]):[rows('posts').filter(p=>p.board_id===targetId&&!p.archived),rows('visual_objects').filter(o=>o.board_id===targetId),localMirrorRows(rows('post_mirrors'),rows('posts'),rows('boards'),targetId),[],[]];
 if(request!==peekRequest||uid()!==account||active!==bid||workspace!==scope||!el.isConnected||modal.open!==wasOpen||wasOpen&&modal.firstElementChild!==oldPanel||online&&(offlineActive||!navigator.onLine))return;
 const scoped=online&&!(target.organisation_id&&['owner','admin'].includes(orgRole(data,target.organisation_id,account)))&&members.find(m=>m.user_id===account)?.section_name;
 const names=scoped?[scoped]:[...(target.sections||[]),''],allowed=p=>names.includes(p.section||'')||!scoped,ps=raw.filter(allowed).sort(comparePostOrder),visibleObjects=objects.filter(allowed),layout=target.layout;
 const card=p=>linkedReadCard(p,target,origin,[],true);
 let content='';
 if(layout==='Columns'){
  const groups=[...new Set([...names.filter(Boolean),...ps.map(p=>p.section||'')])];
  content='<div class="columns">'+groups.map(name=>'<section class="column"><h2>'+e(name||'Unsectioned')+'</h2><div class="cards">'+ps.filter(p=>(p.section||'')===name).map(card).join('')+'</div></section>').join('')+'</div>';
 }else if(layout==='Table'){
  const cols=tableColumns(target,ps),matrix=ps.map(p=>cols.map(c=>cellText(p,c)));
  content='<div class="tablewrap"><table class="linked-board-table"><thead><tr><th>Row title</th>'+cols.map(c=>'<th>'+e(c.title)+'</th>').join('')+'</tr></thead><tbody>'+ps.map((p,i)=>'<tr><th>'+e(p.title||'Untitled')+'</th>'+cols.map((c,j)=>'<td>'+e(computeCell(matrix,i,j))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }else if(layout==='Freeform'){
  const x=p=>Math.max(0,Math.min(20000,Number(p.x)||0)),y=p=>Math.max(0,Math.min(20000,Number(p.y)||0));
  content='<div class="linked-freeform"><div class="freeform" style="width:'+Math.max(600,...ps.map(p=>x(p)+300))+'px;min-height:'+Math.max(420,...ps.map(p=>y(p)+260))+'px">'+ps.map(p=>'<div class="linked-freeform-position" style="left:'+x(p)+'px;top:'+y(p)+'px">'+card(p)+'</div>').join('')+'</div></div>';
 }else{
  const visual=isVisualLayout(layout),map=layout==='Map',kind=['Grid','Wall','Rows','Timeline','Stream'].includes(layout)?layout.toLowerCase():'grid';
  content=(visual||map?'<div class="linked-board-visual '+(visual?'visual-workspace':'geo-workspace')+'"></div>':'')+'<div class="'+kind+'"><div class="cards">'+ps.map(card).join('')+'</div></div>';
 }
 const mirrored=mirrors.filter(allowed);
 const mirrorContent=mirrored.length?'<section class="linked-board-aux"><h3>Live mirrored posts</h3><div class="cards">'+mirrored.map(m=>linkedReadCard({...m,id:m.source_post,status:'approved'},target,origin,[],true)).join('')+'</div></section>':'';
 const docContent=documents.length?'<section class="linked-board-aux"><h3>Live documents</h3><div class="actions">'+documents.map(d=>'<span class="linked-board-doc">'+icon('file-text')+e(d.title||'Untitled document')+'</span>').join('')+'</div></section>':'';
 const body='<section class="linked-board-title"><h2>'+e(target.title||'Untitled board')+'</h2>'+(target.description?'<p>'+e(target.description)+'</p>':'')+'<small>'+e(layout)+' · '+ps.length+' post'+(ps.length===1?'':'s')+' · View only</small></section><div class="linked-board-body" data-linked-origin="'+e(origin)+'" style="'+colorVars(target.color)+appearanceStyle(target)+'">'+(target.presentation?.cover&&safeUrl(target.presentation.cover)?'<img class="board-cover" alt="Board cover" src="'+e(safeUrl(target.presentation.cover))+'">':'')+docContent+mirrorContent+content+(!ps.length&&!visibleObjects.length&&!mirrored.length&&!documents.length?'<div class="empty">No visible posts yet</div>':'')+'</div><div class="linked-focus-actions">'+button(icon('arrow-right')+'<span>Open full board</span>','cross-open-board','type="button" data-id="'+e(targetId)+'"')+'</div>';
 dialog('Linked board',body,null);setPeekHeader(origin,'board-peek','Close linked board');
 const surface=modal.querySelector('.linked-board-visual'),isolated={...target,id:'peek:'+target.id};
 if(surface&&isVisualLayout(layout))boardPeekCleanup=mountVisual(surface,isolated,visibleObjects,{sections:[...new Set([...names,...visibleObjects.map(o=>o.section||'')])],canWrite:false,canEdit:()=>false,canUndo:false,canRedo:false,busy:()=>{},error:toast});
 if(surface&&layout==='Map')boardPeekCleanup=mountGeography(surface,isolated,ps,{canWrite:false,add:()=>{},view:pid=>{const node=[...modal.querySelectorAll('.linked-expand [data-act=cross-peek]')].find(x=>x.dataset.id===pid);if(node)node.click()},error:toast});
}
async function openCrossPost(pid){
 const account=uid();let p=online?(offlineActive?null:(await db.request('posts','GET','?id=eq.'+encodeURIComponent(pid)+'&select=id,board_id&limit=1'))[0]):rows('posts').find(p=>p.id===pid);
 if(uid()!==account)return;if(!p){boardAccessHelp('post');return}
 modal.close();await action('open',{dataset:{id:p.board_id}});if(!rows('posts').some(x=>x.id===pid&&x.board_id===p.board_id))throw Error('Post unavailable');await action('view',{dataset:{id:pid}});
}
const postsFor=(b,q=query)=>filteredPosts(data.posts,b,q,uid(),owner(b),filters).filter(p=>!filters.bookmarked||phase8.own(p.id,'bookmark'));
async function refresh(notify=false){if(!online||syncBusy||modal.open||visualBusy||renameDraft||tableBusy||document.activeElement?.matches('[data-table-edit]')||offlineActive||!navigator.onLine)return;syncBusy=true;try{const sessionId=uid(),bid=active,epoch=dataEpoch,next=bid?await db.loadBoard(bid,data):await db.load();if(!online||uid()!==sessionId||bid!==active||epoch!==dataEpoch||visualBusy||renameDraft||tableBusy||document.activeElement?.matches('[data-table-edit]')||modal.open)return;syncFailures=0;if(active)sharedText.mount($('#live-document-board')).catch(()=>{});if(JSON.stringify(next)!==JSON.stringify(data)){const added=next.posts.filter(p=>!data.posts.some(x=>x.id===p.id)&&p.user_id!==uid()).length;const followed=new Set(rows('post_interactions').filter(x=>x.kind==='follow'&&x.value===true&&x.user_id===uid()).map(x=>x.post_id)),aliases=next.posts.filter(p=>p.user_id===uid()).map(p=>'@'+p.author.toLowerCase());const replies=next.comments.filter(c=>c.user_id!==uid()&&!data.comments.some(x=>x.id===c.id)&&(followed.has(c.post_id)||aliases.some(a=>String(c.body).toLowerCase().includes(a)))).length;data=next;refreshOfflineCopies();if(workspace&&!rows('organisations').some(o=>o.id===workspace&&!o.archived))workspace=null;if(active&&!current())active=null;if(added||replies)unread+=added+replies;render();if(notify&&replies)toast(replies+' new followed comment(s) or mentions');if(notify&&added){toast(added+' new post(s)');if(document.hidden&&'Notification' in window&&Notification.permission==='granted')navigator.serviceWorker?.ready.then(reg=>reg.showNotification('ideas',{body:added+' new post(s)'})).catch(()=>{})}}}catch(err){syncFailures=Math.min(5,syncFailures+1);if(notify&&syncFailures===1)toast('Cloud sync interrupted; retrying')}finally{syncBusy=false}}
let realtimeRefresh,liveBoard=null;
function connect(){realtimeRefresh?.cancel();realtimeRefresh=coalesce(()=>{refresh(true);refreshMirrors();refreshConnectionBadges(true)},450);liveBoard=null;db.stopRealtime();realtime=false;if(!db.optimized())db.startRealtime(realtimeRefresh,ok=>{realtime=ok;if(!modal.open&&!visualBusy&&!renameDraft)render()})}
function setPresenceSize(count,bid){if(!db.optimized()||!online||active!==bid)return;const target=realtimeEligible(count,bid)?bid:null;if(target===liveBoard)return;liveBoard=target;db.stopRealtime();realtime=false;if(target)db.startRealtime(realtimeRefresh,ok=>{if(liveBoard!==target||active!==target)return;realtime=ok;if(!modal.open&&!visualBusy&&!renameDraft)render()},target)}
async function reloadCurrent(){dataEpoch++;const account=uid(),bid=active,next=bid?await db.loadBoard(bid,data):await db.load();if(account!==uid()||bid!==active)throw Error('Workspace changed');data=next;refreshOfflineCopies();return data}
async function remote(table,method,filter,obj){if(!online)throw Error('Sign in to use this collaboration feature');const account=uid(),result=await db.request(table,method,filter,obj);if(account!==uid())throw Error('Session ended');if(method!=='DELETE'&&Array.isArray(result)&&result.length===0)throw Error('Permission denied or record unavailable');await reloadCurrent();render()}
function mine(p){return !online||p.user_id===uid()}
const actionIcons={'cross-link':'link','cross-map':'link','cross-mirror':'refresh','cross-copy':'copy','cross-move':'arrow-right','cross-url':'link','cross-open':'arrow-right','cross-remove':'trash',new:'plus',templates:'template',add:'plus',section:'plus',settings:'settings',share:'share',present:'present',export:'export',insights:'chart',activity:'history','ai-studio':'spark',moderation:'shield',members:'users',filters:'filter','board-delete':'trash',postdelete:'trash',postedit:'edit',duplicate:'copy',archive:'archive',manageedit:'edit',invite:'plus',copy:'copy','invite-copy':'copy','invite-code-copy':'copy','invite-revoke':'trash',comment:'comment',record:'mic',approve:'check',prev:'chevron-left',next:'chevron-right'};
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
 const settings=navMenu('appearance','Appearance settings',icon('settings'),'<div class="nav-panel-title">Appearance</div><button type="button" data-act="p18-accessibility">Accessibility settings</button><div class="appearance-controls"><label class="scheme-label">Colour scheme<select id="scheme-select" aria-label="Colour scheme">'+themes.map(s=>'<option value="'+s+'">'+labels[s]+'</option>').join('')+'</select></label><label class="size-label">Font size<select id="font-size" aria-label="Font size">'+fontSizes.map(n=>'<option value="'+n+'">'+n+'%</option>').join('')+'</select></label><label>Background style<select id="background-style" aria-label="Background style">'+'<optgroup label="Artistic">'+artisticStyles.map(s=>'<option value="'+s+'">'+backgroundLabels[s]+'</option>').join('')+'</optgroup><optgroup label="Classic">'+backgroundStyles.filter(s=>!artisticStyles.includes(s)).map(s=>'<option value="'+s+'">'+backgroundLabels[s]+'</option>').join('')+'</optgroup>'+'</select></label><div class="background-preview" aria-hidden="true"><i></i><i></i><i></i></div><label class="pattern-intensity-label"><span>Pattern intensity <output id="pattern-intensity-value" for="pattern-intensity">20%</output></span><input type="range" id="pattern-intensity" aria-label="Pattern intensity" min="0" max="100" step="1"><small>Controls decorative lines and colour glows.</small></label><div id="artwork-controls" class="artwork-controls"><label>Colour palette<select id="art-palette" aria-label="Colour palette">'+Object.entries(paletteLabels).map(([s,label])=>'<option value="'+s+'">'+e(label)+'</option>').join('')+'</select></label><label class="pattern-intensity-label"><span>Stroke weight <output id="stroke-weight-value" for="stroke-weight">45%</output></span><input type="range" id="stroke-weight" aria-label="Stroke weight" min="0" max="100" step="1"><small>Delicate to bold</small></label>'+button(icon('refresh')+'<span>Regenerate artwork</span>','art-regenerate','type="button"','art-regenerate')+'</div><div class="nav-theme-row"><span>Dark mode</span><button type="button" id="mode-toggle" class="mode-toggle" data-act="mode" aria-label="Switch to dark mode" aria-pressed="false">' +icon('moon')+'</button></div><label>Workspace mode<select id="p14-mode" aria-label="Workspace mode">'+modes.map(m=>'<option value="'+m+'" '+(m===uiPrefs().mode?'selected':'')+'>'+m[0].toUpperCase()+m.slice(1)+'</option>').join('')+'</select><small>'+e(modeDescriptions[uiPrefs().mode])+'</small></label></div><div class="nav-panel-status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'"></span>'+e(state)+'</div>','nav-appearance');
 const switcher=online?navMenu('workspace','Switch workspace: '+workspaceName(),icon('grid')+'<span class="nav-workspace-name">'+e(workspaceName())+'</span>'+icon('chevron-down'),'<div class="nav-panel-title">Workspaces</div>'+button('Personal workspace','workspace','type="button" data-id="" '+(!workspace?'aria-current="true"':''),!workspace?'active':'')+rows('organisations').filter(o=>!o.archived).map(o=>button(e(o.name),'workspace','type="button" data-id="'+e(o.id)+'" '+(workspace===o.id?'aria-current="true"':''),workspace===o.id?'active':'')).join('')+button('Manage organisations','organisations','type="button"'),'nav-workspace'):'';
 const account=online?navMenu('account','Account menu',icon('user'),'<div class="nav-panel-title">'+e(db.user()?.is_anonymous?'Guest account':db.user()?.email||'Account')+'</div>'+(localCandidates().length?button('Upload local boards','local-transfer','type="button"'):'')+button('Manage organisations','organisations','type="button"')+button('Sign out','auth','type="button"'),'nav-account'):button(db.cloud?'Sign in':'Cloud setup','auth','type="button"','primary nav-signin');
 const info=button(icon('circle-alert'),'about','type="button" aria-label="About ideate" title="About ideate and getting started" aria-haspopup="dialog"','nav-info');
 const notifications=online?button(icon('bell')+(unread?'<span class="nav-unread">'+Math.min(unread,99)+'</span>':''),'notifications','type="button" aria-label="'+e('Notifications'+(unread?' ('+unread+' unread)':''))+'" title="Notifications"','nav-notifications'):'';
 return '<header class="compact-header"><div class="header-start"><button type="button" class="brand" data-act="home" aria-label="ideate home"><span class="mark" aria-hidden="true"><i>'+icon('sun','brand-sun')+'</i><i></i><i></i><i></i></span><span class="wordmark" aria-hidden="true"><span class="brand-i">i</span>deate</span></button></div>'+switcher+'<div class="header-actions"><span class="connection-status" title="'+e(state)+'" aria-label="'+e(state)+'" role="status"><span class="connection-dot '+(online?(realtime?'live':'cloud'):'local')+'" aria-hidden="true"></span><span class="connection-label">'+e(state)+'</span></span>'+button(icon('search'),'p14-command','type="button" aria-label="Search workspace and tools" title="Search workspace and tools (Ctrl/⌘ K)"','nav-global-search')+join+settings+info+notifications+account+'</div></header>';
}
function aboutIdeas(){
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
 ['Make it yours','Open Settings to change board layout, colour or permissions. Use the top-right gear to adjust your appearance, theme, background and font size.']
 ];
 dialog('About ideate','<div class="about-info"><p class="about-intro">ideate is a flexible collaboration platform for teaching, learning, brainstorming and team projects. Capture ideas, organise contributions and create together in one shared space.</p><section class="about-creator" aria-labelledby="about-creator-title"><div class="about-creator-icon">'+icon('user')+'</div><div><h3 id="about-creator-title">Created by Tung Kian</h3><a href="mailto:chua_tung_kian@moe.edu.sg">chua_tung_kian@moe.edu.sg</a></div></section><section aria-labelledby="about-features-title"><h3 id="about-features-title">Explore the features</h3><div class="about-features">'+features.map(([glyph,title,description])=>'<div class="about-feature"><span class="about-feature-icon" aria-hidden="true">'+icon(glyph)+'</span><div><h4>'+e(title)+'</h4><p>'+e(description)+'</p></div></div>').join('')+'</div></section><section aria-labelledby="about-start-title"><h3 id="about-start-title">Get started</h3><ol class="about-steps">'+steps.map(([title,description])=>'<li><div><strong>'+e(title)+'</strong><p>'+e(description)+'</p></div></li>').join('')+'</ol></section><div class="about-note">'+icon('shield')+'<p><strong>Local and cloud boards.</strong> Without signing in, locally created boards stay in this browser. Sign in to create cloud boards, share with others or upload selected local boards. Sharing depends on the board’s access settings.</p></div><div class="about-footer"><span>ideas'+(version?' · v'+e(version):'')+'</span>'+button('Got it','close','type="button"','primary')+'</div></div>',null);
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
 return {pointerRead:online&&!offlineActive?async()=>{const found=await db.request('visual_pointer_presence','GET','?board_id=eq.'+b.id+'&updated_at=gt.'+encodeURIComponent(new Date(Date.now()-6000).toISOString())+'&limit=100');return active===b.id?found.filter(p=>p.user_id!==uid()):[]}:null,pointerWrite:online&&!offlineActive&&canVisualWrite(b)?async p=>{if(active!==b.id||!contentSections(b).includes(p.section))return;const q='?board_id=eq.'+b.id+'&user_id=eq.'+uid(),payload={section:p.section,x:p.x,y:p.y};const r=await db.request('visual_pointer_presence','PATCH',q,payload);if(!r.length)try{await db.request('visual_pointer_presence','POST','',{board_id:b.id,user_id:uid(),...payload})}catch{}}:null,sections:contentSections(b),canWrite:canVisualWrite(b),canEdit:o=>owner(b)||mine(o),canUndo:stack.undo.length>0,canRedo:stack.redo.length>0,busy:flag=>visualBusy=flag,error:toast,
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
// The saved view itself is already restored by Phase 19. Keep each board's
// temporary filters and viewport with that board in this tab.
const boardScrollContainers='.boardcontent :is(.columns,.column,.p19-view,.table-editor .tablewrap)';
let renderedBoardPlace=null,boardPlaces=new Map(),restoreFrame=0;
try{boardPlaces=new Map(JSON.parse(sessionStorage.getItem('ib-board-places')||'[]'))}catch{}
function captureBoardPlace(){
 if(!renderedBoardPlace?.normal)return;
 const {key,search,criteria}=renderedBoardPlace;
 const containers=[...(document.querySelectorAll?.(boardScrollContainers)||[])];
 boardPlaces.delete(key);boardPlaces.set(key,{search,criteria,y:globalThis.scrollY||0,
  offsets:containers.map(node=>[node.scrollLeft,node.scrollTop])});
 if(boardPlaces.size>40)boardPlaces.delete(boardPlaces.keys().next().value);
}
function persistBoardPlaces(){
 captureBoardPlace();
 try{sessionStorage.setItem('ib-board-places',JSON.stringify([...boardPlaces]))}catch{}
}
globalThis.addEventListener?.('pagehide',persistBoardPlaces);
function beforeBoardRender(b){
 captureBoardPlace();
 const key=b?uid()+':'+b.id:null,previous=renderedBoardPlace?.key;
 const place=key?boardPlaces.get(key):null;
 if(key&&key!==previous){
  query=place?.search||'';
  filters={...place?.criteria};
  if(filters.section&&!contentSections(b).includes(filters.section))delete filters.section;
 }
 renderedBoardPlace=key?{key,normal:slide<0,search:query,criteria:{...filters}}:null;
 return {key,place,previous};
}
function afterBoardRender({key,place,previous}){
 if(!globalThis.scrollTo||!globalThis.requestAnimationFrame)return;
 const frame=++restoreFrame;
 if(slide>=0||(!place&&key===previous))return;
 const restore=()=>{
  if(frame!==restoreFrame||slide>=0)return;
  globalThis.scrollTo({top:place?.y||0,behavior:'instant'});
  const containers=document.querySelectorAll(boardScrollContainers);
  place?.offsets?.forEach(([left,top],index)=>{if(containers[index]){containers[index].scrollLeft=left;containers[index].scrollTop=top}});
 };
 restore();globalThis.requestAnimationFrame(restore);
}
function render(){if(focusBoard!==active)focusBoard=null;if(liveBoard&&liveBoard!==active){db.stopRealtime();liveBoard=null;realtime=false}hideLinkPeek();visualCleanup?.();visualCleanup=null;let b=current();const position=beforeBoardRender(b);document.documentElement.dataset.workspaceMode=uiPrefs().mode;recordBoardVisit(b);if(renameDraft&&renameDraft.id!==b?.id)renameDraft=null;app.classList?.toggle('ideas-selection-active',postSelectionMode||selected.size>0);if(app.dataset)app.dataset.ideasMode=b?modeFor(b):'adaptive';app.innerHTML=b?'<div class="board-chrome">'+head()+boardNavigation(b)+'</div>'+boardView(b)+mobileNav(b):head()+dashboard()+mobileNav(null);syncAppearance();syncSidebar();syncNavMenus();syncFocusMode();hydrateMedia(app);if(b&&!phase19.currentView(b)&&b.layout==='Freeform')bindDrag(b);if(b&&!phase19.currentView(b)&&b.layout==='Columns')bindColumns(b);if(b&&!phase19.currentView(b)&&slide<0&&!['Columns','Freeform'].includes(b.layout))bindGrid(b);if(b&&slide<0)sharedText.mount($('#live-document-board')).catch(()=>{});if(b&&!phase19.currentView(b)&&slide<0&&isVisualLayout(b.layout))visualCleanup=mountVisual($('#visual-surface'),b,visualRows(b),visualContext(b));phase8.mount(b);refreshMirrors();refreshConnectionBadges();if(b&&!phase19.currentView(b)&&slide<0&&b.layout==='Map')visualCleanup=mountGeography($('#geo-surface'),b,postsFor(b),{canWrite:writer(b),add:coords=>editPost(b,null,sections(b)[0],coords),view:pid=>action('view',{dataset:{id:pid}}),canMove:p=>canMoveGrid(b,p),move:(p,coords)=>mutate('posts','PATCH',{id:p.id,...coords}),error:toast});afterBoardRender(position)}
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
let folderFilter='',boardSort=localStorage.getItem('ib-ideas-sort')||'recent',postSelectionMode=false,boardMode='adaptive';
function boardScope(b){return online&&!(b.organisation_id&&['owner','admin'].includes(orgRole(data,b.organisation_id,uid())))?rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name:null}
function searchablePosts(b,q=''){const scope=boardScope(b);return filteredPosts(data.posts,b,q,uid(),owner(b),{}).filter(p=>(!scope||p.section===scope))}
function boardUpdated(b){return [b.updated_at,b.created_at,...searchablePosts(b).map(p=>p.updated_at||p.created_at)].filter(Boolean).sort().at(-1)||''}
function dashboardControls(){const tabs=[['All boards','All'],['Recent boards','Recent'],['Favourites','Favourites'],['Shared with me','Shared']];return '<div class="ideas-dashboard-controls"><div class="ideas-dashboard-tabs" aria-label="Board quick filters">'+tabs.map(([v,label])=>button(label,'filter','type="button" data-value="'+e(v)+'" aria-label="Quick filter: '+e(label)+'" '+(filter===v?'aria-current="page"':''))).join('')+'</div><label class="ideas-sort">Sort<select id="ideas-board-sort" aria-label="Sort boards">'+[['recent','Last updated'],['name','Name'],['created','Created']].map(([v,label])=>'<option value="'+v+'" '+(boardSort===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'}
function boardDesign(b){return b?.presentation?.ideas_design||null}
function mountBoardDesign(b){const target=$('.boardcontent');if(target&&boardDesign(b))applyBoardDesign(target,boardDesign(b),appearance.dark,document.documentElement.dataset.highContrast==='true')}
function modeFor(b){const choices=visibleModes(role(b));return choices.includes(boardMode)?boardMode:'adaptive'}
function modeControls(b){const mode=modeFor(b);return '<div class="ideas-board-meta">'+button('Board views','p19-views','type="button"')+(mode==='facilitator'&&owner(b)?button('Moderation','moderation','type="button"')+button('Participation','insights','type="button"')+button('Workshop studio','p18-workshops','type="button"'):'')+button(icon('users')+'<span>Workspace mode</span>','ideas-mode','type="button" aria-label="Workspace mode"')+(writer(b)?button(icon('select')+'<span>'+(postSelectionMode?'Done selecting':'Select posts')+'</span>','ideas-select-posts','type="button" aria-pressed="'+postSelectionMode+'"','ideas-select-posts'):'')+(admin(b)?button(icon('settings')+'<span>Design studio</span>','ideas-design','type="button"'):'')+(mode!=='adaptive'?'<small class="muted">'+e(mode)+' mode</small>':'')+'</div>'}
function showRolePreview(b,mode='participant'){if(!owner(b))throw Error('Facilitator access required');const sample=previewPosts(b,searchablePosts(b));dialog(mode==='reader'?'Preview as viewer':'Preview as participant','<div class="ideas-preview-notice">Read-only simulation. Actual permissions, membership and moderation are unchanged.</div><div class="ideas-preview-role">'+button('View only','ideas-preview-reader','type="button"')+button('Can contribute','ideas-preview-writer','type="button"')+'</div><p>'+e(mode==='reader'?'View permitted posts.':'Contributors can submit subject to board rules, deadlines and approval.')+'</p><div class="ideas-preview-posts">'+sample.slice(0,100).map(p=>'<article><strong>'+e(p.title||'Untitled')+'</strong><p>'+e(p.body||'')+'</p></article>').join('')+'</div>'+(!sample.length?'<p class="muted">No posts visible to a new participant under the current board rules.</p>':'')+button('Return to board','close','type="button"','primary'),null)}
function modeDialog(b){const choices=visibleModes(role(b));dialog('Workspace mode','<div class="ideas-preview-role">'+choices.map(m=>button(({adaptive:'Adaptive workspace',participant:'Preview as participant',facilitator:'Facilitator mode',presentation:'Presentation mode',editor:'Editor mode'})[m],'ideas-mode-set','type="button" data-value="'+m+'" '+(modeFor(b)===m?'aria-pressed="true"':''))).join('')+'</div><p class="muted">Modes change the presentation of tools, not access permissions.</p>',null)}
function designDialog(b){
 if(!admin(b))throw Error('Board administrator access required');
 const d=normalizeDesign(boardDesign(b)||appearance),presetsKey='ib-ideas-design-presets:'+uid(),presets=()=>{try{return JSON.parse(localStorage.getItem(presetsKey)||'[]').slice(0,12)}catch{return []}};
 const option=(name,label,values,value)=>'<label>'+label+'<select name="'+name+'">'+values.map(([v,t])=>'<option value="'+e(v)+'" '+(v===value?'selected':'')+'>'+e(t)+'</option>').join('')+'</select></label>';
 const range=(name,label,min,max,value)=>'<label>'+label+'<input name="'+name+'" type="range" min="'+min+'" max="'+max+'" value="'+value+'"><output>'+value+'</output></label>';
 dialog('Board design studio','<div id="ideas-design-preview" class="ideas-design-preview" style="'+colorVars(b.color)+'"><article class="post"><strong>Sample idea</strong><p>Content stays in focus.</p></article><article class="post"><strong>Another idea</strong><p>Live appearance preview.</p></article></div><div class="ideas-design-fields">'+option('backgroundStyle','Background style',backgroundStyles.map(x=>[x,backgroundLabels[x]]),d.backgroundStyle)+option('artPalette','Palette',Object.entries(paletteLabels),d.artPalette)+range('patternIntensity','Pattern intensity',0,100,d.patternIntensity)+range('strokeWeight','Stroke weight',0,100,d.strokeWeight)+option('density','Post density',[['compact','Compact'],['comfortable','Comfortable'],['expanded','Gallery / expanded']],d.density)+option('font','Board typography',boardFonts.map(x=>[x,x]),d.font)+range('cardWidth','Card width',220,440,d.cardWidth)+range('spacing','Card spacing',6,28,d.spacing)+range('radius','Corners',4,24,d.radius)+range('glass','Glass transparency',0,25,d.glass)+inp('color','Base board colour',b.color,'color')+'<input type="hidden" name="artSeed" value="'+d.artSeed+'"></div><button type="button" id="ideas-design-regenerate">Regenerate artwork</button><label>Saved presets<select id="ideas-presets"><option value="">Select a preset</option>'+presets().map((p,i)=>'<option value="'+i+'">'+e(p.name)+'</option>').join('')+'</select></label><button type="button" id="ideas-save-preset">Save personal preset</button><button type="button" id="ideas-reset-design">Use workspace appearance</button>','Apply design',async f=>{const live=current();if(!live||live.id!==b.id||!admin(live))throw Error('Board access changed');const vals=Object.fromEntries(f);await mutate('boards','PATCH',{id:b.id,color:validColor(vals.color)||b.color,presentation:{...live.presentation,ideas_design:normalizeDesign({...vals,patternIntensity:Number(vals.patternIntensity),strokeWeight:Number(vals.strokeWeight),artSeed:Number(vals.artSeed)})}})});
 const form=$('#form'),read=()=>{const vals=Object.fromEntries(new FormData(form));return normalizeDesign({...vals,patternIntensity:Number(vals.patternIntensity),strokeWeight:Number(vals.strokeWeight),artSeed:Number(vals.artSeed)})},preview=()=>{const x=$('#ideas-design-preview');x.style.cssText=colorVars(form.elements.color.value);applyBoardDesign(x,read(),appearance.dark,document.documentElement.dataset.highContrast==='true');for(const i of form.querySelectorAll('input[type=range]'))i.nextElementSibling.textContent=i.value;};
 form.addEventListener('input',preview);$('#ideas-design-regenerate').onclick=()=>{form.elements.artSeed.value=crypto.getRandomValues(new Uint32Array(1))[0];preview()};$('#ideas-save-preset').onclick=()=>{const name=prompt('Preset name');if(!name?.trim())return;const all=[...presets(),{name:name.trim().slice(0,60),design:read(),color:form.elements.color.value}].slice(-12);localStorage.setItem(presetsKey,JSON.stringify(all));const select=$('#ideas-presets');select.replaceChildren(new Option('Select a preset',''),...all.map((x,i)=>new Option(x.name,i)));toast('Personal preset saved')};$('#ideas-presets').onchange=ev=>{if(ev.target.value==='')return;const item=presets()[Number(ev.target.value)];if(!item)return;for(const [k,v] of Object.entries(item.design))if(form.elements[k])form.elements[k].value=v;form.elements.color.value=item.color;preview()};$('#ideas-reset-design').onclick=async()=>{const live=current();if(!live||live.id!==b.id||!admin(live))return;const presentation={...live.presentation};delete presentation.ideas_design;await mutate('boards','PATCH',{id:b.id,presentation});modal.close();render()};preview();
}

function visibleBoards(){const eligible=data.boards.filter(b=>inWorkspace(b,workspace)&&(filter==='Recycle bin'?host(b)&&b.presentation?.recycle:filter==='Archived'?b.archived&&!b.presentation?.recycle:!b.archived&&!b.presentation?.recycle)&&(!folderFilter||folderPath(b.presentation?.folder)===folderFilter||folderPath(b.presentation?.folder).startsWith(folderFilter+'/'))&&(filter!=='Favourites'||b.favorite)&&(filter!=='Shared with me'||online&&!host(b))&&([b.title,b.description].join(' ').toLowerCase().includes(query.toLowerCase())||query.trim()&&searchablePosts(b,query).length));return filter==='Recent boards'?recentlyViewed(eligible,readRecent(localStorage,uid(),workspace)):sortBoards(eligible,readPins(localStorage,uid(),workspace),boardSort,boardUpdated)}
function resetBoardSelection(){boardSelection.clear();boardSelectionMode=false}
let backupTimer=null;
function scheduleLocalBackup(){clearTimeout(backupTimer);backupTimer=setTimeout(()=>{if(online)return;try{const key='ib-p12-auto-backup',old=JSON.parse(localStorage.getItem(key)||'null');if(old&&Date.now()-old.at<60000)return;const payload=rows('boards').filter(b=>!b.presentation?.recycle).slice(0,20).map(b=>contentBackup(b,rows('posts').filter(p=>p.board_id===b.id),visualRows(b),b.id));const value=JSON.stringify({at:Date.now(),boards:payload});if(value.length<2000000)localStorage.setItem(key,value)}catch{}},1200)}
const templatesKey=()=> 'ib-p12-templates:'+uid()+':'+(workspace||'personal');
function reusableBoards(){try{return JSON.parse(localStorage.getItem(templatesKey())||'[]')}catch{return []}}
function folderPicker(){const paths=[...new Set(rows('boards').filter(b=>inWorkspace(b,workspace)).map(b=>folderPath(b.presentation?.folder)).filter(Boolean).flatMap(p=>p.split('/').map((_,i)=>p.split('/').slice(0,i+1).join('/'))))].sort();return paths.length?'<div class="p12-folder-picker"><label>Folder<select id="p12-folder-filter"><option value="">All folders</option>'+paths.map(p=>'<option value="'+e(p)+'" '+(p===folderFilter?'selected':'')+'>'+e(p)+'</option>').join('')+'</select></label></div>':''}
document.addEventListener('change',ev=>{if(ev.target.id==='p12-folder-filter'){folderFilter=folderPath(ev.target.value);resetBoardSelection();render()}});
async function knowledgeAction(a,el){const b=current(),target=rows('boards').find(x=>x.id===el.dataset.id)||b,account=uid(),scope=workspace,eligible=rows('boards').filter(x=>inWorkspace(x,workspace)&&!x.presentation?.recycle);
 if(a==='folder'){if(!target||!admin(target))throw Error('Board administrator required');dialog('Move to folder',inp('folder','Folder / subfolder',folderPath(target.presentation?.folder))+'<p>Use slash-separated names, e.g. Science/Secondary 1. Leave blank to return to All folders.</p>','Move',f=>mutate('boards','PATCH',{id:target.id,presentation:{...target.presentation,folder:folderPath(f.get('folder'))}}));return}
 if(a==='trash'){if(!target||!host(target))throw Error('Board owner required');const restore=!!target.presentation?.recycle;dialog(restore?'Restore board':'Move board to recycle bin','<p>'+e(target.title)+'</p><p>'+(restore?'The board will return to All boards.':'Retains board content and access settings. Existing shared links remain valid until permanent deletion.')+'</p>',restore?'Restore':'Move to recycle bin',async()=>{const presentation={...target.presentation};if(restore)delete presentation.recycle;else presentation.recycle={at:now()};await mutate('boards','PATCH',{id:target.id,archived:!restore,presentation});if(active===target.id&&!restore){active=null;filter='Recycle bin';render()}});return}
 if(a==='history'){if(!target||!admin(target))throw Error('Board administrator required');const versions=online?await db.request('board_setting_versions','GET','?board_id=eq.'+encodeURIComponent(target.id)+'&order=created_at.desc&limit=50'):JSON.parse(localStorage.getItem('ib-p12-history:'+target.id)||'[]');if(uid()!==account)return;dialog('Board settings history',versions.length?'<p>Restore title, description, layout and colour. Posts, access and other settings are unchanged.</p><label>Version<select name="version">'+versions.map((v,i)=>'<option value="'+i+'">'+e(new Date(v.created_at).toLocaleString()+' · '+v.snapshot.title)+'</option>').join('')+'</select></label>':'<p>No previous settings yet.</p>',versions.length&&writer(target)?'Restore settings':null,async f=>{if(uid()!==account||!admin(target))throw Error('Access changed');const v=versions[Number(f.get('version'))];if(v)await mutate('boards','PATCH',{id:target.id,...safeSettings(v.snapshot)})});return}
 if(a==='save-template'){if(!target||!admin(target))throw Error('Board administrator required');const template={...safeSettings(target),sections:target.sections||[],fields:target.fields||[],presentation:{table_columns:target.presentation?.table_columns||[]}};localStorage.setItem(templatesKey(),JSON.stringify([...reusableBoards(),template].slice(-30)));toast('Saved as a reusable board structure on this device');return}
 if(a==='library'){const list=reusableBoards();dialog('Reusable boards',list.length?list.map((t,i)=>'<div class="p12-result"><strong>'+e(t.title)+'</strong>'+button('Use template','knowledge-use-template','type="button" data-index="'+i+'"')+button('Remove','knowledge-remove-template','type="button" data-index="'+i+'"')+'</div>').join(''):'<p>Save a reusable structure from any board management menu. No posts, members or keys are copied.</p>',null);return}
 if(a==='remove-template'){const list=reusableBoards();list.splice(Number(el.dataset.index),1);localStorage.setItem(templatesKey(),JSON.stringify(list));return knowledgeAction('library',el)}
 if(a==='use-template'){if(!canCreate())throw Error('Board creation permission required');const t=reusableBoards()[Number(el.dataset.index)];if(!t)return;const obj={...board(t.title+' (copy)',t.layout),...workspaceScope(),description:t.description,color:t.color,sections:t.sections,fields:t.fields,presentation:t.presentation};await mutate('boards','POST',obj);modal.close();active=obj.id;render();return}
 if(a==='dashboard'){dialog('My dashboard','<div class="p12-metrics">'+[['Boards',eligible.length],['Favourites',eligible.filter(x=>x.favorite).length],['Archived',eligible.filter(x=>x.archived).length],['Your boards',eligible.filter(host).length]].map(([label,n])=>'<div><strong>'+n+'</strong><small>'+label+'</small></div>').join('')+'</div><h3>Recent boards</h3>'+recentlyViewed(eligible,readRecent(localStorage,uid(),workspace)).slice(0,10).map(x=>button(e(x.title),'knowledge-open','data-id="'+x.id+'" type="button"')).join(''),null);return}
 if(a==='open'||a==='open-post'||a==='open-doc'){const id=el.dataset.id;modal.close();await action('open',{dataset:{id}});if(a==='open-post'){const p=rows('posts').find(x=>x.id===el.dataset.post&&x.board_id===id);if(!p)throw Error('Post is no longer accessible');await action('view',{dataset:{id:p.id}})}else if(a==='open-doc'){await sharedText.action('open',{dataset:{id:el.dataset.doc}})}return}
 if(a==='search'){dialog('Search this workspace','<label>Search boards, posts and document titles<input name="term" placeholder="Enter search terms" required></label><button type="button" id="p12-run-search" class="primary">Search</button><button type="button" data-act="p17-discover">Advanced discovery</button><div id="p12-search-results" role="status"></div>',null);const run=async()=>{const input=$('#form [name=term]'),term=input.value.trim();if(!term)return;const result=$('#p12-search-results');result.textContent='Searching…';const ids=new Set(eligible.map(x=>x.id)),matches=eligible.filter(x=>[x.title,x.description].join(' ').toLowerCase().includes(term.toLowerCase())),q=term.toLowerCase();let posts=eligible.flatMap(b=>filteredPosts(rows('posts'),b,q,uid(),owner(b),{}).filter(p=>contentSections(b).includes(p.section))),docs=[];if(online&&!offlineActive&&ids.size){const safe=term.replace(/[%*(),]/g,' ').trim();if(safe){for(const group of Array.from({length:Math.ceil(ids.size/40)},(_,i)=>[...ids].slice(i*40,i*40+40))){const idFilter='?board_id=in.('+group.join(',')+')',pattern=encodeURIComponent('*'+safe+'*');const found=await Promise.all([db.request('posts','GET',idFilter+'&title=ilike.'+pattern+'&limit=100'),db.request('posts','GET',idFilter+'&body=ilike.'+pattern+'&limit=100'),db.request('shared_documents','GET',idFilter+'&title=ilike.'+pattern+'&limit=100')]);posts.push(...found[0],...found[1]);docs.push(...found[2]);if(posts.length+docs.length>500)break}}}if(uid()!==account||workspace!==scope||!result.isConnected||input.value.trim()!==term)return;posts=[...new Map(posts.filter(p=>ids.has(p.board_id)).map(p=>[p.id,p])).values()].slice(0,100);result.innerHTML=matches.map(x=>'<div class="p12-result"><small>Board</small>'+button(e(x.title),'knowledge-open','type="button" data-id="'+x.id+'"')+'</div>').join('')+posts.map(p=>'<div class="p12-result"><small>Post · '+e(eligible.find(x=>x.id===p.board_id)?.title)+'</small>'+button(e(p.title||'Untitled'),'knowledge-open-post','type="button" data-id="'+p.board_id+'" data-post="'+p.id+'"')+'</div>').join('')+docs.filter(d=>ids.has(d.board_id)).slice(0,100).map(d=>'<div class="p12-result"><small>Live document</small>'+button(e(d.title),'knowledge-open-doc','type="button" data-id="'+d.board_id+'" data-doc="'+d.id+'"')+'</div>').join('')||'No results'};$('#p12-run-search').onclick=()=>run().catch(err=>toast(err.message));$('#form').onsubmit=ev=>{ev.preventDefault();run().catch(err=>toast(err.message))};return}
 if(a==='links'){if(!b)return;const links=(b.presentation?.links||[]).filter(id=>eligible.some(x=>x.id===id));dialog('Linked boards',links.map(id=>button(e(eligible.find(x=>x.id===id).title),'knowledge-open','data-id="'+id+'" type="button"')).join('')+(admin(b)?'<label>Link a board<select name="link"><option value="">Choose board</option>'+eligible.filter(x=>x.id!==b.id&&!links.includes(x.id)).map(x=>'<option value="'+x.id+'">'+e(x.title)+'</option>').join('')+'</select></label><p>Links do not grant access. Only boards visible to each viewer are shown.</p>':''),admin(b)?'Add link':null,async f=>{const link=f.get('link');if(link&&eligible.some(x=>x.id===link))await mutate('boards','PATCH',{id:b.id,presentation:{...b.presentation,links:[...new Set([...(b.presentation?.links||[]),link])].slice(0,50)}})});return}
 if(a==='backup'){if(!target||!host(target))throw Error('Board owner required');if(online&&active!==target.id)throw Error('Open the board first');const payload=contentBackup(target,rows('posts').filter(p=>p.board_id===target.id),visualRows(target),target.id);download('ideate-content-backup.json',JSON.stringify(payload,null,2),'application/json');return}
 if(a==='recovery'){const saved=JSON.parse(localStorage.getItem('ib-p12-auto-backup')||'null');dialog('Recovery','<p>Restore a content backup as a new private board. Media files, live documents, sharing permissions, comments and AI keys are not restored.</p>'+(saved&&!online?'<p>Latest automatic local backup: '+e(new Date(saved.at).toLocaleString())+'</p>'+saved.boards.map((x,i)=>button(e(x.board.title),'knowledge-auto-restore','type="button" data-index="'+i+'"')).join(''):'')+'<label>Content backup (.json)<input type="file" name="backup" accept=".json" required></label>','Restore private copy',async f=>{const file=f.get('backup');if(!file?.size||file.size>8000000)throw Error('Choose a backup under 8 MB');await restoreBackup(JSON.parse(await file.text()))});return}
 if(a==='auto-restore'){const saved=JSON.parse(localStorage.getItem('ib-p12-auto-backup')||'null');if(online||!saved)return;const x=saved.boards[Number(el.dataset.index)];if(x&&confirm('Restore a private copy of '+x.board.title+'?')){await restoreBackup(x);modal.close();render()}return}
}
async function restoreBackup(raw){if(raw?.format!=='ideasboard-content-v1'||!raw.board||!layouts.includes(raw.board.layout)||!Array.isArray(raw.posts)||!Array.isArray(raw.visual_objects)||raw.posts.length>1000||raw.visual_objects.length>1000)throw Error('Invalid ideas content backup');const bid=id(),payload=contentBackup(raw.board,raw.posts,raw.visual_objects,bid);payload.board.title+=' (restored)';if(online){if(db.user()?.is_anonymous)throw Error('Registered account required');const r=await db.request('rpc/transfer_local_board','POST','',{backup:payload,retain_access:false});if(!r?.board_id)throw Error('Restore was not confirmed');data=await db.load();workspace=null;active=r.board_id;data=await db.loadBoard(active,data)}else{const ids=new Map(payload.visual_objects.map(o=>[o.id,id()]));data.boards.push({...board(),...payload.board});data.posts.push(...payload.posts.map(p=>({...post(bid),...p,id:id()})));data.visual_objects.push(...payload.visual_objects.filter(o=>o.kind!=='connector'||ids.has(o.payload?.from)&&ids.has(o.payload?.to)).map(o=>({...o,id:ids.get(o.id),payload:o.kind==='connector'?{...o.payload,from:ids.get(o.payload.from),to:ids.get(o.payload.to)}:o.payload})));save();active=bid}query='';filter='All boards';folderFilter='';toast('Private content copy restored');render()}
function commands(b=current()){
 const cmd=(id,label,glyph,keywords='',extra={})=>({id,label,glyph,keywords,extra});
 const result=[cmd('knowledge-search','Search boards, posts and documents','search','find workspace'),cmd('hub-open','Knowledge Hub','mind','collections references ideas decisions projects'),cmd('p17-discover','Discover knowledge','search','topics comments attachments related ideas'),cmd('p17-graph','Workspace knowledge graph','mind','relationships backlinks'),cmd('p18-accessibility','Accessibility settings','settings','high contrast motion touch'),cmd('home','All boards','grid','dashboard'),cmd('join','Join a board','users','guest QR code'),cmd('p14-preferences','Workspace mode and appearance','settings','font colour theme'),cmd('about','Getting started','circle-alert','help guidance'),cmd('p18-dashboard','My dashboard','grid','tasks reminders inbox calendar'),cmd('knowledge-library','Reusable boards','template')];
 if(canCreate())result.push(cmd('new','Create board','plus','blank'),cmd('templates','Board templates','template','layout'));
 if(!b){result.push(cmd('p14-recent','Recent boards','history'),cmd('p14-favourites','Favourites','star'),cmd('p14-shared','Shared with me','users'));if(canAI(null))result.push(cmd('ai-studio','AI studio','spark','bring your own key'));return result}
 if(writer(b)){result.push(cmd('add','New post','plus','compose write'));if(!b.submissions_only&&b.layout!=='Table')result.push(cmd('quick-add','Quick post','edit','draft',{section:contentSections(b)[0]||''}))}
 result.push(cmd('share','Share board','share','invite joining code QR'),cmd('filters','Filter posts','filter'),cmd('p17-decisions','Decision studio','chart','voting consensus prioritisation SWOT'),cmd('p18-workshops','Workshop studio','present','facilitation classroom timer'),cmd('post-display','Post display','layers','density compact comfortable expanded'),cmd('p8-people','Participants','users','online'),cmd('present','Present posts','present','slide'),cmd('p8-presentation','Live presentation','present','follow presenter'),cmd('activity','Activity feed','history'),cmd('export','Export board','export','csv xlsx'),cmd('insights','Board insights','chart','analytics'),cmd('p13-projects','Project planner','layers','agile kanban gantt'),cmd('p13-knowledge','Connected knowledge','link','graph backlinks'),cmd('p13-forms','Forms & surveys','template','polls questionnaire'),cmd('p9text-home','Live documents','edit','collaborative writing'),cmd('focus-mode','Focus mode','maximize'));
 if(admin(b))result.push(cmd('settings','Board settings','settings'),cmd('board-layout','Change layout','grid'),cmd('sections-manage','Manage sections','layers'),cmd('p8-classroom','Classroom control','users'));
 if(owner(b))result.push(cmd('moderation','Moderation','shield'));
 if(host(b)&&online)result.push(cmd('members','Members and access','users'),cmd('invite','Create joining code','plus'));
 if(aiAccount()&&admin(b))result.push(cmd('ai-studio','AI studio','spark','bring your own key'));
 return result;
}
function commandPalette(){const bid=active,account=uid(),scope=workspace,all=commands(),prefs=uiPrefs();
 dialog('Search workspace and tools','<label>Search<input id="p14-command-query" autocomplete="off" placeholder="Search actions, boards, or documents"></label><div id="p14-command-list" class="p14-command-list" aria-label="Search results"></div><small class="muted">Use ↑ ↓ and Enter to select · Esc to close</small>',null,()=>{});
 const input=$('#p14-command-query'),list=$('#p14-command-list');let i=0;
 function draw(){const q=input.value,options=searchCommands(all,q),eligible=rows('boards').filter(b=>inWorkspace(b,scope)&&!b.archived&&!b.presentation?.recycle),boards=q.trim()?eligible.filter(b=>[b.title,b.description].join(' ').toLowerCase().includes(q.toLowerCase())).slice(0,12):recentlyViewed(eligible,readRecent(localStorage,uid(),scope)).slice(0,5),results=[...options.map(x=>({kind:'action',...x})),...boards.map(b=>({kind:'board',label:b.title,glyph:'grid',id:b.id})),...(q.trim()?[{kind:'search',label:'Search all posts and documents for “'+q.slice(0,80)+'”',glyph:'search',id:'knowledge-search'}]:[])];list.replaceChildren();i=Math.max(0,Math.min(i,results.length-1));
 for(const [j,x] of results.entries()){const row=document.createElement('div');row.className='p14-command-row';const go=document.createElement('button');go.type='button';go.className='p14-command-go';go.innerHTML=icon(x.glyph)+'<span>'+e(x.label)+'</span><small>'+e(x.kind==='board'?'Board':x.kind==='search'?'Content':'Action')+'</small>';go.dataset.commandIndex=j;go.setAttribute('aria-current',String(j===i));go.onclick=async()=>{if(active!==bid||uid()!==account||workspace!==scope)return;modal.close();render();try{if(x.id==='p14-preferences'){setTimeout(()=>action(x.id,{dataset:{}}),0);return}if(x.kind==='board')await action('open',{dataset:{id:x.id}});else if(x.kind==='search'){await action('knowledge-search',{dataset:{}});const f=$('#form [name=term]');if(f){f.value=q;$('#p12-run-search').click()}}else await action(x.id,{dataset:x.extra||{}})}catch(err){toast(err.message)}};row.append(go);if(x.kind==='action'){const pin=document.createElement('button');pin.type='button';pin.className='p14-pin';const pinned=uiPrefs().pins.includes(x.id);pin.innerHTML=icon(pinned?'star-fill':'star');pin.title=(pinned?'Unpin ':'Pin ')+x.label;pin.setAttribute('aria-label',pin.title);pin.onclick=()=>{const current=uiPrefs().pins;updateUI({pins:pinned?current.filter(id=>id!==x.id):[...current.filter(id=>id!==x.id),x.id].slice(-6)});render();draw()};row.append(pin)}list.append(row)}if(!results.length)list.textContent='No matching actions. Try a different word.'}
 input.oninput=()=>{i=0;draw()};input.onkeydown=ev=>{const opts=[...list.querySelectorAll('.p14-command-go')];if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();i=(i+(ev.key==='ArrowDown'?1:-1)+opts.length)%Math.max(1,opts.length);opts.forEach((el,j)=>el.setAttribute('aria-current',String(j===i)));opts[i]?.scrollIntoView({block:'nearest'})}else if(ev.key==='Enter'){ev.preventDefault();opts[i]?.click()}};$('#form').onsubmit=ev=>ev.preventDefault();draw();input.focus();
}
function dashboardDock(){
 const items=[['All boards','Boards','grid','filter','All boards'],['Recent boards','Recent','history','filter','Recent boards'],['Favourites','Favourites','star','filter','Favourites'],['My dashboard','Dashboard','chart','p18-dashboard',''],['More','More','more','workspace-more','']];
 return '<nav class="workspace-dock" aria-label="Mobile workspace navigation">'+items.map(([label,short,glyph,act,value])=>button(icon(glyph)+'<span>'+e(short)+'</span>',act,'type="button" aria-label="'+e(label)+'" title="'+e(label)+'" '+(value?'data-value="'+e(value)+'" ':'')+(value&&filter===value?'aria-current="page" ':'')+(act==='workspace-more'?'aria-haspopup="dialog" ':''),'workspace-dock-item'+(value&&filter===value?' active':''))).join('')+'</nav>';
}
function workspaceMore(){
 const item=(label,glyph,act,extra='')=>button(icon(glyph)+'<span>'+e(label)+'</span>',act,'type="button" data-workspace-more="true" '+extra,'workspace-more-item');
 const group=(title,items)=>'<section><h3>'+e(title)+'</h3><div class="workspace-more-grid">'+items+'</div></section>';
 const workspaces=online?group('Workspaces',item('Personal','home','workspace','data-id=""')+rows('organisations').filter(o=>!o.archived).map(o=>item(o.name,'building','workspace','data-id="'+e(o.id)+'"')).join('')+item('Organisations','building','organisations')):'';
 dialog('More workspace tools','<div class="workspace-more">'+workspaces+group('Boards',item('Shared with me','users','filter','data-value="Shared with me"')+item('Archived','archive','filter','data-value="Archived"')+item('Recycle bin','trash','filter','data-value="Recycle bin"'))+group('Resources',item('Find tools','search','p14-command')+item('Workspace search','search','knowledge-search')+item('Knowledge Hub','mind','hub-open')+item('Discover knowledge','spark','p17-discover')+item('Knowledge graph','mind','p17-graph')+item('Reusable boards','template','knowledge-library')+item('Recovery','history','knowledge-recovery')+item('Setup & roadmap','compass','roadmap')+(canAI(null)?item('AI studio','spark','ai-studio'):'')+item('Getting started','circle-alert','about'))+'</div>',null);
}
function mobileNav(b){if(!b)return dashboardDock();return '<nav class="p14-bottom-nav" aria-label="Mobile quick navigation">'+[
 ['home','Boards','home'],[b&&writer(b)?'add':canCreate()?'new':'join',b&&writer(b)?'Post':canCreate()?'Create':'Join','plus'],['p14-command','Search','search'],[b?'share':'p14-recent',b?'Share':'Recent',b?'share':'history'],['p14-preferences','Settings','settings']
 ].map(([act,label,glyph])=>button(icon(glyph)+'<span>'+label+'</span>',act,'type="button" aria-label="Mobile '+label+'"','p14-mobile-action')).join('')+'</nav>'}
function pinnedActions(b){return allowedPins(uiPrefs().pins,commands(b)).map(x=>button(icon(x.glyph)+'<span>'+e(x.label)+'</span>',x.id,'type="button" data-p14-pinned="true" '+Object.entries(x.extra||{}).map(([k,v])=>'data-'+k+'="'+e(v)+'"').join(' '),'p14-quick-action')).join('')}
function contextualRail(b){const can=writer(b),items=(contextualActions[b.layout]||[]).filter(([a])=>a==='sections-manage'?admin(b)&&!b.frozen:a==='add'?can:true);const pins=pinnedActions(b);return '<div class="p14-context-rail" aria-label="Suggested tools">'+items.map(([act,label,glyph])=>button(icon(glyph)+'<span>'+e(label)+'</span>',act,'type="button" aria-label="Suggested: '+e(label)+'"','small p14-quick-action')).join('')+pins+'</div>'}
function dashboard(){const list=visibleBoards(),deletable=list.filter(host),ids=new Set(deletable.map(b=>b.id));for(const id of boardSelection)if(!ids.has(id))boardSelection.delete(id);
 const modeButton=(value,label,glyph)=>button(icon(glyph),'board-view-mode','type="button" data-value="'+value+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(boardViewMode===value)+'"','small board-view-button');
 const viewControls='<div class="dashboard-view-controls">'+modeButton('grid','Grid view','grid')+modeButton('list','List view','list-bullets')+(deletable.length||boardSelectionMode?button(icon(boardSelectionMode?'check':'select')+'<span class="workspace-select-label">'+(boardSelectionMode?'Done':'Select boards')+'</span>','board-select-mode','type="button" aria-label="'+(boardSelectionMode?'Done':'Select boards')+'" title="'+(boardSelectionMode?'Done':'Select boards')+'" aria-pressed="'+boardSelectionMode+'"','small workspace-select'):'')+'</div>';
 const bulkControls=boardSelectionMode?'<div class="board-bulk-controls"><label class="board-select-all"><input type="checkbox" id="select-visible-boards" '+(deletable.length&&deletable.every(b=>boardSelection.has(b.id))?'checked':'')+(!deletable.length?' disabled':'')+'> Select all visible</label><span class="muted" role="status">'+boardSelection.size+' selected</span>'+button('Delete selected ('+boardSelection.size+')','board-bulk-delete','type="button" '+(!boardSelection.size?'disabled':''),'small danger-button')+'</div>':'';
 return '<div class="shell'+(sidebarCollapsed?' sidebar-collapsed':'')+'"><aside id="workspace-sidebar" aria-label="Workspace navigation"><div class="sidebar-heading"><span class="label sidebar-title">Workspace</span>'+button(icon('chevron-left','sidebar-toggle-icon'),'sidebar-toggle','id="sidebar-toggle" type="button" aria-controls="workspace-sidebar-content" aria-expanded="'+!sidebarCollapsed+'" aria-label="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'" title="'+(sidebarCollapsed?'Expand sidebar':'Collapse sidebar')+'"','sidebar-toggle')+'</div><nav id="workspace-sidebar-content" aria-label="Workspace destinations">'+(online?'<div class="sidebar-group sidebar-workspaces">'+sidebarLink('Personal','home','workspace','data-id=""',!workspace)+rows('organisations').filter(o=>!o.archived).map(o=>sidebarLink(o.name,organisationInitials(o.name),'workspace','data-id="'+e(o.id)+'"',workspace===o.id,true)).join('')+sidebarLink('Organisations','building','organisations')+'</div>':'')+'<div class="sidebar-group">'+[['All boards','grid'],['Recent boards','history'],['Favourites','star'],['Shared with me','users'],['Archived','archive'],['Recycle bin','trash']].map(([n,icon])=>sidebarLink(n,icon,'filter','data-value="'+n+'"',filter===n)).join('')+'</div><div class="sidebar-group sidebar-resources"><div class="label">Resources</div>'+sidebarLink('Find tools','search','p14-command')+sidebarLink('Workspace search','search','knowledge-search')+sidebarLink('Knowledge Hub','mind','hub-open')+sidebarLink('Discover knowledge','spark','p17-discover')+sidebarLink('Knowledge graph','mind','p17-graph')+sidebarLink('My dashboard','grid','p18-dashboard')+sidebarLink('Reusable boards','template','knowledge-library')+sidebarLink('Recovery','history','knowledge-recovery')+sidebarLink('Setup & roadmap','compass','roadmap')+(canAI(null)?sidebarLink('AI studio','spark','ai-studio'):'')+'</div>'+'</nav></aside><main id="main-content" tabindex="-1"><section class="workspace-quick" aria-label="Workspace quick actions"><h1>'+e(workspace?rows('organisations').find(o=>o.id===workspace)?.name||'Organisation':'Your ideas visible')+'</h1>'+(!canCreate()?'':'<div class="workspace-launcher">'+button('+ Create board','new','type="button"','primary')+button('Templates','templates','type="button"')+'</div>')+'</section>'+ (pinnedActions(null)?'<div class="p14-pins">'+pinnedActions(null)+'</div>':'')+transferBanner()+folderPicker()+dashboardControls()+'<div class="sectionhead"><h2>'+e(filter)+'</h2>'+viewControls+'<input id="search" placeholder="Search boards and posts…" value="'+e(query)+'" aria-label="Search boards"></div>'+bulkControls+'<div class="tiles '+(boardViewMode==='list'?'tiles-list':'')+'">'+list.map(b=>'<article class="tile '+(boardSelection.has(b.id)?'tile-selected':'')+'" data-board-id="'+e(b.id)+'">'+(boardSelectionMode&&host(b)?'<label class="board-tile-select"><input type="checkbox" data-select-board="'+e(b.id)+'" aria-label="Select board '+e(b.title)+'" '+(boardSelection.has(b.id)?'checked':'')+'></label>':'')+'<div class="thumb" style="'+colorVars(b.color)+appearanceStyle(b)+'" data-act="open" data-id="'+e(b.id)+'" role="button" tabindex="0" aria-label="Open '+e(b.title)+'" aria-describedby="tile-preview-'+e(b.id)+'"><div class="tile-preview-content" id="tile-preview-'+e(b.id)+'">'+boardSnippet(b)+'</div></div><div class="tilebody"><h3 data-act="open" data-id="'+e(b.id)+'" tabindex="0">'+e(b.title)+'</h3><p>'+e(b.description||'No description')+'</p><div class="tilebottom"><span>'+e(b.layout)+' · '+searchablePosts(b).length+' posts</span><span class="tile-actions">'+button(icon('star'),'ideas-pin-board','type="button" data-id="'+e(b.id)+'" aria-label="'+(readPins(localStorage,uid(),workspace).includes(b.id)?'Unpin board':'Pin board')+'" aria-pressed="'+readPins(localStorage,uid(),workspace).includes(b.id)+'" title="Pin board to top"','small ghost ideas-pin')+button(b.favorite?'★':'☆','favorite','data-id="'+b.id+'" aria-label="Toggle favourite"','small ghost')+button('•••','manage','data-id="'+b.id+'" aria-label="Board management"','small ghost')+'</span></div><small class="ideas-tile-date">'+(boardUpdated(b)?'Updated '+e(new Date(boardUpdated(b)).toLocaleDateString()):'')+'</small></div></article>').join('')+'</div>'+(list.length?'':'<div class="empty">'+(filter==='Recent boards'&&!query?'Boards you open will appear here.':'No boards found.')+'</div>')+'</main></div>'}
function postDensity(b=current()){const personal=b&&localStorage.getItem('ib-ideas-density:'+uid()+':'+b.id);return densities.includes(personal)?personal:boardDesign(b)?normalizeDesign(boardDesign(b)).density:readDensity(localStorage,uid(),workspace)}
function postCheckbox(p,b){
 if(!writer(b)||!(owner(b)||mine(p)))return '';
 return '<label class="select-post" title="Select post"><input type="checkbox" aria-label="Select '+e(p.title||'post')+'" data-select-post="'+e(p.id)+'" '+(selected.has(p.id)?'checked':'')+'></label>';
}
function card(p,b,focused=false){const density=focused?'expanded':postDensity(b),short=needsExcerpt(p.body_html?plainHTML(p.body_html):p.body,density);let comments=data.comments.filter(c=>c.post_id===p.id), count=data.reactions.filter(r=>r.post_id===p.id).length, url=safeUrl(p.url);return '<article class="post '+e(['compact','wide'].includes(p.presentation?.size)?p.presentation.size:'')+' '+e(['outline','dashed','accent'].includes(p.presentation?.border)?'border-'+p.presentation.border:'')+'" data-density="'+density+'" data-post="'+p.id+'" draggable="'+(!focused&&canMoveGrid(b,p)&&b.layout!=='Freeform')+'" style="'+colorVars(p.color)+(!focused&&b.layout==='Freeform'?'left:'+Number(p.x||0)+'px;top:'+Number(p.y||0)+'px':'')+'"><div class="postmeta"><span class="p16-byline" title="'+e((p.author||'')+' · '+new Date(p.created_at).toLocaleDateString())+'">'+e(p.author)+' · '+new Date(p.created_at).toLocaleDateString()+(p.pinned?' · Pinned':'')+(p.archived?' · Archived':'')+(p.status==='pending'?' · Pending approval':'')+'</span><div class="p16-header-actions">'+(!focused?postCheckbox(p,b):'')+((!focused&&canMoveGrid(b,p))?'<span class="touch-drag" tabindex="0" role="button" title="Drag to move'+(b.layout!=='Freeform'?'; arrow keys reorder':'')+'" aria-label="Move '+e(p.title||'post')+'">⠿</span>':'')+(writer(b)&&(owner(b)||mine(p))?button(icon('edit'),'postedit','data-id="'+e(p.id)+'" aria-label="Edit post directly" title="Edit post"','small ghost p14-direct-edit'):'')+(!focused?button(icon('maximize'),'view','type="button" data-id="'+e(p.id)+'" aria-label="Focus post '+e(p.title||'Untitled')+'" title="Focus post"','small ghost post-focus-button'):'')+(button('•••','postmenu','data-id="'+p.id+'" aria-label="Post options"','small ghost'))+'</div></div><h3>'+e(p.title||'Untitled')+'</h3><div class="rich-body '+(short?'p16-excerpt':'')+'">'+(p.body_html?sanitizeHTML(p.body_html):rich(p.body))+'</div>'+(short?button('Read more','view','type="button" data-id="'+e(p.id)+'"','p16-read-more small ghost'):'')+contentExtras(p)+extras(p,b)+(url?(/\.(png|jpe?g|gif|webp|avif)([?#]|$)/i.test(url)?'<img src="'+e(url)+'" alt="Post attachment" loading="lazy">':/\.(mp4|webm|ogv|m4v)([?#]|$)/i.test(url)?'<video class="linked-video" controls playsinline preload="metadata" src="'+e(url)+'"></video>':linkCard(url)):'')+(p.location?'<p class="inline-icon">'+icon('pin')+e(p.location)+'</p>':'')+connectionButtons(p,b,focused)+(owner(b)&&p.status==='pending'?button('Approve','approve','data-id="'+p.id+'"','small'):'')+'<div class="postfooter">'+(b.reactions?button('♡ '+count,'react','data-id="'+p.id+'" '+(!writer(b)?'disabled':''),'small'):'')+(b.comments?button(icon('comment')+'<span>'+comments.length+'</span>','comment','type="button" data-id="'+p.id+'" aria-label="Comment '+comments.length+'" title="Comments ('+comments.length+')"','small'):'')+phase8.card(p,b)+'</div>'+'</article>'}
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
 const primary=(can?boardTool(b.submissions_only?'Open submission form':'New post','add','plus','','primary',b.submissions_only?'Open submission form':'+ New post'):'')+(admin(b)?boardTool(b.layout,'board-layout',glyphs[b.layout]||'grid','id="layout-trigger" aria-haspopup="dialog" '+(b.frozen?'disabled':''),'board-layout-trigger','Board layout: '+b.layout)+boardTool('Settings','settings','settings'):'')+boardTool('Share','share','share');
 const collab=boardMenu('Collaborate',button('Activity','activity')+(owner(b)?button('Moderation','moderation'):'') +(host(b)?button('Members','members'):'')+phase8.collaborate(b)+learning.menu()+sharedText.menu(),'users');
 const tools=boardMenu('Tools','<div class="p14-menu-heading">Present and review</div>'+button('Post display','post-display')+(admin(b)?button('Board design studio','ideas-design'):'')+button('Workspace mode','ideas-mode')+button('Present','present')+(role(b)==='owner'&&!b.archived&&!b.presentation?.recycle?button('Publishing Studio','publish-open'):'')+button('Export','export')+button('Insights','insights')+'<div class="p14-menu-heading">Plan and organise</div>'+button('Board links','knowledge-links')+button('Project planner','p13-projects')+button('Project portfolio','p19-portfolio')+button('Decision planning studio','p19-decisions')+(admin(b)&&can?button('Workflow builder','p19-workflows'):'')+(canAI(b)?button('Collaborative intelligence','p19-intelligence'):'')+button('Knowledge Hub','hub-open')+button('Connected knowledge','p13-knowledge')+button('Discover knowledge','p17-discover')+button('Workspace knowledge graph','p17-graph')+button('Decision studio','p17-decisions')+button('Workshop studio','p18-workshops')+button('My dashboard','p18-dashboard')+button('Forms & surveys','p13-forms')+'<div class="p14-menu-heading">Advanced tools</div>'+button('Connection diagnostics','connection-diagnostics')+(admin(b)?button('Settings history','knowledge-history','data-id="'+b.id+'"')+button('Content backup','knowledge-backup','data-id="'+b.id+'"'):'')+(aiAccount()&&admin(b)?button('AI studio','ai-studio'):'')+(admin(b)&&can?button('Import posts','import-posts'):'')+button('Fullscreen','fullscreen')+button('Keyboard shortcuts','shortcuts')+phase8.tools(),'layers');
 const history=can?boardTool('Undo edit','board-undo','undo',boardUndo.some(x=>x.board===b.id&&x.account===uid())?'':'disabled')+boardTool('Redo edit','board-redo','redo',boardRedo.some(x=>x.board===b.id&&x.account===uid())?'':'disabled'):'';
 const expanded=boardToolbarExpanded;const toggleLabel=expanded?'Collapse board toolbar':'Expand board toolbar';
 return '<nav id="board-toolbar" class="toolbar phase7-toolbar board-toolbar '+(boardToolbarExpanded?'is-expanded':'is-compact')+'" aria-label="Board actions"><div class="board-tool-group">'+primary+'</div><div class="board-tool-group">'+collab+tools+'</div>'+(history?'<div class="board-tool-group board-history">'+history+'</div>':'')+(selected.size?boardTool('Selected ('+selected.size+')','bulk','check','','primary board-selected'):'')+button(icon(expanded?'chevron-up':'chevron-down'),'board-toolbar-toggle','type="button" id="board-toolbar-toggle" aria-expanded="'+expanded+'" aria-label="'+toggleLabel+'" title="'+toggleLabel+'"','board-toolbar-toggle')+'<div class="board-toolbar-search"><div class="board-search-wrap">'+icon('search')+'<input id="search" placeholder="Search posts…" value="'+e(query)+'" aria-label="Search posts"></div>'+boardTool('Filters','filters','filter')+'</div>'+'</nav>';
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
function boardNavigation(b){return '<nav class="board-navigation actions" aria-label="Board navigation">'+button('← Boards','home','','small ghost')+'<span class="muted">'+e(b.layout)+(b.frozen?' · Frozen':'')+'</span>'+'<span class="p14-role">'+e(!online?'Local board':role(b)==='writer'?'Can contribute':role(b)==='reader'?'View only':role(b)==='owner'?'Owner':role(b)==='admin'?'Administrator':role(b)==='moderator'?'Moderator':'Limited access')+'</span>'+button(icon('maximize')+'<span>Focus</span>','focus-mode','type="button" id="focus-mode-toggle" aria-label="Focus mode" title="Focus mode" aria-pressed="false"','small focus-mode-toggle')+'</nav>'}
function boardTitle(b){
 if(renameDraft?.id===b.id)return '<form id="rename-board-form" class="board-rename-form"><input name="title" aria-label="Board title" maxlength="300" value="'+e(renameDraft.title)+'" required>'+'<button type="submit" class="small primary" aria-label="Save board title" title="Save title">'+icon('check')+'</button>'+button(icon('close'),'rename-cancel','type="button" aria-label="Cancel rename" title="Cancel rename"','small ghost')+'</form>';
 return '<h1>'+(!admin(b)?e(b.title):'<button type="button" data-act="rename-board" title="Click to rename board" class="board-title-button"><span>'+e(b.title)+'</span>'+icon('edit')+'</button>')+'</h1>';
}
function boardView(b){let ps=postsFor(b);let can=writer(b), isOwner=owner(b);let content='';
if(slide>=0){let p=ps[slide];content='<div class="slides">'+(p?card(p,b):'<div class="empty">No posts</div>')+'</div><div class="actions" style="justify-content:center">'+button('← Previous','prev',''+(slide<=0?'disabled':''))+e((ps.length?slide+1:0)+' / '+ps.length)+button('Next →','next',slide>=ps.length-1?'disabled':'')+button('Exit slideshow','present')+'</div>'}
else if(phase19.currentView(b)){content=phase19.renderView(b,ps.filter(p=>contentSections(b).includes(p.section)))}
else if(b.layout==='Columns'){const named=sections(b), orphan=p=>!named.includes(p.section), group=(name,list)=>'<section class="column '+(columnPref(b,name).collapsed?'column-collapsed':'')+'" style="--column-width:'+Math.min(600,Math.max(220,Number(columnPref(b,name).width)||300))+'px" data-section="'+e(name)+'"><div class="column-heading"><h2>'+e(name||'Unsectioned')+' <span class="muted">'+list.length+'</span></h2>'+button(columnPref(b,name).collapsed?'Expand':'Collapse','column-collapse','data-section="'+e(name)+'"','small ghost')+(name&&admin(b)&&!b.frozen?button('Edit','column-edit','data-section="'+e(name)+'"','small ghost'):'')+(name&&admin(b)&&!b.frozen?button('×','section-delete','data-section="'+e(name)+'" aria-label="Delete column '+e(name)+'" title="Delete column"','small ghost'):'')+'</div><div class="cards">'+list.map(p=>card(p,b)).join('')+'</div>'+(can?'<div class="column-compose">'+button('+ Add post','add','data-section="'+e(name)+'"','cardadd')+(b.submissions_only?'':quickForm(b,name))+'</div>':'')+'</section>';content='<div class="columns">'+named.map(n=>group(n,ps.filter(p=>p.section===n))).join('')+(ps.some(orphan)?group('',ps.filter(orphan)):'')+(admin(b)&&!b.frozen?button('+ Add column','section','','section-add'):'')+'</div>'+(!named.length&&!ps.length?'<div class="empty">No columns or posts yet. '+(can?button('Write your first post','add','type="button"','primary'):'')+'</div>':'')}
else if(b.layout==='Table'){content=editableTable(b,ps)}
else if(b.layout==='Freeform'){content='<div class="freeform">'+ps.map(p=>card(p,b)).join('')+'</div>'}
else if(isVisualLayout(b.layout)){content='<div id="visual-surface" class="visual-workspace"></div><details class="visual-posts"><summary>Board posts ('+ps.length+')</summary><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></details>'}
else if(b.layout==='Map'){content='<div id="geo-surface" class="geo-workspace"></div><div class="cards geo-cards">'+ps.map(p=>card(p,b)+(p.location?'<a href="https://www.openstreetmap.org/search?query='+encodeURIComponent(p.location)+'" target="_blank" rel="noopener noreferrer">View named location ↗</a>':'')).join('')+'</div>'}
else{content='<div class="'+b.layout.toLowerCase()+'"><div class="cards">'+ps.map(p=>card(p,b)).join('')+'</div></div>'}
return '<div class="boardhead">'+boardTitle(b)+'<p>'+e(b.description)+'</p>'+boardToolbar(b,can)+modeControls(b)+contextualRail(b)+phase8.ribbon(b)+'</div><div id="main-content" tabindex="-1" role="main" aria-label="Board content" class="boardcontent" style="'+colorVars(b.color)+appearanceStyle(b)+'">'+(b.presentation?.cover&&safeUrl(b.presentation.cover)?'<img class="board-cover" alt="Board cover" referrerpolicy="no-referrer" src="'+e(safeUrl(b.presentation.cover))+'">':'')+'<div id="live-document-board" class="live-document-board" hidden></div><section id="post-mirror-panel" class="post-mirror-panel" hidden></section>'+content+(can&&!['Columns','Table'].includes(b.layout)&&!b.submissions_only?quickForm(b,contentSections(b)[0]||''):'')+(ps.length||b.layout==='Columns'||isVisualLayout(b.layout)||b.layout==='Map'?'':'<div class="empty">No posts yet. '+(can?button('Write your first post','add','type="button"','primary'):'')+'</div>')+'</div>'+(can&&slide<0?button(icon('plus'),'add','aria-label="Add new post" title="Add new post"','primary board-fab'):'')}

const templateLayout=title=>({'Visual brainstorm':'Whiteboard','Concept map':'Mind Map','Geography exploration':'Map','Spreadsheet':'Table','Team writing':'Stream','Survey design':'Grid'})[title]||'Columns';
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
 const library={...templates,'Team writing':[],'Survey design':[],'Spreadsheet':[]};const cards=Object.keys(library).map((title,i)=>{const layout=templateLayout(title);return '<label class="template-card" data-purpose="'+e(templateGroups[title]||'Brainstorm')+'"><input type="radio" name="template" value="'+e(title)+'" aria-label="'+e(title)+' — '+e(layout)+'" '+(i===0?'checked':'')+' required>'+(Object.hasOwn(templates,title)?templatePreview(title,layout):layoutPreview(layout))+'<span class="template-card-name">'+e(title)+'</span><span class="template-card-layout">'+e(layout)+'</span></label>'}).join('');
 dialog('Board templates','<input class="ideas-template-search" id="ideas-template-search" aria-label="Search templates" placeholder="Search templates…"><div class="p14-template-filters" role="group" aria-label="Template purposes">'+['All',...new Set(Object.values(templateGroups))].map((g,i)=>'<button type="button" data-purpose-filter="'+e(g)+'" aria-pressed="'+(!i)+'">'+e(g)+'</button>').join('')+'</div><div class="template-gallery-header"><p>Choose a layout. Preview cards illustrate how posts will appear.</p><div class="template-gallery-controls"><button type="button" id="templates-prev" aria-label="Previous templates" title="Previous templates">'+icon('chevron-left')+'</button><button type="button" id="templates-next" aria-label="Next templates" title="Next templates">'+icon('chevron-right')+'</button></div></div><div id="template-gallery" class="template-gallery" role="group" aria-label="Board template previews">'+cards+'</div><div id="ideas-template-stage" class="ideas-template-stage" aria-label="Interactive template preview"></div><label class="check"><input type="checkbox" name="blank"> Start with a blank board (no sections)</label><label class="check"><input type="checkbox" name="sample"> Include one sample post</label>','Create board',async f=>{const title=f.get('template');if(!Object.hasOwn(library,title)||!canCreate())throw Error('Choose a permitted template');const obj={...board(title,templateLayout(title)),...workspaceScope(),sections:f.has('blank')?[]:library[title],color:boardColors[appearance.scheme]};await mutate('boards','POST',obj);active=obj.id;if(f.has('sample')&&!f.has('blank'))await mutate('posts','POST',post(obj.id,obj.sections[0]||'','Start here','Add your first idea or replace this sample post.'));});
 const gallery=$('#template-gallery'),previous=$('#templates-prev'),next=$('#templates-next');
 const refresh=()=>{previous.disabled=gallery.scrollLeft<=2;next.disabled=gallery.scrollLeft+gallery.clientWidth>=gallery.scrollWidth-2};
 previous.onclick=()=>gallery.scrollBy({left:-Math.max(180,gallery.clientWidth*.8),behavior:'smooth'});
 next.onclick=()=>gallery.scrollBy({left:Math.max(180,gallery.clientWidth*.8),behavior:'smooth'});
 gallery.addEventListener('scroll',refresh,{passive:true});
 let group='All';const search=$('#ideas-template-search'),stage=$('#ideas-template-stage');
 function drawSample(){const title=gallery.querySelector('input:checked:not(:disabled)')?.value;if(!title){stage.innerHTML='<p>No matching templates.</p>';return}const layout=templateLayout(title),names=library[title].length?library[title].slice(0,3):['First idea','Second idea','Next steps'];stage.innerHTML='<header><strong>'+e(title)+'</strong><small>'+e(layout)+'</small></header>'+(['Columns','Map','Whiteboard','Mind Map'].includes(layout)?templatePreview(title,layout):layoutPreview(layout))+'<div class="ideas-template-sample" data-layout="'+e(layout)+'">'+names.map((n,i)=>'<button type="button" aria-expanded="false"><strong>'+e(n)+'</strong><small>'+e(['Add an observation or idea','Ask a question or share a resource','Plan what happens next'][i])+'</small><span hidden>Sample content only. You can create without sample posts or sections.</span></button>').join('')+'</div><p>'+e(layoutDescriptions[layout]||'Explore this board format')+'</p>';stage.querySelectorAll('.ideas-template-sample button').forEach(btn=>btn.onclick=()=>{const on=btn.getAttribute('aria-expanded')!=='true';btn.setAttribute('aria-expanded',String(on));btn.querySelector('span').hidden=!on})}
 function applyFilter(){const q=search.value.trim().toLowerCase();let first=null;for(const card of gallery.querySelectorAll('.template-card')){card.hidden=(group!=='All'&&card.dataset.purpose!==group)||!card.textContent.toLowerCase().includes(q);card.querySelector('input').disabled=card.hidden;if(!card.hidden&&!first)first=card}if(first&&!gallery.querySelector('input:checked:not(:disabled)'))first.querySelector('input').checked=true;gallery.scrollLeft=0;refresh();drawSample()}
 for(const btn of modal.querySelectorAll('[data-purpose-filter]'))btn.onclick=()=>{group=btn.dataset.purposeFilter;for(const x of modal.querySelectorAll('[data-purpose-filter]'))x.setAttribute('aria-pressed',String(x===btn));applyFilter()};search.oninput=applyFilter;
 gallery.addEventListener('change',ev=>{if(ev.target.matches('input[name="template"]')){ev.target.closest('.template-card').scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});drawSample()}});drawSample();
 refresh();
}
function dialog(title,form,submit,fn){closeBoardPeek();hideLinkPeek();closeAI();modal.setAttribute('aria-label',title);modal.dataset.studioPanel=['New submission','Edit post'].includes(title)?'editor':['Recent activity','Activity and audit log','Board settings'].includes(title)?'drawer':'dialog';modal.innerHTML='<div class="modal-scroll"><div class="modalhead"><h2>'+e(title)+'</h2>'+button('✕','close','','small ghost')+'</div><form id="form">'+form+(submit?'<button class="primary" type="submit">'+e(submit)+'</button>':'')+'</form></div>';if(!modal.open)modal.showModal();hydrateMedia(modal);$('#form').onsubmit=async ev=>{ev.preventDefault();if(!submit||typeof fn!=='function')return;const form=ev.target,saveButton=form.querySelector('button[type=submit]');if(form.dataset.saving)return;form.dataset.saving='true';const feedback=form.querySelector('[data-compose-feedback]'),formError=form.querySelector('[data-form-error]');if(feedback)feedback.textContent='Publishing…';if(formError)formError.textContent='';if(saveButton)saveButton.disabled=true;try{await fn(new FormData(form));if(form.isConnected)modal.close();render()}catch(err){if(feedback)feedback.textContent=err.message+' · Your draft is ready to retry.';else if(formError)formError.textContent=err.message;else toast(err.message)}finally{delete form.dataset.saving;if(saveButton)saveButton.disabled=false}}}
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
function extras(p,b){const options=p.poll||[],votes=rows('poll_votes').filter(v=>v.post_id===p.id),feedback=rows('teacher_feedback').filter(f=>f.post_id===p.id);return (p.publish_at&&Date.parse(p.publish_at)>Date.now()?'<p class="muted">Scheduled: '+e(new Date(p.publish_at).toLocaleString())+'</p>':'')+Object.entries(p.answers||{}).filter(([k])=>fieldLabels(b).includes(k)).map(([k,v])=>'<p><strong>'+e(k)+':</strong> '+e(v)+'</p>').join('')+attachments(p).map((a,i)=>attachmentPreview(a)+button('Open '+e(a.media_name||'media'),'media','data-id="'+p.id+'" data-attachment="'+i+'" type="button"')).join('')+(options.length&&phase8.mode(p)==='legacy'?'<div class="poll">'+options.map((v,i)=>button(e(v)+' · '+votes.filter(x=>x.choice===i).length,'vote','data-id="'+p.id+'" data-choice="'+i+'" '+(!writer(b)?'disabled':''),'small')).join('')+'</div>':'')+phase8.enhancedPoll(p,b)+feedback.map(f=>'<p class="feedback"><strong>Private teacher feedback</strong> '+e(f.body)+'</p>').join('')}
const inp=(name,label,value='',type='text')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'"></label>';
const area=(name,label,value='')=>'<label>'+label+'<textarea name="'+name+'">'+e(value)+'</textarea></label>';
const pick=(name,label,items,val)=>'<label>'+label+'<select name="'+name+'">'+select(items,val)+'</select></label>';
const check=(name,label,val)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(val?'checked':'')+'>'+label+'</label>';
async function mutate(table,method,obj,redraw=true){const old=rows(table).find(x=>x.id===obj.id);if(!online&&!replaying&&table==='posts'&&['POST','PATCH'].includes(method)){const b=rows('boards').find(x=>x.id===(obj.board_id||old?.board_id));if(b&&writer(b)){const result=phase19Rules(b,old,{...old,...obj},{manager:owner(b),sections:contentSections(b)});if(result.applied.length){obj={...obj,section:result.post.section,presentation:result.post.presentation,archived:result.post.archived};toast('Workflow: '+result.applied.join(', '))}}}if(!online&&table==='posts'&&method==='PATCH'&&old){recordLocalVersion(old,obj)}if(!online&&table==='boards'&&method==='PATCH'&&old&&Object.keys(safeSettings(old)).some(k=>k in obj&&obj[k]!==old[k])){try{const key='ib-p12-history:'+old.id,list=JSON.parse(localStorage.getItem(key)||'[]');localStorage.setItem(key,JSON.stringify([{snapshot:safeSettings(old),created_at:now()},...list].slice(0,50)))}catch{}}const record=undoRecord(table,method,obj,old);if(online&&offlineActive){if(table!=='posts')throw Error('This action requires a connection');const state=offlineState(localStorage,uid());const payload={...obj,...(method==='POST'?{user_id:uid()}:{})};queuePost(state,method,payload,old);storeOffline(localStorage,uid(),state);data=offlineData(state);if(redraw)render();if(!recordUndo(record))toast('Change queued for cloud sync');return}if(online){const payload={...obj};if(method==='POST'){if(table==='boards')payload.owner_id=uid();else payload.user_id=uid()}const result=await db.request(table,method,method==='POST'?'':'?id=eq.'+encodeURIComponent(obj.id)+(table==='posts'&&method==='PATCH'&&old?.updated_at?'&updated_at=eq.'+encodeURIComponent(old.updated_at):''),method==='DELETE'?undefined:payload);if(method!=='DELETE'&&!result.length)throw Error(table==='posts'&&method==='PATCH'?'Post changed elsewhere or access was denied. Close editor and reopen to retry.':'Permission denied or record unavailable');dataEpoch++;if(db.optimized()&&['posts','comments','reactions'].includes(table)){patchRecord(data,table,method,obj,result);refreshOfflineCopies()}else{if(table==='boards'&&method==='POST'){data=await db.load();refreshOfflineCopies()}else await reloadCurrent()}}else{let arr=data[table]||(data[table]=[]);if(method==='POST')arr.push(obj);else if(method==='PATCH')Object.assign(arr.find(x=>x.id===obj.id),obj,table==='posts'&&['title','body','body_html'].some(k=>k in obj)?{updated_at:now()}:{});else data[table]=arr.filter(x=>x.id!==obj.id);save()}if(redraw)render();recordUndo(record)}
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
function editBoard(b){let isNew=!b; b=b||board();if(isNew){b={...b,...workspaceScope()};b.color=boardColors[appearance.scheme];}dialog(isNew?'Create a board':'Board settings',(isNew?'<div class="ideas-create-choices">'+button(icon('plus')+'Blank board','ideas-blank','type="button"')+button(icon('template')+'Templates','templates','type="button"')+button(icon('pen')+'Whiteboard','ideas-whiteboard','type="button"')+(canAI(null)?button(icon('spark')+'AI-assisted board (BYOK)','ideas-create-ai','type="button"'):'')+'</div>':'')+(isNew&&!online?'<div class="local-board-notice"><strong>Local board · this browser only</strong><p>Sign in to share across devices. After signing in, choose Upload local boards to copy this board to your cloud workspace.</p></div>':'')+inp('title','Board title',b.title)+area('description','Description',b.description)+layoutGallery(b.layout)+inp('color','Background',b.color,'color')+inp('gradient','Gradient end colour (hex, optional)',b.presentation?.gradient||'')+inp('cover','Cover image HTTPS URL (optional)',b.presentation?.cover||'','url')+pick('visibility','Cloud access',['private','read','write'],b.visibility)+check('comments','Allow comments',b.comments)+check('reactions','Allow reactions',b.reactions)+check('moderation','Require approval for guest posts',b.moderation)+check('frozen','Freeze board',b.frozen)+check('blind','Blind submissions (reveal after submitting)',b.blind)+check('submissions_only','Submission-only form',b.submissions_only)+check('ai_enabled','Allow administrator AI tools on this board (BYOK)',b.ai_enabled)+inp('deadline','Submission deadline',localDate(b.deadline),'datetime-local')+'<fieldset class="field-editor"><legend>Custom fields</legend><div id="field-rows">'+fieldLabels(b).map(fieldRow).join('')+'</div><button type="button" id="add-field">+ Add field</button><small class="muted">Remove a field and save to hide it. Existing responses are retained.</small></fieldset>' +(!isNew?button('Manage sections','sections-manage','type="button"')+(host(b)?button('Delete board','board-delete','type="button" data-id="'+e(b.id)+'"','danger-button'):''):''),'Save board',async f=>{const obj={...b,title:f.get('title').trim()||'Untitled board',description:f.get('description'),layout:f.get('layout'),color:f.get('color'),presentation:{...(b.presentation||{}),gradient:validColor(f.get('gradient')),cover:safeUrl(f.get('cover'))},visibility:f.get('visibility'),comments:f.has('comments'),reactions:f.has('reactions'),moderation:f.has('moderation'),frozen:f.has('frozen'),blind:f.has('blind'),submissions_only:f.has('submissions_only'),ai_enabled:f.has('ai_enabled'),deadline:f.get('deadline')?new Date(f.get('deadline')).toISOString():null,fields:[...new Set(f.getAll('field-label').map(v=>v.trim()).filter(Boolean))].map(label=>({label}))};await mutate('boards',isNew?'POST':'PATCH',obj);active=obj.id;query='';if(!online&&obj.visibility!=='private')toast('Access settings only apply in cloud mode')});bindLayoutGallery();$('#add-field').onclick=()=>{$('#field-rows').insertAdjacentHTML('beforeend',fieldRow());$('#field-rows').lastElementChild.querySelector('input').focus()};$('#field-rows').onclick=ev=>{if(ev.target.closest('[data-remove-field]'))ev.target.closest('.field-editor-row').remove()}}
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
const postMoveFields=['section','position','x','y','lat','lng','archived'];
const undoFields=['title','body','body_html','presentation','author',...postMoveFields,'color','pinned','layout','description','sections','url','location','answers','poll','publish_at'];
const undoValue=(row,key)=>row[key]??(key==='archived'?false:key==='presentation'?{}:null);
function undoRecord(table,method,patch,before){
 if(replaying||method!=='PATCH'||!before||!['posts','boards'].includes(table))return null;
 let keys=Object.keys(patch).filter(key=>key!=='id');
 if(keys.some(key=>!undoFields.includes(key))){
  if(table!=='posts')return null;
  keys=keys.filter(key=>postMoveFields.includes(key));
 }
 if(!keys.length||keys.includes('sections')&&JSON.stringify([...before.sections].sort())!==JSON.stringify([...patch.sections].sort()))return null;
 const snapshot=row=>Object.fromEntries(keys.map(key=>[key,structuredClone(undoValue(row,key))]));
 return {table,board:table==='boards'?patch.id:before.board_id,account:uid(),id:patch.id,before:snapshot(before),after:snapshot(patch)};
}
function recordUndo(record){
 if(!record)return false;
 boardUndo.push(record);boardUndo=boardUndo.slice(-60);boardRedo=[];
 const keys=Object.keys(record.after),changed=keys.filter(key=>JSON.stringify(record.before[key])!==JSON.stringify(record.after[key]));
 if(record.table!=='posts'||record.board!==active||!changed.some(key=>postMoveFields.includes(key)))return false;
 const label=changed.some(key=>!postMoveFields.includes(key))?'Post updated':
  changed.includes('archived')?(record.after.archived?'Post archived':'Post restored'):'Post moved';
 toast(label+(offlineActive?' · queued for sync':''),record);return true;
}
async function undoBoard(b,redo,entry){
 const from=redo?boardRedo:boardUndo,to=redo?boardUndo:boardRedo,account=uid();
 const idx=from.findLastIndex(x=>x.board===b.id&&x.account===account);
 if(idx<0){if(entry)throw Error('This change is no longer available to undo.');return}
 const op=from[idx];
 if(entry&&op!==entry)throw Error('Use board Undo to undo the most recent change first.');
 if(online&&!offlineActive){const fresh=await db.loadBoard(b.id,data);if(uid()!==account||active!==b.id)throw Error('The board changed.');data=fresh}
 const row=rows(op.table).find(r=>r.id===op.id),expected=redo?op.before:op.after;
 const normalize=v=>JSON.stringify(v??null);
 if(!row||Object.entries(expected).some(([k,v])=>normalize(undoValue(row,k))!==normalize(v)))throw Error('Content changed since that action; undo would overwrite a newer edit.');
 replaying=true;try{await mutate(op.table,'PATCH',{id:op.id,...(redo?op.after:op.before)});from.splice(idx,1);to.push(op)}finally{replaying=false;render()}
}
function bulkDialog(b){const list=data.posts.filter(p=>selected.has(p.id)&&p.board_id===b.id&&writer(b)&&(owner(b)||mine(p)));if(!list.length){selected.clear();render();return}dialog('Selected posts ('+list.length+')',pick('operation','Action',['Move','Colour','Archive','Restore','Delete'],'Move')+sectionPicker(b,'')+inp('color','Colour','#ffffff','color')+'<small>Changes apply only to posts you can edit. Deletion is permanent.</small>','Apply',async f=>{const op=f.get('operation');if(op==='Delete'&&!confirm('Permanently delete '+list.length+' posts?'))return;let done=0;try{for(const p of list){await mutate('posts',op==='Delete'?'DELETE':'PATCH',op==='Delete'?{id:p.id}:{id:p.id,...(op==='Move'?{section:f.get('section')}:op==='Colour'?{color:f.get('color')}:{archived:op==='Archive'})});selected.delete(p.id);done++}}finally{toast(done+' of '+list.length+' posts updated')}})}
function importDialog(b){dialog('Import posts','<p>CSV or XLSX, first sheet. Use Title, Body, Author, Section, Link and Tags columns. Unknown sections become unsectioned. Maximum 250 posts.</p><label>Spreadsheet<input type="file" name="sheet" accept=".csv,.xlsx" required></label>','Preview',async f=>{const file=f.get('sheet');if(!file?.size||file.size>8_000_000)throw Error('Choose a spreadsheet under 8 MB');const matrix=/\.xlsx$/i.test(file.name)?await parseXlsx(new Uint8Array(await file.arrayBuffer()),32):parseCsv(await file.text()),list=importRows(matrix,contentSections(b));if(!list.length)throw Error('No posts found');setTimeout(()=>dialog('Import '+list.length+' posts',list.slice(0,10).map(p=>'<p><strong>'+e(p.title||'Untitled')+'</strong> '+e(p.body.slice(0,120))+'</p>').join('')+'<small>Only the first 10 rows are previewed.</small>','Import',async()=>{let done=0;try{for(const item of list){await mutate('posts','POST',{...post(b.id,item.section,item.title,item.body),...item,author:item.author||nextDisplayName(),position:Date.now()/1000+done/1000,status:b.moderation&&!owner(b)?'pending':'approved'});done++}}finally{toast(done+' of '+list.length+' posts imported')}}),0)})}
function editPost(b,p,section,preset={}){resetRecording();let isNew=!p,key='ib-draft:'+uid()+':'+b.id;const fromQuick=isNew&&Object.hasOwn(preset,'author'),draft=isNew&&!fromQuick?(()=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}})():null;p=p||{...post(b.id,section??sections(b)[0]??''),...draft,...preset,author:preset.author||draft?.author||nextDisplayName()};if(section!==undefined&&isNew)p.section=section;if(!contentSections(b).includes(p.section))p.section=contentSections(b)[0]??'';const fields=fieldLabels(b),uploadedFiles=new Map();
dialog(isNew?'New submission':'Edit post',inp('title','Title',p.title)+richEditor(p)+'<div class="display-name-row">'+inp('author','Display name',p.author)+(isNew?button('↻','random-name','type="button" aria-label="Generate another display name" title="Generate another display name"','name-regenerate'):'')+'</div>'+sectionPicker(b,p.section)+inp('url','Attachment URL (https)',p.url,'url')+(b.layout==='Map'?placeField(p):inp('location','Location (optional)',p.location))+(b.layout==='Map'||p.lat!=null||p.lng!=null?'<div class="geo-fields"><label>Latitude<input type="number" name="lat" step="any" min="-85.05113" max="85.05113" value="'+e(p.lat??'')+'"></label><label>Longitude<input type="number" name="lng" step="any" min="-180" max="180" value="'+e(p.lng??'')+'"></label></div>':'')+inp('color','Card colour',p.color,'color')+pick('card-size','Card size',['standard','compact','wide'],p.presentation?.size||'standard')+pick('card-border','Border',['plain','outline','dashed','accent'],p.presentation?.border||'plain')+inp('tags','Tags (comma separated)',(p.presentation?.tags||[]).join(', '))+area('equation','Equation (LaTeX, optional)',p.presentation?.equation||'')+pick('language','Code language',['JavaScript','Python','SQL','HTML','Text'],p.presentation?.language||'Text')+area('code','Code snippet (optional)',p.presentation?.code||'')+drawingEditor(p)+fields.map((label,i)=>inp('field'+i,e(label),(p.answers||{})[label]||'')).join('')+area('poll','Poll choices (one per line; optional)',(p.poll||[]).join('\n'))+pick('poll_mode','Poll voting mode',['legacy','anonymous','multiple'],p.presentation?.poll_mode||'legacy')+inp('publish','Schedule publication',localDate(p.publish_at),'datetime-local')+(online&&!offlineActive?'<label>File or media (20 MB maximum)<input type="file" name="file" multiple><small>Up to 10 attachments, 20 MB each.</small></label><label>Camera<input name="camera" type="file" accept="image/*" capture="environment"></label><label>Voice recording<input name="voice" type="file" accept="audio/*" capture></label><div class="formatbar">'+button('Record voice','record','type="button"')+(canAI(b)?button('Transcribe audio (BYOK)','transcribe-audio','type="button"'):'')+'<span id="record-state" role="status"></span></div>':'')+(attachments(p).length?'<fieldset><legend>Existing attachments</legend>'+attachments(p).map((a,i)=>check('keep-'+i,e(a.media_name||'Attachment'),true)).join('')+'</fieldset>':'')+(isNew?'<small class="muted">Draft auto-saves on this device.</small>':''),'Publish',async f=>{let obj={...p,title:f.get('title'),body:f.get('body'),body_html:sanitizeHTML(f.get('body_html')),presentation:{...(p.presentation||{}),size:f.get('card-size'),border:f.get('card-border'),tags:tags(f.get('tags')),equation:f.get('equation').slice(0,800),language:f.get('language'),code:f.get('code').slice(0,20000),drawing:$('#post-drawing-data').value,...(f.get('poll_mode')!=='legacy'||p.presentation?.poll_mode?{poll_mode:f.get('poll_mode')}:{})},author:f.get('author')||'Anonymous',section:f.get('section'),url:safeUrl(f.get('url')),location:f.get('location'),...(b.layout==='Map'?mapPostCoordinates(f.get('lat'),f.get('lng'),f.get('location'),isNew||f.get('location')!==p.location):f.has('lat')?coordinates(f.get('lat'),f.get('lng')):{}),color:f.get('color'),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null};if(b.layout==='Map'){const zoom=placeZoom(f.get('map-zoom')),boundary=readBoundary(f.get('map-boundary'));if(zoom)obj.presentation.map_zoom=zoom;else delete obj.presentation.map_zoom;if(boundary)obj.presentation.map_boundary=boundary;else delete obj.presentation.map_boundary}if(isNew){obj.status=b.moderation&&!owner(b)?'pending':'approved';obj.position=Date.now()/1000;obj.x=20+(data.posts.filter(x=>x.board_id===b.id).length%3)*270;obj.y=20+Math.floor(data.posts.filter(x=>x.board_id===b.id).length/3)*250}if(recorder?.state==='recording')throw Error('Stop recording before publishing');const files=[...f.getAll('file'),f.get('camera'),f.get('voice'),recorded].filter(x=>x?.size);obj.attachments=attachments(p).filter((a,i)=>f.has('keep-'+i));if(obj.attachments.length+files.length>10)throw Error('Maximum 10 attachments');if(online)for(const file of files){
 if(!uploadedFiles.has(file))uploadedFiles.set(file,await db.upload(b.id,file));
 obj.attachments.push(uploadedFiles.get(file));
}Object.assign(obj,obj.attachments.find(a=>String(a.media_path||'').split('/')[1]===(isNew?uid():p.user_id))||{media_path:'',media_name:'',media_type:''});await mutate('posts',isNew?'POST':'PATCH',isNew?obj:{id:p.id,...Object.fromEntries(Object.entries(obj).filter(([k,v])=>k!=='id'&&JSON.stringify(v)!==JSON.stringify(p[k])))});if(b.layout==='Map'&&obj.lat!=null&&obj.lng!=null&&(isNew||obj.lat!==p.lat||obj.lng!==p.lng||JSON.stringify(obj.presentation.map_boundary)!==JSON.stringify(p.presentation?.map_boundary)))focusMapPost(b.id,obj);if(isNew)localStorage.removeItem(key);if(fromQuick)clearQuickPost();resetRecording()});bindEditor();if(b.layout==='Map')bindPlaceSearch($('#form'));composePost($('#form'),{power:uiPrefs().mode==='power',cloud:online&&!offlineActive,map:b.layout==='Map',toast,icon});if(isNew)$('#form').oninput=()=>{const f=new FormData($('#form'));try{localStorage.setItem(key,JSON.stringify({...Object.fromEntries(['title','body','body_html','author','section','url','location','color','lat','lng'].filter(n=>f.has(n)).map(n=>[n,f.get(n)])),answers:{...(p.answers||{}),...Object.fromEntries(fields.map((label,i)=>[label,f.get('field'+i)]))},poll:lines(f.get('poll')).slice(0,10),presentation:{...(p.presentation||{}),size:f.get('card-size'),border:f.get('card-border'),tags:tags(f.get('tags')),equation:String(f.get('equation')||'').slice(0,800),language:f.get('language'),code:String(f.get('code')||'').slice(0,20000),poll_mode:f.get('poll_mode'),...(b.layout==='Map'?{map_zoom:placeZoom(f.get('map-zoom')),map_boundary:readBoundary(f.get('map-boundary'))}:{})},publish_at:f.get('publish')?new Date(f.get('publish')).toISOString():null}));const hint=$('.p14-draft-state');if(hint)hint.textContent='Draft saved on this device'}catch{const hint=$('.p14-draft-state');if(hint)hint.textContent='Draft could not be saved · keep this window open'}}}
function placeField(p){
 return '<div class="geo-lookup"><label for="map-location">Location</label><div class="geo-lookup-row">'+
 '<input id="map-location" name="location" list="map-countries" value="'+e(p.location||'')+'" maxlength="350" autocomplete="off" aria-describedby="map-place-status" placeholder="e.g. King County, Washington">'+
 '<button type="button" id="map-find-place">Find place</button></div>'+
 '<input type="hidden" name="map-zoom" value="'+e(placeZoom(p.presentation?.map_zoom)??'')+'">'+
 '<input type="hidden" name="map-boundary" value="'+e(JSON.stringify(readBoundary(p.presentation?.map_boundary)??''))+'">'+
 '<small id="map-place-status" role="status">Search by place name, or enter coordinates.</small>'+
 '<ul id="map-place-results" class="geo-lookup-results" aria-label="Matching places" hidden></ul>'+
 '<figure id="map-boundary-preview" class="geo-boundary-preview" hidden><figcaption>Region boundary and pin</figcaption><canvas aria-hidden="true"></canvas></figure>'+
 '<small>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. Search by <a href="https://github.com/komoot/photon" target="_blank" rel="noopener noreferrer">Photon</a>.</small>'+
 '<datalist id="map-countries">'+countryNames.map(n=>'<option value="'+e(n)+'"></option>').join('')+'</datalist></div>';
}
let tableBusy=false,tableQueue=Promise.resolve();
const tableViews=new Map();let activeCell=null;
function tableView(b){if(!tableViews.has(b.id))tableViews.set(b.id,{sort:'',desc:false,filter:'',text:''});return tableViews.get(b.id)}
function editableTable(b,ps){const cols=tableColumns(b,rows('posts').filter(p=>p.board_id===b.id)),adminEdit=admin(b)&&writer(b),v=tableView(b),all=ps.slice(),matrix=all.map(p=>cols.map(c=>cellText(p,c))),index=new Map(all.map((p,i)=>[p.id,i])),value=(p,c)=>computeCell(matrix,index.get(p.id),cols.indexOf(c)),ctrl=(label,action,attrs)=>button(label,action,attrs,'small ghost'),field=(kind,p,c,val,label,allowed)=>allowed?'<textarea rows="1" data-table-edit="'+kind+'" data-row="'+e(p?.id||'')+'" data-column="'+e(c?.id||'')+'" aria-label="'+e(label)+'" maxlength="20000" style="'+(kind==='cell'?cellStyle(p.presentation?.table_styles?.[c.id]):'')+'">'+e(val)+'</textarea>':e(val);
const sortCol=cols.find(c=>c.id===v.sort),filterCol=cols.find(c=>c.id===v.filter);if(filterCol&&v.text)ps=ps.filter(p=>String(value(p,filterCol)).toLowerCase().includes(v.text.toLowerCase()));if(sortCol)ps=ps.slice().sort((a,b)=>{const x=value(a,sortCol),y=value(b,sortCol);return (v.desc?-1:1)*(String(x).localeCompare(String(y),undefined,{numeric:true}))});
const selectRows=postSelectionMode&&writer(b);
const opts=(selected)=>'<option value="">None</option>'+cols.map(c=>'<option value="'+e(c.id)+'" '+(selected===c.id?'selected':'')+'>'+e(c.title)+'</option>').join('');
return '<div class="table-editor"><div class="actions">'+(writer(b)?button('+ Add row','table-add-row'):'')+(adminEdit?button('+ Add column','table-add-col'):'')+button('Cell format','table-format')+button('Merge / split','table-merge')+button('Chart','table-chart')+button('Export table','table-export')+'</div><div class="p12-table-filters"><label>Sort<select data-table-view="sort">'+opts(v.sort)+'</select></label><label>Direction<select data-table-view="desc"><option value="false" '+(!v.desc?'selected':'')+'>Ascending</option><option value="true" '+(v.desc?'selected':'')+'>Descending</option></select></label><label>Filter column<select data-table-view="filter">'+opts(v.filter)+'</select></label><label>Contains<input data-table-view="text" value="'+e(v.text)+'"></label></div><small class="muted">Click a cell to select it. Paste tab-separated Excel cells, or enter formulas like =SUM(A1:A3). Formula references use original row order.</small><div class="tablewrap"><table class="editable-table"><thead><tr>'+(selectRows?'<th scope="col" class="table-post-selection">Select</th>':'')+'<th>Row title</th>'+cols.map((c,i)=>'<th style="min-width:'+Math.max(100,Math.min(600,Number(c.width)||160))+'px"><small class="muted">'+columnLabel(i)+'</small>'+field('column',null,c,c.title,'Column title '+c.title,adminEdit)+(adminEdit?'<div class="table-cell-actions">'+ctrl('＋','table-insert-col','data-column="'+e(c.id)+'" aria-label="Insert column before '+e(c.title)+'"')+ctrl('×','table-delete-col','data-column="'+e(c.id)+'" aria-label="Delete column '+e(c.title)+'"')+ctrl('↔','table-width','data-column="'+e(c.id)+'" aria-label="Resize column '+e(c.title)+'"')+'</div>':'')+'</th>').join('')+'<th>Actions</th></tr></thead><tbody>'+ps.map((p,i)=>{const can=canMoveGrid(b,p),merges=p.presentation?.table_merges||{};let skip=0;return '<tr data-post="'+e(p.id)+'" draggable="'+can+'">'+(selectRows?'<td class="table-post-selection">'+postCheckbox(p,b)+'</td>':'')+'<th><small class="muted">'+(index.get(p.id)+1)+'</small>'+field('row',p,null,p.title,'Row title '+(i+1),can)+'</th>'+cols.map((c,j)=>{if(skip){skip--;return ''}const span=Math.max(1,Math.min(cols.length-j,Number(merges[c.id])||1));skip=span-1;const raw=cellText(p,c),calculated=value(p,c);return '<td colspan="'+span+'" data-table-cell="'+e(p.id+':'+c.id)+'" style="'+cellStyle(p.presentation?.table_styles?.[c.id])+'">'+field('cell',p,c,raw,'Cell row '+(i+1)+', '+c.title,can)+(raw.startsWith('=')?'<output class="p12-cell-result">'+e(calculated)+'</output>':'')+'</td>'}).join('')+'<td><div class="table-cell-actions">'+(can?'<span class="touch-drag" tabindex="0" role="button" aria-label="Move row '+(i+1)+'">⠿</span>':'')+ctrl('View','view','data-id="'+p.id+'"')+connectionButtons(p,b)+(writer(b)?ctrl('＋','table-insert-row','data-id="'+p.id+'" aria-label="Insert row above '+(i+1)+'"'):'')+(can?ctrl('×','table-delete-row','data-id="'+p.id+'" aria-label="Delete row '+(i+1)+'"'):'')+'</div></td></tr>'}).join('')+'</tbody></table></div></div>'}
document.addEventListener('focusin',ev=>{const f=ev.target;if(f.dataset.tableEdit==='cell'){activeCell={board:active,row:f.dataset.row,col:f.dataset.column};document.querySelectorAll('.p12-active-cell').forEach(x=>x.classList.remove('p12-active-cell'));f.closest('td')?.classList.add('p12-active-cell')}});
document.addEventListener('change',ev=>{const f=ev.target;if(f.dataset.tableView&&current()?.layout==='Table'){const v=tableView(current());v[f.dataset.tableView]=f.dataset.tableView==='desc'?f.value==='true':f.value;render()}});
document.addEventListener('paste',ev=>{const f=ev.target,b=current();if(f.dataset.tableEdit!=='cell'||!b)return;const text=ev.clipboardData?.getData('text/plain')||'';if(!/[\t\n]/.test(text))return;ev.preventDefault();const values=parseClipboard(text),account=uid(),rowId=f.dataset.row,colId=f.dataset.column;tableBusy=true;tableQueue=tableQueue.then(async()=>{if(uid()!==account||active!==b.id)return;const ps=postsFor(b),cols=tableColumns(b,ps),r=ps.findIndex(p=>p.id===rowId),c=cols.findIndex(x=>x.id===colId);if(r<0||c<0)return;let changed=0;for(let i=0;i<values.length&&r+i<ps.length;i++){const row=ps[r+i];if(!canMoveGrid(b,row))continue;let next={...row},patch={};for(let j=0;j<values[i].length&&c+j<cols.length;j++){const p=cellPatch(next,cols[c+j],values[i][j].slice(0,20000));Object.assign(next,p);Object.assign(patch,p);changed++}await mutate('posts','PATCH',{id:row.id,...patch},false)}toast(changed+' cells pasted (within existing editable rows/columns)');render()}).catch(err=>toast(err.message)).finally(()=>tableBusy=false)});
async function tablePro(a,el,b){if(!b||b.layout!=='Table')return;await tableQueue;if(current()?.id!==b.id)return;b=current();const ps=postsFor(b),cols=tableColumns(b,rows('posts').filter(p=>p.board_id===b.id)),matrix=ps.map(p=>cols.map(c=>cellText(p,c)));
 if(a==='table-export'){download('ideate-table.xlsx',xlsxRows([['Row title',...cols.map(c=>c.title)],...ps.map((p,i)=>[p.title,...cols.map((c,j)=>computeCell(matrix,i,j))])],'Table'),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return}
 if(a==='table-chart'){dialog('Chart table data','<label>Numeric column<select name="column">'+cols.map(c=>'<option value="'+e(c.id)+'">'+e(c.title)+'</option>').join('')+'</select></label><div id="p12-chart"></div>',null);const select=$('#form [name=column]'),draw=()=>{const c=cols.findIndex(x=>x.id===select.value),points=ps.map((p,i)=>({name:p.title||'Row '+(i+1),value:computeCell(matrix,i,c)})).filter(x=>String(x.value).trim()!==''&&Number.isFinite(Number(x.value))).slice(0,50),max=Math.max(1,...points.map(x=>Math.abs(Number(x.value))));$('#p12-chart').innerHTML=points.length?points.map(x=>'<div class="p12-bar"><span>'+e(x.name)+'</span><div><i style="width:'+Math.abs(Number(x.value))/max*100+'%;background:'+(Number(x.value)<0?'#c45a67':'#268a85')+'"></i></div><strong>'+e(x.value)+'</strong></div>').join(''):'No numeric values'};select.onchange=draw;draw();return}
 if(a==='table-width'){const c=cols.find(c=>c.id===el.dataset.column);if(!admin(b)||!writer(b)||!c)return;dialog('Resize column','<label>Width (pixels)<input name="width" type="number" min="100" max="600" value="'+(Number(c.width)||160)+'" required></label>','Save',f=>mutate('boards','PATCH',{id:b.id,presentation:{...b.presentation,table_columns:cols.map(x=>x.id===c.id?{...x,width:Math.max(100,Math.min(600,Number(f.get('width'))))}:x)}}));return}
 const p=ps.find(p=>p.id===activeCell?.row&&activeCell.board===b.id),col=cols.find(c=>c.id===activeCell?.col);if(!p||!col||!canMoveGrid(b,p))throw Error('Select an editable cell first');
 if(a==='table-format'){const old=p.presentation?.table_styles?.[col.id]||{};dialog('Format cell',check('bold','Bold',old.bold)+pick('align','Alignment',['left','center','right'],old.align||'left')+inp('color','Text colour (hex, optional)',old.color||'')+inp('background','Fill colour (hex, optional)',old.background||''),'Apply',f=>mutate('posts','PATCH',{id:p.id,presentation:{...p.presentation,table_styles:{...p.presentation?.table_styles,[col.id]:{bold:f.has('bold'),align:f.get('align'),color:validColor(f.get('color')),background:validColor(f.get('background'))}}}}));return}
 if(a==='table-merge'){const max=cols.length-cols.indexOf(col),merges=p.presentation?.table_merges||{};dialog('Merge or split cells','<p>Merge cells to the right in this row. Hidden values are retained; set span to 1 to split.</p><label>Column span<input type="number" name="span" min="1" max="'+max+'" value="'+(merges[col.id]||1)+'" required></label>','Apply',f=>mutate('posts','PATCH',{id:p.id,presentation:{...p.presentation,table_merges:{...merges,[col.id]:Math.max(1,Math.min(max,Number(f.get('span'))))}}}));return}
}
async function tableAction(a,el,b){if(!b||b.layout!=='Table'||!writer(b))return;await tableQueue;if(current()?.id!==b.id)return;b=current();const ps=postsFor(b),cols=tableColumns(b,rows('posts').filter(p=>p.board_id===b.id));if(a.endsWith('-col')){if(!admin(b))return;const i=cols.findIndex(c=>c.id===el.dataset.column),next=cols.slice();if(a==='table-delete-col'){if(i<0||!confirm('Remove this column from the table?'))return;next.splice(i,1)}else next.splice(a==='table-insert-col'&&i>=0?i:next.length,0,{id:id(),title:'New column'});await mutate('boards','PATCH',{id:b.id,presentation:{...b.presentation,table_columns:next}});return}const target=ps.find(p=>p.id===el.dataset.id);if(a==='table-delete-row'){if(target&&canMoveGrid(b,target)&&confirm('Delete this row and its post?'))await mutate('posts','DELETE',{id:target.id});return}const p={...post(b.id,target?.section??contentSections(b)[0]??'','New row',''),author:nextDisplayName(),presentation:{table_cells:{}},status:b.moderation&&!owner(b)?'pending':'approved',position:Date.now()/1000};if(target){p.pinned=Boolean(target.pinned);p.position=gridDropRank([...ps,p],p.id,target.id,false)??p.position}await mutate('posts','POST',p)}
document.addEventListener('change',ev=>{const f=ev.target;if(!f.dataset.tableEdit)return;const b=current(),account=uid(),value=f.value,kind=f.dataset.tableEdit,row=f.dataset.row,column=f.dataset.column;if(!b)return;tableBusy=true;tableQueue=tableQueue.then(async()=>{if(current()?.id!==b.id||uid()!==account)return;const board=current(),cols=tableColumns(board,rows('posts').filter(p=>p.board_id===b.id)),col=cols.find(c=>c.id===column);if(kind==='column'){if(!admin(board)||!writer(board)||!col)return;await mutate('boards','PATCH',{id:b.id,presentation:{...board.presentation,table_columns:cols.map(c=>c.id===column?{...c,title:value.slice(0,200)||'Untitled column'}:c)}},false)}else{const p=rows('posts').find(p=>p.id===row);if(!canMoveGrid(board,p))return;await mutate('posts','PATCH',{id:row,...(kind==='row'?{title:value.slice(0,300)}:col?cellPatch(p,col,value):{})},false);const matrix=postsFor(board).map(p=>cols.map(c=>cellText(p,c)));document.querySelectorAll('[data-table-edit=cell]').forEach(el=>{const ri=postsFor(board).findIndex(p=>p.id===el.dataset.row),ci=cols.findIndex(c=>c.id===el.dataset.column),td=el.closest('td');let out=td.querySelector('output');if(el.value.startsWith('=')){if(!out){out=document.createElement('output');out.className='p12-cell-result';td.append(out)}out.textContent=computeCell(matrix,ri,ci)}else out?.remove()})}}).catch(err=>{toast(err.message);render()}).finally(()=>{tableBusy=false})});
function canMoveGrid(b,p){return b&&slide<0&&p?.board_id===b.id&&writer(b)&&(owner(b)||mine(p))&&(!b.moderation||owner(b)||p.status==='pending')}
function gridTarget(grid,ev){const card=ev.target?.closest?.('[data-post]')||document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-post]');if(!card||!grid.contains(card))return null;const rect=card.getBoundingClientRect(),multi=grid.tagName!=='TBODY'&&(getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length>1||['Rows','Timeline'].includes(current()?.layout));return {card,after:multi?ev.clientX>rect.left+rect.width/2:ev.clientY>rect.top+rect.height/2}}
function clearGridDrop(){document.querySelectorAll('.drop-before,.drop-after,.dragging').forEach(el=>el.classList.remove('drop-before','drop-after','dragging'))}
async function moveGridPost(b,pid,targetId,after){
 const p=rows('posts').find(x=>x.id===pid),t=rows('posts').find(x=>x.id===targetId);
 if(!canMoveGrid(b,p)||!t||t.board_id!==b.id||p.id===t.id)return;
 if(Boolean(p.pinned)!==Boolean(t.pinned)){toast('Pinned posts stay above unpinned posts');return}
 const position=gridDropRank(postsFor(b),pid,targetId,after);if(position==null)return;
 await mutate('posts','PATCH',{id:pid,position});
}
function bindGrid(b){
 const grid=$('.boardcontent .cards, .boardcontent .editable-table tbody');if(!grid||!writer(b))return;
 let dragging=null;grid.querySelectorAll('[data-post][draggable=true]').forEach(card=>{
 card.ondragstart=ev=>{const p=rows('posts').find(x=>x.id===card.dataset.post);if(!canMoveGrid(b,p)||ev.target.closest('a,button,input,textarea,select,video')){ev.preventDefault();return}dragging=card.dataset.post;ev.dataTransfer.setData('text/plain',dragging);ev.dataTransfer.effectAllowed='move';card.classList.add('dragging')};
 card.ondragend=()=>{dragging=null;clearGridDrop()};
 });
 grid.ondragover=ev=>{if(!dragging)return;ev.preventDefault();ev.dataTransfer.dropEffect='move';grid.querySelectorAll('.drop-before,.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));const hit=gridTarget(grid,ev);if(hit&&hit.card.dataset.post!==dragging)hit.card.classList.add(hit.after?'drop-after':'drop-before')};
 grid.ondrop=ev=>{if(!dragging)return;ev.preventDefault();const pid=dragging,hit=gridTarget(grid,ev);dragging=null;clearGridDrop();if(hit)moveGridPost(b,pid,hit.card.dataset.post,hit.after).catch(err=>toast(err.message))};
}
function bindColumns(b){if(!writer(b))return;document.querySelectorAll('.column .post').forEach(el=>{el.ondragstart=ev=>ev.dataTransfer.setData('text/plain',el.dataset.post)});document.querySelectorAll('.column').forEach(el=>{el.ondragover=ev=>ev.preventDefault();el.ondrop=ev=>{ev.preventDefault();const p=data.posts.find(x=>x.id===ev.dataTransfer.getData('text/plain'));if(!p||p.board_id!==b.id||!(owner(b)||mine(p))||!contentSections(b).includes(el.dataset.section))return;const before=ev.target.closest('.post'),target=before&&data.posts.find(x=>x.id===before.dataset.post);mutate('posts','PATCH',{id:p.id,section:el.dataset.section,position:target&&Boolean(target.pinned)===Boolean(p.pinned)?(gridDropRank(postsFor(b).filter(x=>x.section===el.dataset.section||x.id===p.id),p.id,target.id,false)??Date.now()/1000):Date.now()/1000}).catch(err=>toast(err.message))}})}
function bindDrag(b){if(!writer(b))return;document.querySelectorAll('.freeform .post').forEach(el=>{let p=data.posts.find(x=>x.id===el.dataset.post);if(!canMoveGrid(b,p))return;el.onpointerdown=ev=>{if(ev.target.closest('button,a,input'))return;let x=ev.clientX,y=ev.clientY,ox=p.x,oy=p.y;el.setPointerCapture(ev.pointerId);el.onpointermove=mv=>{el.style.left=Math.max(0,ox+mv.clientX-x)+'px';el.style.top=Math.max(0,oy+mv.clientY-y)+'px'};el.onpointerup=()=>{el.onpointermove=null;el.onpointerup=null;mutate('posts','PATCH',{id:p.id,x:parseInt(el.style.left),y:parseInt(el.style.top)}).catch(err=>toast(err.message))}}})}
function download(name,content,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const pendingInvitationKey='ib-pending-board-invitation';
function pendingInvitation(){return boardInvitation(sessionStorage.getItem(pendingInvitationKey))}
function rememberInvitation(code){if(code)sessionStorage.setItem(pendingInvitationKey,code);else sessionStorage.removeItem(pendingInvitationKey)}
async function joinBoard(code){
 const guest=!online;
 if(guest){if(!db.cloud)throw Error('Cloud setup required');await db.guest()}
 try{
  const result=await db.join(code),bid=typeof result==='string'?result:result?.board_id||result?.[0]?.board_id||result?.[0];
  if(!bid)throw Error('Board unavailable');
  const next=await db.loadBoard(bid,guest?{boards:[],posts:[],comments:[],reactions:[],visual_objects:[]}:data);
  const target=next.boards.find(board=>board.id===bid);
  if(!target)throw Error('Board unavailable');
  dataEpoch++;data=next;online=true;offlineActive=false;active=bid;workspace=target.organisation_id||null;
  boardMode='adaptive';query='';filters={};slide=-1;resetBoardSelection();selected.clear();clearQuickPost();
  rememberInvitation('');history.replaceState(null,'',location.pathname+'#'+bid);connect();
  setTimeout(()=>{
   const joined=current();
   if(!joined||joined.id!==bid||!writer(joined)||modal.open)return;
   if(joined.submissions_only)editPost(joined,null,contentSections(joined)[0]);
   else $('.board-toolbar [data-act=add],.boardhead [data-act=add]')?.focus();
  },0);
 }catch(err){if(guest)await db.logout();throw err}
}
function joinDialog(code='',notice=''){
 dialog('Join a board','<p>Enter the joining code shared by the board owner.</p>'+(notice?'<p role="status">'+e(notice)+'</p>':'')+
  '<label>Joining code<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" required placeholder="AB12CD34" value="'+e(code)+'"></label>'+
  (!online?check('guest','Continue as guest',true)+button('Sign in to join','invite-signin','type="button"'):'')+'<p data-form-error class="ideate-compose-feedback" role="status"></p>',
  'Join',async f=>{
   const code=boardInvitation(f.get('code'));
   if(!code)throw Error('Enter the 8-character joining code (or a legacy 32-character code)');
   if(!online&&!f.has('guest')){rememberInvitation(code);cloudSignIn();return}
   await joinBoard(code);
  });
}
async function resumeInvitation(){
 const code=pendingInvitation();
 if(!online||!code)return false;
 try{await joinBoard(code)}catch(err){setTimeout(()=>joinDialog(code,err.message),0)}
 return true;
}
function boardAccessHelp(kind='board'){
 dialog(kind==='post'?'Post access needed':'Board access needed',
  '<p>'+(!online?'Sign in with an account that has access, or enter a joining code from the board owner.':
   'Ask the board owner for a joining code or sign in with the account they shared it with.')+'</p>'+
  (!online?button('Sign in','cloud-signin','type="button"'):'')+button('Enter invitation code','join','type="button"'),null);
}
function inviteQR(code){const link=appBaseURL(location)+'#join='+code;try{return qrSvg(link)}catch{return qrSvg(code)}}
function shareDialog(b){dialog('Share board', '<div class="p14-share-state">'+icon('shield')+'<div><strong>'+e(b.visibility==='private'?'Private board':b.visibility==='read'?'Registered users can view':'Registered users can contribute')+'</strong><small>Invitations grant the selected access. You can revoke them.</small></div></div><section class="ideas-share-section"><h3>Board link</h3><p>'+e(boardLinkAudience(b))+'</p><label>Board link<input readonly value="'+e(appBaseURL(location)+'#'+b.id)+'"></label>'+button('Copy board link','copy','type="button"')+'</section>'+(owner(b)?button('Preview as viewer','ideas-preview-reader','type="button"')+button('Preview as participant','ideas-preview-writer','type="button"'):'')+(host(b)?'<section class="ideas-share-section"><h3>Invite people</h3><p>Each code shows the role and sections it grants before you copy it.</p>'+button('Create joining code','invite','type="button"')+rows('board_invites').filter(i=>i.board_id===b.id).map(i=>'<div class="invite share-invite"><small class="invite-meta">'+e(({writer:'Can contribute',reader:'Can view',moderator:'Can moderate',admin:'Can administer'})[i.role]||i.role)+' · '+e(i.section_name||'All sections')+(i.expires_at?' · Expires '+e(new Date(i.expires_at).toLocaleDateString()):'')+'</small><section class="invite-code-block"><h3>Joining code</h3><strong class="invite-code">'+e(i.code)+'</strong>'+button('Copy joining code','invite-code-copy','type="button" data-code="'+e(i.code)+'"')+'</section><section class="invite-qr-block"><h3>Scan QR code</h3>'+inviteQR(i.code)+button('Copy invitation link','invite-copy','type="button" data-code="'+e(i.code)+'"')+'</section>'+button('Revoke','invite-revoke','type="button" data-id="'+i.id+'"')+'</div>').join('')+'</section>':''),null)}
function inviteDialog(b){dialog('New joining code','<label>Role<select name="role"><option value="writer">Can contribute (writer)</option><option value="reader">Can view (reader)</option><option value="moderator">Can moderate</option><option value="admin">Can administer</option></select></label>'+pick('scope','Breakout group',['',...b.sections],'')+inp('expires','Expires',localDate(new Date(Date.now()+7*86400000).toISOString()),'datetime-local'),'Create',async f=>{if(f.get('expires')&&!validExpiry(f.get('expires')))throw Error('Choose a future expiry');if(f.get('scope')&&['admin','moderator'].includes(f.get('role')))throw Error('Breakout scopes require writer or reader access');await remote('board_invites','POST','',{board_id:b.id,role:f.get('role'),section_name:f.get('scope')||null,expires_at:new Date(f.get('expires')||Date.now()+7*86400000).toISOString()});setTimeout(()=>shareDialog(b),0)})}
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
function openAI(b,initialInstructions=''){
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
 const posts=b?rows('posts').filter(p=>p.board_id===b.id&&!p.archived&&contentSections(b).includes(p.section)&&p.status==='approved'&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now())):[];
 const comments=b?rows('comments').filter(c=>posts.some(p=>p.id===c.post_id)):[];
 dialog('AI studio','<div id="ai-studio-root" aria-label="AI workspace"></div>',null);$('#form').onsubmit=ev=>ev.preventDefault();
 const multiBoards=rows('boards').filter(x=>x.id!==boardId&&inWorkspace(x,orgId||null)&&!x.archived&&canAI(x));
 async function authorizeMulti(ids){await authorize();const liveData=online?await db.load():data;for(const id of ids){const x=liveData.boards.find(b=>b.id===id);if(!x||!multiBoards.some(b=>b.id===id)||x.ai_enabled!==true||!aiPermitted(x,liveData)||(online&&!['owner','admin'].includes(tenantBoardRole(x,liveData,scope))))throw Error('One selected board no longer permits AI')}}
 async function multiContext(ids,budget=22000){await authorizeMulti(ids);let text='',count=0,total=0,refs=[];budget=Math.max(0,Math.min(22000,budget));for(const [i,id] of ids.entries()){const posts=online?await db.request('posts','GET','?board_id=eq.'+encodeURIComponent(id)+'&status=eq.approved&archived=eq.false&limit=60'):rows('posts').filter(p=>p.board_id===id&&!p.archived);const context=boardContext(posts,[]);const header='Additional board '+(i+1)+'\n';const remaining=budget-text.length-header.length;total+=context.total;if(remaining<=0)continue;let chunk='',included=0;for(const line of context.text.split('\n').filter(Boolean)){if(chunk.length+line.length+1>remaining)break;chunk+=line+'\n';included++}if(included){text+=header+chunk;count+=included;refs.push(...context.refs.slice(0,included).map(x=>({...x,label:'Additional board '+(i+1)+' · '+x.label}))) }}return {text,count,total,refs}}
 aiCleanup=mountAI($('#ai-studio-root'),{scope,initialInstructions,board:b,posts,comments,allowed,authorize,multiBoards,authorizeMulti,multiContext,openSource:async ref=>{await authorize();if(ref.board!==boardId)await authorizeMulti([ref.board]);modal.close();await action('open',{dataset:{id:ref.board}});await action('view',{dataset:{id:ref.id}})},canUpload:online&&Boolean(b),canFeedback:online&&Boolean(b),
  createPlan:async(plan,kind)=>{await authorize();const obj={...board(plan.title,kind==='mindmap'?'Mind Map':plan.layout),...(orgId?{organisation_id:orgId}:{}),description:plan.description||'',sections:kind==='mindmap'?['Concepts']:plan.sections,color:boardColors[appearance.scheme],ai_enabled:false};await mutate('boards','POST',obj);if(kind==='mindmap'){const ids=new Map(plan.nodes.map(n=>[n.id,id()])),nodes=plan.nodes.map((n,i)=>({id:ids.get(n.id),board_id:obj.id,section:'Concepts',kind:'node',x:80+(i%3)*270,y:80+Math.floor(i/3)*140,w:210,h:90,z:i+1,color:'#dce5f2',body:n.label,payload:{}})),edges=plan.edges.map((edge,i)=>({id:id(),board_id:obj.id,section:'Concepts',kind:'connector',x:0,y:0,w:1,h:1,z:i,color:'#dce5f2',body:'',payload:{from:ids.get(edge.from),to:ids.get(edge.to)}}));if(online){try{for(const group of [nodes,edges])if(group.length)await db.request('visual_objects','POST','',group.map(o=>({...o,user_id:scope})));data=await db.load()}catch(err){data=await db.load();active=obj.id;modal.close();closeAI();render();toast('Board created; some concepts could not be added. '+err.message);return}}else{data.visual_objects.push(...nodes,...edges);save()}}active=obj.id;query='';filters={};slide=-1;modal.close();closeAI();render();toast('Reviewed private board created.');},
  openPoll:async plan=>{const live=await assertBoard();editPost(live,null,sections(live)[0],{title:plan.title,body:plan.body,poll:plan.choices,url:'',location:'',lat:null,lng:null})},
  openPost:async text=>{const live=await assertBoard();editPost(live,null,sections(live)[0],{title:'AI-assisted draft',body:String(text).slice(0,4000),poll:[],url:'',location:'',lat:null,lng:null})},
  openFeedback:async(postId,text)=>{await authorize();const live=rows('posts').find(p=>p.id===postId&&p.board_id===boardId&&p.status==='approved');if(!online||!live)throw Error('Response unavailable.');dialog('Review private AI-assisted feedback',area('body','Feedback',String(text).slice(0,4000)),'Send private feedback',async f=>{await authorize();if(!f.get('body').trim())throw Error('Write feedback first.');await remote('teacher_feedback','POST','',{post_id:postId,author_id:scope,body:f.get('body')})})},
  attachImage:async blob=>{const live=await assertBoard();if(!online)throw Error('Sign in to attach media.');editPost(live,null,sections(live)[0],{title:'AI-generated illustration',body:'',poll:[],url:'',location:'',lat:null,lng:null});recorded=new File([blob],'ai-illustration.png',{type:'image/png'});toast('Image attached to draft. Review, then publish.')}
 });
}
function requestedPublication(){
 const id=new URLSearchParams(location.search).get('viewPublication');
 return validPublicationLink(id)?id:null;
}
function returnToPublication(){
 const id=requestedPublication();
 if(!id||!online)return false;
 location.replace(publicationURL(appBaseURL(location),id));
 return true;
}
function cloudSignIn(email=''){dialog('Cloud sign in','<label>Email<input name="email" type="email" value="'+e(email)+'" required autocomplete="email"></label><label>Password<input name="password" type="password" required autocomplete="current-password"></label>'+button('Forgot password?','forgot-password','type="button"','auth-forgot')+check('signup','Create account instead',false),'Continue',async f=>{let s=await db.login(f.get('email'),f.get('password'),f.has('signup'),pendingInvitation());if(!s.access_token){toast('Check your email to confirm your account');return}try{data=await db.load();online=true;connect()}catch(err){await db.logout();throw err}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null;if(returnToPublication())return;if(await resumeInvitation())return;const linkedPost=parsePostHash(location.hash);if(linkedPost){setTimeout(()=>openCrossPost(linkedPost).catch(err=>toast(err.message)),0);return}if(!active&&isBoardLink())setTimeout(()=>boardAccessHelp(),0);if(localCandidates().some(x=>!x.imported))setTimeout(()=>{if(!modal.open&&online)openLocalTransfer()},0)});}
function forgotPassword(email=''){
 dialog('Reset your password','<p>Enter the email address associated with your cloud account.</p><label>Email<input type="email" name="email" value="'+e(email)+'" required autocomplete="email"></label>'+button('Back to sign in','cloud-signin','type="button"','auth-forgot'),'Send reset link',async f=>{await db.requestPasswordReset(f.get('email'),pendingInvitation());toast('If an account exists, a reset link has been sent. Check your email, including spam.');});
}
function passwordRecoveryDialog(){
 dialog('Set a new password','<p>Choose a new password of at least 8 characters. After resetting, sign in with your new password.</p><label>New password<input type="password" name="password" autocomplete="new-password" required minlength="8"></label><label>Confirm new password<input type="password" name="confirm" autocomplete="new-password" required minlength="8"></label>','Reset password',async f=>{if(f.get('password')!==f.get('confirm'))throw Error('Passwords do not match');await db.completePasswordRecovery(f.get('password'));toast('Password updated. Sign in with your new password.');});
 modal.addEventListener('close',()=>{if(db.hasPasswordRecovery())db.discardPasswordRecovery().catch(()=>{})},{once:true});
}
async function action(a,el){if(el?.dataset?.workspaceMore==='true'&&modal.open)modal.close();if(a==='workspace-more'){workspaceMore();return}if(a.startsWith('publish-')){await publishingStudio.action(a.slice(8),el.dataset.id);return}if(a.startsWith('hub-')){await knowledgeHub.action(a.slice(4),el.dataset.id);return}if(a.startsWith('p19-')){await phase19.action(a.slice(4),el);return}if(a.startsWith('p18-')){await phase18.action(a.slice(4),el);return}if(a.startsWith('p17-')){await phase17.action(a.slice(4),el);return}if(a==='p14-command'){commandPalette();return}if(a==='p14-preferences'){navOpen='appearance';syncNavMenus();$('#nav-trigger-appearance')?.focus();return}if(a==='p14-dismiss'){updateUI({dismissed:true});render();return}if(['p14-recent','p14-favourites','p14-shared'].includes(a)){await action('home',{dataset:{}});await action('filter',{dataset:{value:({'p14-recent':'Recent boards','p14-favourites':'Favourites','p14-shared':'Shared with me'})[a]}});return}if(a.startsWith('p13-')){await phase13.action(a.slice(4));return}if(a.startsWith('knowledge-')){await knowledgeAction(a.slice(10),el);return}if(a.startsWith('p9text-')){await sharedText.action(a.slice(7),el);return}if(a.startsWith('p9-')){await learning.action(a.slice(3),el);return}if(a.startsWith('p8-')){await phase8.action(a.slice(3),el);return}let b=current(),p=data.posts.find(x=>x.id===el?.dataset.id),target=data.boards.find(x=>x.id===el?.dataset.id);switch(a){
case 'ideas-pin-board':if(!target||!visibleBoards().some(x=>x.id===target.id))return;togglePin(localStorage,uid(),workspace,target.id);render();return;
case 'ideas-select-posts':postSelectionMode=!postSelectionMode;if(!postSelectionMode)selected.clear();render();$('.ideas-select-posts')?.focus({preventScroll:true});return;
case 'ideas-design':if(!b)throw Error('Open a board first');designDialog(b);return;
case 'ideas-mode':if(b)modeDialog(b);return;
case 'ideas-preview-reader':case 'ideas-preview-writer':if(b)showRolePreview(b,a==='ideas-preview-reader'?'reader':'participant');return;
case 'ideas-mode-set':{const m=el.dataset.value;if(!b||!visibleModes(role(b)).includes(m))return;if(m==='participant'){showRolePreview(b);return}modal.close();if(m==='presentation'){boardMode='adaptive';await action('present',{dataset:{}});return}boardMode=m;boardToolbarExpanded=m==='editor';render();return;}
case 'ideas-blank':case 'ideas-whiteboard':{const val=a==='ideas-whiteboard'?'Whiteboard':'Columns',radio=$('#layout-gallery input[value="'+val+'"]');if(radio){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}return;}
case 'ideas-create-ai':modal.close();openAI(null);return;
case 'table-format':case 'table-merge':case 'table-width':case 'table-chart':case 'table-export':return tablePro(a,el,b);
case 'table-add-col':case 'table-insert-col':case 'table-delete-col':case 'table-add-row':case 'table-insert-row':case 'table-delete-row':return tableAction(a,el,b);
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
case 'workspace':folderFilter='';resetBoardSelection();selected.clear();clearQuickPost();workspace=el.dataset.id||null;active=null;query='';filter='All boards';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'organisations':openOrganisation();return;
case 'join-org':joinOrganisation();return;
case 'art-regenerate':{let next=crypto.getRandomValues(new Uint32Array(1))[0];if(next===appearance.artSeed)next=(next+1)>>>0;changeAppearance({artSeed:next});return}
case 'mode':changeAppearance({dark:!appearance.dark});return;
case 'connection-diagnostics':{const m=db.metrics.snapshot();dialog('Connection diagnostics','<p>Local session · no personal information is sent.</p><p>Requests: '+m.requests+' · Errors: '+m.errors+' · p95 request time: '+m.p95+' ms</p><p>Sync: '+(db.optimized()?(realtime?'Scoped live sync':'Adaptive delta polling'):'Compatibility / local mode')+'</p><p>Retry level: '+syncFailures+'</p>',null);return}
case 'home':postSelectionMode=false;boardMode='adaptive';folderFilter='';if(online&&!offlineActive){dataEpoch++;db.stopRealtime();liveBoard=null;realtime=false;data=await db.load()}resetBoardSelection();selected.clear();clearQuickPost();if(current())workspace=current().organisation_id||null;active=null;query='';filters={};slide=-1;history.replaceState(null,'',location.pathname);break;
case 'filter':resetBoardSelection();filter=el.dataset.value;folderFilter='';query='';break;
case 'open':{const same=active===el.dataset.id;postSelectionMode=false;boardMode='adaptive';resetBoardSelection();selected.clear();clearQuickPost();if(online&&!offlineActive){dataEpoch++;db.stopRealtime();liveBoard=null;realtime=false;data=await db.loadBoard(el.dataset.id,data);if(!data.boards.some(b=>b.id===el.dataset.id))throw Error('Board access changed')}active=el.dataset.id;workspace=(current()||target)?.organisation_id||null;if(!same){query='';filters={}}slide=-1;break;}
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
case 'manage':if(!admin(target))throw Error('Administrator access required');dialog(target.title,button('Edit settings','manageedit','data-id="'+target.id+'" type="button"')+button('Duplicate board','duplicate','data-id="'+target.id+'" type="button"')+button('Move to folder','knowledge-folder','data-id="'+target.id+'" type="button"')+button('Save reusable template','knowledge-save-template','data-id="'+target.id+'" type="button"')+button('Board settings history','knowledge-history','data-id="'+target.id+'" type="button"')+(host(target)?button(target.presentation?.recycle?'Restore from recycle bin':'Move to recycle bin','knowledge-trash','data-id="'+target.id+'" type="button"'):'')+(!target.presentation?.recycle?button(target.archived?'Restore':'Archive','archive','data-id="'+target.id+'" type="button"'):'')+(host(target)?button('Delete board','board-delete','data-id="'+e(target.id)+'" type="button"','danger-button'):''),null);return;
case 'board-delete':confirmBoardDeletion(target);return;
case 'random-name':{const input=el.closest('form')?.querySelector('[name="author"]');if(input){input.value=nextDisplayName(input.value);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()}return;}
case 'manageedit':modal.close();editBoard(target);return;
case 'duplicate':modal.close();let sourceVisual=visualRows(target);let copy={...target,id:id(),title:target.title+' (copy)',created_at:now(),favorite:false,archived:false,local_source_id:null};await mutate('boards','POST',copy);for(let x of data.posts.filter(x=>x.board_id===target.id&&x.status==='approved')){await mutate('posts','POST',{...x,id:id(),board_id:copy.id,user_id:uid(),media_path:'',media_name:'',media_type:'',attachments:[]})}const remap=new Map();for(const o of sourceVisual.filter(o=>o.kind!=='connector')){const newId=id();remap.set(o.id,newId);await mutate('visual_objects','POST',{...visualPayload(o),id:newId,board_id:copy.id})}for(const o of sourceVisual.filter(o=>o.kind==='connector'&&remap.has(o.payload.from)&&remap.has(o.payload.to)))await mutate('visual_objects','POST',{...visualPayload(o),id:id(),board_id:copy.id,payload:{...o.payload,from:remap.get(o.payload.from),to:remap.get(o.payload.to)}});return;
case 'archive':modal.close();await mutate('boards','PATCH',{id:target.id,archived:!target.archived});return;
case 'add':{const form=el.closest('.quick-post');if(form){const f=new FormData(form);editPost(b,null,el.dataset.section,{title:String(f.get('title')||''),body:String(f.get('body')||''),body_html:'',author:String(f.get('author')||'').trim()||nextDisplayName()})}else editPost(b,null,el.dataset.section);return;}
case 'sections-manage':if(!admin(b)||b.frozen)throw Error('Board admin access required on an unfrozen board');dialog('Manage sections','<p>Changes to sections are saved separately from board settings. Removing a section preserves its posts and canvas objects.</p>'+b.sections.map(n=>'<div class="field-editor-row"><strong>'+e(n)+'</strong>'+button('Delete','section-delete','type="button" data-section="'+e(n)+'" aria-label="Delete column '+e(n)+'"')+'</div>').join('')+button('+ Add '+(b.layout==='Columns'?'column':'section'),'section','type="button"'),null,()=>{});return;
case 'section':if(!admin(b)||b.frozen)throw Error('Board admin access required');{const label=b.layout==='Columns'?'column':'section';dialog('New '+label,inp('name',label==='column'?'Column name':'Section name'),'Add '+label,async f=>{let s=f.get('name').trim();if(!s||s.length>300||b.sections.includes(s))throw Error('Choose a unique name (1–300 characters)');await mutate('boards','PATCH',{id:b.id,sections:[...b.sections,s]})});return;}
case 'section-delete':{if(!admin(b)||b.frozen)throw Error('Board admin access required');const name=el.dataset.section;if(!name||!b.sections.includes(name))throw Error('Section unavailable');dialog('Remove '+name,'<p>Posts and canvas objects in this section will move to the unsectioned area. Scoped members and active joining codes must be removed or reassigned first.</p>','Remove section',async()=>{if(online){await db.request('rpc/remove_board_section','POST','',{bid:b.id,section_name:name});data=await db.load()}else{for(const t of ['posts','visual_objects'])for(const o of rows(t))if(o.board_id===b.id&&o.section===name)o.section='';b.sections=b.sections.filter(s=>s!==name);save()}visualHistory.delete(uid()+':'+b.id);if(filters.section===name)delete filters.section;toast('Section removed; content preserved')});return;}
case 'postmenu':{
 if(!b||!p||p.board_id!==b.id)throw Error('Post unavailable');
 const edit=writer(b)&&(owner(b)||mine(p)),attr='data-id="'+e(p.id)+'" type="button"';
 const group=(title,html)=>html?'<section class="p16-action-group"><h3>'+title+'</h3><div>'+html+'</div></section>':'';
 dialog('Post options','<p class="p16-menu-post">'+e(p.title||'Untitled')+'</p>'+group('Post',button('Focus post','view',attr)+(edit?button('Edit','postedit',attr):'')+(b.comments?button('Comments','comment',attr):'')+phase8.card(p,b))+group('Connections',button('Copy post URL','cross-url',attr)+(published(p)?button('Copy to board','cross-copy',attr)+(edit?button('Link to post','cross-link',attr)+button('Live mirror','cross-mirror',attr):'')+(owner(b)&&writer(b)?button('Move to board','cross-move',attr):'')+button('Connection map','cross-map',attr):''))+group('Review',button('Collaborate on post','p17-review',attr)+(online&&writer(b)&&b.comments?button('@ Mention participant','p18-mention',attr):'')+(edit?button('Version history','p17-history',attr):'')+(owner(b)&&online?button('Private feedback','feedback',attr):'')+phase8.grade(p,b)+(owner(b)&&p.status==='pending'?button('Approve','approve',attr):''))+group('Manage',edit?(owner(b)?button(p.pinned?'Unpin':'Pin','pin',attr):'')+button(p.archived?'Restore post':'Archive post','post-archive',attr)+button('Delete post','postdelete',attr,'p16-danger'):'') ,null);return}
case 'post-display':{const mode=postDensity();dialog('Post display','<div class="p16-density-list">'+densities.map(d=>'<label class="p16-density-choice"><input type="radio" name="density" value="'+d+'" '+(mode===d?'checked':'')+'><span class="p16-density-demo '+d+'" aria-hidden="true"><i></i><i></i><i></i></span><span><strong>'+d[0].toUpperCase()+d.slice(1)+'</strong><small>'+densityDescriptions[d]+'</small></span></label>').join('')+'</div>','Apply',async f=>{writeDensity(localStorage,uid(),workspace,f.get('density'));if(b&&boardDesign(b))localStorage.setItem('ib-ideas-density:'+uid()+':'+b.id,f.get('density'));previewOpenState.clear()});return}

case 'cross-url':if(!p||p.board_id!==b?.id)throw Error('Post unavailable');await navigator.clipboard.writeText(appBaseURL(location)+postHash(p.id));toast(online?'Post link copied':'Local post link copied (this browser only)');return;
case 'cross-link':case 'cross-map':case 'cross-connections':if(!p||p.board_id!==b?.id)throw Error('Post unavailable');await phase13.action('knowledge',p.id,a==='cross-link'?'picker':a==='cross-map'?'graph':'list');return;
case 'cross-copy':case 'cross-move':case 'cross-mirror':crossDestination(p,a.slice(6));return;
case 'cross-open':await openCrossPost(el.dataset.id);return;
case 'cross-peek':await peekLinkedPost(el);return;
case 'cross-preview-document':modal.close();await action('open',{dataset:{id:el.dataset.board}});await sharedText.action('open',{dataset:{id:el.dataset.id}});return;
case 'cross-remove':{if(!b||!owner(b)||!writer(b))throw Error('Manager access required');if(!confirm('Remove this mirror? The original post is unchanged.'))return;if(online){await db.request('post_mirrors','DELETE','?id=eq.'+encodeURIComponent(el.dataset.id)+'&board_id=eq.'+b.id)}else{data.post_mirrors=rows('post_mirrors').filter(m=>!(m.id===el.dataset.id&&m.board_id===b.id));save()}refreshMirrors();return;}
case 'postedit':if(!b||!p||p.board_id!==b.id||!writer(b)||!(owner(b)||mine(p)))throw Error('Editing is not permitted');modal.close();editPost(b,p);return;
case 'postdelete':modal.close();if(confirm('Delete this post?'))await mutate('posts','DELETE',{id:p.id});return;
case 'pin':modal.close();await mutate('posts','PATCH',{id:p.id,pinned:!p.pinned});return;
case 'approve':await mutate('posts','PATCH',{id:p.id,status:'approved'});if(modal.open)modal.close();return;
case 'cross-preview-board':await peekLinkedBoard(el);return;
case 'cross-open-board':modal.close();await action('open',{dataset:{id:el.dataset.id}});return;
case 'view':if(!b||!p||p.board_id!==b.id||!filteredPosts(rows('posts'),b,'',uid(),owner(b),{archived:String(Boolean(p.archived))}).some(x=>x.id===p.id)||!contentSections(b).includes(p.section))throw Error('Post unavailable');dialog('Post',card(p,b,true),null);modal.dataset.studioPanel='post-focus';modal.querySelector('.modalhead h2').textContent='Post focus';modal.querySelector('.modalhead button').title='Close focused post';refreshConnectionBadges();return;
case 'react':{let r=data.reactions.find(r=>r.post_id===p.id&&r.user_id===uid());await mutate('reactions',r?'DELETE':'POST',r?{id:r.id}:{id:id(),post_id:p.id,user_id:uid()});return}
case 'comment':{
 if(!b||!p||p.board_id!==b.id||!b.comments||!filteredPosts(rows('posts'),b,'',uid(),owner(b),{archived:String(Boolean(p.archived))}).some(x=>x.id===p.id)||!contentSections(b).includes(p.section))throw Error('Comments unavailable');
 const comments=rows('comments').filter(c=>c.post_id===p.id);
 const item=c=>'<article class="p16-comment '+(c.parent_id?'p8-reply':'')+'"><div><strong>'+e(c.author||'Guest')+'</strong><small>'+e(c.created_at?new Date(c.created_at).toLocaleDateString():'')+'</small></div><p>'+e(c.body)+'</p>'+phase8.commentReply(c,b)+'</article>';
 const roots=comments.filter(c=>!c.parent_id||!comments.some(x=>x.id===c.parent_id));const displayed=new Set();
 const thread=roots.map(c=>{displayed.add(c.id);return item(c)+comments.filter(x=>x.parent_id===c.id).map(x=>{displayed.add(x.id);return item(x)}).join('')}).join('')+comments.filter(c=>!displayed.has(c.id)).map(item).join('');
 dialog('Comments ('+comments.length+')','<div class="p16-comment-heading"><strong>'+e(p.title||'Untitled')+'</strong>'+button('View post','view','type="button" data-id="'+e(p.id)+'"','small')+'</div><div class="p16-comment-list">'+(thread||'<p class="muted">No comments yet.</p>')+'</div>'+(writer(b)?'<div class="p16-comment-compose">'+inp('author','Name',nextDisplayName())+area('body','Comment')+'</div>':''),writer(b)?'Submit':null,async f=>{if(!writer(b)||!String(f.get('body')||'').trim())throw Error('Write a comment first');await mutate('comments','POST',{id:id(),post_id:p.id,author:String(f.get('author')||'Guest').slice(0,120),body:String(f.get('body')).trim(),created_at:now()})});modal.dataset.studioPanel='comments';return}

case 'share':if(online){shareDialog(b);return}dialog('Share board','<p class="muted">'+(online?'Users must sign in and have access. Set access in Settings.':'This board is saved only in this browser profile. Its link does not grant access on another device or browser. Sign in before creating a shareable cloud board. After sign-in, select Upload local boards to copy existing boards.')+'</p><input readonly value="'+e(appBaseURL(location)+'#'+b.id)+'">'+button('Copy link','copy','type="button"'),null);return;
case 'copy':await navigator.clipboard.writeText(appBaseURL(location)+'#'+b.id);toast('Link copied');return;
case 'present':slide=slide<0?0:-1;break;
case 'next':slide++;break;
case 'prev':slide=Math.max(0,slide-1);break;
case 'export':dialog('Export board',button('Excel workbook','xlsx','type="button"')+button('CSV spreadsheet','csv','type="button"')+button('JSON backup','json','type="button"')+button('Print / Save as PDF','print','type="button"'),null);return;
case 'csv':download('ideate.csv',csv(postsFor(b)),'text/csv');return;
case 'json':{let posts=postsFor(b);download('ideate.json',JSON.stringify({board:b,posts,visual_objects:visualRows(b),comments:data.comments.filter(c=>posts.some(p=>p.id===c.post_id)),reactions:data.reactions.filter(c=>posts.some(p=>p.id===c.post_id))},null,2),'application/json');return}
case 'print':modal.close();print();return;
case 'insights':{let posts=filteredPosts(data.posts,b,'',uid(),owner(b));dialog('Board insights','<p><strong>'+posts.length+'</strong> posts</p><p><strong>'+new Set(posts.map(p=>p.user_id||p.author)).size+'</strong> contributors</p><p><strong>'+data.comments.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> comments</p><p><strong>'+data.reactions.filter(c=>posts.some(p=>p.id===c.post_id)).length+'</strong> reactions</p><h3>Posts per contributor</h3>'+Object.entries(posts.reduce((acc,p)=>(acc[p.author]=(acc[p.author]||0)+1,acc),Object.create(null))).map(([name,n])=>'<p>'+e(name)+' · '+n+'</p>').join(''),null);return}
case 'local-transfer':openLocalTransfer();return;
case 'forgot-password':forgotPassword($('#form [name=email]')?.value||'');return;
case 'cloud-signin':cloudSignIn($('#form [name=email]')?.value||'');return;
case 'invite-signin':{const code=boardInvitation($('#form')?.elements.code?.value);if(!code){$('#form [data-form-error]').textContent='Enter a valid joining code first.';return}rememberInvitation(code);cloudSignIn();return}
case 'auth':rememberInvitation('');clearQuickPost();selected.clear();boardUndo=[];boardRedo=[];closeAI();if(online){const offline=offlineState(localStorage,uid());if(offline.queue.length&&!confirm('Sign out and discard unsynced offline changes from this device?'))return;localStorage.removeItem('ib-offline:'+uid());offlineActive=false;online=false;workspace=null;realtime=false;unread=0;visualHistory.clear();await db.logout();data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();active=null;break}if(!db.cloud){dialog('Connect Supabase','<p>Configure the public project URL and key in config.js, then run the SQL migration. See README.md. Local data is not uploaded automatically.</p>',null);return}cloudSignIn();return;
case 'xlsx':download('ideate.xlsx',xlsx(postsFor(b),b),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return;
case 'join':closeAI();joinDialog();return;
case 'templates':templateGallery();return;
case 'filters':dialog('Advanced filters',pick('section','Section',['',...sections(b)],filters.section||'')+pick('status','Status',['','approved','pending'],filters.status||'')+inp('author','Author contains',filters.author||'')+pick('archived','Post archive',['false','true'],filters.archived||'false')+check('bookmarked','Bookmarked posts only',filters.bookmarked),'Apply',async f=>{filters=Object.fromEntries(f)});return;
case 'activity':dialog('Activity and audit log',activityFeed(b)+(owner(b)?'<h3>Audit records</h3>'+rows('board_audit').filter(x=>x.board_id===b.id).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).map(x=>'<p>'+e(x.action)+' · '+e(new Date(x.created_at).toLocaleString())+'</p>').join(''):''),null);return;
case 'notifications':unread=0;render();dialog('Recent activity',button('My workspace inbox','p18-dashboard','type="button"')+activityFeed(),null);return;
case 'members':if(!host(b))throw Error('Board owner required');membersDialog(b);return;
case 'member-edit':{if(!host(b))throw Error('Board owner required');let m=rows('board_members').find(x=>x.board_id===b.id&&x.user_id===el.dataset.user);modal.close();dialog('Change member access',pick('role','Role',['writer','reader','moderator','admin'],m.role)+pick('scope','Breakout group',['',...b.sections],m.section_name||''),'Save',async f=>remote('board_members','PATCH','?board_id=eq.'+b.id+'&user_id=eq.'+m.user_id,{role:f.get('role'),section_name:f.get('scope')||null}));return}
case 'member-remove':if(!confirm('Remove this member? Revoke their joining codes too if necessary.'))return;await remote('board_members','DELETE','?board_id=eq.'+b.id+'&user_id=eq.'+el.dataset.user);modal.close();return;
case 'invite':modal.close();inviteDialog(b);return;
case 'invite-revoke':await remote('board_invites','DELETE','?id=eq.'+el.dataset.id);modal.close();shareDialog(b);return;
case 'invite-code-copy':await navigator.clipboard.writeText(el.dataset.code);toast('Joining code copied');return;
case 'invite-copy':await navigator.clipboard.writeText(appBaseURL(location)+'#join='+el.dataset.code);toast('Invitation link copied');return;
case 'moderation':dialog('Moderation queue',data.posts.filter(x=>x.board_id===b.id&&x.status==='pending').map(x=>card(x,b)).join('')||'<p>No pending posts.</p>',null);return;
case 'feedback':modal.close();dialog('Private teacher feedback',area('body','Feedback'),'Send',async f=>remote('teacher_feedback','POST','',{post_id:p.id,author_id:uid(),body:f.get('body')}));return;
case 'vote':{const choice=Number(el.dataset.choice),prior=rows('poll_votes').find(x=>x.post_id===p.id&&x.user_id===uid());if(online)await remote('poll_votes',prior?'PATCH':'POST',prior?'?post_id=eq.'+p.id+'&user_id=eq.'+uid():'',prior?{choice}:{post_id:p.id,user_id:uid(),choice});else{data.poll_votes=rows('poll_votes').filter(x=>x!==prior);data.poll_votes.push({post_id:p.id,user_id:uid(),choice});save();render()}return}
case 'media':{p=attachments(p)[Number(el.dataset.attachment)||0];if(!p)throw Error('Attachment unavailable');const url=await db.mediaUrl(p.media_path),src=e(url),tag=p.media_type?.startsWith('image/')?'img':p.media_type?.startsWith('audio/')?'audio':p.media_type?.startsWith('video/')?'video':'';dialog('Media attachment',(tag==='img'?'<img class="preview-media" src="'+src+'" alt="Attachment">':tag?'<'+tag+' class="preview-media" controls src="'+src+'"></'+tag+'>':p.media_type==='application/pdf'?'<iframe class="document-preview" sandbox src="'+src+'" title="PDF document"></iframe>':'')+'<a href="'+src+'" target="_blank" rel="noopener noreferrer">Open or download '+e(p.media_name)+'</a>',null);return}
case 'record':await toggleRecording(el);return;
case 'format':formatRich(el.dataset.command);return;
case 'about':aboutIdeas();return;
case 'roadmap':dialog('Release roadmap','<p>Collaboration, classroom, visual workspaces, BYOK AI and institutional workspaces are available. See README for deployment and testing.</p>',null);return;
case 'ai-studio':openAI(b);return;
case 'close':closeAI();resetRecording();modal.close();return;
}render()}
document.addEventListener('click',ev=>{const previewSummary=ev.target.closest?.('.p16-connection-details summary');if(previewSummary&&!modal.open&&current()){const panel=previewSummary.parentElement,pid=panel.closest('[data-connection-post]')?.dataset.connectionPost;if(pid){previewOpenState.set(uid()+':'+current().id+':'+pid,!panel.open);if(previewOpenState.size>1000)previewOpenState.delete(previewOpenState.keys().next().value)}}for(const menu of (document.querySelectorAll?.('.board-menu[open]')||[]))if(!menu.contains(ev.target)||ev.target.closest('[data-act]'))menu.open=false;let el=ev.target.closest('[data-act]');if(navOpen&&(!ev.target.closest('.nav-menu')||(el&&!['nav-menu','mode','art-regenerate'].includes(el.dataset.act))))closeNavMenu();if(!el)return;ev.preventDefault();action(el.dataset.act,el).catch(err=>toast(err.message))});
document.addEventListener('keydown',ev=>{if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'&&!modal.open){ev.preventDefault();commandPalette();return}if(ev.key==='Enter'&&ev.target.closest?.('#rich-panel input')){ev.preventDefault();applyRichPanel();return}if(ev.key==='Escape'&&ev.target.closest?.('#rich-panel')){ev.preventDefault();closeRichPanel();return}if(ev.key==='Escape'&&document.querySelector?.('.board-menu[open]')){const menu=document.querySelector('.board-menu[open]');menu.open=false;menu.querySelector('summary')?.focus();ev.preventDefault();return}if(ev.key==='Escape'&&navOpen){ev.preventDefault();closeNavMenu(true);return}if(ev.key==='Enter'&&ev.target.matches('[data-act]:not(button)'))ev.target.click()});
document.addEventListener('selectionchange',rememberRichSelection);
document.addEventListener('input',ev=>{if(ev.target.id==='stroke-weight'){changeAppearance({strokeWeight:Number(ev.target.value)});return}if(ev.target.id==='pattern-intensity'){changeAppearance({patternIntensity:Number(ev.target.value)});return}if(ev.target.closest?.('.quick-post')&&quickDraft&&['author','title','body'].includes(ev.target.name)){quickDraft[ev.target.name]=ev.target.value;return}if(ev.target.closest?.('#rename-board-form')&&renameDraft){renameDraft.title=ev.target.value;return}if(ev.target.id==='search'){query=ev.target.value;let pos=ev.target.selectionStart;render();$('#search').focus();$('#search').setSelectionRange(pos,pos)}});
document.addEventListener('change',ev=>{if(ev.target.id==='ideas-board-sort'){boardSort=ev.target.value;localStorage.setItem('ib-ideas-sort',boardSort);render();return}const boardId=ev.target.dataset?.selectBoard;if(boardId&&boardSelectionMode){if(ev.target.checked&&visibleBoards().some(b=>b.id===boardId&&host(b)))boardSelection.add(boardId);else boardSelection.delete(boardId);render();return}if(ev.target.id==='select-visible-boards'){boardSelection.clear();if(ev.target.checked)visibleBoards().filter(host).forEach(b=>boardSelection.add(b.id));render();return}const picked=ev.target.dataset?.selectPost;if(picked){if(ev.target.checked)selected.add(picked);else selected.delete(picked);render();$('[data-select-post="'+CSS.escape(picked)+'"]')?.focus({preventScroll:true});return}if(ev.target.id==='p14-mode'){updateUI({mode:ev.target.value});boardToolbarExpanded=ev.target.value==='power';localStorage.setItem('ib-board-toolbar-expanded',String(boardToolbarExpanded));render();return}if(ev.target.id==='font-size'){changeAppearance({fontSize:Number(ev.target.value)});return}if(ev.target.id==='art-palette'){changeAppearance({artPalette:ev.target.value});return}if(ev.target.id==='background-style'){changeAppearance({backgroundStyle:ev.target.value});return}if(ev.target.id==='scheme-select'){changeAppearance({scheme:ev.target.value});return}});
globalThis.addEventListener?.('resize',syncNavMenus);
globalThis.addEventListener?.('resize',positionBoardMenus);
globalThis.addEventListener?.('scroll',positionBoardMenus,{passive:true});
globalThis.visualViewport?.addEventListener('resize',positionBoardMenus);
globalThis.visualViewport?.addEventListener('scroll',positionBoardMenus);
document.addEventListener('toggle',ev=>{if(ev.target.matches?.('.board-menu[open]'))positionBoardMenus()},true);
modal.addEventListener?.('cancel',ev=>{if(modal.dataset.transferring){ev.preventDefault();return}closeAI();resetRecording()});
modal.addEventListener?.('close',()=>{if(!modal.open){closeBoardPeek();delete modal.dataset.studioPanel;closeAI();mediaObservers.get(modal)?.disconnect()}});
function refreshOfflineCopies(){if(!online||offlineActive||db.user()?.is_anonymous)return;try{const state=offlineState(localStorage,uid());if(!Object.keys(state.snapshots).length)return;for(const bid of Object.keys(state.snapshots)){try{state.snapshots[bid]=personalSnapshot(data,bid,uid())}catch{delete state.snapshots[bid]}}storeOffline(localStorage,uid(),state)}catch{/* Storage quota does not block normal cloud operations. */}}
function offlineDialog(b){if(!online||db.user()?.is_anonymous)throw Error('Sign in to a registered account first');const state=offlineState(localStorage,uid()),cached=!!state.snapshots[b.id];dialog('Offline access','<p>Private, personally owned boards only. Browser storage keeps a readable copy on this device; avoid shared computers. Files and media require a connection.</p><p>'+state.queue.length+' queued edits · '+(cached?'This board is saved offline':'This board is not saved offline')+'</p>'+check('cache','Keep this board available offline',cached)+(state.queue.length?check('discard','Discard queued changes (cannot be undone)',false):''),'Save',async f=>{if(f.has('discard'))state.queue=[];if(f.has('cache')){if(!cached||!offlineActive)state.snapshots[b.id]=personalSnapshot(data,b.id,uid())}else{if(state.queue.some(q=>q.boardId===b.id))throw Error('Sync or discard pending edits first');delete state.snapshots[b.id]}storeOffline(localStorage,uid(),state);if(offlineActive)data=offlineData(state);toast('Offline preference saved')})}
async function restoreCloud(){if(!online||flushing||!navigator.onLine)return;flushing=true;const account=uid();try{const state=offlineState(localStorage,account);let fresh=await db.load();if(account!==uid())return;offlineActive=false;const failures=[];for(const q of [...state.queue]){if(account!==uid())return;try{const b=fresh.boards.find(b=>b.id===q.boardId&&b.owner_id===account&&!b.organisation_id&&b.visibility==='private');if(!b)throw Error('Board access changed');const existing=fresh.posts.find(p=>p.id===q.payload.id);if(q.method==='POST'&&existing){if(existing.board_id!==q.boardId||existing.user_id!==account)throw Error('Post identity conflict')}else if(q.method==='POST'){await db.request('posts','POST','',q.payload)}else{if(!existing||existing.updated_at!==q.base)throw Error('Post changed elsewhere; queued edit retained');const result=await db.request('posts','PATCH','?id=eq.'+encodeURIComponent(q.payload.id)+'&updated_at=eq.'+encodeURIComponent(q.base),q.payload);if(!result.length)throw Error('Edit conflict')}state.queue=state.queue.filter(x=>x!==q);storeOffline(localStorage,account,state)}catch(err){failures.push(err.message)}}const settled=await db.load();if(account!==uid())return;data=settled;refreshOfflineCopies();if(active&&!current())active=null;connect();render();toast(failures.length?'Some offline edits need review: '+failures[0]:'Cloud synchronised')}catch(err){toast('Cloud reconnect failed: '+err.message)}finally{flushing=false}}
function enterOffline(){if(!online)return;if(modal.open&&modal.querySelector?.('.linked-focus-card,.linked-board-body'))modal.close();const state=offlineState(localStorage,uid());offlineActive=true;realtime=false;db.stopRealtime();data=offlineData(state);if(active&&!current())active=null;workspace=null;render();toast('Offline: saved private boards only')}
const publishingStudio=createPublishingStudio({
 uid,workspace:()=>workspace,board:current,owner:b=>role(b)==='owner',
 online:()=>online,offline:()=>offlineActive,
 posts:b=>filteredPosts(rows('posts'),b,'',uid(),owner(b),{}).filter(p=>p.status==='approved'),
 dialog,toast,request:db.request,download
});
const knowledgeHub=createKnowledgeHub({
 uid,workspace:()=>workspace,online:()=>online,offline:()=>offlineActive,
 boards:()=>rows('boards').filter(b=>inWorkspace(b,workspace)),sections:contentSections,
 manage:b=>Boolean(b&&admin(b)),dialog,toast,request:db.request,
 catalog:()=>phase17.catalog(),graph:()=>phase17.action('graph',{dataset:{}}),
 canAI:()=>canAI(current())||canAI(null),
 ai:query=>{
   const b=current();
   return openAI(canAI(b)?b:null,'Find ideas that answer this search: '+String(query).slice(0,500)+
    '. Match by meaning, identify alternatives, and cite the response numbers from the reviewed context. Use only that context.');
 },
 open:async item=>{
   if(!['decision','task'].includes(item.kind))return phase17.open(item);
   modal.close();
   await action('open',{dataset:{id:item.board}});
   if(item.kind==='decision')return phase19.action('decision-review',{dataset:{id:item.id}});
   return phase13.action('project-item',item.id);
 }
});
const phase19=createPhase19({uid,workspace:()=>workspace,board:current,online:()=>online,offline:()=>offlineActive,boards:()=>rows('boards').filter(b=>inWorkspace(b,workspace)),visible:b=>filteredPosts(rows('posts'),b,'',uid(),owner(b),{}).filter(p=>contentSections(b).includes(p.section)),admin,writer,editable:(p,b)=>writer(b)&&(owner(b)||mine(p)),sections:contentSections,request:db.request,mutate,dialog,toast,render,action,canAI,ai:openAI});
const phase18=createPhase18({uid,workspace:()=>workspace,board:current,online:()=>online,offline:()=>offlineActive,boards:()=>rows('boards').filter(b=>inWorkspace(b,workspace)),posts:()=>rows('posts'),rows,visibleList:(boards,list)=>{const grouped=new Map();for(const p of list){if(!grouped.has(p.board_id))grouped.set(p.board_id,[]);grouped.get(p.board_id).push(p)}return boards.flatMap(b=>{const allowed=new Set(contentSections(b));return filteredPosts(grouped.get(b.id)||[],b,'',uid(),owner(b),{}).filter(p=>allowed.has(p.section))})},owner,writer,editable:(p,b)=>writer(b)&&(owner(b)||mine(p)),sections:b=>[...new Set(contentSections(b))],request:db.request,dialog,toast,displayName:nextDisplayName,download,action,openBoard:async bid=>{modal.close();await action('open',{dataset:{id:bid}})}});
const phase17=createPhase17({uid,workspace:()=>workspace,board:current,online:()=>online,offline:()=>offlineActive,boards:()=>rows('boards').filter(b=>inWorkspace(b,workspace)),posts:()=>rows('posts'),comments:()=>rows('comments'),visibleList:(boards,list)=>{const grouped=new Map();for(const p of list){if(!grouped.has(p.board_id))grouped.set(p.board_id,[]);grouped.get(p.board_id).push(p)}return boards.flatMap(b=>{const allowed=new Set(contentSections(b));return filteredPosts(grouped.get(b.id)||[],b,'',uid(),owner(b),{}).filter(p=>allowed.has(p.section))})},visible:(p,b,list)=>contentSections(b).includes(p.section)&&filteredPosts(list,b,'',uid(),owner(b),{}).some(x=>x.id===p.id),owner,writer,editable:(p,b)=>writer(b)&&(owner(b)||mine(p)),sections:b=>[...new Set(contentSections(b))],request:db.request,mutate,dialog,toast,displayName:nextDisplayName,canAI:()=>canAI(current()),ai:q=>openAI(current(),'Find related ideas and possible duplicates concerning: '+String(q||'').slice(0,500)+'. Identify themes and relationships, with uncertainty. Use only the reviewed context.'),liveDraft:(did,pid)=>sharedText.action('open-draft',{dataset:{id:did,post:pid}}),reload:async()=>{await reloadCurrent();render()},open:async item=>{modal.close();await action('open',{dataset:{id:item.board}});if(item.kind==='post'||item.kind==='comment'){const pid=item.post||item.id;await action(item.kind==='comment'?'comment':'view',{dataset:{id:pid}})}else if(item.kind==='document')await sharedText.action('open',{dataset:{id:item.id}})}});
const phase13=createPhase13({board:current,uid,online:()=>online,offline:()=>offlineActive,owner,writer,sections:contentSections,posts:()=>rows('posts'),boards:()=>rows('boards').filter(b=>inWorkspace(b,workspace)),mirrors:()=>rows('post_mirrors'),knowledgeChanged:()=>{connectionCache=null;refreshConnectionBadges(true)},request:db.request,dialog,toast,open:async(id,pid,did)=>{modal.close();await action('open',{dataset:{id}});if(pid){if(!rows('posts').some(p=>p.id===pid&&p.board_id===id))throw Error('Post unavailable');await action('view',{dataset:{id:pid}})}else if(did)await sharedText.action('open',{dataset:{id:did}})}});
const sharedText=createSharedText({canPublishPost:pid=>{const b=current(),p=rows('posts').find(x=>x.id===pid&&x.board_id===b?.id);return Boolean(p&&writer(b)&&(owner(b)||mine(p)))},publishPost:async(pid,body)=>{const b=current(),p=rows('posts').find(x=>x.id===pid&&x.board_id===b?.id);if(!p||!writer(b)||!(owner(b)||mine(p)))throw Error('Post editor permission required');dialog('Publish collaborative draft?','<p>Replaces the post body with the synced plain text, retaining its original in version history. Rich formatting is removed.</p><p class="p17-text">'+e(body.slice(0,800))+'</p>','Publish',async()=>{const live=rows('posts').find(x=>x.id===pid);if(!live||live.updated_at!==p.updated_at)throw Error('Post changed; reopen the draft and review');await mutate('posts','PATCH',{id:pid,body,body_html:''})})},board:current,optimized:db.optimized,uid,online:()=>online,offline:()=>offlineActive,owner,writer,sections:contentSections,request:db.request,pages:async(t,q)=>{let out=[];for(let offset=0;;offset+=500){const batch=await db.request(t,'GET',q+'&limit=500&offset='+offset);out.push(...batch);if(batch.length<500)return out}},dialog,toast});
const learning=createLearning({board:current,boardTitle:bid=>data.boards.find(b=>b.id===bid)?.title||'Board',rows:k=>data[k]||(data[k]=[]),posts:b=>data.posts.filter(p=>p.board_id===b.id),uid,online:()=>online,offline:()=>offlineActive,owner,writer,sections:contentSections,request:db.request,pages:async(t,q)=>{let out=[];for(let offset=0;;offset+=500){const batch=await db.request(t,'GET',q+'&limit=500&offset='+offset);out.push(...batch);if(batch.length<500)return out}},dialog,toast,save});
const phase8=createPhase8({board:current,rows:k=>data[k]||(data[k]=[]),posts:b=>postsFor(b),uid,online:()=>online,realtime:()=>realtime,offline:()=>offlineActive,admin,owner,host,writer,scope:b=>rows('board_members').find(m=>m.board_id===b.id&&m.user_id===uid())?.section_name||'',request:db.request,dialog,toast,save,mutate,remote,download,offlineDialog,optimized:db.optimized,presenceChanged:setPresenceSize,reload:async()=>{if(online&&!offlineActive)await reloadCurrent();render()}});
globalThis.addEventListener?.('ib-upload-progress',ev=>{
 const message='Uploading '+Math.round(ev.detail.bytes/ev.detail.total*100)+'%',feedback=modal.querySelector('[data-compose-feedback]');
 if(modal.open&&feedback)feedback.textContent=message;else toast(message);
});
globalThis.addEventListener?.('offline',enterOffline);globalThis.addEventListener?.('online',()=>{if(online)restoreCloud()});
if('serviceWorker' in navigator&&location.protocol?.startsWith('http'))navigator.serviceWorker.register('./sw.js?v=1.8.2').catch(()=>{});
syncAppearance();
const authParams=new URLSearchParams(location.search),initialInvite=boardInvitation(authParams.get('invite'));
if(initialInvite)rememberInvitation(initialInvite);
if(authParams.has('invite')){authParams.delete('invite');history.replaceState(null,'',location.pathname+(authParams.size?'?'+authParams:'')+location.hash)}
const isBoardLink=()=>/^#[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(location.hash);
let authAccepted=false;
try{data=JSON.parse(localStorage.getItem('ideaboard-v1')||'null')||seed();data.visual_objects||=[];save();if(db.cloud&&location.hash.includes('access_token='))authAccepted=await db.acceptAuthCallback();else if(db.cloud&&/^#(?:error|error_code)=/.test(location.hash))await db.acceptAuthCallback();if(db.cloud&&db.user()){try{data=await db.load();online=true;connect();refreshOfflineCopies();if(offlineState(localStorage,uid()).queue.length)setTimeout(restoreCloud,0)}catch(err){if(navigator.onLine)throw err;online=true;offlineActive=true;data=offlineData(offlineState(localStorage,uid()))}}active=data.boards.find(b=>b.id===location.hash.slice(1))?.id||null;workspace=current()?.organisation_id||null}catch(err){online=false;toast(err.message)}render();if(db.hasPasswordRecovery())passwordRecoveryDialog();
else if(authAccepted===true&&await resumeInvitation())render();
else if(requestedPublication()){if(!returnToPublication())cloudSignIn()}
else if(location.hash.startsWith('#join=')){rememberInvitation('');joinDialog(location.hash.slice(6))}
else if(location.hash.startsWith('#orgjoin='))joinOrganisation(location.hash.slice(9));
else if(parsePostHash(location.hash))openCrossPost(parsePostHash(location.hash)).catch(err=>toast(err.message));
else if(!active&&isBoardLink())boardAccessHelp();
else if(initialInvite)joinDialog(initialInvite);
if(typeof window!=='undefined')setInterval(()=>{if(online&&active&&!document.hidden){if(!modal.open)refreshMirrors();if(!modal.open||modal.dataset.studioPanel==='post-focus')refreshConnectionBadges()}},5000);
globalThis.addEventListener?.('storage',ev=>{if(ev.key==='ib-p13-local:knowledge_edges'&&!online){refreshConnectionBadges(true);return}if(ev.key==='ideaboard-v1'&&!online){try{const next=JSON.parse(ev.newValue);if(next){data=next;if(!modal.open)render();else{refreshMirrors();refreshConnectionBadges(true)}}}catch{}}});
let refreshTimer;function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(async()=>{try{await refresh(true)}finally{scheduleRefresh()}},db.optimized()?pollDelay({hidden:document.hidden,board:!!active,live:realtime,failures:syncFailures}):5000)}if(typeof window!=='undefined')scheduleRefresh();
const shareParams=new URLSearchParams(location.search);if(shareParams.has('share-title')||shareParams.has('share-text')||shareParams.has('share-url')){const eligible=data.boards.filter(writer);const title=shareParams.get('share-title')||'',body=shareParams.get('share-text')||'',url=safeUrl(shareParams.get('share-url'));history.replaceState(null,'',location.pathname);if(eligible.length)dialog('Share to ideate','<label>Choose board<select name="destination">'+eligible.map(b=>'<option value="'+e(b.id)+'">'+e(b.title)+'</option>').join('')+'</select></label>'+inp('title','Title',title)+area('body','Text',body)+inp('url','Link',url,'url'),'Create draft',async f=>{const b=data.boards.find(b=>b.id===f.get('destination'));if(!b||!writer(b))throw Error('Board unavailable');active=b.id;workspace=b.organisation_id||null;setTimeout(()=>editPost(b,null,undefined,{title:f.get('title'),body:f.get('body'),url:safeUrl(f.get('url')),author:nextDisplayName()}),0)});else toast('Create a board before sharing content')}


document.addEventListener('submit',async ev=>{const rename=ev.target.closest('#rename-board-form');if(rename){ev.preventDefault();const b=current(),title=String(new FormData(rename).get('title')||'').trim();if(!b||!admin(b)||renameDraft?.id!==b.id||!title||title.length>300)return;const old=renameDraft;renameDraft=null;try{await mutate('boards','PATCH',{id:b.id,title})}catch(err){renameDraft=old;render();toast(err.message)}return}const f=ev.target.closest('.quick-post');if(!f)return;ev.preventDefault();const b=current();if(!b||!writer(b)||!contentSections(b).includes(f.dataset.quick)||b.submissions_only)return;const v=new FormData(f);try{await mutate('posts','POST',{...post(b.id,f.dataset.quick,v.get('title'),v.get('body')),author:String(v.get('author')||'').trim().slice(0,120)||nextDisplayName(),status:b.moderation&&!owner(b)?'pending':'approved',position:Date.now()/1000});clearQuickPost();render()}catch(err){toast(err.message)}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&renameDraft){ev.preventDefault();renameDraft=null;render();return}const handle=ev.target.closest?.('.boardcontent .touch-drag');if(handle&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();const b=current(),pid=handle.closest('[data-post]')?.dataset.post,p=rows('posts').find(x=>x.id===pid);if(canMoveGrid(b,p)){if(b.layout==='Freeform'){const dx=ev.key==='ArrowLeft'?-20:ev.key==='ArrowRight'?20:0,dy=ev.key==='ArrowUp'?-20:ev.key==='ArrowDown'?20:0;mutate('posts','PATCH',{id:pid,x:Math.max(0,Number(p.x||0)+dx),y:Math.max(0,Number(p.y||0)+dy)}).catch(err=>toast(err.message));return}const list=postsFor(b).filter(x=>Boolean(x.pinned)===Boolean(p.pinned)&&(b.layout!=='Columns'||x.section===p.section)),i=list.findIndex(x=>x.id===pid),after=['ArrowRight','ArrowDown'].includes(ev.key),target=list[i+(after?1:-1)];if(target)moveGridPost(b,pid,target.id,after).catch(err=>toast(err.message))}return}if(modal.open||!current()||ev.target.closest('input,textarea,select,[contenteditable]'))return;const b=current();if(!writer(b))return;if(ev.key.toLowerCase()==='n'&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();editPost(b)}if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();undoBoard(b,ev.shiftKey).catch(err=>toast(err.message))}});
document.addEventListener('pointerdown',ev=>{const handle=ev.target.closest('.touch-drag');if(!handle||ev.pointerType==='mouse')return;const pid=handle.closest('[data-post]')?.dataset.post,b=current(),p=data.posts.find(x=>x.id===pid);if(!b||!p||!canMoveGrid(b,p)||b.layout==='Freeform')return;ev.preventDefault();handle.setPointerCapture(ev.pointerId);if(!['Columns','Freeform'].includes(b.layout)){handle.onpointermove=mv=>{const grid=$('.boardcontent .cards, .boardcontent .editable-table tbody');if(!grid)return;grid.querySelectorAll('.drop-before,.drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));const hit=gridTarget(grid,{target:document.elementFromPoint(mv.clientX,mv.clientY),clientX:mv.clientX,clientY:mv.clientY});if(hit&&hit.card.dataset.post!==pid)hit.card.classList.add(hit.after?'drop-after':'drop-before')};handle.onpointercancel=()=>{clearGridDrop();handle.onpointermove=handle.onpointerup=handle.onpointercancel=null}}handle.onpointerup=up=>{if(!['Columns','Freeform'].includes(b.layout)){const grid=$('.boardcontent .cards, .boardcontent .editable-table tbody'),hit=grid&&gridTarget(grid,{target:document.elementFromPoint(up.clientX,up.clientY),clientX:up.clientX,clientY:up.clientY});clearGridDrop();if(hit)moveGridPost(b,pid,hit.card.dataset.post,hit.after).catch(err=>toast(err.message));handle.onpointermove=handle.onpointerup=handle.onpointercancel=null;return}const col=document.elementFromPoint(up.clientX,up.clientY)?.closest('.column');if(col&&contentSections(b).includes(col.dataset.section)){const target=document.elementFromPoint(up.clientX,up.clientY)?.closest('[data-post]'),t=rows('posts').find(x=>x.id===target?.dataset.post);const rank=t&&t.id!==pid?gridDropRank(postsFor(b).filter(x=>x.section===col.dataset.section||x.id===pid),pid,t.id,up.clientY>target.getBoundingClientRect().top+target.getBoundingClientRect().height/2):null;mutate('posts','PATCH',{id:pid,section:col.dataset.section,position:rank??Date.now()/1000}).catch(err=>toast(err.message))}handle.onpointerup=null}});

document.addEventListener('keydown',ev=>{const f=ev.target;if(!f?.matches?.('[data-table-edit=cell]')||!ev.altKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.key))return;const td=f.closest('td'),tr=td.closest('tr'),r=[...tr.parentElement.children].indexOf(tr),c=[...tr.children].indexOf(td),next=tr.parentElement.children[r+(ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0)]?.children[c+(ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0)]?.querySelector('[data-table-edit=cell]');if(next){ev.preventDefault();next.focus()}});

document.querySelector('.p12-skip')?.addEventListener('click',ev=>{const main=$('#main-content');if(main){ev.preventDefault();main.focus();main.scrollIntoView({block:'start'})}});

function editFromCard(ev){const heading=ev.target.closest?.('.post > h3');if(!heading||modal.open)return;const b=current(),pid=heading.closest('.post')?.dataset.post,p=rows('posts').find(x=>x.id===pid);if(!b||!p||p.board_id!==b.id||!writer(b)||!(owner(b)||mine(p)))return;ev.preventDefault();action(ev.type==='contextmenu'?'postmenu':'postedit',{dataset:{id:pid}}).catch(err=>toast(err.message))}
document.addEventListener('dblclick',ev=>{
 if(modal.open||ev.target.closest('button,a,input,textarea,select,label,video,audio,[contenteditable],[role=button]'))return;
 const entry=ev.target.closest('.boardcontent article.post[data-post],.boardcontent tr[data-post]');if(!entry)return;
 ev.preventDefault();action('view',{dataset:{id:entry.dataset.post}}).catch(err=>toast(err.message));
});
document.addEventListener('contextmenu',editFromCard);
let focusBackdropDown=false;
modal.addEventListener?.('pointerdown',ev=>{focusBackdropDown=ev.target===modal&&['post-focus','board-peek'].includes(modal.dataset.studioPanel)&&outsideModal(ev)});
function outsideModal(ev){const r=modal.getBoundingClientRect();return ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom}
modal.addEventListener?.('click',ev=>{if(focusBackdropDown&&ev.target===modal&&['post-focus','board-peek'].includes(modal.dataset.studioPanel)&&outsideModal(ev))modal.close();focusBackdropDown=false});

document.addEventListener('dblclick',ev=>{const b=current();if(!b||modal.open||!writer(b)||['Table','Map','Whiteboard','Mind Map','Freeform'].includes(b.layout))return;if(ev.target.matches('.boardcontent,.boardcontent>.grid,.boardcontent>.wall,.boardcontent>.stream,.boardcontent>.rows,.boardcontent>.timeline'))editPost(b)});

let ideasPress=null;
document.addEventListener('pointerdown',ev=>{if(ev.pointerType!=='touch'||modal.open||ev.target.closest('button,input,a,textarea,select,video,[contenteditable],.touch-drag'))return;const card=ev.target.closest('article.post[data-post]');if(!card)return;const btn=card.querySelector('[data-act="postmenu"]');if(!btn)return;ideasPress={x:ev.clientX,y:ev.clientY,timer:setTimeout(()=>{ideasPress=null;action('postmenu',btn).catch(err=>toast(err.message))},600)}},{passive:true});
function clearIdeasPress(){if(ideasPress)clearTimeout(ideasPress.timer);ideasPress=null}
document.addEventListener('pointermove',ev=>{if(ideasPress&&Math.hypot(ev.clientX-ideasPress.x,ev.clientY-ideasPress.y)>10)clearIdeasPress()},{passive:true});
for(const event of ['pointerup','pointercancel','scroll'])document.addEventListener(event,clearIdeasPress,{passive:true,capture:true});
document.addEventListener('contextmenu',ev=>{if(modal.open||ev.target.closest('a,input,textarea,select,[contenteditable],video'))return;const btn=ev.target.closest('article.post')?.querySelector('[data-act="postmenu"]');if(btn){ev.preventDefault();action('postmenu',btn).catch(err=>toast(err.message))}});
