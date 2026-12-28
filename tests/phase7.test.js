import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachments,appearanceStyle,tags,youtubeId,linkCard,highlight,mathML,importRows} from '../phase7.js';
import {filteredPosts} from '../features.js';
test('old and new attachments preserve legacy media',()=>{assert.equal(attachments({media_path:'legacy',media_name:'old.png'})[0].media_path,'legacy');assert.equal(attachments({attachments:[{media_path:'new'}],media_path:'legacy'})[0].media_path,'new')});
test('untrusted URL and styling are constrained',()=>{assert.equal(linkCard('javascript:alert(1)'),'');assert.equal(youtubeId('https://youtube.com.evil.example/watch?v=abcdefghijk'),'');assert.equal(youtubeId('https://youtu.be/abcdefghijk'),'abcdefghijk');assert.equal(appearanceStyle({presentation:{gradient:'red;display:none'}}),'');assert.match(appearanceStyle({color:'#123456',presentation:{gradient:'#aabbcc'}}),/linear-gradient/)});
test('code and mathematical content escape markup',()=>{assert.match(highlight('<script>const x=1</script>'),/&lt;script&gt;/);assert.match(mathML('\\frac{1}{2}'),/<mfrac>/);assert.doesNotMatch(mathML('<script>'),/<script>/);assert.match(mathML('x^2'),/<msup>/)});
test('spreadsheet imports only known fields and sections',()=>{const [r]=importRows([['Title','Body','Section','URL','Tags','user_id','status'],['One','Two','missing','javascript:bad','a,a,b','victim','approved']],['Ideas','']);assert.equal(r.section,'');assert.equal(r.url,'');assert.deepEqual(r.presentation.tags,['a','b']);assert.equal(r.user_id,undefined);assert.equal(r.status,undefined);assert.throws(()=>importRows([['Other'],['x']],[]));assert.equal(tags('a,a,b').length,2)});
test('archive filter separates active and archived posts',()=>{const b={id:'b'},p={board_id:'b',title:'a',author:'X',created_at:'2026-01-01',status:'approved'},posts=[{...p,id:'a'},{...p,id:'z',archived:true}];assert.deepEqual(filteredPosts(posts,b,'','u',true).map(p=>p.id),['a']);assert.deepEqual(filteredPosts(posts,b,'','u',true,{archived:'true'}).map(p=>p.id),['z'])});

test('board menus fit left, right and bottom viewport edges',async()=>{
 const {menuPlacement}=await import('../phase7.js');
 const viewport={left:0,top:0,width:854,height:808};
 const left=menuPlacement({left:28,top:220,bottom:260},{width:192,height:160},viewport);
 assert.equal(left.left,28);assert.ok(left.left+left.width<=842);
 const right=menuPlacement({left:780,top:220,bottom:260},{width:260,height:160},viewport);
 assert.equal(right.left,582);
 const bottom=menuPlacement({left:28,top:725,bottom:760},{width:192,height:180},viewport);
 assert.equal(bottom.upwards,true);assert.ok(bottom.top+bottom.maxHeight<=725);
 const narrow=menuPlacement({left:5,top:100,bottom:140},{width:500,height:1000},{left:0,top:0,width:320,height:400});
 assert.equal(narrow.width,296);assert.ok(narrow.top+narrow.maxHeight<=388);
});

test('rich formatting restricts font, sizes and colours to safe values',async()=>{
 const {safeRichColor,safeRichFont,safeRichSize}=await import('../phase7.js');
 assert.equal(safeRichColor('#123456'),'#123456');
 assert.equal(safeRichColor('rgb(18, 52, 86)'),'rgb(18,52,86)');
 assert.equal(safeRichColor('rgb(999,0,0)'),'');
 assert.equal(safeRichColor('url(https://example.com/)'),'');
 assert.equal(safeRichFont('"Times New Roman"'),'Times New Roman');
 assert.equal(safeRichFont('Arial;position:fixed'),'');
 assert.equal(safeRichSize('5'),'24px');
 assert.equal(safeRichSize('9999px'),'');
});

test('grid drag ranks place posts between legacy cards, respect pin groups and preserve stable order',async()=>{
 const {comparePostOrder,gridDropRank}=await import('../features.js');
 const posts=['a','b','c','d'].map((id,i)=>({id,created_at:'2026-01-01T00:00:0'+i+'Z',position:null,pinned:false}));
 const position=gridDropRank(posts,'d','b',false);
 assert.equal(typeof position,'number');
 assert.deepEqual(posts.map(p=>p.id==='d'?{...p,position}:p).sort(comparePostOrder).map(p=>p.id),['a','d','b','c']);
 const bottom=gridDropRank(posts,'a','d',true);
 assert.deepEqual(posts.map(p=>p.id==='a'?{...p,position:bottom}:p).sort(comparePostOrder).map(p=>p.id),['b','c','d','a']);
 const pinned=[...posts,{id:'p',pinned:true,position:0}];
 assert.equal(gridDropRank(pinned,'a','p',false),null);
 assert.equal(gridDropRank(posts,'a','a',true),null);
});
