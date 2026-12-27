export const layouts=['Wall','Columns','Grid','Table','Freeform','Rows','Timeline','Stream','Map'];
export const colors=['#e0ecdc','#f8e4ac','#eadcf3','#d8e7f7','#f7d8ca','#f5f5f1'];
export const id=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function board(title='Untitled board',layout='Columns'){return {id:id(),title,description:'',layout,color:colors[0],sections:['Ideas','Questions','Next steps'],comments:true,reactions:true,moderation:false,frozen:false,visibility:'private',favorite:false,archived:false,created_at:now()}}
export function post(board_id,section='Ideas',title='',body=''){return {id:id(),board_id,section,title,body,color:'#ffffff',url:'',author:'Me',status:'approved',pinned:false,created_at:now(),x:20,y:20,location:'',lat:null,lng:null}}
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
export function visiblePosts(posts,b,query='',owner=true){const q=query.toLowerCase();return posts.filter(p=>p.board_id===b.id&&(owner||p.status==='approved')&&[p.title,p.body,p.author,p.section].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.created_at.localeCompare(b.created_at))}
export function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csv(posts){return [['Title','Body','Author','Section','Status','Created at','Link'],...posts.map(p=>[p.title,p.body,p.author,p.section,p.status,p.created_at,p.url])].map(r=>r.map(csvCell).join(',')).join('\r\n')}
