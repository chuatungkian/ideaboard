import {published} from './cross-board.js?v=1.2.1';

// Only supplied (already authorised) endpoints can become previews. Never render
// edge labels, identifiers or text for missing targets.
export function linkedPostPreviews(ids,edges,boards,posts,limit=3,documents=[]){
 const wanted=new Set(ids),out=new Map(ids.map(id=>[id,[]])),bs=new Map(boards.filter(b=>!b.archived&&!b.presentation?.recycle).map(b=>[b.id,b])),ps=new Map(posts.filter(p=>published(p)&&bs.has(p.board_id)).map(p=>[p.id,p]));
 const ds=new Map(documents.filter(d=>bs.has(d.board_id)).map(d=>[d.id,d]));
 const samples=new Map();
 for(const p of [...ps.values()].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))){const list=samples.get(p.board_id)||[];if(list.length<2){list.push(p);samples.set(p.board_id,list)}}
 const add=(id,kind,target,direction)=>{
  const list=out.get(id);if(!list||!target||list.length>=limit||list.some(x=>x.kind===kind&&x.id===target.id))return;
  const b=kind==='board'?target:bs.get(target.board_id);
  list.push({kind,id:target.id,boardId:b.id,boardName:b.title||'Untitled board',title:target.title||'Untitled',description:kind==='board'?target.description:target.body,layout:b.layout,color:b.color,direction,samples:kind==='board'?(samples.get(b.id)||[]).map(p=>({title:p.title||'Untitled',body:p.body||''})):[]});
 };
 for(const edge of edges){if(wanted.has(edge.source_post)){if(edge.target_post)add(edge.source_post,'post',ps.get(edge.target_post),'outgoing');else if(edge.target_board)add(edge.source_post,'board',bs.get(edge.target_board),'outgoing');else if(edge.target_document)add(edge.source_post,'document',ds.get(edge.target_document),'outgoing')}if(wanted.has(edge.target_post))add(edge.target_post,'post',ps.get(edge.source_post),'incoming')}
 return out;
}
export const previewText=(value,max=180)=>Array.from(String(value||'').replace(/\s+/g,' ').trim()).slice(0,max).join('');

export function connectionTitle(value,max=32){const chars=Array.from(String(value||'Untitled').replace(/\s+/g,' ').trim()||'Untitled');return chars.length>max?chars.slice(0,max-1).join('')+'…':chars.join('')}
