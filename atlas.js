import {atlasCountries} from './atlas-data.js';
import {project} from './visual-model.js?v=0.8.0';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const index=new Map();
for(const [name,iso,lat,lng,,,[...aliases]] of atlasCountries){for(const n of [name,iso,...aliases]){const key=norm(n);if(!key)continue;if(!index.has(key))index.set(key,{name,lat,lng});else if(index.get(key)?.name!==name)index.set(key,null)}}
for(const [alias,canonical] of Object.entries({'usa':'United States of America','us':'United States of America','united states':'United States of America','uk':'United Kingdom','great britain':'United Kingdom','uae':'United Arab Emirates','south korea':'South Korea','north korea':'North Korea'})){const entry=index.get(norm(canonical));if(entry)index.set(norm(alias),entry)}
export const countryNames=atlasCountries.map(x=>x[0]).sort();
export function resolveCountry(value){return index.get(norm(value))||null}
export function countryCoordinates(lat,lng,location){if(String(lat??'').trim()||String(lng??'').trim())return null;return resolveCountry(location)}
let paths;
export function paintAtlas(canvas,vp,z,w,h){
 const dpr=Math.min(2,globalThis.devicePixelRatio||1),scale=2**z,world=256*scale;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#dcecf6';ctx.fillRect(0,0,w,h);
 paths||=atlasCountries.map(c=>{const p=new Path2D();for(const polygon of c[7])for(const ring of polygon){ring.forEach(([lng,lat],i)=>{const pt=project(lat,lng,0);i?p.lineTo(pt.x,pt.y):p.moveTo(pt.x,pt.y)});p.closePath()}return p});
 for(let k=Math.floor(vp.left/world)-1;k<=Math.ceil((vp.left+w)/world);k++){ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*(k*world-vp.left),-dpr*vp.top);ctx.fillStyle='#f5f2e5';ctx.strokeStyle='#9caeb4';ctx.lineWidth=.8/scale;for(const p of paths){ctx.fill(p,'evenodd');ctx.stroke(p)}}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.fillStyle='#33495e';const boxes=[];
 for(const [name,,lat,lng,min,rank] of [...atlasCountries].sort((a,b)=>a[5]-b[5])){if(z<min)continue;const pt=project(lat,lng,z),x=pt.x-vp.left+Math.round((w/2-(pt.x-vp.left))/world)*world,y=pt.y-vp.top,width=ctx.measureText(name).width+7;if(x<width/2||x>w-width/2||y<9||y>h-9||boxes.some(b=>Math.abs(x-b.x)<(width+b.width)/2&&Math.abs(y-b.y)<16))continue;boxes.push({x,y,width});ctx.strokeText(name,x,y);ctx.fillText(name,x,y)}
}
