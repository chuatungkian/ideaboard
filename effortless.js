import {backgroundStyles,normalizeTheme} from './theme.js?v=1.4.7';
import {artworkSVG,artisticStyles} from './artwork.js?v=1.4.7';
export const sortOptions=['recent','name','created'];
export const boardFonts=['Inter','Georgia','Verdana','Arial','monospace'];
const clamp=(x,min,max,def)=>Number.isFinite(Number(x))?Math.min(max,Math.max(min,Math.round(Number(x)))):def;
export function normalizeDesign(raw={}){
 const t=normalizeTheme(raw);return {backgroundStyle:backgroundStyles.includes(raw.backgroundStyle)?raw.backgroundStyle:'artisan',patternIntensity:t.patternIntensity,artPalette:t.artPalette,strokeWeight:t.strokeWeight,artSeed:t.artSeed,density:['compact','comfortable','expanded'].includes(raw.density)?raw.density:'comfortable',font:boardFonts.includes(raw.font)?raw.font:'Inter',cardWidth:clamp(raw.cardWidth,220,440,300),spacing:clamp(raw.spacing,6,28,14),radius:clamp(raw.radius,4,24,12),glass:clamp(raw.glass,0,25,0)};
}
export function sortBoards(boards,pins=[],sort='recent',updated=b=>b.updated_at||b.created_at||''){
 const p=new Set(pins);return [...boards].sort((a,b)=>Number(p.has(b.id))-Number(p.has(a.id))||(sort==='name'?String(a.title).localeCompare(String(b.title)):sort==='created'?String(b.created_at||'').localeCompare(String(a.created_at||'')):String(updated(b)).localeCompare(String(updated(a))))||String(a.id).localeCompare(String(b.id)));
}
export const pinKey=(account,workspace)=>'ib-ideas-pins:'+encodeURIComponent(account||'local')+':'+encodeURIComponent(workspace||'personal');
export function readPins(storage,account,workspace){try{const pins=JSON.parse(storage.getItem(pinKey(account,workspace))||'[]');return Array.isArray(pins)?pins.filter(x=>typeof x==='string').slice(0,50):[]}catch{return []}}
export function togglePin(storage,account,workspace,id){const pins=readPins(storage,account,workspace),next=pins.includes(id)?pins.filter(x=>x!==id):[id,...pins].slice(0,50);storage.setItem(pinKey(account,workspace),JSON.stringify(next));return next}
export const viewKey=(account,workspace)=>'ib-ideas-view:'+encodeURIComponent(account||'local')+':'+encodeURIComponent(workspace||'personal');
export function visibleModes(role){return ['owner','admin','moderator'].includes(role)?['adaptive','participant','facilitator','presentation',...(['owner','admin'].includes(role)?['editor']:[])]:['adaptive','presentation']}
export function previewPosts(board,posts){if(board.blind||board.submissions_only||board.presentation?.classroom?.reveal===false)return [];return posts.filter(p=>p.board_id===board.id&&p.status==='approved'&&!p.archived&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now()))}
export function applyBoardDesign(el,raw,dark=false,highContrast=false){
 if(!el||!raw)return;const d=normalizeDesign(raw),v=(k,x)=>el.style.setProperty(k,String(x));
 el.dataset.design='custom';el.dataset.designDensity=d.density;v('--ideas-card-width',d.cardWidth+'px');v('--ideas-gap',d.spacing+'px');v('--ideas-radius',d.radius+'px');v('--ideas-font',d.font);v('--ideas-glass',d.glass+'%');v('--ib-pattern-strength',d.patternIntensity*.45+'%');v('--ib-glow-strength',d.patternIntensity*.8+'%');
 let pattern='none',size='auto';if(!highContrast&&d.patternIntensity>0){if(artisticStyles.includes(d.backgroundStyle)){const svg=artworkSVG(d.backgroundStyle,{...d,dark});if(svg)pattern='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';size='100% max(680px,100dvh)'}else{pattern=({architectural:'var(--ib-architectural)',glass:'var(--ib-glass-outline),var(--ib-glass-glows)',contour:'var(--ib-contours)',connected:'var(--ib-connected)',hybrid:'var(--ib-contours),var(--ib-glass-glows)'})[d.backgroundStyle]||'none';if(d.backgroundStyle==='connected')size='116px 116px,116px 116px,116px 116px'}}
 v('--ideas-board-pattern',pattern);v('--ideas-board-size',size);
}
export function validExpiry(value,now=Date.now()){const time=Date.parse(value);return Number.isFinite(time)&&time>now}
