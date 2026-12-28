// RLS-preserving row-delta cache. Data is held in memory, never shared across accounts.
export const workspaceTables=['boards','posts','comments','reactions','board_members','board_invites','poll_votes','teacher_feedback','board_audit','visual_objects','organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions','post_interactions'];
export const boardTables=['boards','posts','comments','reactions','board_members','board_invites','poll_votes','teacher_feedback','board_audit','visual_objects','organisations','org_members','org_unit_members','org_board_versions','post_interactions'];
export const rowKey=(table,row)=>table==='board_members'?row.board_id+':'+row.user_id:table==='poll_votes'?row.post_id+':'+row.user_id:table==='org_members'?row.organisation_id+':'+row.user_id:table==='org_unit_members'?row.unit_id+':'+row.user_id:row.id;
export function emptyDelta(tables=workspaceTables){return Object.fromEntries(tables.map(t=>[t,new Map()]))}
export function validDelta(x){return x&&x.version===1&&typeof x.tables==='object'&&!Array.isArray(x.tables)&&typeof x.board_visible==='boolean'}
export function applyDelta(cache,response,tables=workspaceTables){
 if(!validDelta(response))throw Error('Invalid workspace delta');
 for(const table of tables){const d=response.tables[table];if(!d)continue;const rows=cache[table]||(cache[table]=new Map());if(!Array.isArray(d.upserts)||!Array.isArray(d.removed))throw Error('Invalid delta rows');
 for(const id of d.removed)rows.delete(id);for(const item of d.upserts){if(typeof item.key!=='string'||typeof item.hash!=='string'||!item.row||String(rowKey(table,item.row))!==item.key)throw Error('Invalid delta identity');rows.set(item.key,{hash:item.hash,row:item.row})}}
 return cache
}
export function manifest(cache){const data=Object.fromEntries(Object.entries(cache).map(([t,m])=>[t,Object.fromEntries([...m].map(([k,v])=>[k,v.hash]))]));return JSON.stringify(data).length>1300000?null:data}
export function materialize(cache,tables=workspaceTables){return Object.fromEntries(tables.map(t=>[t,[...(cache[t]||new Map()).entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([,v])=>v.row)]))}
const related=new Set(['comments','reactions','poll_votes','teacher_feedback','post_interactions']);
export function mergeBoard(previous,scope,bid,uid){
 const result={...previous},oldBoard=previous.boards?.find(b=>b.id===bid),newBoard=scope.boards?.find(b=>b.id===bid),pids=new Set((previous.posts||[]).filter(p=>p.board_id===bid).map(p=>p.id));const oid=newBoard?.organisation_id||oldBoard?.organisation_id;
 for(const t of boardTables){
  const old=previous[t]||[],fresh=scope[t]||[];
  if(t==='organisations'){if(newBoard&&oid)result[t]=[...old.filter(x=>x.id!==oid),...fresh];continue}
  if(t==='org_members'||t==='org_unit_members'){if(newBoard&&oid)result[t]=[...old.filter(x=>!(x.organisation_id===oid&&x.user_id===uid)),...fresh];continue}
  const belongs=t==='boards'?x=>x.id===bid:related.has(t)?x=>pids.has(x.post_id):x=>x.board_id===bid;
  result[t]=[...old.filter(x=>!belongs(x)),...fresh].sort((a,b)=>String(rowKey(t,a)).localeCompare(String(rowKey(t,b))))
 }
 return result
}
export function patchRecord(data,table,method,obj,result){
 const list=data[table]||[],row=result?.[0],key=rowKey(table,obj);
 if(method==='DELETE'){data[table]=list.filter(r=>rowKey(table,r)!==key);if(table==='posts')for(const k of related)data[k]=(data[k]||[]).filter(r=>r.post_id!==obj.id)}
 else if(row){const k=rowKey(table,row);data[table]=[...list.filter(r=>rowKey(table,r)!==k),row].sort((a,b)=>String(rowKey(table,a)).localeCompare(String(rowKey(table,b))))}
 return data
}
export const pollDelay=({hidden=false,board=false,live=false,failures=0,jitter=Math.random()}={})=>Math.round(Math.min(60000,(hidden?45000:board?live?15000:6500:30000)*2**Math.min(3,failures))*(.8+.4*jitter));
export const presenceDelay=({active=false,hidden=false,failures=0,jitter=Math.random()}={})=>Math.round(Math.min(35000,(hidden?30000:active?4000:18000)*2**Math.min(3,failures))*(.85+.3*jitter));
export function realtimeEligible(count,board){return !!board&&Number.isFinite(count)&&count>0&&count<=10}
export function retryDelay(attempt,jitter=Math.random()){return Math.round(Math.min(60000,2000*2**Math.min(5,attempt))*(.75+.5*jitter))}
export function createMetrics(){const counts={},dur=[];return {record(name,ms,ok){const v=counts[name]||(counts[name]={count:0,errors:0});v.count++;if(!ok)v.errors++;dur.push(ms);if(dur.length>300)dur.shift()},snapshot(){const sorted=[...dur].sort((a,b)=>a-b);return {requests:Object.values(counts).reduce((n,x)=>n+x.count,0),errors:Object.values(counts).reduce((n,x)=>n+x.errors,0),p95:sorted.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]):0,byType:JSON.parse(JSON.stringify(counts))}}}}
