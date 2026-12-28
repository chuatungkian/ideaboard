// Device-local visit history; only board IDs, never titles, content or credentials.
// Scope by both account and workspace; rendering must intersect with accessible boards.
const LIMIT=30;
const key=(account,workspace)=>'ib-recents-v1:'+encodeURIComponent(account)+':'+encodeURIComponent(workspace||'personal');
export function readRecent(storage,account,workspace){
 if(!account)return [];
 try{const ids=JSON.parse(storage.getItem(key(account,workspace))||'[]');return Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&id.length>0&&id.length<=128))].slice(0,LIMIT):[]}catch{return []}
}
export function rememberRecent(storage,account,workspace,boardId){
 if(!account||typeof boardId!=='string'||!boardId||boardId.length>128)return;
 const next=[boardId,...readRecent(storage,account,workspace).filter(id=>id!==boardId)].slice(0,LIMIT);
 try{storage.setItem(key(account,workspace),JSON.stringify(next))}catch{}
}
export function recentlyViewed(boards,ids){
 const eligible=new Map(boards.filter(b=>!b.archived).map(b=>[b.id,b]));
 return [...new Set(ids)].flatMap(id=>eligible.has(id)?[eligible.get(id)]:[]);
}
