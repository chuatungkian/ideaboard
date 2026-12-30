export const viewKinds=['kanban','calendar','gantt','table','gallery','mindmap'];
export const viewLabels={kanban:'Kanban',calendar:'Calendar',gantt:'Gantt',table:'Table',gallery:'Gallery',mindmap:'Mind map'};
export const taskStates=['backlog','todo','doing','review','done'];
const str=(x,n=200)=>typeof x==='string'?x.trim().slice(0,n):'';
const num=(x,min,max,def=0)=>Number.isFinite(Number(x))?Math.max(min,Math.min(max,Number(x))):def;
export const dateOnly=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x?x:'';
export const today=()=>new Date().toISOString().slice(0,10);
export function addDays(date,days){const d=dateOnly(date);if(!d)return '';return new Date(Date.parse(d)+Math.round(num(days,-3650,3650))*86400000).toISOString().slice(0,10)}
export function taskInfo(p){const t=p?.presentation?.ideas19_task||{};return {status:taskStates.includes(t.status)?t.status:'backlog',assignee:str(t.assignee),start:dateOnly(t.start),due:dateOnly(t.due),priority:['low','medium','high','urgent'].includes(t.priority)?t.priority:'medium'}}
export function cleanView(v={}){return {id:str(v.id,80),name:str(v.name,80)||'Saved view',kind:viewKinds.includes(v.kind)?v.kind:'gallery',group:['section','status','assignee'].includes(v.group)?v.group:'section',sort:['title','due','created','updated'].includes(v.sort)?v.sort:'updated',query:str(v.query,180),section:str(v.section,300),status:taskStates.includes(v.status)?v.status:'',shared:v.shared===true}}
export function viewPosts(posts,v){v=cleanView(v);const q=v.query.toLowerCase();return [...posts].filter(p=>(!v.section||p.section===v.section)&&(!v.status||taskInfo(p).status===v.status)&&(!q||[p.title,p.body,p.section,taskInfo(p).assignee,...(Array.isArray(p.presentation?.tags)?p.presentation.tags:[])].join(' ').toLowerCase().includes(q))).sort((a,b)=>v.sort==='title'?String(a.title||'').localeCompare(String(b.title||'')):v.sort==='due'?(taskInfo(a).due||'9999').localeCompare(taskInfo(b).due||'9999'):String(b[v.sort+'_at']||b.created_at).localeCompare(String(a[v.sort+'_at']||a.created_at)))}
export const groupName=(p,group)=>group==='status'?taskInfo(p).status:group==='assignee'?taskInfo(p).assignee||'Unassigned':p.section||'Unsectioned';
export function groupPosts(posts,group){const m=new Map();for(const p of posts){const k=groupName(p,group);if(!m.has(k))m.set(k,[]);m.get(k).push(p)}return [...m]}
export const triggers=['created','approved','updated'];
export const actions=['tag','section','assignee','archive','priority','deadline'];
export function cleanRule(r={}){return {id:str(r.id,80),name:str(r.name,100)||'Workflow',enabled:r.enabled===true,trigger:triggers.includes(r.trigger)?r.trigger:'created',condition:['any','contains','section','tag'].includes(r.condition)?r.condition:'any',match:str(r.match,200),action:actions.includes(r.action)?r.action:'tag',value:str(r.value,200)}}
export function matchesRule(r,old,p){
 if(!r.enabled||p.status!=='approved'||p.archived)return false;
 if(r.trigger==='created'&&old||r.trigger==='approved'&&(!old||old.status==='approved')||r.trigger==='updated'&&(!old||!['title','body','section'].some(k=>old[k]!==p[k])))return false;
 if(r.condition==='contains')return !!r.match&&[p.title,p.body].join(' ').toLowerCase().includes(r.match.toLowerCase());
 if(r.condition==='section')return p.section===r.match;
 if(r.condition==='tag')return Array.isArray(p.presentation?.tags)&&p.presentation.tags.includes(r.match);
 return r.condition==='any'
}
export function applyRules(b,old,p,{manager=true,sections=b.sections||[],now=today()}={}){
 let out={...p,presentation:{...(p.presentation||{})}};const applied=[];
 for(const raw of (Array.isArray(b.presentation?.ideas19_rules)?b.presentation.ideas19_rules:[]).slice(0,20)){
  const r=cleanRule(raw);if(!matchesRule(r,old,out))continue;
  const t=taskInfo(out);let changed=false;
  if(r.action==='tag'&&r.value){const tags=Array.isArray(out.presentation.tags)?out.presentation.tags.filter(x=>typeof x==='string'):[];const tag=r.value.slice(0,45);if(!tags.includes(tag)&&tags.length<10){out.presentation.tags=[...tags,tag];changed=true}}
  if(r.action==='section'&&(r.value===''||sections.includes(r.value))&&out.section!==r.value){out.section=r.value;changed=true}
  if(r.action==='archive'&&manager){out.archived=true;changed=true}
  if(r.action==='assignee'&&r.value&&t.assignee!==r.value){t.assignee=r.value;changed=true}
  if(r.action==='priority'&&['low','medium','high','urgent'].includes(r.value)&&t.priority!==r.value){t.priority=r.value;changed=true}
  if(r.action==='deadline'&&/^\d{1,3}$/.test(r.value)&&Number(r.value)<=365){const due=addDays(now,Number(r.value));if(!t.due&&(!t.start||t.start<=due)){t.due=due;changed=true}}
  if(changed){if(['assignee','priority','deadline'].includes(r.action))out.presentation.ideas19_task=t;applied.push(r.name)}
 }
 return {post:out,applied}
}
export function weightedMatrix(criteria,options){
 const weights=criteria.map(c=>num(c.weight,0,100)),total=weights.reduce((a,b)=>a+b,0);
 if(!total)throw Error('At least one criterion needs a positive weight');
 return options.map(o=>({...o,score:weights.reduce((n,w,i)=>n+w*num(o.scores?.[i],0,5),0)/total})).sort((a,b)=>b.score-a.score)
}
export function impactQuadrant(impact,effort){return impact>=3&&effort<=2?'Quick wins':impact>=3?'Major projects':effort<=2?'Fill-ins':'Reconsider'}
export function riskRating(likelihood,impact){const score=num(likelihood,1,5)*num(impact,1,5);return {score,level:score>=16?'Critical':score>=10?'High':score>=5?'Medium':'Low'}}
export const pestle=['Political','Economic','Social','Technological','Legal','Environmental'];
export function delphiSummary(rounds){return rounds.map((r,i)=>({round:i+1,count:r.scores.length,mean:r.scores.length?r.scores.reduce((a,b)=>a+b,0)/r.scores.length:null,spread:r.scores.length?Math.max(...r.scores)-Math.min(...r.scores):null}))}
export function criticalPath(items){
 const tasks=items.filter(x=>['task','milestone'].includes(x.kind)),by=new Map(tasks.map(x=>[x.id,x])),memo=new Map(),visiting=new Set();let cycle=false;const incomplete=[];
 function visit(x){if(memo.has(x.id))return memo.get(x.id);if(visiting.has(x.id)){cycle=true;return {duration:0,path:[]}}visiting.add(x.id);
 const a=dateOnly(x.start_date),b=dateOnly(x.due_date),duration=a&&b&&b>=a?Math.round((Date.parse(b)-Date.parse(a))/86400000)+1:1; if(!a||!b)incomplete.push(x.id);
 let dep={duration:0,path:[]};for(const id of (Array.isArray(x.dependencies)?x.dependencies:[])){const p=by.get(id);if(!p){incomplete.push(x.id);continue}const d=visit(p);if(d.duration>dep.duration)dep=d}visiting.delete(x.id);const v={duration:dep.duration+duration,path:[...dep.path,x.id]};memo.set(x.id,v);return v}
 let longest={duration:0,path:[]};for(const t of tasks){const v=visit(t);if(v.duration>longest.duration)longest=v}return {duration:cycle?0:longest.duration,path:cycle?[]:longest.path,cycle,incomplete:[...new Set(incomplete)]}
}
export function workload(items){const map=new Map();for(const i of items.filter(x=>['task','milestone'].includes(x.kind)&&x.status!=='done')){const k=i.assignee||'Unassigned',v=map.get(k)||{name:k,tasks:0,points:0,overdue:0};v.tasks++;v.points+=num(i.points,0,100);if(i.due_date&&i.due_date<today())v.overdue++;map.set(k,v)}return [...map.values()].sort((a,b)=>b.points-a.points||b.tasks-a.tasks)}
