// The local copy is never mutated by transfer. Only the chosen board's content is sent.
const list=(data,key)=>Array.isArray(data?.[key])?data[key]:[];
export function readLocalBoards(storage){
 try{return JSON.parse(storage.getItem('ideaboard-v1')||'null')||{}}catch{return {}}
}
export function transferCandidates(snapshot,cloudBoards,userId){
 const imported=new Set(cloudBoards.filter(b=>b.owner_id===userId&&!b.organisation_id).map(b=>b.local_source_id));
 return list(snapshot,'boards').filter(b=>b?.id).map(board=>({board,posts:list(snapshot,'posts').filter(p=>p.board_id===board.id).length,objects:list(snapshot,'visual_objects').filter(o=>o.board_id===board.id).length,imported:imported.has(board.id)}));
}
export function transferPayload(snapshot,boardId){
 const board=list(snapshot,'boards').find(b=>b.id===boardId);
 if(!board)throw Error('Local board not found');
 const posts=list(snapshot,'posts').filter(p=>p.board_id===boardId),ids=new Set(posts.map(p=>p.id));
 const result={board,posts,visual_objects:list(snapshot,'visual_objects').filter(o=>o.board_id===boardId)};
 for(const key of ['comments','reactions','poll_votes','teacher_feedback','post_interactions'])result[key]=list(snapshot,key).filter(p=>ids.has(p.post_id));
 return result;
}
