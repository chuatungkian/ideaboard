export function clamp(n,lo,hi){return Math.min(hi,Math.max(lo,n))}
export function color(value,fallback='#dce5f2'){return /^#[0-9a-f]{6}$/i.test(String(value))?value:fallback}
export function coordinates(lat,lng){if(String(lat??'').trim()===''&&String(lng??'').trim()==='')return {lat:null,lng:null};const a=Number(lat),b=Number(lng);if(String(lat??'').trim()===''||String(lng??'').trim()===''||!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>85.05113||Math.abs(b)>180)throw Error('Enter latitude between −85.05113 and 85.05113 and longitude between −180 and 180.');return {lat:a,lng:b}}
export function project(lat,lng,z){const size=256*2**z,a=clamp(Number(lat),-85.05112878,85.05112878)*Math.PI/180;return {x:(Number(lng)+180)/360*size,y:(1-Math.asinh(Math.tan(a))/Math.PI)/2*size}}
export function unproject(x,y,z){const size=256*2**z;return {lat:Math.atan(Math.sinh(Math.PI*(1-2*clamp(y,0,size)/size)))*180/Math.PI,lng:((x/size*360)%360+360)%360-180}}
export function visibleTiles(center,z,width,height){const size=2**z,px=project(center.lat,center.lng,z),left=px.x-width/2,top=px.y-height/2,tiles=[];for(let y=Math.floor(top/256);y<=Math.floor((top+height-1)/256);y++){if(y<0||y>=size)continue;for(let x=Math.floor(left/256);x<=Math.floor((left+width-1)/256);x++)tiles.push({x:((x%size)+size)%size,y,z,left:x*256-left,top:y*256-top})}return {tiles,left,top,world:256*size}}
export function markerPosition(post,viewport,z,width,height){if(post.lat==null||post.lng==null)return null;const p=project(post.lat,post.lng,z);let x=p.x-viewport.left;while(x< -viewport.world/2)x+=viewport.world;while(x>width/2+viewport.world/2)x-=viewport.world;const y=p.y-viewport.top;return x>=-20&&x<=width+20&&y>=-30&&y<=height+30?{x,y}:null}
export function drawing(points){if(!Array.isArray(points)||points.length<2)throw Error('Draw at least two points');const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x),h=Math.max(1,Math.max(...ys)-y);return {x,y,w,h,payload:{points:points.map(p=>[(p.x-x)/w,(p.y-y)/h])}}}
export function visibleObjects(objects,collapsed){const hidden=new Set(),edges=objects.filter(o=>o.kind==='connector');for(const root of collapsed){const stack=edges.filter(e=>e.payload?.from===root).map(e=>e.payload?.to),seen=new Set([root]);while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);hidden.add(id);for(const e of edges)if(e.payload?.from===id)stack.push(e.payload.to)}}return objects.filter(o=>!hidden.has(o.id)&&(o.kind!=='connector'||!hidden.has(o.payload?.from)&&!hidden.has(o.payload?.to)))}
export function mindLayout(objects){const nodes=objects.filter(o=>o.kind==='node'),ids=new Set(nodes.map(o=>o.id)),edges=objects.filter(o=>o.kind==='connector'&&ids.has(o.payload?.from)&&ids.has(o.payload?.to));const hasParent=new Set(edges.map(o=>o.payload.to)),seen=new Set(),levels=new Map(),result=[];const walk=(id,depth)=>{if(seen.has(id))return;seen.add(id);const row=levels.get(depth)||0;levels.set(depth,row+1);result.push({id,x:80+depth*270,y:80+row*140});edges.filter(e=>e.payload.from===id).forEach(e=>walk(e.payload.to,depth+1))};nodes.filter(n=>!hasParent.has(n.id)).forEach(n=>walk(n.id,0));nodes.forEach(n=>walk(n.id,0));return result}
export function bounds(objects){const shapes=objects.filter(o=>o.kind!=='connector');if(!shapes.length)return {x:-100,y:-100,w:800,h:500};const x=Math.min(...shapes.map(o=>o.x)),y=Math.min(...shapes.map(o=>o.y));return {x,y,w:Math.max(...shapes.map(o=>o.x+o.w))-x,h:Math.max(...shapes.map(o=>o.y+o.h))-y}}
export function nextZ(objects){return Math.min(1000000,Math.max(0,...objects.map(o=>o.z||0))+1)}
export function objectData(kind,pos,section,fill,objects){const isNode=kind==='node',isText=kind==='text';return {kind,x:clamp(pos.x,-999999,999999),y:clamp(pos.y,-999999,999999),w:isText?220:isNode?210:180,h:isText?70:isNode?90:110,z:nextZ(objects),section,color:color(fill),body:isNode?'New idea':isText?'Text':'',payload:kind==='note'?{title:'New note'}:{}}}


// Existing notes stored their entire text in body. Treat the first line as a
// legacy heading without rewriting the object until a user saves an edit.
export function noteContent(object){
 const text=String(object?.body??'');
 if(typeof object?.payload?.title==='string')return {title:object.payload.title,body:text};
 const [first,...rest]=text.split('\n');
 return first.length<=160?{title:first||'New note',body:rest.join('\n')}:{title:'Note',body:text};
}
export function notePatch(object,title,body){
 return {body:String(body).slice(0,4000),payload:{...(object?.payload||{}),title:String(title).slice(0,160)}};
}

// Place a compact contextual rail beside the selected note, flipping at canvas edges.
export function noteToolsPosition(rect,toolbar,viewport,gap=7){
 const maxX=Math.max(0,viewport.width-toolbar.width),maxY=Math.max(0,viewport.height-toolbar.height);
 const right=rect.x+rect.width+gap,left=rect.x-toolbar.width-gap;
 const x=right<=maxX?right:left>=0?left:clamp(rect.x,0,maxX);
 const y=right<=maxX||left>=0?clamp(rect.y,0,maxY):clamp(rect.y-toolbar.height-gap>=0?rect.y-toolbar.height-gap:rect.y+rect.height+gap,0,maxY);
 return {x,y};
}

// Connector presentation lives alongside endpoint IDs in the existing JSON payload.
export function lineStyle(object){
 const p=object?.payload||{},kind=object?.kind;
 const thickness=Number(p.thickness);
 return {thickness:Number.isFinite(thickness)&&thickness>=1&&thickness<=12?thickness:kind==='connector'?3:3.5,
  style:['solid','dashed','dotted'].includes(p.style)?p.style:'solid',
  arrowheads:['none','start','end','both'].includes(p.arrowheads)?p.arrowheads:kind==='stroke'?'none':'end',
  arrowShape:['triangle','open','diamond'].includes(p.arrowShape)?p.arrowShape:'triangle'};
}
export function linePatch(object,patch){
 const next=lineStyle({...object,payload:{...lineStyle(object),...patch}});
 return {payload:{...(object?.payload||{}),...next}};
}
