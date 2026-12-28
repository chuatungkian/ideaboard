import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDelta,applyDelta,manifest,materialize,mergeBoard,patchRecord,pollDelay,presenceDelay,realtimeEligible,createMetrics} from '../phase9h-sync.js';
const delta=(tables,visible=true)=>({version:1,board_visible:visible,tables});
const up=(row,hash)=>({key:row.id,hash,row});
test('unchanged snapshots retain records and revoked records disappear',()=>{
 const cache=emptyDelta();applyDelta(cache,delta({boards:{upserts:[up({id:'a'},'h')],removed:[]}}));
 assert.equal(manifest(cache).boards.a,'h');applyDelta(cache,delta({}));assert.equal(materialize(cache).boards.length,1);
 applyDelta(cache,delta({boards:{upserts:[],removed:['a']}},false));assert.deepEqual(materialize(cache).boards,[]);
});
test('scoped refresh retains other boards, purges deleted board and dependent data',()=>{
 const old={boards:[{id:'a'},{id:'b'}],posts:[{id:'p',board_id:'a'},{id:'q',board_id:'b'}],comments:[{id:'c',post_id:'p'},{id:'d',post_id:'q'}]};
 const next=mergeBoard(old,{},'a','u');assert.deepEqual(next.boards,[{id:'b'}]);assert.deepEqual(next.posts,[{id:'q',board_id:'b'}]);assert.deepEqual(next.comments,[{id:'d',post_id:'q'}]);
 patchRecord(next,'posts','DELETE',{id:'q'},[]);assert.deepEqual(next.comments,[]);
});
test('large-room polling, presence backoff and local metrics',()=>{
 assert.equal(realtimeEligible(100,'b'),false);assert.equal(realtimeEligible(5,'b'),true);
 assert.equal(pollDelay({board:true,jitter:.5}),6500);assert.equal(presenceDelay({jitter:.5}),18000);
 assert.ok(pollDelay({board:true,failures:2,jitter:.5})>6500);
 const m=createMetrics();m.record('sync',30,true);m.record('sync',50,false);assert.equal(m.snapshot().errors,1);
});
test('100 independent clients converge to the same board snapshot after concurrent writes',async()=>{
 const users=Array.from({length:100},()=>emptyDelta());const posts=Array.from({length:100},(_,i)=>({id:String(i),board_id:'board',body:'Idea '+i}));
 await Promise.all(users.map(async cache=>{applyDelta(cache,delta({posts:{upserts:posts.map(p=>up(p,'v1')),removed:[]}}));assert.equal(materialize(cache).posts.length,100);applyDelta(cache,delta({posts:{upserts:[up({...posts[0],body:'Updated'},'v2')],removed:['1']}}));assert.equal(materialize(cache).posts.length,99);assert.equal(manifest(cache).posts['0'],'v2')}));
});

test('reject scalar delta rows instead of accepting coordinate alias collisions',()=>{
 const cache=emptyDelta();
 assert.throws(()=>applyDelta(cache,delta({posts:{upserts:[{key:'p',hash:'v1',row:20}],removed:[]}})),/Invalid delta identity/);
 applyDelta(cache,delta({posts:{upserts:[up({id:'p',x:20,y:30},'v1')],removed:[]}}));
 assert.deepEqual(materialize(cache).posts,[{id:'p',x:20,y:30}]);
});
