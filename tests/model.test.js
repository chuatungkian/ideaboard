import test from 'node:test';import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import {board,post,visiblePosts,escapeHtml,safeUrl,csv,layouts} from '../model.js';
test('eleven layouts; defaults private',()=>{assert.equal(layouts.length,11);assert.equal(board().visibility,'private')});
test('visibility, search and pin ordering',()=>{const b=board();const a=post(b.id,'Ideas','Alpha',''),c=post(b.id,'Ideas','Beta',''),d=post(b.id,'Ideas','Alpha secret','');c.pinned=true;d.status='pending';assert.equal(visiblePosts([a,c,d],b,'',false)[0],c);assert.deepEqual(visiblePosts([a,c,d],b,'alpha',false),[a]);assert.equal(visiblePosts([a,c,d],b,'alpha',true).length,2)});
test('safe content and links',()=>{assert.equal(escapeHtml('<script>"'), '&lt;script&gt;&quot;');assert.equal(safeUrl('javascript:alert(1)'),'');assert.equal(safeUrl('https://example.com'),'https://example.com/')});
test('CSV escapes quotes and spreadsheet formula',()=>{let p=post(board().id,'Ideas','=1+1','a,"b"');const result=csv([p]);assert.match(result,/"'=1\+1"/);assert.match(result,/"a,""b"""/)});

test('fresh boards start without named sections or custom fields in every layout',()=>{for(const layout of layouts){let b=board('Blank',layout);assert.deepEqual(b.sections,[]);assert.deepEqual(b.fields,[]);assert.equal(post(b.id).section,'')}});

test('random display names use allowed lowercase space and fruit pairs without immediate repeats',async()=>{const {randomDisplayName,spaceNames,fruitNames}=await import('../model.js');const first=randomDisplayName('',()=>0);assert.equal(first,'orionbanana');assert.notEqual(randomDisplayName(first,()=>0),first);for(let i=0;i<100;i++){const name=randomDisplayName();assert.ok(spaceNames.some(space=>fruitNames.some(fruit=>name===space+fruit)));assert.match(name,/^[a-z]+$/)}});
test('local deletion mirrors board and post cascades without touching other boards',async()=>{const {withoutBoard}=await import('../model.js');const data={boards:[{id:'b'},{id:'keep'}],posts:[{id:'p',board_id:'b'},{id:'q',board_id:'keep'}],comments:[{post_id:'p'},{post_id:'q'}],reactions:[{post_id:'p'}],poll_votes:[{post_id:'p'}],visual_objects:[{board_id:'b'},{board_id:'keep'}],board_invites:[{board_id:'b'}],board_members:[{board_id:'b'}],org_board_versions:[{board_id:'b'}]};const out=withoutBoard(data,'b');assert.deepEqual(out.boards,[{id:'keep'}]);assert.deepEqual(out.posts,[{id:'q',board_id:'keep'}]);assert.deepEqual(out.comments,[{post_id:'q'}]);assert.equal(out.reactions.length,0);assert.equal(out.poll_votes.length,0);assert.equal(out.visual_objects.length,1);assert.equal(out.board_invites.length,0);assert.equal(out.board_members.length,0);assert.equal(out.org_board_versions.length,0);assert.equal(data.boards.length,2)});

test('legacy app links resolve to ideate without changing hashes or unrelated destinations',()=>{
 const base='https://chuatungkian.github.io';
 for(const path of ['/ideaboard/','/ideasboard/','/ideas/index.html']) {
  assert.equal(safeUrl(base+path+'#join=AB12CD34'),base+'/ideate/#join=AB12CD34');
  assert.equal(safeUrl(base+path+'?foo=bar#post=abc'),base+'/ideate/?foo=bar#post=abc');
 }
 assert.equal(safeUrl('https://example.org/ideasboard/#join=AB12CD34'),'https://example.org/ideasboard/#join=AB12CD34');
 assert.equal(safeUrl(base+'/ideasboard/other'),base+'/ideasboard/other');
 assert.equal(safeUrl(base+'/ideas/publication.html?id=legacy&embed=1#publication-2'),base+'/ideate/publication.html?id=legacy&embed=1#publication-2');
 assert.equal(safeUrl('https://example.org/ideas/publication.html?id=legacy'),'https://example.org/ideas/publication.html?id=legacy');
});

test('the ideate manifest preserves the installed app identity and entry path',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../manifest.webmanifest',import.meta.url),'utf8'));
 assert.equal(manifest.name,'ideate');
 assert.equal(manifest.short_name,'ideate');
 assert.equal(manifest.id,'./');
 assert.equal(manifest.start_url,'./');
 assert.equal(manifest.share_target.action,'./');
});
