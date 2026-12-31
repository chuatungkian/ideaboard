export const layouts=['Wall','Columns','Grid','Table','Freeform','Rows','Timeline','Stream','Map','Whiteboard','Mind Map'];
export const colors=['#dce5f2','#f2dce3','#f2f1ed','#e3e4e8','#e6dce9','#f5e8ed'];
export const id=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function board(title='Untitled board',layout='Columns'){return {id:id(),title,description:'',layout,color:colors[0],sections:[],fields:[],presentation:{},comments:true,reactions:true,moderation:false,ai_enabled:false,frozen:false,visibility:'private',favorite:false,archived:false,created_at:now()}}
export function post(board_id,section='',title='',body=''){return {id:id(),board_id,section,title,body,color:'#ffffff',url:'',author:'Me',status:'approved',body_html:'',presentation:{},attachments:[],archived:false,pinned:false,created_at:now(),x:20,y:20,location:'',lat:null,lng:null}}
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const productionURL='https://chuatungkian.github.io/ideate/';
const {origin:productionOrigin,pathname:productionPath}=new URL(productionURL);
const appPath=/^\/(?:ideaboard|ideasboard|ideas|ideate)(?:\/index\.html|\/)?$/;
export function appBaseURL(loc){if(loc.origin===productionOrigin&&appPath.test(loc.pathname))return productionURL;return loc.origin+loc.pathname.replace(/index\.html$/,'')}
export function safeUrl(value){
 try{
  const u=new URL(value);
  if(!['http:','https:'].includes(u.protocol))return '';
  if(u.origin===productionOrigin&&!u.username&&!u.password){
   if(appPath.test(u.pathname))u.pathname=productionPath;
   else if(u.pathname==='/ideas/publication.html')u.pathname=productionPath+'publication.html';
  }
  return u.href;
 }catch{return ''}
}
export function visiblePosts(posts,b,query='',owner=true){const q=query.toLowerCase();return posts.filter(p=>p.board_id===b.id&&(owner||p.status==='approved')&&[p.title,p.body,p.author,p.section].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.created_at.localeCompare(b.created_at))}
export function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csv(posts){return [['Title','Body','Author','Section','Status','Created at','Link','Latitude','Longitude'],...posts.map(p=>[p.title,p.body,p.author,p.section,p.status,p.created_at,p.url,p.lat,p.lng])].map(r=>r.map(csvCell).join(',')).join('\r\n')}


export const spaceNames=['orion','andromeda','milkyway','triangulum','whirlpool','sombrero','pinwheel','cartwheel','sunflower','tadpole','blackeye','centaurus','sculptor','fornax','phoenix','pegasus','cygnus','draco','ursa','antennae','cigar','needle','mice','fireworks','cocoon','medusa','silvercoin','southernpinwheel','starburst','nebula','cassiopeia','perseus'];
export const fruitNames=['banana','apple','mango','pear','peach','plum','orange','lemon','lime','cherry','grape','kiwi','papaya','guava','lychee','rambutan','dragonfruit','pineapple','watermelon','strawberry','blueberry','raspberry','blackberry','coconut','pomegranate','apricot','nectarine','fig','passionfruit','durian','jackfruit','mandarin'];
export function randomDisplayName(previous='',random=Math.random){
 const space=spaceNames[Math.floor(random()*spaceNames.length)],index=Math.floor(random()*fruitNames.length);
 const candidate=space+fruitNames[index];
 return candidate===previous?space+fruitNames[(index+1)%fruitNames.length]:candidate;
}
// Mirror existing database foreign-key cascades in local mode and cached cloud state.
export function withoutBoard(data,boardId){
 const postIds=new Set((data.posts||[]).filter(p=>p.board_id===boardId).map(p=>p.id));
 const result={...data,boards:(data.boards||[]).filter(b=>b.id!==boardId)};
 for(const t of ['posts','board_members','board_invites','board_audit','visual_objects','org_board_versions','learning_tasks','learning_entries','learning_feedback'])if(Array.isArray(data[t]))result[t]=data[t].filter(r=>r.board_id!==boardId);
 for(const t of ['comments','reactions','poll_votes','teacher_feedback','post_interactions'])if(Array.isArray(data[t]))result[t]=data[t].filter(r=>!postIds.has(r.post_id));
 if(Array.isArray(data.post_mirrors))result.post_mirrors=data.post_mirrors.filter(m=>m.board_id!==boardId&&!postIds.has(m.source_post));
 return result;
}
