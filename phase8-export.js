import {zip} from './features.js?v=0.8.0';
import {escapeHtml as xml} from './model.js?v=0.8.0';
const ns='http://schemas.openxmlformats.org/presentationml/2006/main',a='http://schemas.openxmlformats.org/drawingml/2006/main',r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels=x=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+x.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+r+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
const shapeTree='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const textBox=(id,text,y,sz)=>'<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Text '+id+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="'+y+'"/><a:ext cx="11277600" cy="'+(id===2?1000000:5000000)+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>'+String(text??'').slice(0,3000).split('\n').map(line=>'<a:p><a:r><a:rPr lang="en-US" sz="'+sz+'"/><a:t>'+xml(line.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))+'</a:t></a:r></a:p>').join('')+'</p:txBody></p:sp>';
const wrapper=(tag,body)=>'<p:'+tag+' xmlns:p="'+ns+'" xmlns:a="'+a+'" xmlns:r="'+r+'">'+body+'</p:'+tag+'>';
export function presentationFile(title,posts){
 const items=[{title,body:'ideasBoard'},...posts.map(p=>({title:p.title||'Untitled',body:p.body||''}))].slice(0,101),files={};
 const overrides=[['/ppt/presentation.xml','presentation.main'],['/ppt/slideMasters/slideMaster1.xml','slideMaster'],['/ppt/slideLayouts/slideLayout1.xml','slideLayout'],...items.map((_,i)=>['/ppt/slides/slide'+(i+1)+'.xml','slide'])];
 files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+overrides.map(([p,t])=>'<Override PartName="'+p+'" ContentType="application/vnd.openxmlformats-officedocument.presentationml.'+t+'+xml"/>').join('')+'</Types>';
 files['_rels/.rels']=rels([['rId1','officeDocument','ppt/presentation.xml']]);
 files['ppt/presentation.xml']=wrapper('presentation','<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+items.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/>');
 files['ppt/_rels/presentation.xml.rels']=rels([['rId1','slideMaster','slideMasters/slideMaster1.xml'],...items.map((_,i)=>['rId'+(i+2),'slide','slides/slide'+(i+1)+'.xml'])]);
 const clr='<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>';
 files['ppt/slideMasters/slideMaster1.xml']=wrapper('sldMaster','<p:cSld><p:spTree>'+shapeTree+'</p:spTree></p:cSld>'+clr+'<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles/>');
 files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml']]);
 files['ppt/slideLayouts/slideLayout1.xml']=wrapper('sldLayout','<p:cSld name="Blank"><p:spTree>'+shapeTree+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>');
 files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=rels([['rId1','slideMaster','../slideMasters/slideMaster1.xml']]);
 items.forEach((p,i)=>{const n=i+1;files['ppt/slides/slide'+n+'.xml']=wrapper('sld','<p:cSld><p:spTree>'+shapeTree+textBox(2,p.title,457200,3600)+textBox(3,p.body,1600200,2200)+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>');files['ppt/slides/_rels/slide'+n+'.xml.rels']=rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml']])});
 return zip(files)
}
