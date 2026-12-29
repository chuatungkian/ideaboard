import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedPostPreviews,previewText} from '../post-preview.js';
const boards=[{id:'b1',title:'Source',layout:'Grid'},{id:'b2',title:'Destination',description:'A plan',layout:'Columns'},{id:'b3',title:'Archived',archived:true}];
const post=(id,board_id,extra={})=>({id,board_id,title:id,body:'Excerpt '+id,status:'approved',created_at:'2026-01-01',...extra});
const posts=[post('a','b1'),post('b','b2'),post('c','b2',{status:'pending'}),post('d','b2',{publish_at:'2999-01-01'}),post('e','b3'),post('f','missing'),post('g','b2',{archived:true})];
const links=[{source_post:'a',target_post:'b'},{source_post:'a',target_board:'b2'},{source_post:'b',target_post:'a'},{source_post:'a',target_post:'c'},{source_post:'a',target_post:'d'},{source_post:'a',target_post:'e'},{source_post:'a',target_post:'f'},{source_post:'a',target_post:'g'},{source_post:'a',target_board:'missing'}];
test('linked previews resolve approved, accessible content with board context and samples',()=>{const list=linkedPostPreviews(['a'],links,boards,posts,10).get('a');assert.deepEqual(list.map(x=>[x.kind,x.id]),[['post','b'],['board','b2']]);assert.equal(list[0].description,'Excerpt b');assert.equal(list[0].boardName,'Destination');assert.deepEqual(list[1].samples,[{title:'b',body:'Excerpt b'}]);assert.equal(list[1].layout,'Columns')});
test('backlinks resolve, missing endpoints are not exposed, and previews are bounded',()=>{assert.equal(linkedPostPreviews(['b'],links,boards,posts).get('b')[0].direction,'incoming');assert.deepEqual(linkedPostPreviews(['a'],links,[],posts).get('a'),[]);assert.equal(linkedPostPreviews(['a'],links,boards,posts,1).get('a').length,1);assert.equal(previewText(' a  b\n c ',3),'a b')});
