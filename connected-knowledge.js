import {icon} from './icons.js?v=0.10.3';
const el=(tag,text='',cls='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x};
const svg=(tag,attrs={})=>{const x=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));return x};
const typeNames={post:'Post',board:'Board',document:'Live document',mirror:'Live mirror'};
const glyph={post:'file-text',board:'grid',document:'edit',mirror:'refresh'};
const itemKey=x=>x.type+':'+x.id;
export function knowledgeItems({boards=[],posts=[],documents=[]}){
 const names=new Map(boards.map(b=>[b.id,b.title||'Untitled board']));
 return [...posts.map(p=>({...p,type:'post',boardName:names.get(p.board_id)||'Board'})),...boards.map(b=>({...b,type:'board',boardName:'Workspace'})),...documents.map(d=>({...d,type:'document',boardName:names.get(d.board_id)||'Board'}))];
}
export function connectionsFor(focus,items,edges,mirrors=[]){
 if(!focus)return [];
 const lookup=new Map(items.map(x=>[itemKey(x),x])),result=[];
 for(const edge of edges){const incoming=edge.target_post===focus.id;if(!incoming&&edge.source_post!==focus.id)continue;const type=incoming||edge.target_post?'post':edge.target_document?'document':'board';const id=incoming?edge.source_post:edge['target_'+type];const item=lookup.get(type+':'+id);if(item)result.push({key:'edge:'+edge.id,item,direction:incoming?'incoming':'outgoing',label:edge.label||'',edge})}
 for(const mirror of mirrors){if(mirror.source_post!==focus.id)continue;const board=lookup.get('board:'+mirror.board_id);if(board)result.push({key:'mirror:'+mirror.id,item:{...board,type:'mirror'},direction:'mirror',label:'Live mirror',mirror})}
 return result;
}
export function searchKnowledge(items,{kind='post',board='',query='',focus='',linked=[]}={}){
 const q=String(query).trim().toLowerCase(),exclude=new Set(linked);
 return items.filter(x=>x.type===kind&&!(x.type==='post'&&x.id===focus)&&(!board||(x.type==='board'?x.id:x.board_id)===board)&&!exclude.has(itemKey(x))&&[x.title,x.body,x.description,x.boardName].join(' ').toLowerCase().includes(q));
}
export function knowledgeCounts(ids,edges,mirrors){
 const counts=new Map(ids.map(id=>[id,{connections:0,mirrors:0}]));
 for(const edge of new Map(edges.map(x=>[x.id,x])).values()){for(const id of new Set([edge.source_post,edge.target_post]))if(counts.has(id))counts.get(id).connections++}
 for(const m of new Map(mirrors.map(x=>[x.id,x])).values())if(counts.has(m.source_post))counts.get(m.source_post).mirrors++;
 return counts;
}
function labelled(label,control){const l=el('label',label);control.setAttribute('aria-label',label);l.append(control);return l}
function select(options,value){const s=el('select');for(const [id,name] of options){const o=el('option',name);o.value=id;s.append(o)}s.value=value??options[0]?.[0]??'';return s}
function textInput(label,placeholder='',value=''){const x=el('input');x.type='search';x.placeholder=placeholder;x.value=value;x.setAttribute('aria-label',label);return x}
function pill(label,kind){const p=el('span',label,'ck-type ck-'+kind);return p}
function action(label,fn,{primary=false,iconName='',compact=false}={}){
 const b=el('button','',(primary?'primary ':'')+(compact?'ck-icon-action':'ck-action'));b.type='button';b.setAttribute('aria-label',label);b.title=label;
 if(iconName){const i=el('span');i.innerHTML=icon(iconName);b.append(i)}if(!compact)b.append(el('span',label));b.onclick=fn;return b;
}
function titleOf(x){return x?.title||'Untitled'}
function previewOf(x){return String(x?.body||x?.description||'').trim().slice(0,350)}
function itemInfo(x){const box=el('div','','ck-item-info');box.append(el('strong',titleOf(x)),el('small',typeNames[x.type]+' · '+x.boardName));return box}
function mark(x){const box=el('span','','ck-item-mark ck-'+x.type);box.innerHTML=icon(glyph[x.type]);return box}

// The UI owns transient view state only. All persistence and authorisation use the
// existing knowledge_edges and post_mirrors data paths supplied by the caller.
export function mountConnectedKnowledge(root,ctx){
 let snapshot=ctx.snapshot,items=[],focus=ctx.focus||'',view=ctx.initialView||'list',pickerKind='post',pickerBoard='',pickerQuery='',pick=null,relationship='',filter='all',busy=false,closed=false,mapCleanup=null,poll=null;
 const valid=()=>!closed&&root.isConnected&&root.closest('dialog')?.open&&ctx.valid();
 const fail=err=>ctx.error(err?.message||String(err));
 const run=fn=>async()=>{if(!valid()||busy)return;busy=true;try{await fn()}catch(err){fail(err)}finally{busy=false}};
 function refreshItems(){items=knowledgeItems(snapshot);const own=items.filter(x=>x.type==='post'&&x.board_id===ctx.board.id);if(!own.some(x=>x.id===focus))focus=own[0]?.id||''}
 function ref(){return items.find(x=>x.type==='post'&&x.id===focus)}
 function connected(){return connectionsFor(ref(),items,snapshot.edges,snapshot.mirrors)}
 const canLink=()=>Boolean(ref()&&ctx.canLink(ref()));
 async function reload(){const fresh=await ctx.load();if(!valid())return;snapshot=fresh;refreshItems()}
 function open(item){return ctx.open(item.type==='board'||item.type==='mirror'?item.id:item.board_id,item.type==='post'?item.id:null,item.type==='document'?item.id:null)}
 function setView(next){view=next;draw()}
 function chooser(item=null){if(!canLink())return;pick=item;pickerKind=item?.type||'post';pickerBoard=item?.type==='board'?item.id:(item?.board_id||'');pickerQuery='';relationship='';setView('picker')}
 async function create(){
  if(!canLink()||!pick)throw Error('Choose an item to connect');
  if(connected().some(x=>x.direction==='outgoing'&&itemKey(x.item)===itemKey(pick)))throw Error('Already connected');
  await ctx.create({source_post:focus,user_id:ctx.account,label:relationship.trim().slice(0,120),['target_'+pick.type]:pick.id});
  await reload();ctx.changed();view='list';pick=null;draw();
 }
 function head(){
  const wrap=el('section','','ck-current'),own=items.filter(x=>x.type==='post'&&x.board_id===ctx.board.id),s=select(own.map(x=>[x.id,titleOf(x)]),focus);s.disabled=!own.length;
  s.onchange=()=>{focus=s.value;pick=null;filter='all';draw()};
  wrap.append(labelled('Focus post',s));if(ref()){const info=el('div','','ck-current-info');info.append(mark(ref()),itemInfo(ref()));wrap.append(info)}return wrap;
 }
 function linkRow(connection){
  const x=connection.item,row=el('article','','ck-link-row'),text=itemInfo(x);const desc=connection.direction==='incoming'?'Incoming backlink':connection.direction==='mirror'?'Live mirror':connection.label||'Linked to';
  text.append(el('small',desc,'ck-relationship'));row.append(mark(x),text,action('Open '+titleOf(x),run(()=>open(x)),{iconName:'arrow-right',compact:true}));
  if(connection.edge&&ctx.canRemove(connection.edge,snapshot.posts)){
   const more=el('details','','ck-more'),summary=el('summary');summary.setAttribute('aria-label','Connection options for '+titleOf(x));summary.title='Connection options';summary.innerHTML=icon('more');
   more.append(summary,action('Remove connection',run(async()=>{await ctx.remove(connection.edge);await reload();ctx.changed();draw()}),{iconName:'trash'}));row.append(more);
  }
  return row;
 }
 function drawList(){
  root.append(head());if(!ref()){root.append(el('p','Create a post to start connecting ideas.','muted'));return}
  const bar=el('div','','ck-primary-row');if(canLink())bar.append(action('Add connection',()=>chooser(),{primary:true,iconName:'plus'}));bar.append(action('View connection map',()=>setView('graph'),{iconName:'link'}));root.append(bar);
  const all=connected(),section=el('section','','ck-section'),heading=el('h3','Connected items ('+all.length+')');
  section.append(heading);if(all.length){const tabs=el('div','','ck-filter');for(const [v,label] of [['all','All'],['incoming','Incoming'],['outgoing','Outgoing'],['mirror','Mirrors']]){const a=action(label,()=>{filter=v;draw()});a.setAttribute('aria-pressed',String(filter===v));tabs.append(a)}section.append(tabs)}
  const visible=all.filter(x=>filter==='all'||x.direction===filter);if(!visible.length)section.append(el('p',all.length?'No connections in this category.':'No connections yet. Add a connection to relate this post to another idea, board or document.','ck-empty'));
  for(const c of visible)section.append(linkRow(c));root.append(section);
  const tags=ref().presentation?.tags||[],related=items.filter(x=>x.type==='post'&&x.id!==focus&&Array.isArray(tags)&&tags.some(t=>Array.isArray(x.presentation?.tags)&&x.presentation.tags.includes(t))).slice(0,12);
  if(related.length){const details=el('details','','ck-related');details.append(el('summary','Related by shared tags ('+related.length+')'));for(const x of related){const row=el('div','','ck-link-row');row.append(mark(x),itemInfo(x),action('Open '+titleOf(x),run(()=>open(x)),{compact:true,iconName:'arrow-right'}));details.append(row)}root.append(details)}
 }
 function drawPicker(){
  root.append(head(),action('Back to connections',()=>setView('list'),{iconName:'arrow-left'}),el('h3','Add connection'));
  const tabs=el('div','','ck-filter');for(const [v,label] of [['post','Post'],['board','Board'],['document','Live document']]){const a=action(label,()=>{pickerKind=v;pickerBoard='';pick=null;draw()});a.setAttribute('aria-pressed',String(pickerKind===v));tabs.append(a)}
  const boardSelect=select([['','All accessible boards'],...snapshot.boards.map(b=>[b.id,titleOf(b)])],pickerBoard);boardSelect.onchange=()=>{pickerBoard=boardSelect.value;pick=null;renderResults()};
  const search=textInput('Search connections','Search titles or content…',pickerQuery),results=el('div','','ck-picker-results'),selection=el('div','','ck-selection'),label=el('input');label.maxLength=120;label.value=relationship;label.placeholder='e.g. Supporting evidence';label.oninput=()=>relationship=label.value;
  const submit=action('Create connection',run(create),{primary:true,iconName:'link'});function renderResults(){results.replaceChildren();const linked=connected().filter(x=>x.direction==='outgoing').map(x=>itemKey(x.item)),found=searchKnowledge(items,{kind:pickerKind,board:pickerBoard,query:pickerQuery,focus,linked});if(pick&&!found.some(x=>itemKey(x)===itemKey(pick)))pick=null;
   if(!found.length)results.append(el('p','No matching items. Try another board or search.','ck-empty'));
   for(const x of found.slice(0,60)){const btn=el('button','','ck-result');btn.type='button';btn.setAttribute('aria-label','Select '+titleOf(x)+' · '+x.boardName);btn.setAttribute('aria-pressed',String(pick&&itemKey(pick)===itemKey(x)));btn.append(mark(x),itemInfo(x));const check=el('span','','ck-check');check.innerHTML=icon('check');btn.append(check);btn.onclick=()=>{pick=x;renderResults()};results.append(btn)}
   if(found.length>60)results.append(el('small','Showing 60 results. Refine your search.'));
   selection.replaceChildren();if(pick){selection.append(el('strong','Selected: '+titleOf(pick)),el('small',typeNames[pick.type]+' · '+pick.boardName));if(previewOf(pick))selection.append(el('p',previewOf(pick)))}else selection.append(el('small','Choose an item to see its preview.'));submit.disabled=!pick||!canLink()}
  search.oninput=()=>{pickerQuery=search.value;renderResults()};root.append(tabs,labelled('Destination board',boardSelect),search,results,selection,labelled('Relationship label (optional)',label),submit);renderResults()
 }
 function drawGraph(){
  const section=el('section','','ck-map-screen');root.append(section);
  const toolbar=el('div','','ck-map-toolbar'),back=action('Back to connections',()=>setView('list'),{iconName:'arrow-left'});
  const zoomOut=action('Zoom out',()=>zoomBy(.8),{iconName:'minus',compact:true}),zoomIn=action('Zoom in',()=>zoomBy(1.25),{iconName:'plus',compact:true}),fit=action('Fit map',()=>fitMap(),{iconName:'maximize',compact:true}),scaleLabel=el('span','100%','ck-scale');
  const filters=select([['all','All connections'],['incoming','Incoming'],['outgoing','Outgoing'],['mirror','Live mirrors']],filter);filters.setAttribute('aria-label','Connection direction');filters.onchange=()=>{filter=filters.value;draw()};
  const candidatesToggle=action('Show connectable items',()=>{candidateMode=!candidateMode;candidatesToggle.setAttribute('aria-pressed',String(candidateMode));candidateSearch.hidden=!candidateMode;renderNodes();fitMap()},{iconName:'plus'});candidatesToggle.setAttribute('aria-pressed','false');
  const candidateSearch=textInput('Search map candidates','Find unlinked items…');candidateSearch.hidden=true;candidateSearch.oninput=()=>{renderNodes();fitMap()};
  toolbar.append(back,filters,zoomOut,scaleLabel,zoomIn,fit);if(canLink())toolbar.append(candidatesToggle,candidateSearch);section.append(toolbar);
  const viewport=el('div','','ck-map-viewport');viewport.setAttribute('aria-label','Interactive connection map');viewport.tabIndex=0;
  const world=el('div','','ck-map-world'),lines=svg('svg',{width:1040,height:760,'aria-hidden':true}),nodes=el('div','','ck-map-nodes');world.append(lines,nodes);viewport.append(world);const floating=el('div','','ck-floating-toolbar');floating.setAttribute('role','toolbar');floating.setAttribute('aria-label','Selected node actions');floating.onpointerdown=e=>e.stopPropagation();viewport.append(floating);section.append(viewport);
  const panel=el('div','','ck-map-preview');section.append(panel);
  const W=1040,H=760,positions=new Map();let nodesList=[],elements=new Map(),selectedKey='focus',candidateMode=false,scale=1,pan={x:0,y:0},drag=null,connector=null,suppress=false;
  function transform(){world.style.transform='translate('+pan.x+'px,'+pan.y+'px) scale('+scale+')';scaleLabel.textContent=Math.round(scale*100)+'%';positionFloating()}
  function fitMap(){const r=viewport.getBoundingClientRect();let bounds=nodesList.length?nodesList.map(x=>positions.get(x.key)):[];if(!bounds.length)bounds=[{x:W/2,y:H/2}];const minX=Math.min(...bounds.map(x=>x.x))-105,maxX=Math.max(...bounds.map(x=>x.x))+105,minY=Math.min(...bounds.map(x=>x.y))-65,maxY=Math.max(...bounds.map(x=>x.y))+65;scale=Math.min(1.2,Math.max(.25,Math.min((r.width-24)/(maxX-minX),(r.height-24)/(maxY-minY))));pan={x:r.width/2-(minX+maxX)/2*scale,y:r.height/2-(minY+maxY)/2*scale};transform()}
  function zoomBy(factor,x=viewport.clientWidth/2,y=viewport.clientHeight/2){const next=Math.max(.25,Math.min(2.5,scale*factor));pan={x:x-(x-pan.x)*next/scale,y:y-(y-pan.y)*next/scale};scale=next;transform()}
  function drawLines(){
   lines.replaceChildren();const defs=svg('defs'),marker=svg('marker',{id:'ck-arrow',markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto'});marker.append(svg('path',{d:'M0 0 L8 4 L0 8 Z',fill:'currentColor'}));defs.append(marker);lines.append(defs);
   const f=positions.get('focus');if(!f)return;for(const x of nodesList){if(x.key==='focus'||x.candidate)continue;const p=positions.get(x.key),a=x.direction==='incoming'?p:f,b=x.direction==='incoming'?f:p,dx=b.x-a.x,dy=b.y-a.y,h=Math.hypot(dx,dy)||1,offset=Math.min(h/4,65);const line=svg('line',{x1:a.x+dx/h*offset,y1:a.y+dy/h*offset,x2:b.x-dx/h*offset,y2:b.y-dy/h*offset,'class':'ck-map-line ck-line-'+x.direction,'marker-end':'url(#ck-arrow)'});lines.append(line)}if(connector){lines.append(svg('line',{x1:f.x,y1:f.y,x2:connector.x,y2:connector.y,'class':'ck-map-line ck-line-draft'}))}
  }
  function preview(){const x=nodesList.find(x=>x.key===selectedKey)||nodesList[0];panel.replaceChildren();if(!x)return;const info=el('div','','ck-map-preview-info');info.append(mark(x.item),itemInfo(x.item));panel.append(info);if(previewOf(x.item))panel.append(el('p',previewOf(x.item)));const tools=el('div','','ck-primary-row');tools.append(action('Open selected item',run(()=>open(x.item)),{iconName:'arrow-right'}));if(x.candidate&&canLink())tools.append(action('Connect selected item',()=>chooser(x.item),{primary:true,iconName:'link'}));if(x.edge&&ctx.canRemove(x.edge,snapshot.posts))tools.append(action('Remove connection',run(async()=>{await ctx.remove(x.edge);await reload();ctx.changed();renderNodes();fitMap()}),{iconName:'trash'}));panel.append(tools)}
  function positionFloating(){const p=positions.get(selectedKey);if(!p||!floating.childElementCount){floating.hidden=true;return}const x=pan.x+p.x*scale,y=pan.y+p.y*scale;if(x<0||x>viewport.clientWidth||y<0||y>viewport.clientHeight){floating.hidden=true;return}floating.hidden=false;const w=floating.offsetWidth,h=floating.offsetHeight;floating.style.left=Math.max(5,Math.min(viewport.clientWidth-w-5,x-w/2))+'px';const below=y+42*scale+8;floating.style.top=(below+h<viewport.clientHeight?below:Math.max(5,y-42*scale-h-8))+'px'}
  function updateSelection(){for(const [key,node] of elements)node.classList.toggle('ck-selected',key===selectedKey);preview();floating.replaceChildren();const x=nodesList.find(x=>x.key===selectedKey);if(x){floating.append(action('Open map node',run(()=>open(x.item)),{iconName:'arrow-right',compact:true}));if(x.candidate&&canLink())floating.append(action('Link map node',()=>chooser(x.item),{iconName:'link',compact:true}));if(x.edge&&ctx.canRemove(x.edge,snapshot.posts))floating.append(action('Remove map connection',run(async()=>{await ctx.remove(x.edge);await reload();ctx.changed();renderNodes();fitMap()}),{iconName:'trash',compact:true}))}positionFloating()}
  function renderNodes(){
   const primary=ref();if(!primary)return;const links=connected().filter(x=>filter==='all'||x.direction===filter).slice(0,32);
   const sourceLinked=new Set(connected().filter(x=>x.direction==='outgoing').map(x=>itemKey(x.item)));const q=candidateSearch.value.toLowerCase();const candidates=candidateMode?items.filter(x=>!(x.type==='post'&&x.id===focus)&&!sourceLinked.has(itemKey(x))&&[x.title,x.boardName,x.body].join(' ').toLowerCase().includes(q)).slice(0,12).map(x=>({key:'candidate:'+itemKey(x),item:x,candidate:true})):[];nodesList=[{key:'focus',item:primary},...links,...candidates];nodes.replaceChildren();elements.clear();const others=nodesList.slice(1);
   positions.set('focus',positions.get('focus')||{x:W/2,y:H/2});for(let i=0;i<others.length;i++){const x=others[i],angle=-Math.PI/2+(i/Math.max(1,others.length))*Math.PI*2,radius=others.length>12?(i%2?345:245):260;positions.set(x.key,positions.get(x.key)||{x:W/2+Math.cos(angle)*radius,y:H/2+Math.sin(angle)*radius})}
   for(const x of nodesList){const node=el('button','','ck-map-node ck-'+x.item.type+(x.candidate?' ck-candidate':'')+(x.key==='focus'?' ck-focus':''));node.type='button';node.dataset.nodeKey=x.key;node.setAttribute('aria-label','Map node: '+titleOf(x.item));node.append(mark(x.item),itemInfo(x.item));if(x.candidate)node.append(pill('Connectable',x.item.type));node.onclick=()=>{if(suppress)return;selectedKey=x.key;updateSelection()};const pos=positions.get(x.key);node.style.left=pos.x+'px';node.style.top=pos.y+'px';nodes.append(node);elements.set(x.key,node)}
   if(canLink()&&candidateMode){const handle=action('Draw connection',()=>{}, {iconName:'link',compact:true});handle.classList.add('ck-connector-handle');handle.style.left=(positions.get('focus').x+80)+'px';handle.style.top=positions.get('focus').y+'px';handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();handle.setPointerCapture(e.pointerId);const f=positions.get('focus');connector={x:f.x,y:f.y,pointer:e.pointerId};drawLines()};handle.onpointermove=e=>{if(!connector)return;const r=viewport.getBoundingClientRect();connector.x=(e.clientX-r.left-pan.x)/scale;connector.y=(e.clientY-r.top-pan.y)/scale;drawLines()};handle.onpointerup=e=>{if(!connector)return;connector=null;drawLines();const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node-key]');const x=nodesList.find(x=>x.key===target?.dataset.nodeKey&&x.candidate);if(x)chooser(x.item)};handle.onpointercancel=()=>{connector=null;drawLines()};nodes.append(handle)}
   if(!nodesList.some(x=>x.key===selectedKey))selectedKey='focus';drawLines();updateSelection();
  }
  viewport.onpointerdown=e=>{if(e.button!==0||e.target.closest('.ck-connector-handle,.ck-floating-toolbar'))return;const node=e.target.closest('[data-node-key]'),p=node?positions.get(node.dataset.nodeKey):pan;drag={node,key:node?.dataset.nodeKey,x:e.clientX,y:e.clientY,initial:{...p},pointer:e.pointerId,moved:false};viewport.setPointerCapture(e.pointerId)};
  viewport.onpointermove=e=>{if(!drag||drag.pointer!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;if(!drag.moved)return;if(drag.node){const p={x:Math.max(100,Math.min(W-100,drag.initial.x+dx/scale)),y:Math.max(45,Math.min(H-45,drag.initial.y+dy/scale))};positions.set(drag.key,p);drag.node.style.left=p.x+'px';drag.node.style.top=p.y+'px';const h=nodes.querySelector('.ck-connector-handle');if(h&&drag.key==='focus'){h.style.left=p.x+80+'px';h.style.top=p.y+'px'}drawLines();positionFloating()}else{pan={x:drag.initial.x+dx,y:drag.initial.y+dy};transform()}};
  viewport.onpointerup=e=>{if(!drag)return;const d=drag;drag=null;if(d.moved){suppress=true;setTimeout(()=>suppress=false,100)}else if(d.key){selectedKey=d.key;updateSelection()}};viewport.onpointercancel=()=>drag=null;viewport.onwheel=e=>{e.preventDefault();const r=viewport.getBoundingClientRect();zoomBy(e.deltaY<0?1.1:.9,e.clientX-r.left,e.clientY-r.top)};
  viewport.onkeydown=e=>{if(e.target!==viewport)return;if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.25)}else if(e.key==='-'){e.preventDefault();zoomBy(.8)}else if(e.key.startsWith('Arrow')){e.preventDefault();pan.x+=e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0;pan.y+=e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0;transform()}};
  section.append(el('small','Drag nodes or the background. Zoom with the controls. Show connectable items, then drag the link handle from the focus post to a target, or select it and choose Connect selected item.','ck-map-hint'));
  renderNodes();requestAnimationFrame(()=>{if(viewport.isConnected)fitMap()});mapCleanup=()=>{viewport.onpointerdown=viewport.onpointermove=viewport.onpointerup=null};
 }
 function draw(){
  if(!valid())return;mapCleanup?.();mapCleanup=null;root.className='p13 ck-root';root.replaceChildren();if(view==='graph'&&ref()){drawGraph();return}if(view==='picker'&&canLink())drawPicker();else drawList();
 }
 refreshItems();if(view==='picker'&&!canLink())view='list';draw();
 // Poll only while the connection list is visible; do not replace an active picker or graph.
 async function tick(){if(!valid())return;try{if(view==='list'&&!busy&&!(root.contains(document.activeElement)&&document.activeElement?.matches?.('input,select,textarea'))){const previous=JSON.stringify(snapshot);await reload();if(valid()&&view==='list'&&!busy&&JSON.stringify(snapshot)!==previous){const label=document.activeElement?.getAttribute?.('aria-label');draw();if(label)Array.from(root.querySelectorAll('button')).find(x=>x.getAttribute('aria-label')===label)?.focus()}}}catch{}finally{if(valid())poll=setTimeout(tick,12000)}}
 poll=setTimeout(tick,12000);return ()=>{closed=true;clearTimeout(poll);mapCleanup?.()};
}
