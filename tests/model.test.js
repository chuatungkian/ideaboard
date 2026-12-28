import test from 'node:test';import assert from 'node:assert/strict';import {board,post,visiblePosts,escapeHtml,safeUrl,csv,layouts} from '../model.js';
test('eleven layouts; defaults private',()=>{assert.equal(layouts.length,11);assert.equal(board().visibility,'private')});
test('visibility, search and pin ordering',()=>{const b=board();const a=post(b.id,'Ideas','Alpha',''),c=post(b.id,'Ideas','Beta',''),d=post(b.id,'Ideas','Alpha secret','');c.pinned=true;d.status='pending';assert.equal(visiblePosts([a,c,d],b,'',false)[0],c);assert.deepEqual(visiblePosts([a,c,d],b,'alpha',false),[a]);assert.equal(visiblePosts([a,c,d],b,'alpha',true).length,2)});
test('safe content and links',()=>{assert.equal(escapeHtml('<script>"'), '&lt;script&gt;&quot;');assert.equal(safeUrl('javascript:alert(1)'),'');assert.equal(safeUrl('https://example.com'),'https://example.com/')});
test('CSV escapes quotes and spreadsheet formula',()=>{let p=post(board().id,'Ideas','=1+1','a,"b"');const result=csv([p]);assert.match(result,/"'=1\+1"/);assert.match(result,/"a,""b"""/)});

test('fresh boards start without named sections or custom fields in every layout',()=>{for(const layout of layouts){let b=board('Blank',layout);assert.deepEqual(b.sections,[]);assert.deepEqual(b.fields,[]);assert.equal(post(b.id).section,'')}});
