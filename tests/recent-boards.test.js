import test from 'node:test';
import assert from 'node:assert/strict';
import {readRecent,rememberRecent,recentlyViewed} from '../recent-boards.js';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),map}};
test('recent visits are unique, in most-recent order, and capped at 30',()=>{
 const s=storage();for(let i=0;i<35;i++)rememberRecent(s,'local',null,String(i));
 rememberRecent(s,'local',null,'15');
 const ids=readRecent(s,'local',null);assert.equal(ids.length,30);assert.equal(ids[0],'15');assert.equal(ids[1],'34');assert.equal(new Set(ids).size,30);
});
test('recent history is isolated by account and workspace and stores only IDs',()=>{
 const s=storage();rememberRecent(s,'a','org-a','b1');rememberRecent(s,'a',null,'b2');rememberRecent(s,'b','org-a','b3');
 assert.deepEqual(readRecent(s,'a','org-a'),['b1']);assert.deepEqual(readRecent(s,'a',null),['b2']);assert.deepEqual(readRecent(s,'b','org-a'),['b3']);assert.deepEqual(readRecent(s,'local','org-a'),[]);
 assert.deepEqual([...s.map.values()].map(JSON.parse),[['b1'],['b2'],['b3']]);
});
test('recent view excludes archived, deleted and inaccessible boards and preserves visit order',()=>{
 const boards=[{id:'a'},{id:'b'},{id:'c',archived:true}];assert.deepEqual(recentlyViewed(boards,['b','missing','c','a','b']),[boards[1],boards[0]]);
});
test('invalid storage and denied storage never block navigation',()=>{
 const s={getItem:()=>{throw Error('denied')},setItem:()=>{throw Error('denied')}};assert.deepEqual(readRecent(s,'x',null),[]);assert.doesNotThrow(()=>rememberRecent(s,'x',null,'board'));
});
