import {locked,hidden,groupId,isShape,filteredLayers,snapValue,alignObjects,routePath,stencils,stencilData,recognizeShape,safeImage,canvasSvg,distributeObjects} from './phase9-visual.js?v=1.0.0';
import {decorateButton,icon} from './icons.js?v=0.7.12';
import {clamp,color,drawing,visibleObjects,mindLayout,bounds,nextZ,objectData,noteContent,notePatch,noteToolsPosition,lineStyle,linePatch} from './visual-model.js?v=0.7.12';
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
const isLine=o=>['connector','stroke','arrow'].includes(o?.kind);
function edgePoint(a,b){const ax=a.x+a.w/2,ay=a.y+a.h/2,dx=b.x+b.w/2-ax,dy=b.y+b.h/2-ay,t=1/Math.max(Math.abs(dx)/(a.w/2),Math.abs(dy)/(a.h/2),1);return {x:ax+dx*t,y:ay+dy*t}}
export function isVisualLayout(layout){return layout==='Whiteboard'||layout==='Mind Map'}
export function mountVisual(root,board,objects,ctx){
 if(!root)return;
 const mind=board.layout==='Mind Map',key=board.id;
 const state=views.get(key)||{x:0,y:0,scale:1,tool:'select',fill:'#dce5f2',connectorColor:'#8390a0',selected:null,section:ctx.sections[0],collapsed:new Set(),source:null};
 views.set(key,state);if(!ctx.sections.includes(state.section))state.section=ctx.sections[0];if(state.section===undefined)return;
 const layerObjects=()=>objects.filter(o=>o.section===state.section);
 const available=()=>visibleObjects(filteredLayers(layerObjects()),state.collapsed);
 state.multi??=new Set();state.snap??=false;state.minimap??=false;state.layers??=false;state.recognize??=false;
 const chosen=()=>layerObjects().find(o=>o.id===state.selected);
 const manageable=o=>ctx.canWrite&&o&&ctx.canEdit(o);const editable=o=>manageable(o)&&!locked(o);
 const activeGroup=o=>groupId(o)?available().filter(v=>groupId(v)===groupId(o)&&isShape(v)):[];
 const picked=()=>layerObjects().filter(o=>state.multi.has(o.id)&&editable(o)&&isShape(o));
 const tools=el('div','visual-toolbar'), modes=el('div','visual-modes'), controls=el('div','visual-controls'), stage=el('div','visual-stage'), inspector=el('div','visual-inspector');
 root.replaceChildren(tools,inspector,stage);tools.append(modes,controls);
 const svg=node('svg',{'aria-label':mind?'Interactive mind map':'Interactive whiteboard',role:'application',tabindex:'0'});const noteRail=el('div','visual-note-rail'),noteEditor=el('div','visual-note-inline');noteRail.hidden=noteEditor.hidden=true;const miniWrap=el('div','p9-minimap');const mini=node('svg',{'aria-label':'Canvas minimap',role:'img'});miniWrap.append(mini);miniWrap.toggleAttribute('hidden',!state.minimap);const layerPanel=el('div','p9-layer-panel');layerPanel.hidden=!state.layers;stage.append(svg,noteEditor,noteRail);stage.append(miniWrap);root.insertBefore(layerPanel,stage);
 let gesture=null,preview=null,working=false,disposed=false,lastNoteClick=null;
 const safe=async(task)=>{if(working||disposed)return;working=true;ctx.busy(true);try{await task()}catch(e){ctx.error(e.message||'Canvas operation failed')}finally{working=false;ctx.busy(false)}};
 async function add(payload,select=true){const id=crypto.randomUUID();if(select){state.selected=id;state.editNote=payload.kind==='note'?id:null}await ctx.create({...payload,id});return id}
 let laser=null,remotePointers=[],laserTimer=null,lastLaserSent=0,pointerBusy=false,pointerPolling=false;const drafts=state.drafts||(state.drafts=new Map());
 const selection=()=>{const o=chosen();if(o&&!available().some(v=>v.id===o.id))state.selected=null;return chosen()};
 const screen=()=>{const r=svg.getBoundingClientRect();return {width:Math.max(r.width,1),height:Math.max(r.height,1),left:r.left,top:r.top}};
 const world=ev=>{const r=screen();return {x:state.x+(ev.clientX-r.left)/state.scale,y:state.y+(ev.clientY-r.top)/state.scale}};
 const connectorPoints=o=>{const a=available().find(v=>v.id===o.payload?.from),b=available().find(v=>v.id===o.payload?.to);return a&&b?[edgePoint(a,b),edgePoint(b,a)]:null};
 const centre=()=>{const r=screen();return {x:state.x+r.width/state.scale/2,y:state.y+r.height/state.scale/2}};
 function fit(){const r=screen(),b=bounds(available());state.scale=clamp(Math.min(r.width/(b.w+100),r.height/(b.h+100)),.15,3);state.x=b.x+b.w/2-r.width/state.scale/2;state.y=b.y+b.h/2-r.height/state.scale/2;scene()}
 function zoom(factor,at=centre()){const r=screen(),old=state.scale,s=clamp(old*factor,.15,4);state.x=at.x-(at.x-state.x)*old/s;state.y=at.y-(at.y-state.y)*old/s;state.scale=s;scene();zoomLabel.textContent=Math.round(s*100)+'%'}
 const toolList=[['select','Select / pan'],['note','Note'],['text','Text'],['rectangle','Rectangle'],['ellipse','Ellipse'],['arrow','Arrow'],['stroke','Pen'],['node','Mind node'],['connector','Connect'],['laser','Laser pointer']];
 function setTool(t){laser=null;state.editNote=null;state.linePanel=null;state.tool=t;state.source=null;state.multiMode=false;state.multi.clear();updateModes();syncFill();scene();inspectorUI()}
 function updateModes(){modes.replaceChildren();for(const [value,label] of toolList){modes.append(control(label,()=>setTool(value),{active:state.tool===value,disabled:value!=='select'&&!ctx.canWrite}))}}
 updateModes();
 const section=el('select','visual-select');section.setAttribute('aria-label','Visual workspace section');for(const name of ctx.sections){const opt=el('option','',name||'Canvas');opt.value=name;section.append(opt)}section.value=state.section;section.onchange=()=>{state.section=section.value;state.selected=null;state.editNote=null;state.source=null;state.collapsed.clear();state.multi.clear();fit();inspectorUI()};
 const fill=el('input');fill.type='color';function syncFill(){fill.value=state.tool==='connector'?state.connectorColor||'#8390a0':state.fill;const label=state.tool==='connector'?'New connector colour':'New object colour';fill.setAttribute('aria-label',label);fill.title=label}syncFill();fill.oninput=()=>{if(state.tool==='connector')state.connectorColor=fill.value;else state.fill=fill.value};
 const zoomLabel=el('span','visual-zoom',Math.round(state.scale*100)+'%');
 controls.append(section,fill,control('−',()=>zoom(1/1.25)),zoomLabel,control('+',()=>zoom(1.25)),control('Fit',()=>{fit();zoomLabel.textContent=Math.round(state.scale*100)+'%'}),control('Undo',()=>safe(()=>ctx.undo()),{disabled:!ctx.canUndo||!ctx.canWrite}),control('Redo',()=>safe(()=>ctx.redo()),{disabled:!ctx.canRedo||!ctx.canWrite}));
 if(mind)controls.append(control('Arrange',()=>safe(async()=>{const positions=mindLayout(layerObjects());for(const pos of positions){const o=layerObjects().find(v=>v.id===pos.id);if(editable(o))await ctx.update(o,{x:pos.x,y:pos.y})}}),{disabled:!ctx.canWrite}));
 controls.append(control('Add at centre',()=>safe(async()=>{const pos=centre(),kind=['note','text','rectangle','ellipse','node',...Object.keys(stencils)].includes(state.tool)?state.tool:mind?'node':'note';const o=stencilData(kind,{x:pos.x-90,y:pos.y-50},state.section,state.fill,layerObjects());await add(o);}),{disabled:!ctx.canWrite}));
 const advanced=el('details','p9-visual-menu');advanced.open=!!state.advanced;advanced.ontoggle=()=>state.advanced=advanced.open;const summary=el('summary','','Canvas tools');summary.onclick=()=>state.advanced=!advanced.open;advanced.append(summary);const panel=el('div','p9-visual-options');advanced.append(panel);controls.append(advanced);
 const refreshTools=()=>{panel.replaceChildren();const toggle=(label,on,fn)=>panel.append(control(label,()=>{fn();refreshTools();scene();inspectorUI()},{active:on}));toggle('Snap to grid',state.snap,()=>state.snap=!state.snap);toggle('Minimap',state.minimap,()=>{state.minimap=!state.minimap;miniWrap.toggleAttribute('hidden',!state.minimap)});toggle('Layers',state.layers,()=>{state.layers=!state.layers;layerPanel.hidden=!state.layers});toggle('Multi-select',state.multiMode,()=>{state.multiMode=!state.multiMode;state.tool='select';state.selected=null;state.editNote=null;state.multi.clear();updateModes()});toggle('Recognise shapes',state.recognize,()=>state.recognize=!state.recognize);
 const stencil=el('select');stencil.setAttribute('aria-label','Diagram stencil');const base=el('option','','Add diagram shape');base.value='';stencil.append(base);for(const [k,v] of Object.entries(stencils)){const opt=el('option','',k==='image'?'Image URL':k==='frame'?'Frame':k==='table'?'Table':v[0]);opt.value=k;stencil.append(opt)}stencil.disabled=!ctx.canWrite;stencil.onchange=()=>{if(stencil.value){setTool(stencil.value);const p=centre();safe(()=>add(stencilData(stencil.value,{x:p.x-90,y:p.y-50},state.section,state.fill,layerObjects())))}};panel.append(stencil);
 const selection=picked();if(selection.length){panel.append(el('span','muted',selection.length+' selected'));if(selection.length>2){panel.append(control('Distribute horizontally',()=>safe(()=>ctx.batch(distributeObjects(selection,'x')))),control('Distribute vertically',()=>safe(()=>ctx.batch(distributeObjects(selection,'y')))))}if(selection.length>1){const group=()=>{const g=crypto.randomUUID();return ctx.batch(selection.map(object=>({object,patch:{payload:{...object.payload,group:g}}})))};
 panel.append(control('Group',()=>safe(group)),control('Ungroup',()=>safe(()=>ctx.batch(selection.map(object=>{const payload={...object.payload};delete payload.group;return {object,patch:{payload}}})))));
 const align=el('select');align.setAttribute('aria-label','Align selected objects');for(const [v,l] of [['','Align objects'],['left','Left'],['center','Horizontal centre'],['right','Right'],['top','Top'],['middle','Vertical centre'],['bottom','Bottom']]){const opt=el('option','',l);opt.value=v;align.append(opt)}align.onchange=()=>align.value&&safe(()=>ctx.batch(alignObjects(selection,align.value)));panel.append(align)}
 }
 panel.append(control('Export SVG',()=>exportCanvas('svg')),control('Export PNG',()=>safe(()=>exportCanvas('png'))),control('Print / PDF',()=>exportCanvas('print')))};
 function exportCanvas(format){const {source,width,height}=canvasSvg(svg,available());if(format==='svg'){downloadFile('ideaboard-canvas.svg',new Blob([source],{type:'image/svg+xml'}));return}if(format==='print'){const win=window.open('','_blank');if(!win)throw Error('Allow popups to print the canvas');const doc=win.document;doc.title='ideasBoard canvas';const img=doc.createElement('img');img.style.maxWidth='100%';img.src=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));doc.body.append(img);img.onload=()=>{win.print();URL.revokeObjectURL(img.src)};return}return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));img.onload=()=>{try{const scale=Math.min(1,4096/Math.max(width,height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));const c=canvas.getContext('2d');c.fillStyle='#ffffff';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(blob){downloadFile('ideaboard-canvas.png',blob);resolve()}else reject(Error('PNG export failed'))})}catch(err){reject(err)}finally{URL.revokeObjectURL(url)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Canvas export failed'))};img.src=url})}
 function downloadFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 function updateLayers(){if(!state.layers)return;layerPanel.replaceChildren();layerPanel.append(el('strong','','Layers'));for(const o of [...layerObjects()].sort((a,b)=>b.z-a.z)){const row=el('div','p9-layer-row'),label=(o.kind==='note'?noteContent(o).title:o.body||o.kind).slice(0,40);row.append(control(label||o.kind,()=>{if(!hidden(o)){choose(o.id);if(o.payload?.variant==='frame'){const r=screen();state.scale=clamp(Math.min(r.width/(o.w+30),r.height/(o.h+30)),.15,4);state.x=o.x+o.w/2-r.width/state.scale/2;state.y=o.y+o.h/2-r.height/state.scale/2;scene()}}},{disabled:hidden(o)}));if(manageable(o)){row.append(control(hidden(o)?'Show':'Hide',()=>safe(()=>ctx.update(o,{payload:{...o.payload,hidden:!hidden(o)}}))),control(locked(o)?'Unlock':'Lock',()=>safe(()=>ctx.update(o,{payload:{...o.payload,locked:!locked(o)}}))),control('Version history',()=>ctx.history(o)))}layerPanel.append(row)}}
 function updateMini(){if(!state.minimap)return;const b=bounds(available()),r=screen(),pad=20;mini.replaceChildren();mini.setAttribute('viewBox',[b.x-pad,b.y-pad,b.w+pad*2,b.h+pad*2].join(' '));for(const o of available().filter(isShape))mini.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,fill:color(o.color),stroke:'#64748b','stroke-width':Math.max(1,b.w/300)}));mini.append(node('rect',{x:state.x,y:state.y,width:r.width/state.scale,height:r.height/state.scale,fill:'none',stroke:'#e87924','stroke-width':Math.max(3,b.w/100)}));mini.onclick=ev=>{const rect=mini.getBoundingClientRect(),view=mini.viewBox.baseVal,scale=Math.min(rect.width/view.width,rect.height/view.height);state.x=view.x+(ev.clientX-rect.left-(rect.width-view.width*scale)/2)/scale-r.width/state.scale/2;state.y=view.y+(ev.clientY-rect.top-(rect.height-view.height*scale)/2)/scale-r.height/state.scale/2;scene()}}
 refreshTools();updateLayers();
 function paintPointers(){svg.querySelectorAll('.p12-laser').forEach(x=>x.remove());for(const p of [...remotePointers.filter(p=>p.section===state.section),...(laser?[laser]:[])]){const g=node('g',{class:'p12-laser','pointer-events':'none'});g.append(node('circle',{cx:p.x,cy:p.y,r:10/state.scale,fill:'#ef4444',opacity:.26}),node('circle',{cx:p.x,cy:p.y,r:4/state.scale,fill:'#ef4444',stroke:'#fff','stroke-width':1.5/state.scale}));svg.append(g)}}
 function scene(){
   if(disposed)return;const focused=svg.contains(document.activeElement)?document.activeElement?.closest?.('[data-object]')?.dataset.object:null;let focusTarget=null;const r=screen(),vw=r.width/state.scale,vh=r.height/state.scale;svg.setAttribute('viewBox',[state.x,state.y,vw,vh].join(' '));svg.replaceChildren();
   const defs=node('defs'),pattern=node('pattern',{id:'ib-grid',width:32,height:32,patternUnits:'userSpaceOnUse'});pattern.append(node('circle',{cx:1,cy:1,r:1.1,fill:'currentColor',opacity:.15}));defs.append(pattern);for(const [name,path] of [['triangle','M0 0 L10 5 L0 10 z'],['open','M0 0 L10 5 L0 10'],['diamond','M0 5 L5 0 L10 5 L5 10 Z']]){
     const marker=node('marker',{id:'ib-arrow-'+name,viewBox:'-1 -1 12 12',refX:10,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});marker.append(node('path',{d:path,fill:name==='open'?'none':'context-stroke',stroke:name==='open'?'context-stroke':'none','stroke-width':1.3,'stroke-linecap':'round','stroke-linejoin':'round'}));defs.append(marker)
   }svg.append(defs,node('rect',{x:state.x,y:state.y,width:vw,height:vh,fill:'url(#ib-grid)','pointer-events':'none'}));
   const shown=available().map(o=>preview&&preview.id===o.id?{...o,...preview}:preview&&gesture?.group?.some(v=>v.id===o.id)?{...o,x:o.x+preview.x-gesture.object.x,y:o.y+preview.y-gesture.object.y}:o),map=new Map(shown.map(o=>[o.id,o]));
   const ordered=[...shown].sort((a,b)=>Number(a.kind!=='connector')-Number(b.kind!=='connector')||(a.z||0)-(b.z||0));
   for(const o of ordered){
     const g=node('g',{'data-object':o.id,tabindex:'0',role:'button','aria-label':o.kind+(o.kind==='note'?' '+(noteContent(o).title||'Untitled note'):o.body?' '+o.body:'')});const fill=color(o.color),fg=contrast(fill),line=lineStyle(o),lineAttrs={'stroke-width':line.thickness,'stroke-linecap':'round','stroke-linejoin':'round',...(line.style==='dashed'?{'stroke-dasharray':line.thickness*4+' '+line.thickness*2.5}:line.style==='dotted'?{'stroke-dasharray':'.1 '+line.thickness*2.5}:{}),...(['start','both'].includes(line.arrowheads)?{'marker-start':'url(#ib-arrow-'+line.arrowShape+')'}:{}),...(['end','both'].includes(line.arrowheads)?{'marker-end':'url(#ib-arrow-'+line.arrowShape+')'}:{})};
     if(o.kind==='connector'){const a=map.get(o.payload?.from),b=map.get(o.payload?.to);if(!a||!b)continue;const p=edgePoint(a,b),q=edgePoint(b,a),route=o.payload?.routing;const curved=['elbow','curve'].includes(route),tag=curved?'path':'line',geometry=curved?{d:routePath(p,q,route),fill:'none'}:{x1:p.x,y1:p.y,x2:q.x,y2:q.y};g.append(node(tag,{...geometry,stroke:'transparent','stroke-width':Math.max(18,line.thickness+10)}));if(state.selected===o.id)g.append(node('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'#a85c79','stroke-width':line.thickness+6,opacity:.45,'stroke-dasharray':'5 3','pointer-events':'none'}));g.append(node(tag,{class:'visual-connector-line',...geometry,stroke:fill,...lineAttrs,'pointer-events':'none'}))}
     else if(o.kind==='stroke'||o.kind==='arrow'){const d=pathFor(o);if(!d)continue;g.append(node('path',{d,fill:'none',stroke:'transparent','stroke-width':Math.max(16,line.thickness+10)}),node('path',{d,fill:'none',stroke:fill,...lineAttrs,'pointer-events':'none'}))}
     else {if(o.kind==='ellipse')g.append(node('ellipse',{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2,fill,stroke:'#8390a0','stroke-width':1}));else if(o.payload?.variant==='diamond')g.append(node('polygon',{points:[(o.x+o.w/2)+','+o.y,(o.x+o.w)+','+(o.y+o.h/2),(o.x+o.w/2)+','+(o.y+o.h),o.x+','+(o.y+o.h/2)].join(' '),fill,stroke:'#8390a0'}));else if(o.kind!=='text')g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,rx:o.payload?.variant==='terminator'?o.h/2:o.kind==='node'?18:8,fill:o.payload?.variant==='frame'?'none':fill,stroke:'#8390a0','stroke-width':1,...(o.payload?.variant==='frame'?{'stroke-dasharray':'8 4'}:{})}));else g.append(node('rect',{x:o.x,y:o.y,width:o.w,height:o.h,fill:'transparent'}));if(o.payload?.variant==='table'){const rows=String(o.body).split('\n').slice(0,12).map(r=>r.split('|').slice(0,8)),cols=Math.max(1,...rows.map(r=>r.length)),rh=o.h/Math.max(rows.length,1),cw=o.w/cols;for(const [i,row] of rows.entries())for(let j=0;j<cols;j++){g.append(node('rect',{x:o.x+j*cw,y:o.y+i*rh,width:cw,height:rh,fill:i===0?'#e1eaf5':fill,stroke:'#8390a0'}));g.append(node('text',{x:o.x+j*cw+5,y:o.y+i*rh+Math.min(rh-2,17),'font-size':12,fill:i===0?'#202636':fg,'font-weight':i===0?'bold':'normal','pointer-events':'none'},String(row[j]||'').trim().slice(0,Math.max(4,Math.floor(cw/7)))))}}
 else if(o.payload?.variant==='image'&&safeImage(o.body)){g.append(node('image',{x:o.x,y:o.y,width:o.w,height:o.h,href:safeImage(o.body),preserveAspectRatio:'xMidYMid meet','pointer-events':'none',referrerpolicy:'no-referrer'}))}
 else wrappedText(g,o,o.kind==='text'?(o.payload?.textColor===true||o.color!=='#dce5f2'?fill:'currentColor'):fg)}
     if((o.id===state.selected||state.multi.has(o.id))&&o.kind!=='connector'){g.append(node('rect',{class:'p9-selection',x:o.x-3/state.scale,y:o.y-3/state.scale,width:o.w+6/state.scale,height:o.h+6/state.scale,fill:'none',stroke:'#a85c79','stroke-width':2/state.scale,'stroke-dasharray':'6 3','pointer-events':'none'}));if(editable(o)&&!state.multiMode)g.append(node('rect',{x:o.x+o.w-6/state.scale,y:o.y+o.h-6/state.scale,width:12/state.scale,height:12/state.scale,rx:2,fill:'#a85c79','data-handle':'resize'}))}
     if(state.source===o.id)g.append(node('circle',{cx:o.x+o.w/2,cy:o.y+o.h/2,r:7/state.scale,fill:'#a85c79','pointer-events':'none'}));svg.append(g);if(o.id===focused)focusTarget=g;
   }
   if(gesture?.type==='draw'&&gesture.points.length>1){const ps=gesture.points;svg.append(node('polyline',{points:ps.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:color(state.fill),'stroke-width':3.5,'stroke-linecap':'round','pointer-events':'none'}))}
   positionNoteUI();updateMini();
   if(focused)(focusTarget||svg).focus({preventScroll:true});
 }
 function noteButton(label,glyph,handler){
   const b=el('button','visual-note-action');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon(glyph);b.onclick=handler;return b;
 }
 function positionNoteUI(){
   const o=chosen();if(!o||!editable(o)){noteRail.hidden=noteEditor.hidden=true;return}
   const r=screen(),p=preview?.id===o.id?{...o,...preview}:o;
   let rect={x:(p.x-state.x)*state.scale,y:(p.y-state.y)*state.scale,width:p.w*state.scale,height:p.h*state.scale};
   if(o.kind==='connector'){const points=connectorPoints(o);if(!points){noteRail.hidden=noteEditor.hidden=true;return}const [a,b]=points;const x=(a.x+b.x)/2,y=(a.y+b.y)/2;rect={x:clamp((x-state.x)*state.scale,0,r.width-1),y:clamp((y-state.y)*state.scale,0,r.height-1),width:1,height:1};}
   const visible=rect.x+rect.width>0&&rect.y+rect.height>0&&rect.x<r.width&&rect.y<r.height;
   noteRail.hidden=!visible;if(!visible){noteEditor.hidden=true;return}
   if(state.editNote===o.id&&!isLine(o)){
     noteEditor.hidden=false;
     const width=Math.min(r.width,Math.max(118,rect.width)),height=Math.min(r.height,Math.max(86,rect.height));
     Object.assign(noteEditor.style,{left:clamp(rect.x,0,Math.max(0,r.width-width))+'px',top:clamp(rect.y,0,Math.max(0,r.height-height))+'px',width:width+'px',height:height+'px'});noteEditor.style.setProperty('--note-title-size',Math.max(14,Math.min(42,18*state.scale))+'px');noteEditor.style.setProperty('--note-body-size',Math.max(12,Math.min(34,14*state.scale))+'px');
   }else noteEditor.hidden=true;
   const anchor=state.editNote===o.id&&!isLine(o)?{x:noteEditor.offsetLeft,y:noteEditor.offsetTop,width:noteEditor.offsetWidth,height:noteEditor.offsetHeight}:rect;const bar=noteToolsPosition(anchor,{width:noteRail.offsetWidth,height:noteRail.offsetHeight},r);
   Object.assign(noteRail.style,{left:bar.x+'px',top:bar.y+'px'});
 }
 function showNoteEditor(o,focus=true){
   if(!editable(o)||isLine(o))return;
   state.editNote=o.id;state.selected=o.id;
   // Keep very small or partially off-canvas notes comfortably editable.
   const r=screen(),w=o.w*state.scale,h=o.h*state.scale,x=(o.x-state.x)*state.scale,y=(o.y-state.y)*state.scale;
   if(w<120||h<86||x<0||y<0||x+w>r.width||y+h>r.height){
     const target=Math.min(4,Math.max(state.scale,120/o.w,86/o.h),Math.max(.15,Math.min((r.width-48)/o.w,(r.height-20)/o.h)));
     state.scale=clamp(target,.15,4);state.x=o.x+o.w/2-r.width/state.scale/2;state.y=o.y+o.h/2-r.height/state.scale/2;zoomLabel.textContent=Math.round(state.scale*100)+'%';
   }
   scene();inspectorUI();if(focus)noteEditor.querySelector('input,textarea')?.focus({preventScroll:true});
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
 function objectUI(o){
   noteRail.replaceChildren();noteEditor.replaceChildren();const editing=state.editNote===o.id&&!isLine(o),label=o.kind==='node'?'mind node':o.kind;
   if(isLine(o)){
     const optionsOpen=state.linePanel===o.id;
     const toggle=noteButton(o.kind==='connector'?'Connector style':'Line style','settings',()=>{state.linePanel=optionsOpen?null:o.id;objectUI(o)});toggle.setAttribute('aria-expanded',String(optionsOpen));noteRail.append(toggle);
     const c=el('input','visual-note-colour');c.type='color';c.value=color(o.color);c.setAttribute('aria-label',o.kind==='connector'?'Connector colour':'Selected object colour');c.title='Line colour';c.onchange=()=>safe(()=>ctx.update(o,{color:c.value}));noteRail.append(c);
     if(optionsOpen){
       const panel=el('div','visual-line-options'),prefs=lineStyle(o);
       const select=(name,key,values)=>{const l=el('label','visual-line-option',name),s=el('select');s.setAttribute('aria-label',name);for(const [value,text] of values){const option=el('option','',text);option.value=String(value);s.append(option)}s.value=String(prefs[key]);s.onchange=()=>safe(()=>ctx.update(o,linePatch(o,{[key]:key==='thickness'?Number(s.value):s.value})));l.append(s);panel.append(l)};
       select('Line thickness','thickness',[1,2,3,3.5,4,5,6,8,10,12].map(n=>[n,n+' px']));
       select('Line style','style',[['solid','Solid'],['dashed','Dashed'],['dotted','Dotted']]);
       select('Arrowheads','arrowheads',[['none','None'],['start','Start'],['end','End'],['both','Both ends']]);
       select('Arrowhead shape','arrowShape',[['triangle','Filled triangle'],['open','Open arrow'],['diamond','Diamond']]);
       if(o.kind==='connector'){const l=el('label','visual-line-option','Connector routing'),rs=el('select');rs.setAttribute('aria-label','Connector routing');for(const [v,t] of [['straight','Straight'],['elbow','Elbow'],['curve','Curved']]){const op=el('option','',t);op.value=v;rs.append(op)}rs.value=o.payload?.routing||'straight';rs.onchange=()=>safe(()=>ctx.update(o,{payload:{...o.payload,routing:rs.value}}));l.append(rs);panel.append(l)}noteRail.append(panel);
     }
   }else{
     const draft=drafts.get(o.id)||{body:o.body||''},body=el('textarea','visual-note-body-input'),bg=draft.color||color(o.color);
     noteEditor.style.backgroundColor=o.kind==='text'?'var(--surface)':bg;noteEditor.style.color=o.kind==='text'?(o.payload?.textColor||o.color!=='#dce5f2'?bg:'var(--ink)'):contrast(bg);
     body.value=draft.body;body.maxLength=4000;body.placeholder='Enter text…';body.setAttribute('aria-label','Selected object text');noteEditor.append(body);
     const persist=()=>drafts.set(o.id,{...draft,body:body.value});body.oninput=persist;
     const save=()=>safe(async()=>{state.editNote=null;const patch={body:body.value,...(draft.color?{color:draft.color,...(o.kind==='text'?{payload:{...o.payload,textColor:true}}:{})}:{})};try{await ctx.update(o,patch);drafts.delete(o.id)}catch(err){state.editNote=o.id;throw err}});
     const cancel=()=>{ctx.busy(false);drafts.delete(o.id);state.editNote=null;scene();inspectorUI()};
     noteEditor.onfocusin=()=>ctx.busy(true);noteEditor.onfocusout=ev=>{if(!noteEditor.contains(ev.relatedTarget))ctx.busy(false)};noteEditor.onkeydown=ev=>{if(ev.key==='Escape'){ev.preventDefault();cancel()}else if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){ev.preventDefault();save()}};
     if(editing)noteRail.append(noteButton('Apply text','check',save),noteButton('Cancel edit','close',cancel));else noteRail.append(noteButton('Edit '+label,'edit',()=>showNoteEditor(o)));
     const c=el('input','visual-note-colour');c.type='color';c.value=bg;c.setAttribute('aria-label','Selected object colour');c.title='Object colour';c.onchange=()=>{if(editing){draft.color=c.value;persist();noteEditor.style.backgroundColor=o.kind==='text'?'var(--surface)':c.value;noteEditor.style.color=o.kind==='text'?c.value:contrast(c.value)}else safe(()=>ctx.update(o,{color:c.value,...(o.kind==='text'?{payload:{...o.payload,textColor:true}}:{})}))};noteRail.append(c);
     if(o.kind==='node'&&!editing){
       noteRail.append(noteButton('Add child','plus',()=>safe(async()=>{const child={...objectData('node',{x:o.x+o.w+70,y:o.y},o.section,state.fill,layerObjects()),body:'New idea'};const childId=await add(child);await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:state.connectorColor||'#8390a0',body:'',payload:{from:o.id,to:childId}},false);state.selected=childId})),noteButton(state.collapsed.has(o.id)?'Expand branch':'Collapse branch','mind',()=>{if(state.collapsed.has(o.id))state.collapsed.delete(o.id);else state.collapsed.add(o.id);scene();inspectorUI()}))
     }
   }
   const remove=noteButton(o.kind==='connector'?'Delete connector':'Delete '+label,'trash',()=>safe(async()=>{state.editNote=null;state.linePanel=null;await ctx.remove(o);drafts.delete(o.id);state.selected=null}));remove.classList.add('visual-note-delete');noteRail.append(remove);
   if(o.kind!=='connector'&&!editing){
     const menu=el('div','visual-note-more');menu.hidden=true;const more=noteButton('More object actions','more',()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));positionNoteUI()});more.setAttribute('aria-expanded','false');
     menu.append(control('Front',()=>safe(()=>ctx.update(o,{z:nextZ(layerObjects())}))),control('Back',()=>safe(()=>ctx.update(o,{z:Math.max(-1000000,Math.min(0,...layerObjects().map(v=>v.z||0))-1)}))),control('Duplicate',()=>safe(async()=>{const {kind,x,y,w,h,section,color,body,payload}=o;await add({kind,x:x+30,y:y+30,w,h,section,color,body,payload,z:nextZ(layerObjects())})})));noteRail.append(more,menu)
   }
   positionNoteUI();
 }
 function inspectorUI(){
   updateLayers();refreshTools();inspector.replaceChildren();const o=selection();inspector.hidden=!!(o&&editable(o));noteRail.hidden=noteEditor.hidden=true;
   if(!ctx.canWrite){inspector.append(el('p','visual-help','View only. Canvas writing is restricted by board permissions, moderation, freeze or the deadline.'));return}
   if(!o){inspector.append(el('p','visual-help',state.tool==='connector'?'Select two objects in the same section to connect them.':state.tool==='stroke'||state.tool==='arrow'?'Drag on the canvas to draw.':'Select an object to edit it, or choose a tool and click the canvas. Drag blank space to pan.'));return}
   if(!editable(o)){inspector.append(el('span','visual-help',locked(o)?'Object locked':'This object belongs to another collaborator.'));if(manageable(o)&&locked(o))inspector.append(control('Unlock object',()=>safe(()=>ctx.update(o,{payload:{...o.payload,locked:false}}))));return}
   if(o.kind==='note')noteUI(o);else objectUI(o);
 }
 function choose(id){state.editNote=null;state.linePanel=null;state.selected=id;scene();inspectorUI()}
 function connectTo(o){if(!o||['connector','stroke','arrow'].includes(o.kind))return;if(!state.source){state.source=o.id;scene();inspectorUI();return}const from=state.source;state.source=null;if(from===o.id){scene();return}safe(async()=>{await add({kind:'connector',section:o.section,x:o.x,y:o.y,w:1,h:1,z:0,color:state.connectorColor||'#8390a0',body:'',payload:{from,to:o.id}})})}
 const touches=new Map();let pinch=null,pinchSession=false;
 function touchPair(){const [p,q]=[...touches.values()];return p&&q?{x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.max(1,Math.hypot(p.x-q.x,p.y-q.y))}:null}
 svg.addEventListener('ib-follow-viewport',ev=>{const v=ev.detail,r=screen();if(!v||gesture||state.editNote||![v.x,v.y,v.width,v.height].every(Number.isFinite)||v.width<=0||v.height<=0)return;state.scale=clamp(Math.min(r.width/v.width,r.height/v.height),.15,4);state.x=clamp(v.x+v.width/2-r.width/(2*state.scale),-1000000,1000000);state.y=clamp(v.y+v.height/2-r.height/(2*state.scale),-1000000,1000000);zoomLabel.textContent=Math.round(state.scale*100)+'%';scene()});
 svg.addEventListener('pointerdown',ev=>{
   if(ev.pointerType==='touch'&&state.tool!=='laser'){touches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});const pair=touchPair();if(pair&&state.tool==='select'){pinchSession=true;gesture=null;preview=null;ctx.busy(true);const r=screen();pinch={...pair,scale:state.scale,wx:state.x+(pair.x-r.left)/state.scale,wy:state.y+(pair.y-r.top)/state.scale};try{svg.setPointerCapture(ev.pointerId)}catch{}ev.preventDefault();return}}
   if(working||ev.button!==0)return;if(state.tool==='laser'){ev.preventDefault();laser={...world(ev),section:state.section};paintPointers();sendLaser();return}svg.focus();const target=ev.target.closest?.('[data-object]'),o=target?available().find(v=>v.id===target.dataset.object):null,point=world(ev);if(ctx.canWrite&&state.tool==='connector'&&o?.kind!=='connector'){connectTo(o);return}
   if(ctx.canWrite&&['stroke','arrow'].includes(state.tool)){gesture={type:'draw',points:[point],start:point,pointer:ev.pointerId};}
   else if(ctx.canWrite&&['note','text','rectangle','ellipse','node',...Object.keys(stencils)].includes(state.tool)&&(!o||o.payload?.variant==='frame')){safe(async()=>{await add(stencilData(state.tool,{x:snapValue(point.x,state.snap),y:snapValue(point.y,state.snap)},state.section,state.fill,layerObjects()))});return}
   else if(o&&state.multiMode){if(editable(o)&&isShape(o)){if(state.multi.has(o.id))state.multi.delete(o.id);else state.multi.add(o.id);state.selected=null;scene();inspectorUI()}return}
   else if(o){const editClick=o.kind==='note'&&editable(o)&&lastNoteClick?.id===o.id&&Date.now()-lastNoteClick.at<400&&Math.hypot(ev.clientX-lastNoteClick.x,ev.clientY-lastNoteClick.y)<12;lastNoteClick=o.kind==='note'?{id:o.id,at:Date.now(),x:ev.clientX,y:ev.clientY}:null;if(state.selected!==o.id){state.editNote=null;state.linePanel=null;}state.selected=o.id;scene();if(editClick){lastNoteClick=null;ev.preventDefault();showNoteEditor(o);return}if(editable(o)&&o.kind!=='connector'){gesture={type:ev.target.getAttribute('data-handle')==='resize'?'resize':'move',object:o,start:point,pointer:ev.pointerId,group:ev.target.getAttribute('data-handle')==='resize'?[]:activeGroup(o).filter(v=>v.id!==o.id&&editable(v))};}else {inspectorUI();return}}
   else {state.selected=null;state.editNote=null;state.linePanel=null;gesture={type:'pan',cx:ev.clientX,cy:ev.clientY,x:state.x,y:state.y,pointer:ev.pointerId};scene()}
   ev.preventDefault();ctx.busy(true);try{svg.setPointerCapture(ev.pointerId)}catch{}
 });
 svg.addEventListener('pointermove',ev=>{if(state.tool==='laser'){laser={...world(ev),section:state.section};paintPointers();sendLaser();clearTimeout(laserTimer);laserTimer=setTimeout(()=>{laser=null;paintPointers()},1800);return}if(touches.has(ev.pointerId)){touches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(pinchSession){const pair=touchPair();if(pinch&&pair){const r=screen();state.scale=clamp(pinch.scale*pair.d/pinch.d,.15,4);state.x=pinch.wx-(pair.x-r.left)/state.scale;state.y=pinch.wy-(pair.y-r.top)/state.scale;zoomLabel.textContent=Math.round(state.scale*100)+'%';scene()}return}}if(!gesture||gesture.pointer!==ev.pointerId)return;const p=world(ev);if(gesture.type==='pan'){state.x=gesture.x-(ev.clientX-gesture.cx)/state.scale;state.y=gesture.y-(ev.clientY-gesture.cy)/state.scale;scene();return}if(gesture.type==='draw'){if(state.tool==='arrow')gesture.points=[gesture.start,p];else if(gesture.points.length<2000&&Math.hypot(p.x-gesture.points.at(-1).x,p.y-gesture.points.at(-1).y)>1)gesture.points.push(p);scene();return}const o=gesture.object,dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;preview=gesture.type==='resize'?{id:o.id,w:clamp(o.w+dx,12,100000),h:clamp(o.h+dy,12,100000)}:{id:o.id,x:clamp(snapValue(o.x+dx,state.snap),-1000000,1000000),y:clamp(snapValue(o.y+dy,state.snap),-1000000,1000000)};scene()});
 function finish(ev,cancel=false){touches.delete(ev.pointerId);if(pinchSession){if(touches.size<2)pinch=null;if(!touches.size){pinchSession=false;ctx.busy(false);inspectorUI()}return}if(!gesture||gesture.pointer!==ev.pointerId)return;const g=gesture,changes=preview;gesture=null;preview=null;ctx.busy(false);try{svg.releasePointerCapture(ev.pointerId)}catch{}if(cancel){scene();inspectorUI();return}if(g.type==='draw'&&g.points.length>1)safe(async()=>{const shape=state.recognize&&state.tool==='stroke'?recognizeShape(g.points):null,d=shape||drawing(g.points);await add({...d,kind:shape?.kind||state.tool,section:state.section,z:nextZ(layerObjects()),color:state.fill,body:'',payload:d.payload||{}})});else if(changes)safe(()=>{const {id,...patch}=changes;if(g.group?.length&&g.type==='move')return ctx.batch([{object:g.object,patch},...g.group.map(object=>({object,patch:{x:clamp(object.x+patch.x-g.object.x,-1000000,1000000),y:clamp(object.y+patch.y-g.object.y,-1000000,1000000)}}))]);return ctx.update(g.object,patch)});else {scene();inspectorUI()}}
 svg.addEventListener('pointerup',ev=>finish(ev));svg.addEventListener('pointercancel',ev=>finish(ev,true));
 svg.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.15:1/1.15,world(ev))},{passive:false});
 svg.addEventListener('keydown',ev=>{const id=ev.target.closest?.('[data-object]')?.dataset.object;if(id&&ev.key==='Enter'){choose(id);ev.preventDefault();if(editable(chosen())&&!isLine(chosen()))showNoteEditor(chosen())}else if((ev.key==='Delete'||ev.key==='Backspace')&&editable(chosen())){ev.preventDefault();safe(async()=>{const o=chosen();await ctx.remove(o);drafts.delete(o.id);state.selected=null})}else if(ev.key==='+'||ev.key==='=')zoom(1.25);else if(ev.key==='-')zoom(1/1.25);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();state.x+=ev.key==='ArrowLeft'?-60:ev.key==='ArrowRight'?60:0;state.y+=ev.key==='ArrowUp'?-60:ev.key==='ArrowDown'?60:0;scene()}});
 async function sendLaser(){if(!ctx.pointerWrite||pointerBusy||!laser||Date.now()-lastLaserSent<1000)return;lastLaserSent=Date.now();pointerBusy=true;try{await ctx.pointerWrite(laser)}catch{}finally{pointerBusy=false}}
 async function pollPointers(){if(!ctx.pointerRead||disposed||pointerPolling)return;pointerPolling=true;try{remotePointers=await ctx.pointerRead();if(!disposed)paintPointers()}catch{}finally{pointerPolling=false}}
 const pointerInterval=ctx.pointerRead?setInterval(pollPointers,2500):null;pollPointers();svg.addEventListener('pointerleave',()=>{laser=null;paintPointers()});
 scene();inspectorUI();if(state.editNote===chosen()?.id&&editable(chosen()))showNoteEditor(chosen(),false);const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(scene):null;observer?.observe(svg);
 return ()=>{disposed=true;clearInterval(pointerInterval);clearTimeout(laserTimer);observer?.disconnect();if(gesture||state.editNote)ctx.busy(false)};
}

