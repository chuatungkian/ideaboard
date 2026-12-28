import {decorateButton,icon} from './icons.js?v=0.7.11';
import {clamp,color,drawing,visibleObjects,mindLayout,bounds,nextZ,objectData,noteContent,notePatch,noteToolsPosition} from './visual-model.js?v=0.7.11';
const NS='http://www.w3.org/2000/svg',views=new Map();
function node(tag,attrs={},text){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el}
function control(label,handler,opts={}){const b=document.createElement('button');b.type='button';b.textContent=label;decorateButton(b,label,opts.icon);b.disabled=!!opts.disabled;if(opts.active)b.setAttribute('aria-pressed','true');b.addEventListener('click',handler);return b}
function el(tag,klass='',text=''){const n=document.createElement(tag);if(klass)n.className=klass;if(text)n.textContent=text;return n}
function contrast(fill){let n=parseInt(fill.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;return .299*r+.587*g+.114*b>145?'#202636':'#fff'}
function wrapLines(value,limit){
 const result=[];for(const paragraph of String(value||'').split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(line&&line.length+word.length+1>limit){result.push(line);line=''}if(word.length>limit){for(let i=0;i<word.length;i+=limit){const chunk=word.slice(i,i+limit);if(i+limit<word.length)result.push(chunk);else line=chunk}}else line+=(line?' ':'')+word}result.push(line)}return result;
}
function appendText(group,lines,max,x,y,size,fill,weight,klass){
 if(max<1)return;const t=node('text',{x,y,'font-size':size,'font-weight':weight,fill,'pointer-events':'none','font-family':'Inter, sans-serif',class:klass});lines.slice(0,max).forEach((line,i)=>t.append(node('tspan',{x,dy:i?size*1.25:0},i===max-1&&lines.length>max?line+'…':line)));group.append(t);
}
function wrappedText(group,object,fill){
 const x=object.x+11;
 if(object.kind==='note'){
  const note=noteContent(object),titleSize=18,bodySize=14,title=wrapLines(note.title||'Untitled note',Math.max(4,Math.floor((object.w-22)/(titleSize*.57))));
  const titleRows=Math.min(title.length,2,Math.max(1,Math.floor((object.h-16)/(titleSize*1.25))));
  appendText(group,title,titleRows,x,object.y+titleSize+10,titleSize,fill,700,'visual-note-title');
  if(note.body){const bodyY=object.y+titleSize+10+(titleRows-1)*titleSize*1.25+bodySize+8;
   const max=Math.max(0,1+Math.floor((object.y+object.h-10-bodyY)/(bodySize*1.25)));
   appendText(group,wrapLines(note.body,Math.max(5,Math.floor((object.w-22)/(bodySize*.55)))),max,x,bodyY,bodySize,fill,400,'visual-note-body')}
  return;
 }
 const size=object.kind==='text'?20:16,lines=wrapLines(object.body,Math.max(5,Math.floor((object.w-22)/(size*.55)))),max=Math.max(1,Math.floor((object.h-16)/(size*1.25)));
 appendText(group,lines,max,x,object.y+size+10,size,fill,400,'visual-object-text');
}
function pathFor(o){return (Array.isArray(o.payload?.points)?o.payload.points:[]).filter(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))).map((p,i)=>(i?'L':'M')+(o.x+clamp(Number(p[0]),0,1)*o.w)+' '+(o.y+clamp(Number(p[1]),0,1)*o.h)).join(' ')}
function edgePoint(a,b){const ax=a.x+a.w/2,ay=a.y+a.h/2,dx=b.x+b.w/2-ax,dy=b.y+b.h/2-ay,t=1/Math.max(Math.abs(dx)/(a.w/2),Math.abs(dy)/(a.h/2),1);return {x:ax+dx*t,y:ay+dy*t}}
export function isVisualLayout(layout){return layout==='Whiteboard'||layout==='Mind Map'}
export function mountVisual(root,board,objects,ctx){
 if(!root)return;
 const mind=board.layout==='Mind Map',key=board.id;
 const state=views.get(key)||{x:0,y:0,scale:1,tool:'select',fill:'#dce5f2',connectorColor:'#8390a0',selected:null,section:ctx.sections[0],collapsed:new Set(),source:null};
 views.set(key,state);if(!ctx.sections.includes(state.section))state.section=ctx.sections[0];if(state.section===undefined)return;
 const layerObjects=()=>objects.filter(o=>o.section===state.section);
 const available=()=>visibleObjects(layerObjects(),state.collapsed);
 const chosen=()=>layerObjects().find(o=>o.id===state.selected);
 const editable=o=>ctx.canWrite&&o&&ctx.canEdit(o);
 const tools=el('div','visual-toolbar'), modes=el('div','visual-modes'), controls=el('div','visual-controls'), stage=el('div','visual-stage'), inspector=el('div','visual-inspector');
 root.replaceChildren(tools,inspector,stage);tools.append(modes,controls);
 const svg=node('svg',{'aria-label':mind?'Interactive mind map':'Interactive whiteboard',role:'application',tabindex:'0'});const noteRail=el('div','visual-note-rail'),noteEditor=el('div','visual-note-inline');noteRail.hidden=noteEditor.hidden=true;stage.append(svg,noteEditor,noteRail);
 let gesture=null,preview=null,working=false,disposed=false,lastNoteClick=null;
 const safe=async(task)=>{if(working||disposed)return;working=true;ctx.busy(true);try{await task()}catch(e){ctx.error(e.message||'Canvas operation failed')}finally{working=false;ctx.busy(false)}};
 async function add(payload,select=true){const id=crypto.randomUUID();if(select){state.selected=id;state.editNote=payload.kind==='note'?id:null}await ctx.create({...payload,id});return id}
 const drafts=state.drafts||(state.drafts=new Map());
 const selection=()=>{const o=chosen();if(o&&!available().some(v=>v.id===o.id))state.selected=null;return chosen()};
 const screen=()=>{const r=svg.getBoundingClientRect();return {width:Math.max(r.width,1),height:Math.max(r.height,1),left:r.left,top:r.top}};
 const world=ev=>{const r=screen();return {x:state.x+(ev.clientX-r.left)/state.scale,y:state.y+(ev.clientY-r.top)/state.scale}};
 const centre=()=>{const r=screen();return {x:state.x+r.width/state.scale/2,y:state.y+r.height/state.scale/2}};
 function fit(){const r=screen(),b=bounds(available());state.scale=clamp(Math.min(r.width/(b.w+100),r.height/(b.h+100)),.15,3);state.x=b.x+b.w/2-r.width/state.scale/2;state.y=b.y+b.h/2-r.height/state.scale/2;scene()}
 function zoom(factor,at=centre()){const r=screen(),old=state.scale,s=clamp(old*factor,.15,4);state.x=at.x-(at.x-state.x)*old/s;state.y=at.y-(at.y-state.y)*old/s;state.scale=s;scene();zoomLabel.textContent=Math.round(s*100)+'%'}
 const toolList=[['select','Select / pan'],['note','Note'],['text','Text'],['rectangle','Rectangle'],['ellipse','Ellipse'],['arrow','Arrow'],['stroke','Pen'],['node','Mind node'],['connector','Connect']];
 function setTool(t){state.editNote=null;state.tool=t;state.source=null;updateModes();syncFill();scene();inspectorUI()}
 function updateModes(){modes.replaceChildren();for(const [value,label] of toolList){modes.append(control(label,()=>setTool(value),{active:state.tool===value,disabled:value!=='select'&&!ctx.canWrite}))}}
 updateModes();
 const section=el('select','visual-select');section.setAttribute('aria-label','Visual workspace section');for(const name of ctx.sections){const opt=el('option','',name||'Canvas');opt.value=name;section.append(opt)}section.value=state.section;section.onchange=()=>{state.section=section.value;state.selected=null;state.editNote=null;state.source=null;state.collapsed.clear();fit();inspectorUI()};
 const fill=el('input');fill.type='color';function syncFill(){fill.value=state.tool==='connector'?state.connectorColor||'#8390a0':state.fill;const label=state.tool==='connector'?'New connector colour':'New object colour';fill.setAttribute('aria-label',label);fill.title=label}syncFill();fill.oninput=()=>{if(state.tool==='connector')state.connectorColor=fill.value;else state.fill=fill.value};
 const zoomLabel=el('span','visual-zoom',Math.round(state.scale*100)+'%');
 controls.append(section,fill,control('−',()=>zoom(1/1.25)),zoomLabel,control('+',()=>zoom(1.25)),control('Fit',()=>{fit();zoomLabel.textContent=Math.round(state.scale*100)+'%'}),control('Undo',()=>safe(()=>ctx.undo()),{disabled:!ctx.canUndo||!ctx.canWrite}),control('Redo',()=>safe(()=>ctx.redo()),{disabled:!ctx.canRedo||!ctx.canWrite}));
 if(mind)controls.append(control('Arrange',()=>safe(async()=>{const positions=mindLayout(layerObjects());for(const pos of positions){const o=layerObjects().find(v=>v.id===pos.id);if(editable(o))await ctx.update(o,{x:pos.x,y:pos.y})}}),{disabled:!ctx.canWrite}));
 controls.append(control('Add at centre',()=>safe(async()=>{const pos=centre(),kind=['note','text','rectangle','ellipse','node'].includes(state.tool)?state.tool:mind?'node':'note';const o=objectData(kind,{x:pos.x-90,y:pos.y-50},state.section,state.fill,layerObjects());await add(o);}),{disabled:!ctx.canWrite}));
 function scene(){
   if(disposed)return;const r=screen(),vw=r.width/state.scale,vh=r.height/state.scale;svg.setAttribute('viewBox',[state.x,state.y,vw,vh].join(' '));svg.replaceChildren();
   const defs=node('defs'),pattern=node('pattern',{id:'ib-grid',width:32,height:32,patternUnits:'userSpaceOnUse'});pattern.append(node('circle',{cx:1,cy:1,r:1.1,fill:'currentColor',opacity:.15}));defs.append(pattern);const marker=node('marker',{id:'ib-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'});marker.append(node('path',{d:'M0 0 L10 5 L0 10 z',fill:'context-stroke'}));defs.append(marker);svg.append(defs,node('rect',{x:state.x,y:state.y,width:vw,height:vh,fill:'url(#ib-grid)','pointer-events':'none'}));
   const shown=available().map(o=>preview&&preview.id===o.id?{...o,...preview}:o),map=new Map(shown.map(o=>[o.id,o]));
   const ordered=[...shown].sort((a,b)=>Number(a.kind!=='connector')-Number(b.kind!=='connector')||(a.z||0)-(b.z||0));
   for(const o of ordered){
     const g=node('g',{'data-object':o.id,tabindex:'0',role:'button','aria-label':o.kind+(o.kind==='note'?' '+(noteContent(o).title||'Untitled note'):o.body?' '+o.body:'')});const fill=color(o.color),fg=contrast(fill);
     if(o.kind==='connector'){const a=map.get(o.payload?.from),b=map.get(o.payload?.to);if(!a||!b)continue;const p=edgePoint(a,b),q=edgePoint(b,a);g.append(node('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'transparent','stroke-width':18}));if(state.selected===o.id)g.append(node('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'#a85c79','stroke-width':9,opacity:.45,'stroke-dasharray':'5 3','pointer-events':'none'}));g.append(node('line',{class:'visual-connector-line',x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:fill,'stroke-width':3,'marker-end':'url(#ib-arrow)','pointer-events':'none'}))}
     else if(o.kind==='stroke'||o.kind==='arrow'){const d=pathFor(o);if(!d)continue;g.append(node('path',{d,fill:'none',stroke:'transparent','stroke-width':16}),node('path',{d,fill:'none',stroke:fill,'stroke-width':3.5,'stroke-linecap':'round','stroke-linejoin':'round',...(o.kind==='arrow'?{'marker-end':'url(#ib-arrow)'}:{}),'pointer-events':'none'}))}
     else {if(o.kind==='ellipse')g.append(node('ellipse',{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2,fill,stroke:'#8390a0','stroke-width':1}));else if(o.kind!=='text')g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,rx:o.kind==='node'?18:8,fill,stroke:'#8390a0','stroke-width':1}));else g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,fill:'transparent'}));wrappedText(g,o,o.kind==='text'?'currentColor':fg)}
     if(o.id===state.selected&&o.kind!=='connector'){g.append(node('rect',{x:o.x-3/state.scale,y:o.y-3/state.scale,width:o.w+6/state.scale,height:o.h+6/state.scale,fill:'none',stroke:'#a85c79','stroke-width':2/state.scale,'stroke-dasharray':'6 3','pointer-events':'none'}));if(editable(o))g.append(node('rect',{x:o.x+o.w-6/state.scale,y:o.y+o.h-6/state.scale,width:12/state.scale,height:12/state.scale,rx:2,fill:'#a85c79','data-handle':'resize'}))}
     if(state.source===o.id)g.append(node('circle',{cx:o.x+o.w/2,cy:o.y+o.h/2,r:7/state.scale,fill:'#a85c79','pointer-events':'none'}));svg.append(g);
   }
   if(gesture?.type==='draw'&&gesture.points.length>1){const ps=gesture.points;svg.append(node('polyline',{points:ps.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:color(state.fill),'stroke-width':3.5,'stroke-linecap':'round','pointer-events':'none'}))}
   positionNoteUI();
 }
 function noteButton(label,glyph,handler){
   const b=el('button','visual-note-action');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon(glyph);b.onclick=handler;return b;
 }
 function positionNoteUI(){
   const o=chosen();if(!o||o.kind!=='note'||!editable(o)){noteRail.hidden=noteEditor.hidden=true;return}
   const r=screen(),p=preview?.id===o.id?{...o,...preview}:o,rect={x:(p.x-state.x)*state.scale,y:(p.y-state.y)*state.scale,width:p.w*state.scale,height:p.h*state.scale};
   const visible=rect.x+rect.width>0&&rect.y+rect.height>0&&rect.x<r.width&&rect.y<r.height;
   noteRail.hidden=!visible;if(!visible){noteEditor.hidden=true;return}
   if(state.editNote===o.id){
     noteEditor.hidden=false;
     const width=Math.min(r.width,Math.max(118,rect.width)),height=Math.min(r.height,Math.max(86,rect.height));
     Object.assign(noteEditor.style,{left:clamp(rect.x,0,Math.max(0,r.width-width))+'px',top:clamp(rect.y,0,Math.max(0,r.height-height))+'px',width:width+'px',height:height+'px'});noteEditor.style.setProperty('--note-title-size',Math.max(14,Math.min(42,18*state.scale))+'px');noteEditor.style.setProperty('--note-body-size',Math.max(12,Math.min(34,14*state.scale))+'px');
   }else noteEditor.hidden=true;
   const anchor=state.editNote===o.id?{x:noteEditor.offsetLeft,y:noteEditor.offsetTop,width:noteEditor.offsetWidth,height:noteEditor.offsetHeight}:rect;const bar=noteToolsPosition(anchor,{width:noteRail.offsetWidth,height:noteRail.offsetHeight},r);
   Object.assign(noteRail.style,{left:bar.x+'px',top:bar.y+'px'});
 }
 function showNoteEditor(o,focus=true){
   if(!editable(o)||o.kind!=='note')return;
   state.editNote=o.id;state.selected=o.id;
   // Keep very small or partially off-canvas notes comfortably editable.
   const r=screen(),w=o.w*state.scale,h=o.h*state.scale,x=(o.x-state.x)*state.scale,y=(o.y-state.y)*state.scale;
   if(w<120||h<86||x<0||y<0||x+w>r.width||y+h>r.height){
     const target=Math.min(4,Math.max(state.scale,120/o.w,86/o.h),Math.max(.15,Math.min((r.width-48)/o.w,(r.height-20)/o.h)));
     state.scale=clamp(target,.15,4);state.x=o.x+o.w/2-r.width/state.scale/2;state.y=o.y+o.h/2-r.height/state.scale/2;zoomLabel.textContent=Math.round(state.scale*100)+'%';
   }
   scene();inspectorUI();if(focus)noteEditor.querySelector('input')?.focus({preventScroll:true});
 }
 function noteUI(o){
   const editing=state.editNote===o.id;
   noteRail.replaceChildren();noteEditor.replaceChildren();
   const draft=drafts.get(o.id)||noteContent(o);
   const title=el('input','visual-note-title-input'),body=el('textarea','visual-note-body-input');
   const bg=draft.color||color(o.color);
   noteEditor.style.backgroundColor=bg;noteEditor.style.color=contrast(bg);
   title.type='text';title.value=draft.title;title.maxLength=160;title.placeholder='Note title';title.setAttribute('aria-label','Note title');
   body.value=draft.body;body.maxLength=4000;body.placeholder='Write your ideas…';body.setAttribute('aria-label','Note body');
   const persistDraft=()=>drafts.set(o.id,{...draft,title:title.value,body:body.value});
   title.oninput=body.oninput=persistDraft;noteEditor.onfocusin=()=>ctx.busy(true);noteEditor.onfocusout=ev=>{if(!noteEditor.contains(ev.relatedTarget))ctx.busy(false)};
   const save=()=>safe(async()=>{const patch=notePatch(o,title.value,body.value);if(draft.color)patch.color=draft.color;state.editNote=null;try{await ctx.update(o,patch);drafts.delete(o.id)}catch(err){state.editNote=o.id;throw err}});
   const cancel=()=>{ctx.busy(false);drafts.delete(o.id);state.editNote=null;scene();inspectorUI();svg.focus({preventScroll:true})};
   title.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();body.focus()}});
   noteEditor.onkeydown=ev=>{if(ev.key==='Escape'){ev.preventDefault();cancel()}else if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){ev.preventDefault();save()}};
   noteEditor.append(title,body);
   if(editing)noteRail.append(noteButton('Save note','check',save),noteButton('Cancel edit','close',cancel));
   else noteRail.append(noteButton('Edit note','edit',()=>showNoteEditor(o)));
   const colour=el('input','visual-note-colour');colour.type='color';colour.value=bg;colour.setAttribute('aria-label','Selected object colour');colour.title='Note colour';
   colour.onchange=()=>{if(editing){draft.color=colour.value;persistDraft();noteEditor.style.backgroundColor=colour.value;noteEditor.style.color=contrast(colour.value)}else safe(()=>ctx.update(o,{color:colour.value}))};
   noteRail.append(colour);
   const del=noteButton('Delete note','trash',()=>safe(async()=>{state.editNote=null;await ctx.remove(o);drafts.delete(o.id);state.selected=null}));del.classList.add('visual-note-delete');noteRail.append(del);
   if(!editing){
    const menu=el('div','visual-note-more');menu.hidden=true;
    const more=noteButton('More note actions','more',()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));positionNoteUI()});more.setAttribute('aria-expanded','false');
    menu.append(control('Front',()=>safe(()=>ctx.update(o,{z:nextZ(layerObjects())}))),control('Back',()=>safe(()=>ctx.update(o,{z:Math.max(-1000000,Math.min(0,...layerObjects().map(v=>v.z||0))-1)}))),control('Duplicate',()=>safe(async()=>{const {kind,x,y,w,h,section,color,body,payload}=o;await add({kind,x:x+30,y:y+30,w,h,section,color,body,payload,z:nextZ(layerObjects())})})));
    noteRail.append(more,menu);
   }
   positionNoteUI();
 }
 function inspectorUI(){
   inspector.replaceChildren();const o=selection();inspector.hidden=!!(o?.kind==='note'&&editable(o));noteRail.hidden=noteEditor.hidden=true;
   if(!ctx.canWrite){inspector.append(el('p','visual-help','View only. Canvas writing is restricted by board permissions, moderation, freeze or the deadline.'));return}
   if(!o){inspector.append(el('p','visual-help',state.tool==='connector'?'Select two objects in the same section to connect them.':state.tool==='stroke'||state.tool==='arrow'?'Drag on the canvas to draw.':'Select a note to edit its title and body, or choose a tool and click the canvas. Drag blank space to pan.'));return}
   if(o.kind==='note'&&editable(o)){noteUI(o);return}
   const bar=el('div','visual-selection-bar'),label=el('span','visual-selection',o.kind+' selected');inspector.append(bar);bar.append(label);
   if(o.kind==='node')bar.append(control(state.collapsed.has(o.id)?'Expand branch':'Collapse branch',()=>{if(state.collapsed.has(o.id))state.collapsed.delete(o.id);else state.collapsed.add(o.id);scene();inspectorUI()}));
   if(!editable(o)){bar.append(el('span','visual-help','This object belongs to another collaborator.'));return}
   if(!['connector','arrow','stroke'].includes(o.kind)){
    const text=el('textarea','visual-text');text.value=state.textDraft?.id===o.id?state.textDraft.value:o.body||'';text.oninput=()=>{state.textDraft={id:o.id,value:text.value}};text.maxLength=4000;text.setAttribute('aria-label','Selected object text');inspector.append(text,control('Apply text',()=>safe(async()=>{await ctx.update(o,{body:text.value});state.textDraft=null})))
   }
   const c=el('input');c.type='color';c.value=color(o.color);const colourName=o.kind==='connector'?'Connector colour':'Selected object colour';c.setAttribute('aria-label',colourName);c.title=colourName;const colorLabel=el('label','visual-colour-label',o.kind==='connector'?'Connector colour':'Colour');colorLabel.append(c);c.onchange=()=>safe(()=>ctx.update(o,{color:c.value}));bar.append(colorLabel);
   if(o.kind!=='connector'){bar.append(control('Front',()=>safe(()=>ctx.update(o,{z:nextZ(layerObjects())}))),control('Back',()=>safe(()=>ctx.update(o,{z:Math.max(-1000000,Math.min(0,...layerObjects().map(v=>v.z||0))-1)}))),control('Duplicate',()=>safe(async()=>{const {kind,x,y,w,h,section,color,body,payload}=o;await add({kind,x:x+30,y:y+30,w,h,section,color,body,payload,z:nextZ(layerObjects())})})))}
   if(o.kind==='node')bar.append(control('Add child',()=>safe(async()=>{const child={...objectData('node',{x:o.x+o.w+70,y:o.y},o.section,state.fill,layerObjects()),body:'New idea'};const childId=await add(child);await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:state.connectorColor||'#8390a0',body:'',payload:{from:o.id,to:childId}},false);state.selected=childId})));
   const remove=control(o.kind==='note'?'Delete note':o.kind==='connector'?'Delete connector':'Delete',()=>safe(async()=>{await ctx.remove(o);drafts.delete(o.id);state.selected=null}),{icon:'trash'});remove.classList.add('visual-delete');bar.append(remove);
 }
 function choose(id){state.editNote=null;state.selected=id;scene();inspectorUI()}
 function connectTo(o){if(!o||['connector','stroke','arrow'].includes(o.kind))return;if(!state.source){state.source=o.id;scene();inspectorUI();return}const from=state.source;state.source=null;if(from===o.id){scene();return}safe(async()=>{await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:state.connectorColor||'#8390a0',body:'',payload:{from,to:o.id}})})}
 svg.addEventListener('pointerdown',ev=>{
   if(working||ev.button!==0)return;svg.focus();const target=ev.target.closest?.('[data-object]'),o=target?available().find(v=>v.id===target.dataset.object):null,point=world(ev);if(ctx.canWrite&&state.tool==='connector'&&o?.kind!=='connector'){connectTo(o);return}
   if(ctx.canWrite&&['stroke','arrow'].includes(state.tool)){gesture={type:'draw',points:[point],start:point,pointer:ev.pointerId};}
   else if(ctx.canWrite&&['note','text','rectangle','ellipse','node'].includes(state.tool)&&!o){safe(async()=>{await add(objectData(state.tool,point,state.section,state.fill,layerObjects()))});return}
   else if(o){const editClick=o.kind==='note'&&editable(o)&&lastNoteClick?.id===o.id&&Date.now()-lastNoteClick.at<400&&Math.hypot(ev.clientX-lastNoteClick.x,ev.clientY-lastNoteClick.y)<12;lastNoteClick=o.kind==='note'?{id:o.id,at:Date.now(),x:ev.clientX,y:ev.clientY}:null;if(state.selected!==o.id)state.editNote=null;state.selected=o.id;scene();if(editClick){lastNoteClick=null;ev.preventDefault();showNoteEditor(o);return}if(editable(o)&&o.kind!=='connector'){gesture={type:ev.target.getAttribute('data-handle')==='resize'?'resize':'move',object:o,start:point,pointer:ev.pointerId};}else {inspectorUI();return}}
   else {state.selected=null;state.editNote=null;gesture={type:'pan',cx:ev.clientX,cy:ev.clientY,x:state.x,y:state.y,pointer:ev.pointerId};scene()}
   ev.preventDefault();ctx.busy(true);try{svg.setPointerCapture(ev.pointerId)}catch{}
 });
 svg.addEventListener('pointermove',ev=>{if(!gesture||gesture.pointer!==ev.pointerId)return;const p=world(ev);if(gesture.type==='pan'){state.x=gesture.x-(ev.clientX-gesture.cx)/state.scale;state.y=gesture.y-(ev.clientY-gesture.cy)/state.scale;scene();return}if(gesture.type==='draw'){if(state.tool==='arrow')gesture.points=[gesture.start,p];else if(gesture.points.length<2000&&Math.hypot(p.x-gesture.points.at(-1).x,p.y-gesture.points.at(-1).y)>1)gesture.points.push(p);scene();return}const o=gesture.object,dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;preview=gesture.type==='resize'?{id:o.id,w:clamp(o.w+dx,12,100000),h:clamp(o.h+dy,12,100000)}:{id:o.id,x:clamp(o.x+dx,-1000000,1000000),y:clamp(o.y+dy,-1000000,1000000)};scene()});
 function finish(ev,cancel=false){if(!gesture||gesture.pointer!==ev.pointerId)return;const g=gesture,changes=preview;gesture=null;preview=null;ctx.busy(false);try{svg.releasePointerCapture(ev.pointerId)}catch{}if(cancel){scene();inspectorUI();return}if(g.type==='draw'&&g.points.length>1)safe(async()=>{const d=drawing(g.points);await add({...d,kind:state.tool,section:state.section,z:nextZ(layerObjects()),color:state.fill,body:''})});else if(changes)safe(()=>{const {id,...patch}=changes;return ctx.update(g.object,patch)});else {scene();inspectorUI()}}
 svg.addEventListener('pointerup',ev=>finish(ev));svg.addEventListener('pointercancel',ev=>finish(ev,true));
 svg.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.15:1/1.15,world(ev))},{passive:false});
 svg.addEventListener('keydown',ev=>{const id=ev.target.closest?.('[data-object]')?.dataset.object;if(id&&ev.key==='Enter'){choose(id);ev.preventDefault();if(editable(chosen())&&chosen().kind==='note')showNoteEditor(chosen())}else if((ev.key==='Delete'||ev.key==='Backspace')&&editable(chosen())){ev.preventDefault();safe(async()=>{const o=chosen();await ctx.remove(o);drafts.delete(o.id);state.selected=null})}else if(ev.key==='+'||ev.key==='=')zoom(1.25);else if(ev.key==='-')zoom(1/1.25);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();state.x+=ev.key==='ArrowLeft'?-60:ev.key==='ArrowRight'?60:0;state.y+=ev.key==='ArrowUp'?-60:ev.key==='ArrowDown'?60:0;scene()}});
 scene();inspectorUI();if(state.editNote===chosen()?.id&&editable(chosen()))showNoteEditor(chosen(),false);const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(scene):null;observer?.observe(svg);
 return ()=>{disposed=true;observer?.disconnect();if(gesture||state.editNote)ctx.busy(false)};
}

