import {clamp,project,unproject} from './visual-model.js?v=0.8.0';

const maxPoints = 2400;
const endpoint = 'https://overpass.private.coffee/api/interpreter';
const osmEndpoint = 'https://api.openstreetmap.org/api/0.6/';
const cache = new Map();
const coordinate = ([lng,lat]) => Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;
const circle = angle => (angle % 360 + 360) % 360;

export function readBoundary(value) {
  if (typeof value === 'string') {
    if (!value || value.length > 65000) return null;
    try { value = JSON.parse(value); } catch { return null; }
  }
  if (!Array.isArray(value) || !value.length || value.length > maxPoints / 2) return null;
  let count = 0;
  for (const path of value) {
    if (!Array.isArray(path) || path.length < 2 || (count += path.length) > maxPoints ||
        path.some(point => !Array.isArray(point) || point.length !== 2 || !coordinate(point))) return null;
  }
  return value;
}

// Keep each OSM boundary segment's endpoints so adjoining segments stay joined.
function simplify(path, tolerance) {
  if (path.length <= 2) return path;
  const longitudes = [path[0][0]];
  for (let i=1;i<path.length;i++) longitudes.push(longitudes[i-1]+circle(path[i][0]-longitudes[i-1]+180)-180);
  const keep = new Uint8Array(path.length);
  const last = path.length - 1;
  const stack = [[0,last]];
  keep[0] = keep[last] = 1;
  while (stack.length) {
    const [start,end] = stack.pop();
    const x=longitudes[start],y=path[start][1],dx=longitudes[end]-x,dy=path[end][1]-y;
    const span=dx*dx+dy*dy;
    let furthest = start;
    let best = tolerance * tolerance;
    for (let i=start+1;i<end;i++) {
      const px=longitudes[i]-x,py=path[i][1]-y;
      const t=span ? clamp((px*dx+py*dy)/span,0,1) : 0;
      const distance=(px-t*dx)**2+(py-t*dy)**2;
      if (distance > best) { best=distance; furthest=i; }
    }
    if (furthest !== start) {
      keep[furthest] = 1;
      stack.push([start,furthest],[furthest,end]);
    }
  }
  return path.filter((_,index) => keep[index]);
}

function joinSegments(segments) {
  const ends=new Map(),used=new Set();
  const key=point=>point.join(',');
  segments.forEach((path,index)=>{
    const start=key(path[0]),end=key(path.at(-1));
    if (start===end) return;
    for (const [point,reverse] of [[start,false],[end,true]]) {
      if (!ends.has(point)) ends.set(point,[]);
      ends.get(point).push({index,reverse});
    }
  });
  function walk(point) {
    const chunks=[];
    while (ends.get(point)?.length===2) {
      const next=ends.get(point).find(item=>!used.has(item.index));
      if (!next) break;
      used.add(next.index);
      const way=segments[next.index];
      const path=next.reverse?[...way].reverse():way;
      chunks.push(path.slice(1));
      point=key(path.at(-1));
    }
    return chunks.flat();
  }
  return segments.flatMap((path,index)=>{
    if (used.has(index)) return [];
    used.add(index);
    return [[...walk(key(path[0])).reverse(),...path,...walk(key(path.at(-1)))]];
  });
}

function collectSegments(elements,type,id) {
  if (!Array.isArray(elements)) return [];
  const index=new Map(elements.map(item=>[item.type+item.id,item]));
  const root=index.get(type+id);
  if (!root) return [];
  const segments=[],visited=new Set();
  let rawPoints=0;
  function visit(area) {
    const key=area.type+(area.id??area.ref);
    if (visited.has(key)) return;
    visited.add(key);
    if (area.type==='way') {
      const geometry=area.geometry||((area.nodes??index.get(key)?.nodes)||[]).map(node=>index.get('node'+node));
      const path=geometry.filter(Boolean).map(point=>[point.lon,point.lat]);
      if ((rawPoints+=path.length) > 300000) throw Error('The region boundary is too large to load.');
      if (path.length>=2 && path.every(coordinate)) segments.push(path);
      return;
    }
    for (const member of area.members || []) {
      if (member.type==='way' && ['', 'outer', 'inner'].includes(member.role)) visit(member);
      if (member.type==='relation' && ['outer','inner'].includes(member.role)) {
        const child=index.get('relation'+member.ref);
        if (!child) throw Error('Missing boundary member');
        visit(child);
      }
    }
  }
  visit(root);
  return joinSegments(segments);
}

export async function findBoundary(source, signal) {
  const type = source?.type;
  const id = source?.id;
  if (!['relation','way'].includes(type) || !Number.isSafeInteger(id) || id <= 0) return null;
  const key = type+id;
  if (cache.has(key)) return cache.get(key);
  async function request(query) {
    const url = new URL(endpoint);
    url.searchParams.set('data','[out:json][timeout:10];'+query+'out skel geom;');
    const attempt = signal ? AbortSignal.any([signal,AbortSignal.timeout(7500)]) : AbortSignal.timeout(7500);
    const response = await fetch(url,{signal:attempt,referrerPolicy:'strict-origin-when-cross-origin'});
    if (!response.ok) throw Error('Boundary service unavailable.');
    return (await response.json()).elements;
  }
  let segments;
  try {
    const elements = await request(`${type}(${id});`);
    try { segments = collectSegments(elements,type,id); }
    catch (error) {
      if (error.message !== 'Missing boundary member') throw error;
      const expanded = await request(`relation(${id})->.area;(.area;rel(r.area:"outer");rel(r.area:"inner"););`);
      segments = collectSegments(expanded,type,id);
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    const response = await fetch(osmEndpoint+type+'/'+id+'/full.json',{signal,referrerPolicy:'strict-origin-when-cross-origin'});
    if (!response.ok) throw Error('Boundary service unavailable.');
    segments = collectSegments((await response.json()).elements,type,id);
  }
  if (!segments.length) return null;
  for (let tolerance=.0008;tolerance<=.12;tolerance*=2) {
    const simplified = segments.map(path=>simplify(path,tolerance));
    if (simplified.reduce((count,path)=>count+path.length,0)>maxPoints) continue;
    const boundary = simplified.map(path=>path.map(point=>point.map(value=>Number(value.toFixed(4)))));
    if (cache.size>=24) cache.delete(cache.keys().next().value);
    cache.set(key,boundary);
    return boundary;
  }
  return null;
}

export function prepareBoundary(boundary,pin) {
  const points = boundary.flat();
  if (pin?.lat != null && pin.lng != null) points.push([Number(pin.lng),Number(pin.lat)]);
  const longitudes=points.map(([lng])=>circle(lng)).sort((a,b)=>a-b);
  // The biggest gap excludes the unused part of the globe, including across ±180°.
  let west=longitudes[0],gap=-1;
  for (let i=0;i<longitudes.length;i++) {
    const next=longitudes[(i+1)%longitudes.length]+(i===longitudes.length-1?360:0);
    const distance=next-longitudes[i];
    if (distance>gap) { gap=distance; west=longitudes[(i+1)%longitudes.length]; }
  }
  const toWorld=([lng,lat])=>{const angle=circle(lng);return project(lat,angle<west?angle+360:angle,0)};
  const positions=points.map(toWorld);
  return {
    paths:boundary.map(path=>path.map(toWorld)),
    x1:Math.min(...positions.map(point=>point.x)),
    x2:Math.max(...positions.map(point=>point.x)),
    y1:Math.min(...positions.map(point=>point.y)),
    y2:Math.max(...positions.map(point=>point.y))
  };
}

export function fitBoundary(plan, width, height) {
  const padding = Math.min(44,width/7,height/7);
  const ratio=Math.min((width-2*padding)/Math.max(.0001,plan.x2-plan.x1),(height-2*padding)/Math.max(.0001,plan.y2-plan.y1));
  return {
    ...unproject((plan.x1+plan.x2)/2,(plan.y1+plan.y2)/2,0),
    z:clamp(Math.floor(Math.log2(ratio)),1,13)
  };
}

export function paintBoundary(canvas,plan,viewport,z,width,height,pin) {
  const pixelRatio = Math.min(2,globalThis.devicePixelRatio || 1);
  canvas.width = Math.round(width*pixelRatio);
  canvas.height = Math.round(height*pixelRatio);
  canvas.style.width = width+'px';
  canvas.style.height = height+'px';
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(pixelRatio,pixelRatio);
  ctx.lineJoin='round';
  ctx.lineCap='round';
  const scale=2**z;
  const first=Math.ceil((viewport.left-plan.x2*scale)/viewport.world);
  const last=Math.floor((viewport.left+width-plan.x1*scale)/viewport.world);
  ctx.beginPath();
  for (let copy=first;copy<=last;copy++) {
    const offset=copy*viewport.world-viewport.left;
    for (const path of plan.paths) {
      ctx.moveTo(path[0].x*scale+offset,path[0].y*scale-viewport.top);
      for (const point of path.slice(1)) ctx.lineTo(point.x*scale+offset,point.y*scale-viewport.top);
    }
  }
  ctx.lineWidth=5;
  ctx.strokeStyle='white';
  ctx.stroke();
  ctx.lineWidth=2.5;
  ctx.strokeStyle='#245aaa';
  ctx.stroke();
  if (pin?.lat != null && pin.lng != null) {
    const position=project(pin.lat,pin.lng,z);
    const x=position.x-viewport.left+Math.round((width/2+viewport.left-position.x)/viewport.world)*viewport.world;
    ctx.beginPath();
    ctx.arc(x,position.y-viewport.top,5,0,Math.PI*2);
    ctx.fillStyle='#b43c4c';
    ctx.fill();
    ctx.lineWidth=2;
    ctx.strokeStyle='#fff';
    ctx.stroke();
  }
}
