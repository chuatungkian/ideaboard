export const layouts=['Wall','Columns','Grid','Table','Freeform','Rows','Timeline','Stream','Map','Whiteboard','Mind Map'];
export const colors=['#dce5f2','#f2dce3','#f2f1ed','#e3e4e8','#e6dce9','#f5e8ed'];
export const id=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function board(title='Untitled board',layout='Columns'){return {id:id(),title,description:'',layout,color:colors[0],sections:['Ideas','Questions','Next steps'],comments:true,reactions:true,moderation:false,ai_enabled:false,frozen:false,visibility:'private',favorite:false,archived:false,created_at:now()}}
export function post(board_id,section='Ideas',title='',body=''){return {id:id(),board_id,section,title,body,color:'#ffffff',url:'',author:'Me',status:'approved',pinned:false,created_at:now(),x:20,y:20,location:'',lat:null,lng:null}}
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
export function visiblePosts(posts,b,query='',owner=true){const q=query.toLowerCase();return posts.filter(p=>p.board_id===b.id&&(owner||p.status==='approved')&&[p.title,p.body,p.author,p.section].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.created_at.localeCompare(b.created_at))}
export function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csv(posts){return [['Title','Body','Author','Section','Status','Created at','Link','Latitude','Longitude'],...posts.map(p=>[p.title,p.body,p.author,p.section,p.status,p.created_at,p.url,p.lat,p.lng])].map(r=>r.map(csvCell).join(',')).join('\r\n')}

