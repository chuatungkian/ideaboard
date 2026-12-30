import {escapeHtml as e,safeUrl} from './model.js?v=1.4.8';
export const attachments=p=>Array.isArray(p.attachments)&&p.attachments.length?p.attachments:p.media_path?[{media_path:p.media_path,media_name:p.media_name,media_type:p.media_type}]:[];
export const validColor=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:'';
export function appearanceStyle(p){const a=p.presentation||{};return validColor(a.gradient)?'--ib-board-gradient:linear-gradient(135deg,'+(validColor(p.color)||'#dce5f2')+','+a.gradient+');':''}
export function tags(v){return String(v||'').split(',').map(s=>s.trim().slice(0,45)).filter(Boolean).filter((s,i,a)=>a.indexOf(s)===i).slice(0,10)}
export const richFonts=['Inter','Arial','Verdana','Georgia','Times New Roman','Trebuchet MS','Courier New','monospace','sans-serif','serif'];
export const richSizes=['10px','13px','16px','18px','24px','32px','48px'];
export function safeRichColor(value){
 const v=String(value||'').trim().toLowerCase();
 if(/^#[0-9a-f]{3,4}$|^#[0-9a-f]{6}$|^#[0-9a-f]{8}$/.test(v))return v;
 if(v==='transparent')return v;
 const m=v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0(?:\.\d+)?|1(?:\.0+)?))?\s*\)$/);
 if(m&&m.slice(1,4).every(x=>Number(x)<=255))return m[4]!==undefined?'rgba('+m.slice(1,4).join(',')+','+m[4]+')':'rgb('+m.slice(1,4).join(',')+')';
 return '';
}
export function safeRichFont(value){const v=String(value||'').trim().replace(/^['"]|['"]$/g,'').toLowerCase();return richFonts.find(f=>f.toLowerCase()===v)||''}
export function safeRichSize(value){
 const v=String(value||'').trim().toLowerCase(),legacy=['xx-small','x-small','small','medium','large','x-large','xx-large','xxx-large'];
 if(/^[1-7]$/.test(v))return richSizes[Number(v)-1];
 const map={'xx-small':'10px','x-small':'10px','small':'13px','medium':'16px','large':'18px','x-large':'24px','xx-large':'32px','xxx-large':'48px'};
 if(legacy.includes(v))return map[v];
 return richSizes.includes(v)?v:'';
}
const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','UL','OL','LI','H2','H3','BLOCKQUOTE','PRE','CODE','A','SPAN','FONT']);
function copyRichStyle(node,target){
 const st=node.style||{},font=safeRichFont(st.fontFamily||node.getAttribute('face')),size=safeRichSize(st.fontSize||node.getAttribute('size')),color=safeRichColor(st.color||node.getAttribute('color')),bg=safeRichColor(st.backgroundColor);
 if(font)target.style.fontFamily=font;
 if(size)target.style.fontSize=size;
 if(color)target.style.color=color;
 if(bg)target.style.backgroundColor=bg;
 const align=(st.textAlign||node.getAttribute('align')||'').toLowerCase();
 if(['left','center','right','justify'].includes(align)&&['DIV','P','H2','H3','LI','BLOCKQUOTE'].includes(node.tagName))target.style.textAlign=align;
 if(['bold','700'].includes(st.fontWeight))target.style.fontWeight='bold';
 if(st.fontStyle==='italic')target.style.fontStyle='italic';
 const deco=String(st.textDecorationLine||st.textDecoration||'').split(/\s+/).filter(v=>['underline','line-through'].includes(v));
 if(deco.length)target.style.textDecoration=deco.join(' ');
}
export function sanitizeHTML(html){
 const source=document.createElement('template'),output=document.createElement('div');source.innerHTML=String(html||'').slice(0,100000);
 function visit(node,parent){
  if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return}
  if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','TEMPLATE','NOSCRIPT'].includes(node.tagName))return;
  const target=allowed.has(node.tagName)?document.createElement(node.tagName==='FONT'?'span':node.tagName.toLowerCase()):parent;
  if(target!==parent){if(node.tagName==='A'){const href=safeUrl(node.getAttribute('href'));if(href){target.href=href;target.target='_blank';target.rel='noopener noreferrer'}}copyRichStyle(node,target);parent.append(target)}
  for(const child of node.childNodes)visit(child,target);
 }
 for(const node of source.content.childNodes)visit(node,output);
 return output.innerHTML;
}
export function plainHTML(html){const root=document.createElement('div');root.innerHTML=sanitizeHTML(html);return root.innerText||root.textContent||''}
export function youtubeId(url){try{const u=new URL(url),h=u.hostname.toLowerCase();let v=h==='youtu.be'?u.pathname.slice(1):['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h)?u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1]:'';return /^[\w-]{11}$/.test(v||'')?v:''}catch{return ''}}
export function linkCard(url){const safe=safeUrl(url);if(!safe)return '';const u=new URL(safe),yt=youtubeId(safe);return '<div class="link-card">'+(yt?'<button type="button" data-act="youtube" data-video="'+e(yt)+'">▶ Play YouTube video</button>':'')+'<a href="'+e(safe)+'" target="_blank" rel="noopener noreferrer"><strong>'+e(u.hostname)+'</strong><small>'+e(decodeSafe(u.pathname).slice(0,130))+'</small></a></div>'}
function decodeSafe(s){try{return decodeURIComponent(s)}catch{return s}}
export function highlight(code){return String(code||'').split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\/[^\n]*|#[^\n]*|\b(?:const|let|var|function|return|if|else|for|while|class|import|export|from|def|print|true|false|null|None|SELECT|FROM|WHERE|JOIN|INSERT|UPDATE|CREATE)\b|\b\d+(?:\.\d+)?\b)/g).map((s,i)=>i%2?'<span class="syntax-token">'+e(s)+'</span>':e(s)).join('')}
export function mathML(input){
 let s=String(input||'').slice(0,800),i=0;const greek={alpha:'α',beta:'β',gamma:'γ',delta:'δ',theta:'θ',lambda:'λ',mu:'μ',pi:'π',sigma:'σ',phi:'φ',omega:'ω',times:'×',cdot:'·',le:'≤',ge:'≥',infty:'∞',pm:'±',sum:'∑',int:'∫'};
 function group(depth=0){if(depth>12)return '';let out='';while(i<s.length&&s[i]!=='}'){let atom=one(depth);if(!atom)continue;while(i<s.length&&['^','_'].includes(s[i])){let op=s[i++],value=one(depth+1);atom='<m'+(op==='^'?'sup':'sub')+'>'+atom+value+'</m'+(op==='^'?'sup':'sub')+'>'}out+=atom}return '<mrow>'+out+'</mrow>'}
 function one(d){if(d>12){i++;return ''}let c=s[i++];if(c==='{'){let r=group(d+1);if(s[i]==='}')i++;return r}if(c==='\\'){let cmd=s.slice(i).match(/^[a-zA-Z]+/)?.[0]||'';i+=cmd.length;if(cmd==='frac')return '<mfrac>'+one(d+1)+one(d+1)+'</mfrac>';if(cmd==='sqrt')return '<msqrt>'+one(d+1)+'</msqrt>';return '<mi>'+e(greek[cmd]||cmd)+'</mi>'}if(!c)return '<mrow/>';return /^\d$/.test(c)?'<mn>'+e(c)+'</mn>':/^[a-z]$/i.test(c)?'<mi>'+e(c)+'</mi>':'<mo>'+e(c)+'</mo>'}
 return '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block" aria-label="'+e(s)+'">'+group()+'</math>';
}
export function contentExtras(p){const a=p.presentation||{};return (Array.isArray(a.tags)&&a.tags.length?'<div class="post-tags">'+a.tags.slice(0,10).map(t=>'<span>'+e(t)+'</span>').join('')+'</div>':'')+(a.equation?mathML(a.equation):'')+(a.code?'<pre class="post-code"><small>'+e(a.language||'Code')+'</small><code>'+highlight(a.code)+'</code></pre>':'')+(a.drawing&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(a.drawing)&&a.drawing.length<300000?'<img class="post-drawing" alt="Post drawing" src="'+e(a.drawing)+'">':'')}
export function importRows(matrix,sectionNames){
 if(!matrix.length)throw Error('No rows found');
 const h=matrix[0].map(v=>String(v).trim().toLowerCase()),get=(r,...names)=>{const i=h.findIndex(x=>names.includes(x));return i<0?'':String(r[i]||'').trim()};
 if(!h.includes('title')&&!h.some(v=>['body','content','response'].includes(v)))throw Error('Include a Title or Body column.');
 const rows=matrix.slice(1).filter(r=>r.some(v=>String(v).trim()));if(rows.length>250)throw Error('Import at most 250 posts at once.');
 return rows.map(r=>{let section=get(r,'section','column');return {title:get(r,'title').slice(0,300),body:get(r,'body','content','response').slice(0,20000),author:get(r,'author','display name').slice(0,100),section:sectionNames.includes(section)?section:'',url:safeUrl(get(r,'url','link')),presentation:{tags:tags(get(r,'tags'))}}}).filter(r=>r.title||r.body);
}
export function editable(p,b,can,manager,mine){return Boolean(can&&(manager||mine)&&p.board_id===b.id)}

// Keep a dropdown anchored to its trigger without crossing any viewport edge.
export function menuPlacement(anchor,panel,viewport,inset=12,gap=7){
 const width=Math.max(0,Math.min(panel.width,viewport.width-2*inset));
 const left=Math.max(viewport.left+inset,Math.min(anchor.left,viewport.left+viewport.width-inset-width));
 const topLimit=viewport.top+inset,bottomLimit=viewport.top+viewport.height-inset;
 const below=Math.max(0,bottomLimit-anchor.bottom-gap),above=Math.max(0,anchor.top-gap-topLimit);
 const upwards=panel.height>below&&above>below,maxHeight=Math.min(panel.height,upwards?above:below);
 const top=upwards?Math.max(topLimit,anchor.top-gap-maxHeight):Math.min(bottomLimit,Math.max(topLimit,anchor.bottom+gap));
 return {left,top,width,maxHeight,upwards};
}
