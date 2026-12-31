import {paintAtlas,resolveCountry} from './atlas.js';
import {placeZoom} from './map-places.js?v=1.7.2';
import {fitBoundary,paintBoundary,prepareBoundary,readBoundary} from './map-boundary.js?v=1.7.2';
import {decorateButton} from './icons.js?v=0.6.6';
import {clamp,color,project,unproject,visibleTiles,markerPosition,coordinates} from './visual-model.js?v=0.6.3';
const views=new Map();
const TILE_TEMPLATE='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const tileURL=t=>TILE_TEMPLATE.replace('{z}',t.z).replace('{x}',t.x).replace('{y}',t.y);
export function focusMapPost(id,post){
 const state=views.get(id)||{};
 const areaPost=readBoundary(post.presentation?.map_boundary)?post.id:null;
 views.set(id,{...state,lat:Number(post.lat),lng:Number(post.lng),z:placeZoom(post.presentation?.map_zoom)??state.z??5,pin:false,hasLocated:true,areaPost,fitArea:!!areaPost});
}
function element(tag,klass='',text=''){const e=document.createElement(tag);e.className=klass;if(text)e.textContent=text;return e}
function button(label,fn,disabled=false){const b=element('button','',label);b.type='button';decorateButton(b,label);b.disabled=disabled;b.onclick=fn;return b}
export function mountGeography(root,board,posts,{canWrite,add,view,error,canMove=()=>false,move}){
 if(!root)return;
 const located=posts.map(p=>p.lat==null&&p.lng==null&&resolveCountry(p.location)?{...p,...(({lat,lng})=>({lat,lng}))(resolveCountry(p.location))}:p).filter(p=>p.lat!==null&&p.lng!==null&&p.lat!==undefined&&p.lng!==undefined&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lng)));
 const state=views.get(board.id)||{lat:located.length?Number(located[0].lat):0,lng:located.length?Number(located[0].lng):0,z:located.length?(placeZoom(located[0].presentation?.map_zoom)??5):2,pin:false,hasLocated:located.length>0,areaPost:located[0]?.id,fitArea:true};
 // Centre the first mapped post even if the board was initially opened empty. On a narrow viewport, the world view can otherwise hide the new marker.
 if(located.length&&!state.hasLocated){state.lat=Number(located[0].lat);state.lng=Number(located[0].lng);state.z=placeZoom(located[0].presentation?.map_zoom)??Math.max(state.z,5);state.hasLocated=true}
 views.set(board.id,state);
 const controls=element('div','geo-controls'),map=element('div','geo-map'),layer=element('div','geo-layer'),credit=element('div','geo-credit'),status=element('span','geo-status'),list=element('div','geo-list');map.tabIndex=0;map.setAttribute('aria-label','Interactive geographic board. Arrow keys pan, plus and minus zoom.');layer.setAttribute('aria-hidden','false');map.append(layer,credit);
 const attribution=element('a','','© OpenStreetMap contributors');attribution.href='https://www.openstreetmap.org/copyright';attribution.target='_blank';attribution.rel='noopener noreferrer';credit.append(attribution);
 const issue=element('a','','Report a map issue');issue.href='https://www.openstreetmap.org/fixthemap';issue.target='_blank';issue.rel='noopener noreferrer';credit.append(document.createTextNode(' · '),issue);
 root.replaceChildren(controls,map,list);
 const canvas=element('canvas','geo-atlas'),outline=element('canvas','geo-boundary');
 canvas.setAttribute('aria-label','English world map');outline.setAttribute('role','img');layer.append(canvas,outline);
 let area=null;
 function selectArea(post,fit){const boundary=readBoundary(post?.presentation?.map_boundary);area=boundary?prepareBoundary(boundary,post):null;state.areaPost=area?post.id:null;state.fitArea=Boolean(area&&fit);if(area)outline.setAttribute('aria-label','Boundary of '+(post.location||post.title))}
 selectArea(located.find(post=>post.id===state.areaPost),state.fitArea);
 const useStreet=()=>state.street??(Boolean(area)||state.z>=6);
 const mode=button('',()=>{state.street=!useStreet();paint()});
 const pin=button('Place a pin',()=>{state.pin=!state.pin;pin.setAttribute('aria-pressed',String(state.pin));map.classList.toggle('pin-mode',state.pin);status.textContent=state.pin?'Tap a location to add a post.':'Drag to pan; use + / − to zoom.'},!canWrite);
 const coordinateBtn=button('Add coordinates',()=>add({lat:null,lng:null}),!canWrite);
 function size(){const r=map.getBoundingClientRect();return {w:Math.max(1,r.width),h:Math.max(1,r.height),left:r.left,top:r.top}}
 function zoom(delta){state.z=clamp(state.z+delta,1,18);paint()}
 controls.append(button('−',()=>zoom(-1)),button('+',()=>zoom(1)),button('World',()=>{state.lat=0;state.lng=0;state.z=2;state.street=null;selectArea(null,false);paint()}),pin,button('Add place',()=>add({lat:null,lng:null,location:''}),!canWrite),coordinateBtn,mode,status);
 status.textContent='Drag to pan; use + / − to zoom.';pin.setAttribute('aria-pressed',String(state.pin));map.classList.toggle('pin-mode',state.pin);
 let currentViewport=null,drag=null,disposed=false,tiles=new Map();
 function paint(){if(disposed)return;const {w,h}=size();
  if(area&&state.fitArea&&w>1&&h>1){Object.assign(state,fitBoundary(area,w,h));state.fitArea=false}
  const vp=visibleTiles(state,state.z,w,h);currentViewport=vp;const needed=new Set(),street=useStreet();
  mode.textContent=street?'English country map':'Street map (local labels)';
  canvas.hidden=street;if(!street)paintAtlas(canvas,vp,state.z,w,h);credit.hidden=!street&&!area;canvas.title='Made with Natural Earth';for(const t of (street?vp.tiles:[])){const key=[t.z,t.x,t.y,t.left.toFixed(2),t.top.toFixed(2)].join(':'),url=tileURL(t);needed.add(key);let image=tiles.get(key);if(!image){image=element('img','geo-tile');image.alt='';image.draggable=false;image.decoding='async';image.referrerPolicy='strict-origin-when-cross-origin';image.src=url;image.width=256;image.height=256;tiles.set(key,image);layer.append(image)}image.style.left=t.left+'px';image.style.top=t.top+'px'}
  for(const [key,image] of tiles)if(!needed.has(key)){image.remove();tiles.delete(key)}
  outline.hidden=!area;if(area)paintBoundary(outline,area,vp,state.z,w,h);
  layer.querySelectorAll('.geo-marker').forEach(x=>x.remove());
  for(const p of located){const point=markerPosition(p,vp,state.z,w,h);if(!point)continue;const marker=button(p.title||p.location||'Location',ev=>{ev.stopPropagation();if(state.areaPost!==p.id){selectArea(p,true);if(area||!outline.hidden)paint()}view(p.id)});marker.className='geo-marker';marker.setAttribute('aria-label',p.title||p.location||'Location');marker.replaceChildren(element('span','geo-marker-label',p.title||p.location||'Location'),element('span','geo-pin-symbol','📍'));if(canMove(p)&&move){marker.title='Drag to move pin';marker.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;ev.stopPropagation();const start={x:ev.clientX,y:ev.clientY};marker.setPointerCapture(ev.pointerId);marker.onpointermove=mv=>{marker.style.left=point.x+mv.clientX-start.x+'px';marker.style.top=point.y+mv.clientY-start.y+'px'};marker.onpointerup=up=>{marker.onpointermove=marker.onpointerup=marker.onpointercancel=null;if(Math.hypot(up.clientX-start.x,up.clientY-start.y)<5)return;marker.onclick=null;const r=size(),pos=unproject(vp.left+up.clientX-r.left,vp.top+up.clientY-r.top,state.z);move(p,coordinates(+pos.lat.toFixed(6),+pos.lng.toFixed(6))).catch(err=>{error(err.message);paint()})};marker.onpointercancel=()=>paint()})}marker.style.left=point.x+'px';marker.style.top=point.y+'px';marker.style.setProperty('--marker-color',color(p.color,'#dce5f2'));marker.title=(p.title||'Location')+' · '+Number(p.lat).toFixed(4)+', '+Number(p.lng).toFixed(4);layer.append(marker)}
  list.replaceChildren(element('small','geo-attribution',street?'Street map: OpenStreetMap':'Made with Natural Earth · English country names'),element('strong','',located.length+' mapped post'+(located.length===1?'':'s')));
  for(const p of located){const b=button((p.title||p.location||'Location')+' · '+Number(p.lat).toFixed(3)+', '+Number(p.lng).toFixed(3),()=>{state.lat=Number(p.lat);state.lng=Number(p.lng);state.z=placeZoom(p.presentation?.map_zoom)??Math.max(state.z,5);selectArea(p,true);paint()});if(state.areaPost===p.id)b.setAttribute('aria-current','true');list.append(b)}
  if(!located.length)list.append(element('span','','No mapped posts yet. Add a place or drop a pin.'));
 }
 function pan(dx,dy){const center=project(state.lat,state.lng,state.z),next=unproject(center.x+dx,center.y+dy,state.z);Object.assign(state,next);paint()}
 map.addEventListener('pointerdown',ev=>{if(ev.target.closest('button,a')||ev.button!==0)return;drag={x:ev.clientX,y:ev.clientY,id:ev.pointerId};try{map.setPointerCapture(ev.pointerId)}catch{}});
 map.addEventListener('pointermove',ev=>{if(!drag||drag.id!==ev.pointerId)return;layer.style.transform='translate('+(ev.clientX-drag.x)+'px,'+(ev.clientY-drag.y)+'px)'});
 function finish(ev,cancel=false){if(!drag||drag.id!==ev.pointerId)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;drag=null;layer.style.transform='';try{map.releasePointerCapture(ev.pointerId)}catch{}if(cancel)return;if(Math.hypot(dx,dy)<5&&state.pin&&canWrite&&currentViewport){const r=size(),pos=unproject(currentViewport.left+ev.clientX-r.left,currentViewport.top+ev.clientY-r.top,state.z);state.pin=false;pin.setAttribute('aria-pressed','false');map.classList.remove('pin-mode');status.textContent='Drag to pan; use + / − to zoom.';try{add(coordinates(Number(pos.lat.toFixed(6)),Number(pos.lng.toFixed(6))))}catch(e){error(e.message)}return}pan(-dx,-dy)}
 map.addEventListener('pointerup',ev=>finish(ev));map.addEventListener('pointercancel',ev=>finish(ev,true));map.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1:-1)},{passive:false});
 map.addEventListener('keydown',ev=>{if(ev.key==='+'||ev.key==='=')zoom(1);else if(ev.key==='-')zoom(-1);else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();pan(ev.key==='ArrowLeft'?-100:ev.key==='ArrowRight'?100:0,ev.key==='ArrowUp'?-100:ev.key==='ArrowDown'?100:0)}});
 paint();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(paint):null;observer?.observe(map);return()=>{disposed=true;observer?.disconnect()};
}

