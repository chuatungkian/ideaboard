// Only content fields are copied; identity, feedback, votes, media paths and board-specific answers are not.
export const published=p=>!!p&&p.status==='approved'&&!p.archived&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now());
export const sameWorkspace=(a,b)=>(a?.organisation_id||null)===(b?.organisation_id||null);
export const hasUploads=p=>Boolean(p?.media_path||p?.attachments?.length);
export function copyPayload(p,destination,section,id,now,moderated=false){
 const fields=['title','body','body_html','author','color','url','location','lat','lng','poll'];
 return {...Object.fromEntries(fields.filter(k=>p[k]!==undefined).map(k=>[k,structuredClone(p[k])])),id,board_id:destination,section,created_at:now,position:Date.parse(now)/1000,status:moderated?'pending':'approved',pinned:false,archived:false,attachments:[],media_path:'',media_type:'',media_name:'',answers:{},presentation:{tags:Array.isArray(p.presentation?.tags)?structuredClone(p.presentation.tags):[]},x:20,y:20};
}
export function localMirrorRows(mirrors,posts,boards,bid){
 const dst=boards.find(b=>b.id===bid);
 return mirrors.filter(m=>m.board_id===bid).flatMap(m=>{const p=posts.find(p=>p.id===m.source_post),src=boards.find(b=>b.id===p?.board_id);return dst&&src&&src.id!==dst.id&&sameWorkspace(src,dst)&&published(p)?[{...m,source_board:p.board_id,title:p.title,body:p.body,body_html:p.body_html,author:p.author,color:p.color,url:p.url,source_updated_at:p.updated_at}]:[]});
}
export const postHash=id=>'#post='+encodeURIComponent(id);
export const parsePostHash=hash=>/^#post=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(hash)?.[1]||null;
