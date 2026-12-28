import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinates,project,unproject,visibleTiles,markerPosition,drawing,visibleObjects,mindLayout,bounds,objectData,noteContent,notePatch,noteToolsPosition,lineStyle,linePatch} from '../visual-model.js';
test('valid coordinates and blank pair',()=>{assert.deepEqual(coordinates('1.35','103.82'),{lat:1.35,lng:103.82});assert.deepEqual(coordinates('',''),{lat:null,lng:null});for(const pair of [[0,181],[90,0],['',0],[NaN,0]])assert.throws(()=>coordinates(...pair))});
test('Mercator round trip',()=>{for(const [lat,lng] of [[1.35,103.82],[-33.9,151.2],[0,0],[80,-179]]){const p=project(lat,lng,9),q=unproject(p.x,p.y,9);assert.ok(Math.abs(q.lat-lat)<1e-8);assert.ok(Math.abs(q.lng-lng)<1e-8)}});
test('wrapped map tiles and markers',()=>{const v=visibleTiles({lat:0,lng:179.9},3,800,500);assert.ok(v.tiles.every(t=>t.x>=0&&t.x<8));assert.ok(v.tiles.some(t=>t.x===0));assert.ok(markerPosition({lat:0,lng:-179.9},v,3,800,500));assert.equal(markerPosition({lat:null,lng:null},v,3,800,500),null)});
test('drawing normalisation',()=>{assert.deepEqual(drawing([{x:5,y:10},{x:15,y:30}]),{x:5,y:10,w:10,h:20,payload:{points:[[0,0],[1,1]]}});assert.throws(()=>drawing([]))});
const nodes=['a','b','c'].map(id=>({id,kind:'node',x:0,y:0,w:10,h:10}));
const e=(id,from,to)=>({id,kind:'connector',payload:{from,to}});
test('collapse nested branches and cycle safe automatic layout',()=>{const graph=[...nodes,e('ab','a','b'),e('bc','b','c')];assert.deepEqual(visibleObjects(graph,new Set(['b'])).map(o=>o.id),['a','b','ab']);assert.equal(mindLayout([...graph,e('ca','c','a')]).length,3);assert.ok(mindLayout(graph).find(o=>o.id==='c').x>mindLayout(graph).find(o=>o.id==='a').x)});
test('bounds and valid default objects',()=>{assert.deepEqual(bounds(nodes),{x:0,y:0,w:10,h:10});assert.equal(objectData('node',{x:0,y:0},'A','bad',[]).color,'#dce5f2')});


test('new notes have independent header and body, older notes retain text',()=>{
 const fresh=objectData('note',{x:4,y:8},'A','#ffffff',[]);
 assert.deepEqual(noteContent(fresh),{title:'New note',body:''});
 const legacy={kind:'note',body:'Old heading\nOld body',payload:{other:'keep'}};
 assert.deepEqual(noteContent(legacy),{title:'Old heading',body:'Old body'});
 const patch=notePatch(legacy,'Revised heading','Revised body');
 assert.deepEqual(patch,{body:'Revised body',payload:{other:'keep',title:'Revised heading'}});
 assert.deepEqual(noteContent({...legacy,...patch}),{title:'Revised heading',body:'Revised body'});
 const long='x'.repeat(200);assert.equal(noteContent({body:long}).body,long);
 assert.equal(notePatch({},'x'.repeat(200),'a'.repeat(5000)).payload.title.length,160);
 assert.equal(notePatch({},'x','a'.repeat(5000)).body.length,4000);
});

test('note context controls sit beside the note and stay within a narrow canvas',()=>{
 const toolbar={width:40,height:160},viewport={width:320,height:300};
 assert.deepEqual(noteToolsPosition({x:30,y:35,width:140,height:90},toolbar,viewport),{x:177,y:35});
 const left=noteToolsPosition({x:210,y:250,width:100,height:50},toolbar,viewport);
 assert.equal(left.x,163);assert.equal(left.y,140);
 const tight=noteToolsPosition({x:5,y:5,width:310,height:280},toolbar,viewport);
 assert.ok(tight.x>=0&&tight.x+toolbar.width<=viewport.width&&tight.y>=0&&tight.y+toolbar.height<=viewport.height);
});

test('legacy connectors and custom line settings preserve endpoint IDs and validate options',()=>{
 const connector={kind:'connector',payload:{from:'a',to:'b'}};
 assert.deepEqual(lineStyle(connector),{thickness:3,style:'solid',arrowheads:'end',arrowShape:'triangle'});
 const patch=linePatch(connector,{thickness:8,style:'dashed',arrowheads:'both',arrowShape:'open'});
 assert.deepEqual(patch.payload,{from:'a',to:'b',thickness:8,style:'dashed',arrowheads:'both',arrowShape:'open'});
 assert.deepEqual(lineStyle({kind:'connector',payload:{thickness:200,style:'url(bad)',arrowheads:'invalid',arrowShape:'invalid'}}),lineStyle(connector));
 assert.equal(lineStyle({kind:'stroke'}).arrowheads,'none');
});
