import {decorateButton} from './icons.js?v=0.6.6';
import {clamp,color,drawing,visibleObjects,mindLayout,bounds,nextZ,objectData} from './visual-model.js?v=0.6.3';
const NS='http://www.w3.org/2000/svg',views=new Map();
function node(tag,attrs={},text){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el}
function control(label,handler,opts={}){const b=document.createElement('button');b.type='button';b.textContent=label;decorateButton(b,label);b.disabled=!!opts.disabled;if(opts.active)b.setAttribute('aria-pressed','true');b.addEventListener('click',handler);return b}
function el(tag,klass='',text=''){const n=document.createElement(tag);if(klass)n.className=klass;if(text)n.textContent=text;return n}
function contrast(fill){let n=parseInt(fill.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;return .299*r+.587*g+.114*b>145?'#202636':'#fff'}
function wrappedText(group,object,fill){const size=object.kind==='text'?20:16,words=String(object.body||'').split('\n'),limit=Math.max(5,Math.floor((object.w-22)/(size*.55))),lines=[];for(const paragraph of words){let line='';for(const word of paragraph.split(/\s+/)){if(line&&line.length+word.length+1>limit){lines.push(line);line=''}if(word.length>limit){for(let i=0;i<word.length;i+=limit){const chunk=word.slice(i,i+limit);if(i+limit<word.length)lines.push(chunk);else line=chunk}}else line+=(line?' ':'')+word}lines.push(line)}const max=Math.max(1,Math.floor((object.h-16)/(size*1.25)));const t=node('text',{x:object.x+11,y:object.y+size+10,'font-size':size,fill,'pointer-events':'none','font-family':'Inter, sans-serif'});lines.slice(0,max).forEach((line,i)=>t.append(node('tspan',{x:object.x+11,dy:i?size*1.25:0},i===max-1&&lines.length>max?line+'…':line)));group.append(t)}
function pathFor(o){return (Array.isArray(o.payload?.points)?o.payload.points:[]).filter(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))).map((p,i)=>(i?'L':'M')+(o.x+clamp(Number(p[0]),0,1)*o.w)+' '+(o.y+clamp(Number(p[1]),0,1)*o.h)).join(' ')}
function edgePoint(a,b){const ax=a.x+a.w/2,ay=a.y+a.h/2,dx=b.x+b.w/2-ax,dy=b.y+b.h/2-ay,t=1/Math.max(Math.abs(dx)/(a.w/2),Math.abs(dy)/(a.h/2),1);return {x:ax+dx*t,y:ay+dy*t}}
export function isVisualLayout(layout){return layout==='Whiteboard'||layout==='Mind Map'}
export function mountVisual(root,board,objects,ctx){
 if(!root)return;
 const mind=board.layout==='Mind Map',key=board.id;
 const state=views.get(key)||{x:0,y:0,scale:1,tool:'select',fill:'#dce5f2',selected:null,section:ctx.sections[0],collapsed:new Set(),source:null};
 views.set(key,state);if(!ctx.sections.includes(state.section))state.section=ctx.sections[0];if(state.section===undefined)return;
 const layerObjects=()=>objects.filter(o=>o.section===state.section);
 const available=()=>visibleObjects(layerObjects(),state.collapsed);
 const chosen=()=>layerObjects().find(o=>o.id===state.selected);
 const editable=o=>ctx.canWrite&&o&&ctx.canEdit(o);
 const tools=el('div','visual-toolbar'), modes=el('div','visual-modes'), controls=el('div','visual-controls'), stage=el('div','visual-stage'), inspector=el('div','visual-inspector');
 root.replaceChildren(tools,stage,inspector);tools.append(modes,controls);
 const svg=node('svg',{'aria-label':mind?'Interactive mind map':'Interactive whiteboard',role:'application',tabindex:'0'});stage.append(svg);
 let gesture=null,preview=null,working=false,disposed=false;
 const safe=async(task)=>{if(working||disposed)return;working=true;ctx.busy(true);try{await task()}catch(e){ctx.error(e.message||'Canvas operation failed')}finally{working=false;ctx.busy(false)}};
 async function add(payload,select=true){const id=crypto.randomUUID();if(select)state.selected=id;await ctx.create({...payload,id});return id}
 const selection=()=>{const o=chosen();if(o&&!available().some(v=>v.id===o.id))state.selected=null;return chosen()};
 const screen=()=>{const r=svg.getBoundingClientRect();return {width:Math.max(r.width,1),height:Math.max(r.height,1),left:r.left,top:r.top}};
 const world=ev=>{const r=screen();return {x:state.x+(ev.clientX-r.left)/state.scale,y:state.y+(ev.clientY-r.top)/state.scale}};
 const centre=()=>{const r=screen();return {x:state.x+r.width/state.scale/2,y:state.y+r.height/state.scale/2}};
 function fit(){const r=screen(),b=bounds(available());state.scale=clamp(Math.min(r.width/(b.w+100),r.height/(b.h+100)),.15,3);state.x=b.x+b.w/2-r.width/state.scale/2;state.y=b.y+b.h/2-r.height/state.scale/2;scene()}
 function zoom(factor,at=centre()){const r=screen(),old=state.scale,s=clamp(old*factor,.15,4);state.x=at.x-(at.x-state.x)*old/s;state.y=at.y-(at.y-state.y)*old/s;state.scale=s;scene();zoomLabel.textContent=Math.round(s*100)+'%'}
 const toolList=[['select','Select / pan'],['note','Note'],['text','Text'],['rectangle','Rectangle'],['ellipse','Ellipse'],['arrow','Arrow'],['stroke','Pen'],['node','Mind node'],['connector','Connect']];
 function setTool(t){state.tool=t;state.source=null;updateModes();scene();inspectorUI()}
 function updateModes(){modes.replaceChildren();for(const [value,label] of toolList){modes.append(control(label,()=>setTool(value),{active:state.tool===value,disabled:value!=='select'&&!ctx.canWrite}))}}
 updateModes();
 const section=el('select','visual-select');section.setAttribute('aria-label','Visual workspace section');for(const name of ctx.sections){const opt=el('option','',name||'Canvas');opt.value=name;section.append(opt)}section.value=state.section;section.onchange=()=>{state.section=section.value;state.selected=null;state.source=null;state.collapsed.clear();fit();inspectorUI()};
 const fill=el('input');fill.type='color';fill.value=state.fill;fill.setAttribute('aria-label','New object colour');fill.oninput=()=>state.fill=fill.value;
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
     const g=node('g',{'data-object':o.id,tabindex:'0',role:'button','aria-label':o.kind+' '+(o.body||'')});const fill=color(o.color),fg=contrast(fill);
     if(o.kind==='connector'){const a=map.get(o.payload?.from),b=map.get(o.payload?.to);if(!a||!b)continue;const p=edgePoint(a,b),q=edgePoint(b,a);g.append(node('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'transparent','stroke-width':14}),node('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:state.selected===o.id?'#8d4057':fill,'stroke-width':3,'marker-end':'url(#ib-arrow)','pointer-events':'none'}))}
     else if(o.kind==='stroke'||o.kind==='arrow'){const d=pathFor(o);if(!d)continue;g.append(node('path',{d,fill:'none',stroke:'transparent','stroke-width':16}),node('path',{d,fill:'none',stroke:fill,'stroke-width':3.5,'stroke-linecap':'round','stroke-linejoin':'round',...(o.kind==='arrow'?{'marker-end':'url(#ib-arrow)'}:{}),'pointer-events':'none'}))}
     else {if(o.kind==='ellipse')g.append(node('ellipse',{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2,fill,stroke:'#8390a0','stroke-width':1}));else if(o.kind!=='text')g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,rx:o.kind==='node'?18:8,fill,stroke:'#8390a0','stroke-width':1}));else g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,fill:'transparent'}));wrappedText(g,o,o.kind==='text'?'currentColor':fg)}
     if(o.id===state.selected&&o.kind!=='connector'){g.append(node('rect',{x:o.x-3/state.scale,y:o.y-3/state.scale,width:o.w+6/state.scale,height:o.h+6/state.scale,fill:'none',stroke:'#a85c79','stroke-width':2/state.scale,'stroke-dasharray':'6 3','pointer-events':'none'}));if(editable(o))g.append(node('rect',{x:o.x+o.w-6/state.scale,y:o.y+o.h-6/state.scale,width:12/state.scale,height:12/state.scale,rx:2,fill:'#a85c79','data-handle':'resize'}))}
     if(state.source===o.id)g.append(node('circle',{cx:o.x+o.w/2,cy:o.y+o.h/2,r:7/state.scale,fill:'#a85c79','pointer-events':'none'}));svg.append(g);
   }
   if(gesture?.type==='draw'&&gesture.points.length>1){const ps=gesture.points;svg.append(node('polyline',{points:ps.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:color(state.fill),'stroke-width':3.5,'stroke-linecap':'round','pointer-events':'none'}))}
 }
 function inspectorUI(){
   inspector.replaceChildren();const o=selection();
   if(!ctx.canWrite){inspector.append(el('p','visual-help','View only. Canvas writing is restricted by board permissions, moderation, freeze or the deadline.'));return}
   if(!o){inspector.append(el('p','visual-help',state.tool==='connector'?'Select two objects in the same section to connect them.':state.tool==='stroke'||state.tool==='arrow'?'Drag on the canvas to draw.':'Select an object to edit it, or choose a tool and click the canvas. Drag blank space to pan.'));return}
   const label=el('span','visual-selection',o.kind+' selected');inspector.append(label);
   if(o.kind==='node')inspector.append(control(state.collapsed.has(o.id)?'Expand branch':'Collapse branch',()=>{if(state.collapsed.has(o.id))state.collapsed.delete(o.id);else state.collapsed.add(o.id);scene();inspectorUI()}));
   if(!editable(o)){inspector.append(el('span','visual-help','This object belongs to another collaborator.'));return}
   if(!['connector','arrow','stroke'].includes(o.kind)){const text=el('textarea','visual-text');text.value=state.textDraft?.id===o.id?state.textDraft.value:o.body||'';text.oninput=()=>{state.textDraft={id:o.id,value:text.value}};text.maxLength=4000;text.setAttribute('aria-label','Selected object text');inspector.append(text,control('Apply text',()=>safe(async()=>{await ctx.update(o,{body:text.value});state.textDraft=null})))}
   const c=el('input');c.type='color';c.value=color(o.color);c.setAttribute('aria-label','Selected object colour');c.onchange=()=>safe(()=>ctx.update(o,{color:c.value}));inspector.append(c);
   if(o.kind!=='connector'){inspector.append(control('Front',()=>safe(()=>ctx.update(o,{z:nextZ(layerObjects())}))),control('Back',()=>safe(()=>ctx.update(o,{z:Math.max(-1000000,Math.min(0,...layerObjects().map(v=>v.z||0))-1)}))),control('Duplicate',()=>safe(async()=>{const {kind,x,y,w,h,section,color,body,payload}=o;await add({kind,x:x+30,y:y+30,w,h,section,color,body,payload,z:nextZ(layerObjects())})})))}
   if(o.kind==='node')inspector.append(control('Add child',()=>safe(async()=>{const child={...objectData('node',{x:o.x+o.w+70,y:o.y},o.section,state.fill,layerObjects()),body:'New idea'};const childId=await add(child);await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:'#8390a0',body:'',payload:{from:o.id,to:childId}},false);state.selected=childId})));
   inspector.append(control('Delete',()=>safe(async()=>{state.selected=null;await ctx.remove(o)})));
 }
 function choose(id){state.selected=id;scene();inspectorUI()}
 function connectTo(o){if(!o||['connector','stroke','arrow'].includes(o.kind))return;if(!state.source){state.source=o.id;scene();inspectorUI();return}const from=state.source;state.source=null;if(from===o.id){scene();return}safe(async()=>{await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:'#8390a0',body:'',payload:{from,to:o.id}})})}
 svg.addEventListener('pointerdown',ev=>{
   if(working||ev.button!==0)return;svg.focus();const target=ev.target.closest?.('[data-object]'),o=target?available().find(v=>v.id===target.dataset.object):null,point=world(ev);if(ctx.canWrite&&state.tool==='connector'){connectTo(o);return}
   if(ctx.canWrite&&['stroke','arrow'].includes(state.tool)){gesture={type:'draw',points:[point],start:point,pointer:ev.pointerId};}
   else if(ctx.canWrite&&['note','text','rectangle','ellipse','node'].includes(state.tool)&&!o){safe(async()=>{await add(objectData(state.tool,point,state.section,state.fill,layerObjects()))});return}
   else if(o){state.selected=o.id;scene();inspectorUI();if(editable(o)&&o.kind!=='connector'){gesture={type:ev.target.getAttribute('data-handle')==='resize'?'resize':'move',object:o,start:point,pointer:ev.pointerId};}else return}
   else {state.selected=null;gesture={type:'pan',cx:ev.clientX,cy:ev.clientY,x:state.x,y:state.y,pointer:ev.pointerId};scene();inspectorUI()}
   ev.preventDefault();ctx.busy(true);try{svg.setPointerCapture(ev.pointerId)}catch{}
 });
 svg.addEventListener('pointermove',ev=>{if(!gesture||gesture.pointer!==ev.pointerId)return;const p=world(ev);if(gesture.type==='pan'){state.x=gesture.x-(ev.clientX-gesture.cx)/state.scale;state.y=gesture.y-(ev.clientY-gesture.cy)/state.scale;scene();return}if(gesture.type==='draw'){if(state.tool==='arrow')gesture.points=[gesture.start,p];else if(gesture.points.length<2000&&Math.hypot(p.x-gesture.points.at(-1).x,p.y-gesture.points.at(-1).y)>1)gesture.points.push(p);scene();return}const o=gesture.object,dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;preview=gesture.type==='resize'?{id:o.id,w:clamp(o.w+dx,12,100000),h:clamp(o.h+dy,12,100000)}:{id:o.id,x:clamp(o.x+dx,-1000000,1000000),y:clamp(o.y+dy,-1000000,1000000)};scene()});
 function finish(ev,cancel=false){if(!gesture||gesture.pointer!==ev.pointerId)return;const g=gesture,changes=preview;gesture=null;preview=null;ctx.busy(false);try{svg.releasePointerCapture(ev.pointerId)}catch{}if(cancel){scene();return}if(g.type==='draw'&&g.points.length>1)safe(async()=>{const d=drawing(g.points);await add({...d,kind:state.tool,section:state.section,z:nextZ(layerObjects()),color:state.fill,body:''})});else if(changes)safe(()=>{const {id,...patch}=changes;return ctx.update(g.object,patch)});else scene()}
 svg.addEventListener('pointerup',ev=>finish(ev));svg.addEventListener('pointercancel',ev=>finish(ev,true));
 svg.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.15:1/1.15,world(ev))},{passive:false});
 svg.addEventListener('keydown',ev=>{const id=ev.target.closest?.('[data-object]')?.dataset.object;if(id&&ev.key==='Enter'){choose(id);ev.preventDefault()}else if((ev.key==='Delete'||ev.key==='Backspace')&&editable(chosen())){ev.preventDefault();safe(()=>ctx.remove(chosen()))}else if(ev.key==='+'||ev.key==='=')zoom(1.25);else if(ev.key==='-')zoom(1/1.25);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();state.x+=ev.key==='ArrowLeft'?-60:ev.key==='ArrowRight'?60:0;state.y+=ev.key==='ArrowUp'?-60:ev.key==='ArrowDown'?60:0;scene()}});
 scene();inspectorUI();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(scene):null;observer?.observe(svg);
 return ()=>{disposed=true;observer?.disconnect();if(gesture)ctx.busy(false)};
}

