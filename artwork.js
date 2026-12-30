/* Deterministic, offline vector artwork. All inputs are constrained to numeric
   preferences and fixed palettes. No external assets, scripts, or SVG references. */
export const artisticStyles=['artisan','silk','watercolour','calligraphy','marble','abstract'];
export const artisticLabels={artisan:'Artisan Glass',silk:'Ethereal Silk',watercolour:'Abstract Watercolour',calligraphy:'Contemporary Calligraphy',marble:'Fluid Marble',abstract:'Modern Abstract Painting'};
export const paletteLabels={ocean:'Ocean',lavender:'Lavender',jade:'Jade',rose:'Rose',champagne:'Champagne',monochrome:'Monochrome'};
const palettes={
 ocean:['#759bc7','#a3bad7','#79b5bb','#c5bed8','#b6d8d4'],
 lavender:['#9c87bd','#c6b5db','#879cc7','#dcbdcf','#c7d1e7'],
 jade:['#679a92','#a1c7b6','#8ca9ae','#c5d6ba','#b2c8d9'],
 rose:['#c2869a','#e0b8c4','#ad9dbb','#c9a8a2','#b9c5dc'],
 champagne:['#b49a6e','#d5c6a6','#b9a49a','#9faab9','#e0c7ae'],
 monochrome:['#607389','#a0aebb','#81909d','#c4cbd2','#acb6c0']
};
export const defaultArtworkSeed=731824;
const n=(v,min,max,fallback)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):fallback;
export function normalizeArt(value){return {artPalette:Object.hasOwn(palettes,value?.artPalette)?value.artPalette:'ocean',strokeWeight:n(value?.strokeWeight,0,100,45),artSeed:n(value?.artSeed,0,4294967295,defaultArtworkSeed)}}
function random(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
const round=v=>Math.round(v*10)/10;
const point=p=>round(p[0])+' '+round(p[1]);
function cubic(p,t){const q=1-t;return [q*q*q*p[0][0]+3*q*q*t*p[1][0]+3*q*t*t*p[2][0]+t*t*t*p[3][0],q*q*q*p[0][1]+3*q*q*t*p[1][1]+3*q*t*t*p[2][1]+t*t*t*p[3][1]]}
function sample(parts){const points=[];for(const [i,p] of parts.entries())for(let f=0;f<=15;f++){if(i&&f===0)continue;points.push(cubic(p,f/15))}return points}
function smooth(points,closed=false){let path='M'+point(points[0]);const len=points.length;for(let i=0;i<(closed?len:len-1);i++){const a=points[i],b=points[(i+1)%len],prev=points[closed?(i+len-1)%len:Math.max(0,i-1)],next=points[closed?(i+2)%len:Math.min(len-1,i+2)];const c=[a[0]+(b[0]-prev[0])/6,a[1]+(b[1]-prev[1])/6],d=[b[0]-(next[0]-a[0])/6,b[1]-(next[1]-a[1])/6];path+='C'+point(c)+' '+point(d)+' '+point(b)}return path+(closed?'Z':'')}
function ribbon(parts,width,phase){const p=sample(parts),left=[],right=[];for(let i=0;i<p.length;i++){const t=i/(p.length-1),a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;const taper=Math.pow(Math.sin(Math.PI*t),.72),variation=.43+.57*Math.pow(Math.sin(t*Math.PI*2.2+phase),2),w=Math.max(.15,width*taper*variation);left.push([p[i][0]-dy/len*w,p[i][1]+dx/len*w]);right.push([p[i][0]+dy/len*w*.68,p[i][1]-dx/len*w*.68])}return smooth([...left,...right.reverse()],true)}
function organic(cx,cy,rx,ry,rng){const pts=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,k=.80+rng()*.4;return [cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k]});return smooth(pts,true)}
// Curved centre-lines: deliberately asymmetrical, off-canvas beginnings/ends.
// Different compositions use seeded control-point movement, not uniform tiling.
const curves=[
 [[[-140,650],[180,50],[320,100],[480,415]],[[480,415],[660,830],[890,120],[1340,190]]],
 [[[-160,250],[230,680],[330,-70],[630,170]],[[630,170],[870,415],[745,690],[1330,625]]],
 [[[-100,870],[200,990],[380,90],[580,105]],[[580,105],[1000,70],[440,840],[1330,820]]],
 [[[-150,80],[180,-100],[280,690],[600,420]],[[600,420],[820,250],[1050,530],[1330,350]]],
 [[[-120,540],[210,410],[220,900],[640,675]],[[640,675],[890,510],[935,-50],[1310,90]]]
];
export function artworkSVG(style,settings={}){
 if(!artisticStyles.includes(style))return '';
 const {artPalette,strokeWeight,artSeed}=normalizeArt(settings),strength=n(settings.patternIntensity,0,100,20)/100;
 if(strength===0)return '';
 const rng=random(artSeed+artisticStyles.indexOf(style)*971),colors=palettes[artPalette],dark=settings.dark===true,weight=.35+strokeWeight/100*1.65;
 // At 20%, the areas remain visible but soft. At full intensity no layer
 // is opaque, so the original board colours remain perceptible.
 const opacity=(alpha)=>round(alpha*Math.pow(strength,.67)*(dark?.8:1)*1000)/1000;
 const defs=[],shapes=[];
 const grad=(a,b,alpha)=>{const id='g'+defs.length;defs.push(`<linearGradient id="${id}" x1="0%" y1="10%" x2="100%" y2="90%"><stop stop-color="${a}" stop-opacity="${opacity(alpha*.42)}"/><stop offset=".52" stop-color="${a}" stop-opacity="${opacity(alpha)}"/><stop offset="1" stop-color="${b}" stop-opacity="${opacity(alpha*.55)}"/></linearGradient>`);return 'url(#'+id+')'};
 const shift=()=>80*(rng()-.5);
 function curve(index,y=0){const parts=curves[index%curves.length].map(part=>part.map(([x,yy])=>[x+shift(),yy+y+shift()]));parts.slice(1).forEach((p,i)=>p[0]=parts[i][3]);return parts}
 function brush(index,width,color,alpha,y=0){const parts=curve(index,y),path=ribbon(parts,width*weight,rng()*Math.PI);shapes.push(`<path d="${path}" fill="${grad(colors[color%5],colors[(color+2)%5],alpha)}"/>`)}
 function wash(x,y,rx,ry,c,alpha){shapes.push(`<path d="${organic(x+shift(),y+shift(),rx,ry,rng)}" fill="${grad(colors[c%5],colors[(c+1)%5],alpha)}"/>`)}
 function fine(index,c,y=0,alpha=.42){brush(index,1.4+2.4*rng(),c,alpha,y)}
 switch(style){
 case 'silk':
  brush(0,88,0,.75);brush(1,52,2,.66);brush(3,34,3,.52);brush(4,19,1,.55);fine(0,0,-13);fine(1,2,16);fine(4,1,-17);break;
 case 'watercolour':
  wash(30,150,420,260,0,.62);wash(1020,190,435,330,3,.60);wash(300,820,450,250,2,.55);wash(990,750,390,205,4,.55);brush(1,95,1,.42);brush(4,58,2,.45);fine(4,2,5);break;
 case 'calligraphy':
  brush(2,82,0,.80);brush(1,45,3,.68);brush(0,21,2,.64);fine(2,0,22,.6);fine(1,3,-13,.55);break;
 case 'marble':
  wash(1050,70,340,220,1,.35);brush(0,95,0,.50,-125);brush(0,51,2,.60,-48);brush(0,28,3,.64,20);brush(0,58,1,.53,88);brush(0,34,4,.55,170);fine(0,0,-78,.65);fine(0,3,42,.60);fine(0,2,140,.58);fine(0,0,240,.45);break;
 case 'abstract':
  wash(15,200,400,390,0,.68);wash(1100,40,380,315,2,.7);wash(830,910,340,280,3,.65);brush(2,65,1,.75);brush(4,26,3,.56);fine(1,0,20);fine(3,2,-22);break;
 default:
  wash(60,80,450,260,1,.56);wash(1150,720,470,290,4,.58);wash(1130,45,340,230,3,.45);
  brush(0,76,0,.78);brush(1,49,2,.62);brush(2,28,3,.62);fine(0,0,12,.56);fine(1,2,-17,.50);fine(2,3,20,.44);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900" preserveAspectRatio="xMidYMid slice"><defs>${defs.join('')}<linearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="white" stop-opacity="0"/><stop offset=".10" stop-color="white"/><stop offset=".90" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="edge" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="900"><rect width="1200" height="900" fill="url(#fade)"/></mask></defs><g mask="url(#edge)">${shapes.join('')}</g></svg>`;
}
const last=new WeakMap();
export function applyArtwork(root,settings){
 const style=settings.backgroundStyle,active=artisticStyles.includes(style),key=active?[style,settings.artPalette,settings.strokeWeight,settings.artSeed,settings.patternIntensity,settings.dark].join(':'):'none';
 if(last.get(root)===key)return;
 last.set(root,key);const svg=active?artworkSVG(style,settings):'';
 const url=svg?'url("data:image/svg+xml,'+encodeURIComponent(svg).replace(/'/g,'%27')+'")':'none';
 root.style?.setProperty('--ib-artwork',url);
}
