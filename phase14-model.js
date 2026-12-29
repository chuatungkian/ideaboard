export const modes=['simple','standard','power'];
export const normalizeMode=value=>modes.includes(value)?value:'standard';
export const modeDescriptions={simple:'Essential creation, posting and collaboration',standard:'Everyday collaboration with contextual tools',power:'Expanded tools for advanced work'};
export const templateGroups={
 'Brainstorming':'Brainstorm','Lesson reflection':'Teach & learn','Project planning':'Manage projects','Group discussion':'Teach & learn','Exit ticket':'Collect feedback','Visual brainstorm':'Visualise ideas','Concept map':'Visualise ideas','Geography exploration':'Teach & learn','Team writing':'Write together','Survey design':'Collect feedback','Spreadsheet':'Manage projects'
};
export const contextualActions={
 Columns:[['sections-manage','Manage sections','layers']],Grid:[['filters','Filter posts','filter']],Wall:[['filters','Filter posts','filter']],Rows:[['filters','Filter posts','filter']],Stream:[['filters','Filter posts','filter']],Freeform:[['filters','Filter posts','filter']],Timeline:[['p13-projects','Plan tasks','history']],Table:[['p13-projects','Project planner','layers']],Map:[['add','Pin a location','pin']],Whiteboard:[['p13-knowledge','Connect ideas','layers']],'Mind Map':[['p13-knowledge','Connect ideas','layers']]
};
export function searchCommands(items,q=''){const words=String(q).toLowerCase().trim().split(/\s+/).filter(Boolean);return items.filter(x=>words.every(w=>(x.label+' '+(x.keywords||'')).toLowerCase().includes(w)))}
export function preferenceKey(account,workspace){return 'ib-p14-ui:'+encodeURIComponent(account||'local')+':'+encodeURIComponent(workspace||'personal')}
export function readPreferences(storage,account,workspace){try{const raw=JSON.parse(storage.getItem(preferenceKey(account,workspace))||'{}');return {mode:normalizeMode(raw.mode),pins:[...new Set((Array.isArray(raw.pins)?raw.pins:[]).filter(x=>typeof x==='string'&&/^[a-z0-9-]{1,60}$/.test(x)))].slice(0,6),dismissed:raw.dismissed===true}}catch{return {mode:'standard',pins:[],dismissed:false}}}
export function setPreferences(storage,account,workspace,patch){const prev=readPreferences(storage,account,workspace),next={...prev,...patch};try{storage.setItem(preferenceKey(account,workspace),JSON.stringify(next))}catch{}return next}
export function allowedPins(pins,commands){return pins.flatMap(id=>{const item=commands.find(x=>x.id===id);return item?[item]:[]})}
export function fileSelection(existing,added,{max=10,maxBytes=20*1024*1024}={}){const out=[...existing];for(const file of added){if(!file||!file.size)continue;if(file.size>maxBytes)throw Error('Maximum file size is 20 MB');if(out.length>=max)throw Error('Maximum 10 attachments');out.push(file)}return out}
