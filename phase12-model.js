// Formula evaluation uses a bounded grammar, no eval, no external references.
export function columnLabel(i){let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
function columnNumber(s){let n=0;for(const c of s)n=n*26+c.charCodeAt(0)-64;return n-1}
export function computeCell(grid,r,c,stack=new Set(),budget={left:10000,cache:new Map()}){
 if(--budget.left<0)return "#LIMIT!";
 const val=String(grid[r]?.[c]??'');if(!val.startsWith('='))return val;
 const key=r+':'+c;if(stack.has(key)||stack.size>=64)return '#CYCLE!';if(budget.cache.has(key))return budget.cache.get(key);
 const seen=new Set(stack).add(key);
 try{
 const formula=val.slice(1).toUpperCase().replace(/\s+/g,'');if(formula.length>500)throw Error();
 const tokens=formula.match(/\d+(?:\.\d+)?|[A-Z]+[1-9]\d*|[A-Z]+|[()+*/,:-]/g)||[];
 if(tokens.join('')!==formula||tokens.length>180)throw Error();
 let i=0;
 const ref=s=>{const m=/^([A-Z]+)([1-9]\d*)$/.exec(s);if(!m)throw Error();return [Number(m[2])-1,columnNumber(m[1])]};
 const raw=(rr,cc)=>{if(rr<0||cc<0||rr>=grid.length||cc>=(grid[rr]?.length||0))throw Error('#REF!');const x=computeCell(grid,rr,cc,seen,budget);if(String(x).startsWith('#'))throw Error(x);return x};
 const num=x=>{if(String(x).trim()==='')return 0;const n=Number(x);if(!Number.isFinite(n))throw Error('#VALUE!');return n};
 const range=(a,b)=>{const [ar,ac]=ref(a),[br,bc]=ref(b),out=[];if((Math.abs(br-ar)+1)*(Math.abs(bc-ac)+1)>5000)throw Error();for(let rr=Math.min(ar,br);rr<=Math.max(ar,br);rr++)for(let cc=Math.min(ac,bc);cc<=Math.max(ac,bc);cc++)out.push(raw(rr,cc));return out};
 function atom(){const t=tokens[i++];if(t==='-')return -atom();if(t==='+')return atom();if(t==='('){const n=expr();if(tokens[i++]!==')')throw Error();return n}
 if(/^\d/.test(t||''))return Number(t);
 if(/^[A-Z]+\d+$/.test(t||''))return num(raw(...ref(t)));
 if(['SUM','AVERAGE','COUNT','MIN','MAX'].includes(t)&&tokens[i++]==='('){let values=[];do{if(tokens[i]&&/^[A-Z]+\d+$/.test(tokens[i])&&tokens[i+1]===':'){const a=tokens[i];i+=2;values.push(...range(a,tokens[i++]));}else values.push(expr());if(tokens[i]!==',')break;i++}while(i<tokens.length);if(tokens[i++]!==')')throw Error();const ns=values.filter(v=>String(v).trim()!==''&&Number.isFinite(Number(v))).map(Number);if(t==='COUNT')return ns.length;if(t==='SUM')return ns.reduce((a,b)=>a+b,0);if(!ns.length)throw Error('#DIV/0!');return t==='AVERAGE'?ns.reduce((a,b)=>a+b,0)/ns.length:t==='MIN'?Math.min(...ns):Math.max(...ns)}
 throw Error()}
 function term(){let n=atom();while(['*','/'].includes(tokens[i])){const op=tokens[i++],v=atom();if(op==='/'&&v===0)throw Error('#DIV/0!');n=op==='*'?n*v:n/v}return n}
 function expr(){let n=term();while(['+','-'].includes(tokens[i])){const op=tokens[i++],v=term();n=op==='+'?n+v:n-v}return n}
 const result=expr();if(i!==tokens.length||!Number.isFinite(result))throw Error();const computed=Number(result.toPrecision(12));budget.cache.set(key,computed);return computed;
 }catch(e){return /^#/.test(e.message)?e.message:'#ERROR!'}
}
export const parseClipboard=text=>String(text).replace(/\r\n/g,'\n').replace(/\r/g,'\n').replace(/\n$/,'').split('\n').slice(0,100).map(r=>r.split('\t').slice(0,50));
export const cellStyle=v=>{const c=v||{};return (c.bold?'font-weight:700;':'')+(c.align==='right'?'text-align:right;':c.align==='center'?'text-align:center;':'')+(/^#[0-9a-f]{6}$/i.test(c.color||'')?'color:'+c.color+';':'')+(/^#[0-9a-f]{6}$/i.test(c.background||'')?'background:'+c.background+';':'')};
export const folderPath=v=>String(v??'').split('/').map(x=>x.trim()).filter(Boolean).slice(0,8).map(x=>x.slice(0,60)).join('/');
export const safeSettings=b=>Object.fromEntries(['title','description','layout','color'].map(k=>[k,b[k]]));
export function applyMarks(view,events){const result=new Map();for(const e of events){if(e.kind!=='format'||!['bold','italic','underline','strike','heading1','heading2','code','quote'].includes(e.payload?.mark))continue;for(const id of (Array.isArray(e.payload.ids)?e.payload.ids:[]).slice(0,2000)){let m=result.get(id);if(!m)result.set(id,m=new Set());if(e.payload.on!==false)m.add(e.payload.mark);else m.delete(e.payload.mark)}}return Array.from(view.text).map((char,i)=>({char,marks:[...(result.get(view.ids[i])||[])].sort()}))}
export function anchorSelection(view,start,end){const before=Array.from(view.text.slice(0,start)).length,count=Array.from(view.text.slice(start,end)).length;return {ids:view.ids.slice(before,before+count),quote:view.text.slice(start,end),index:before}}
export function resolveAnchor(view,ids){if(!Array.isArray(ids)||!ids.length)return null;const start=view.ids.indexOf(ids[0]);if(start<0||!ids.every((id,i)=>view.ids[start+i]===id))return null;const chars=Array.from(view.text);return {start:chars.slice(0,start).join('').length,end:chars.slice(0,start+ids.length).join('').length}}
export function contentBackup(board,posts,objects,uuid){
 // Content-only private recovery copy. No identities, sharing keys, storage paths or audit data.
 const b={id:uuid,title:String(board.title||'Untitled board').slice(0,300),description:String(board.description||'').slice(0,4000),layout:board.layout,color:board.color,sections:Array.isArray(board.sections)?board.sections:[],fields:Array.isArray(board.fields)?board.fields:[],presentation:{...(board.presentation||{})},visibility:'private',favorite:false,archived:false,ai_enabled:false};
 delete b.presentation.recycle;delete b.presentation.classroom;delete b.presentation.links;
 const clean=(o,fields)=>Object.fromEntries(fields.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 const p=posts.slice(0,1000).map(x=>({...clean(x,['id','section','title','body','body_html','color','url','author','status','pinned','created_at','x','y','location','lat','lng','position','answers','poll','presentation','archived','publish_at']),board_id:uuid,media_path:'',media_name:'',media_type:'',attachments:[]}));
 const v=objects.slice(0,1000).map(x=>({...clean(x,['id','section','kind','x','y','w','h','z','color','body','payload']),board_id:uuid}));
 return {format:'ideasboard-content-v1',board:b,posts:p,visual_objects:v}
}
