import {escapeHtml as e} from './model.js?v=1.4.8';
export const templates={
 'Brainstorming':['Ideas','Questions','Next steps'],
 'Lesson reflection':['What I learnt','Questions','Next steps'],
 'Project planning':['To do','In progress','Done'],
 'Group discussion':['Group 1','Group 2','Group 3','Group 4'],
 'Exit ticket':['Responses'],
 'Visual brainstorm':['Ideas'],
 'Concept map':['Concepts'],
 'Geography exploration':['Observations','Questions','Evidence']
};
export function rich(value){return e(value).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<em>$1</em>').replace(/\n/g,'<br>')}
export function roleFor(b,members,u){return b.owner_id===u?'owner':members.find(m=>m.board_id===b.id&&m.user_id===u)?.role||(b.visibility==='write'?'writer':b.visibility==='read'?'reader':'none')}
export function scopedSections(b,members,u){const scope=members.find(m=>m.board_id===b.id&&m.user_id===u)?.section_name;return scope?[scope]:b.sections}
// Legacy posts have no explicit position. Give them stable, closely spaced
// ranks near zero so an individual post can move between them without changing
// another collaborator's permission-protected row.
export function postOrderRank(p){
 if(p.position!=null&&Number.isFinite(Number(p.position)))return Number(p.position);
 const time=Date.parse(p.created_at)||0;
 let hash=0;for(const c of String(p.id||''))hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 return time/1e18+(hash%1000)/1e21;
}
export function comparePostOrder(a,b){return Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||postOrderRank(a)-postOrderRank(b)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id))}
export function gridDropRank(posts,sourceId,targetId,after=false){
 const source=posts.find(p=>p.id===sourceId),target=posts.find(p=>p.id===targetId);
 if(!source||!target||source.id===target.id||Boolean(source.pinned)!==Boolean(target.pinned))return null;
 const group=posts.filter(p=>p.id!==sourceId&&Boolean(p.pinned)===Boolean(source.pinned)).sort(comparePostOrder);
 let index=group.findIndex(p=>p.id===targetId)+(after?1:0);
 let left=group[index-1],right=group[index];
 // In the rare case of identical explicit ranks, use the edge of that tied
 // group instead of modifying other authors' records.
 if(left&&right&&postOrderRank(left)===postOrderRank(right)){
   const equal=postOrderRank(left);
   if(after){while(index<group.length&&postOrderRank(group[index])===equal)index++}
   else{while(index>0&&postOrderRank(group[index-1])===equal)index--}
   left=group[index-1];right=group[index];
 }
 const lo=left?postOrderRank(left):null,hi=right?postOrderRank(right):null;
 if(lo==null&&hi==null)return 0;
 if(lo==null)return hi-Math.max(1,Math.abs(hi)*1e-9);
 if(hi==null)return lo+Math.max(1,Math.abs(lo)*1e-9);
 const mid=lo+(hi-lo)/2;return mid>lo&&mid<hi?mid:null;
}
export function filteredPosts(posts,b,q,u,manager,filters={}){return posts.filter(p=>p.board_id===b.id&&Boolean(p.archived)===Boolean(filters.archived==='true')&&(manager||p.user_id===u||((!b.blind||posts.some(x=>x.board_id===b.id&&x.user_id===u&&(!x.publish_at||Date.parse(x.publish_at)<=Date.now())))&&!b.submissions_only&&b.presentation?.classroom?.reveal!==false&&p.status==='approved'&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now())))&&[p.title,p.body,p.author,p.section,(Array.isArray(p.presentation?.tags)?p.presentation.tags:[]).join(' '),JSON.stringify(Object.fromEntries(Object.entries(p.answers||{}).filter(([label])=>(b.fields||[]).some(f=>(typeof f==='string'?f:f.label)===label))))].join(' ').toLowerCase().includes(q.toLowerCase())&&(!filters.section||p.section===filters.section)&&(!filters.status||p.status===filters.status)&&(!filters.author||p.author.toLowerCase().includes(filters.author.toLowerCase()))).sort(comparePostOrder)}
// Dashboard previews are independent of the active board's search/filter controls.
export function boardPreviewPosts(posts,b,u,manager,scope=null){
 return filteredPosts(posts,b,'',u,manager,{}).filter(p=>(!scope||p.section===scope)&&p.status==='approved'&&(!p.publish_at||Date.parse(p.publish_at)<=Date.now())).sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||String(b.created_at).localeCompare(String(a.created_at))).slice(0,2);
}
const enc=new TextEncoder();
function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function zip(files){let output=[], central=[], offset=0;const bytes=(n)=>new Uint8Array(n);for(const [name,value] of Object.entries(files)){const k=enc.encode(name),v=enc.encode(value),sum=crc(v),h=bytes(30),d=new DataView(h.buffer);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,sum,true);d.setUint32(18,v.length,true);d.setUint32(22,v.length,true);d.setUint16(26,k.length,true);output.push(h,k,v);const c=bytes(46),z=new DataView(c.buffer);z.setUint32(0,0x02014b50,true);z.setUint16(4,20,true);z.setUint16(6,20,true);z.setUint32(16,sum,true);z.setUint32(20,v.length,true);z.setUint32(24,v.length,true);z.setUint16(28,k.length,true);z.setUint32(42,offset,true);central.push(c,k);offset+=h.length+k.length+v.length}const end=bytes(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,Object.keys(files).length,true);d.setUint16(10,Object.keys(files).length,true);d.setUint32(12,central.reduce((n,a)=>n+a.length,0),true);d.setUint32(16,offset,true);const parts=[...output,...central,end],r=bytes(parts.reduce((n,a)=>n+a.length,0));let pos=0;for(const p of parts){r.set(p,pos);pos+=p.length}return r}
export function xlsx(posts,b=null){return xlsxRows([['Title','Body','Author','Section','Status','Created','URL','Custom fields','Latitude','Longitude'],...posts.map(p=>[p.title,p.body,p.author,p.section,p.status,p.created_at,p.url,JSON.stringify(b?Object.fromEntries(Object.entries(p.answers||{}).filter(([label])=>(b.fields||[]).some(f=>(typeof f==='string'?f:f.label)===label))):p.answers||{}),p.lat,p.lng])]);}
function excelColumn(i){let label='';for(i++;i>0;i=Math.floor((i-1)/26))label=String.fromCharCode(65+(i-1)%26)+label;return label}
export function xlsxRows(rows,sheetName='Posts'){const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+excelColumn(j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+e(String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))+'</t></is></c>').join('')+'</row>').join('');return zip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>','_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+e(sheetName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>','xl/worksheets/sheet1.xml':'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sheet+'</sheetData></worksheet>'})}
// QR Model 2, version 5-L, byte mode, fixed mask 0. Local generation keeps invitation codes private.
export function qrMatrix(value){
 const input=enc.encode(value);if(input.length>106)throw Error('QR link too long; use joining code');
 const bits=[];const append=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)};
 append(4,4);append(input.length,8);for(const x of input)append(x,8);append(0,Math.min(4,864-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));for(let i=0;data.length<108;i++)data.push(i%2?17:236);
 const mul=(a,b)=>{let r=0;while(b){if(b&1)r^=a;a=(a<<1)^((a&128)?285:0);b>>>=1}return r};
 let gen=[1],root=1;for(let i=0;i<26;i++){const g=new Array(gen.length+1).fill(0);gen.forEach((v,j)=>{g[j]^=v;g[j+1]^=mul(v,root)});gen=g;root=mul(root,2)}
 const rem=[...data,...new Array(26).fill(0)];for(let i=0;i<data.length;i++){const f=rem[i];for(let j=0;j<gen.length;j++)rem[i+j]^=mul(gen[j],f)}
 const code=[...data,...rem.slice(108)],n=37,m=Array.from({length:n},()=>Array(n).fill(null));const put=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)m[y][x]=v?1:0};
 for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));put(cx+dx,cy+dy,d!==2&&d!==4)}
 for(let i=8;i<n-8;i++){put(i,6,i%2===0);put(6,i,i%2===0)}
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)put(30+x,30+y,Math.max(Math.abs(x),Math.abs(y))!==1);
 const format=0x77c4;const bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)put(8,i,bit(i));put(8,7,bit(6));put(8,8,bit(7));put(7,8,bit(8));for(let i=9;i<15;i++)put(14-i,8,bit(i));
 for(let i=0;i<8;i++)put(n-1-i,8,bit(i));for(let i=8;i<15;i++)put(8,n-15+i,bit(i));put(8,n-8,1);
 let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;const up=((right+1)&2)===0;for(let v=0;v<n;v++){const y=up?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(m[y][x]!==null)continue;const b=k<code.length*8?(code[k>>>3]>>>(7-k%8))&1:0;k++;put(x,y,b^((x+y)%2===0));}}}return m
}
export function qrSvg(value){const matrix=qrMatrix(value);let path='';matrix.forEach((row,y)=>row.forEach((cell,x)=>{if(cell)path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'}));return '<svg class="join-qr" viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Invitation QR code"><rect width="45" height="45" fill="white"/><path d="'+path+'" fill="black"/></svg>'}

