import {csvCell} from './model.js?v=0.6.3';
import {xlsxRows} from './features.js?v=0.6.3';
const header=['Record type','Record number','Part','Parts','Title / name','Body / description','Recovery data (do not edit)'];
const keys=['format','exported_at','organisation','boards','posts','board_members','visual_objects','board_audit','comments','reactions','poll_votes','teacher_feedback','org_members','org_units','org_unit_members','org_folders','org_resources','org_roster','org_audit','org_board_versions'];
const enc=new TextEncoder(),dec=new TextDecoder();
const MAX=8_000_000;
const b64=s=>{let out='',bytes=enc.encode(s);for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out)};
const unb64=s=>dec.decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
export function backupRows(snapshot){
 const rows=[header];
 for(const key of keys){if(!Object.hasOwn(snapshot,key))continue;const list=Array.isArray(snapshot[key])?snapshot[key]:[snapshot[key]];
  if(!list.length){rows.push([key,'0','1','1','','','data:'+b64('[]')]);continue}
  list.forEach((record,i)=>{const text=b64(JSON.stringify(record)),parts=Math.ceil(text.length/12000);for(let j=0;j<parts;j++)rows.push([key,String(i+1),String(j+1),String(parts),j?'':String(record?.title??record?.name??record?.display_name??'').slice(0,12000),j?'':String(record?.body??record?.description??'').slice(0,12000),'data:'+text.slice(j*12000,(j+1)*12000)])});
 }
 return rows;
}
export function backupCsv(snapshot){return '\ufeff'+backupRows(snapshot).map(row=>row.map(csvCell).join(',')).join('\r\n')}
export function backupXlsx(snapshot){return xlsxRows(backupRows(snapshot),'IdeaBoard recovery')}
export function parseCsv(text){
 text=text.replace(/^\ufeff/,'');const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=ch}
 else if(ch==='"'&&!cell.length)quoted=true;else if(ch===','){row.push(cell);cell=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=ch}
 if(quoted)throw Error('Incomplete quoted CSV field');if(cell.length||row.length){row.push(cell);rows.push(row)}return rows;
}
export function restoreRows(rows){
 if(!rows.length||header.some((v,i)=>rows[0][i]!==v))throw Error('Choose a CSV or Excel organisation backup exported by IdeaBoard.');
 const groups=new Map(),result={};
 for(const row of rows.slice(1)){if(row.every(x=>!x))continue;const [key,idx,part,total,,,data]=row;
  if(!keys.includes(key)||!/^\d+$/.test(idx)||!/^\d+$/.test(part)||!/^\d+$/.test(total)||!data?.startsWith('data:'))throw Error('Invalid recovery row');
  let n=Number(part),t=Number(total);if(n<1||n>t||t>1000)throw Error('Invalid recovery part');const id=key+':'+idx;let g=groups.get(id);if(!g){g={key,idx:Number(idx),total:t,parts:new Map()};groups.set(id,g)}if(g.total!==t||g.parts.has(n))throw Error('Duplicate recovery part');g.parts.set(n,data.slice(5));
 }
 for(const g of [...groups.values()].sort((a,b)=>a.idx-b.idx)){if(g.parts.size!==g.total)throw Error('Missing recovery part');const text=Array.from({length:g.total},(_,i)=>g.parts.get(i+1)).join(''),record=JSON.parse(unb64(text));
  if(['format','exported_at','organisation'].includes(g.key)){if(Object.hasOwn(result,g.key))throw Error('Duplicate recovery metadata');result[g.key]=record}else{result[g.key]??=[];if(g.idx===0){if(!Array.isArray(record)||record.length)throw Error('Invalid empty recovery record')}else result[g.key].push(record)}
 }
 return validateBackup(result);
}
function validateBackup(backup){if(backup?.format!=='ideaboard-org-export-v1'||!Array.isArray(backup.boards)||!Array.isArray(backup.posts)||enc.encode(JSON.stringify(backup)).length>2_000_000)throw Error('Invalid or oversized IdeaBoard organisation backup (2 MB recovery limit).');return backup}
export async function unzipEntry(bytes,name){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;
 for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(view.getUint32(p,true)===0x06054b50){end=p;break}
 if(end<0)throw Error('Invalid Excel workbook');
 let pos=view.getUint32(end+16,true),count=view.getUint16(end+10,true);
 for(let i=0;i<count;i++){if(pos+46>bytes.length||view.getUint32(pos,true)!==0x02014b50)throw Error('Invalid workbook directory');const method=view.getUint16(pos+10,true),packed=view.getUint32(pos+20,true),size=view.getUint32(pos+24,true),n=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true),off=view.getUint32(pos+42,true),entry=dec.decode(bytes.subarray(pos+46,pos+46+n));pos+=46+n+extra+comment;
  if(entry!==name)continue;if(size>MAX||packed>MAX||off+30>bytes.length||view.getUint32(off,true)!==0x04034b50)throw Error('Invalid or oversized worksheet');const start=off+30+view.getUint16(off+26,true)+view.getUint16(off+28,true);if(start+packed>bytes.length)throw Error('Truncated worksheet');const data=bytes.subarray(start,start+packed);
  if(method===0)return dec.decode(data);if(method!==8||typeof DecompressionStream!=='function')throw Error('Unsupported workbook compression. Export a fresh IdeaBoard Excel backup.');
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let result=[],total=0;try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>MAX)throw Error('Worksheet exceeds recovery limit');result.push(value)}}finally{await reader.cancel().catch(()=>{})}return new TextDecoder().decode(await new Blob(result).arrayBuffer());
 }
 return null;
}
function xml(s){if(!s||/<!DOCTYPE/i.test(s))throw Error('Invalid Excel XML');const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid Excel XML');return doc}
const descendants=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
export async function parseXlsx(bytes,columns=header.length){
 const sheet=xml(await unzipEntry(bytes,'xl/worksheets/sheet1.xml')),shared=await unzipEntry(bytes,'xl/sharedStrings.xml'),strings=shared?descendants(xml(shared),'si').map(si=>descendants(si,'t').map(t=>t.textContent).join('')):[];
 return descendants(sheet,'row').map(row=>{const cells=[];for(const c of descendants(row,'c')){const ref=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];if(!ref)continue;let col=0;for(const ch of ref)col=col*26+ch.charCodeAt(0)-64;if(col>columns)continue;if(descendants(c,'f').length)throw Error('Formulas are not valid recovery cells');let t=c.getAttribute('t'),value=descendants(c,'v')[0]?.textContent??'';cells[col-1]=t==='inlineStr'?descendants(c,'t').map(x=>x.textContent).join(''):t==='s'?strings[Number(value)]??'':value}return Array.from({length:columns},(_,i)=>cells[i]??'')});
}
export async function readOrganisationBackup(file,format){
 if(!file||file.size>MAX)throw Error('Choose an IdeaBoard backup file under 8 MB.');
 if(format==='csv')return restoreRows(parseCsv(await file.text()));
 if(format==='xlsx')return restoreRows(await parseXlsx(new Uint8Array(await file.arrayBuffer())));
 if(format==='json')return validateBackup(JSON.parse(await file.text()));
 throw Error('Select the backup file format.');
}
