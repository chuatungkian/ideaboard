import {roleFor} from './features.js?v=1.4.8';
export const orgTables=['organisations','org_members','org_invites','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions'];
export const orgRows=(data,table,oid)=>(data[table]||[]).filter(r=>r.organisation_id===oid);
export function membership(data,oid,uid,time=Date.now()){
 const org=(data.organisations||[]).find(o=>o.id===oid);
 const member=orgRows(data,'org_members',oid).find(m=>m.user_id===uid);
 return org&&member&&!member.suspended&&(!member.expires_at||Date.parse(member.expires_at)>time)&&(member.role!=='guest'||org.allow_guests)?member:null;
}
export const orgRole=(data,oid,uid)=>{const o=(data.organisations||[]).find(x=>x.id===oid);return o&&!o.archived?membership(data,oid,uid)?.role:null};
export const staff=r=>['owner','admin','teacher'].includes(r);
export const manager=r=>['owner','admin'].includes(r);
export function tenantBoardRole(b,data,uid){
 if(!b.organisation_id)return roleFor(b,data.board_members||[],uid);
 const r=orgRole(data,b.organisation_id,uid);
 if(!r)return 'none';
 if(b.owner_id===uid&&staff(r))return 'owner';
 if(manager(r))return 'admin';
 const m=(data.board_members||[]).find(m=>m.board_id===b.id&&m.user_id===uid);
 if(m)return r==='guest'&&['admin','moderator'].includes(m.role)?'reader':m.role;
 if(b.unit_id)return orgRows(data,'org_unit_members',b.organisation_id).some(m=>m.unit_id===b.unit_id&&m.user_id===uid)?'writer':'none';
 return b.visibility==='write'?'writer':b.visibility==='read'?'reader':'none';
}
export const inWorkspace=(b,oid)=> (b.organisation_id||null)===(oid||null);
export const rosterNames=s=>[...new Set(String(s).split(/\r?\n/).map(n=>n.trim()).filter(n=>n&&n.length<=150))].slice(0,200);
export function orgMetrics(data,oid){
 const boards=(data.boards||[]).filter(b=>inWorkspace(b,oid)),ids=new Set(boards.map(b=>b.id)),posts=(data.posts||[]).filter(p=>ids.has(p.board_id)),pids=new Set(posts.map(p=>p.id));
 const members=orgRows(data,'org_members',oid);
 return {boards:boards.length,activeBoards:boards.filter(b=>!b.archived).length,members:members.filter(m=>!m.suspended&&(!m.expires_at||Date.parse(m.expires_at)>Date.now())).length,posts:posts.length,contributors:new Set(posts.map(p=>p.user_id)).size,comments:(data.comments||[]).filter(c=>pids.has(c.post_id)).length,submissions:posts.filter(p=>p.status==='approved').length};
}
export function portableOrg(data,oid){
 const organisation=(data.organisations||[]).find(o=>o.id===oid);if(!organisation)throw Error('Organisation unavailable');
 const boards=(data.boards||[]).filter(b=>inWorkspace(b,oid)),ids=new Set(boards.map(b=>b.id)),posts=(data.posts||[]).filter(p=>ids.has(p.board_id)),pids=new Set(posts.map(p=>p.id));
 const snapshot={format:'ideaboard-org-export-v1',exported_at:new Date().toISOString(),organisation,boards,posts};
 for(const t of ['board_members','visual_objects','board_audit'])snapshot[t]=(data[t]||[]).filter(x=>ids.has(x.board_id));
 for(const t of ['comments','reactions','poll_votes','teacher_feedback'])snapshot[t]=(data[t]||[]).filter(x=>pids.has(x.post_id));
 for(const t of orgTables.filter(t=>!['organisations','org_invites'].includes(t)))snapshot[t]=orgRows(data,t,oid);
 return snapshot;
}
export const restoreFields=['title','description','layout','color','sections','comments','reactions','moderation','frozen','visibility','favorite','archived','blind','submissions_only','deadline','fields','folder_id','unit_id','ai_enabled'];
export const restorePatch=s=>Object.fromEntries(restoreFields.filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]]));
export function aiPermitted(b,data){return !b?.organisation_id||Boolean((data.organisations||[]).find(o=>o.id===b.organisation_id&&!o.archived&&o.allow_ai))}
