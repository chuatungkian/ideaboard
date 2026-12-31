import {fitBoundary,prepareBoundary,readBoundary} from '../map-boundary.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCountry,countryCoordinates,countryNames} from '../atlas.js';
import {tableColumns,cellText,cellPatch} from '../table-model.js';
test('English country lookup accepts common names and preserves manual coordinates',()=>{assert.equal(resolveCountry('singapore').name,'Singapore');assert.equal(resolveCountry('USA').name,'United States');assert.equal(resolveCountry('not a country'),null);assert.equal(countryCoordinates('1','2','Singapore'),null);assert.ok(countryNames.length>=190)});
test('blank tables are empty, legacy tables preserve existing values, and deleted columns stay deleted',()=>{const board={presentation:{}};assert.deepEqual(tableColumns(board,[]),[]);const row={body:'Old text',presentation:{}};assert.equal(tableColumns(board,[row]).length,3);assert.equal(cellText(row,tableColumns(board,[row])[0]),'Old text');assert.deepEqual(tableColumns({presentation:{table_columns:[]}},[row]),[]);assert.deepEqual(cellPatch(row,{id:'custom'},'Edited'),{presentation:{table_cells:{custom:'Edited'}}})});


test('boundary fitting keeps a dateline-crossing region together at either screen size',()=>{
 const shape=readBoundary([[[179,50],[-179,50],[-179,51],[179,51],[179,50]]]);
 assert.ok(shape);
 const plan=prepareBoundary(shape,{lat:50.5,lng:-179.5});
 assert.ok(plan.x2-plan.x1<2);
 for(const width of [380,1200]){
  const fit=fitBoundary(plan,width,320);
  assert.ok(Math.abs(fit.lng)>179);
  assert.ok(fit.z>=7);
 }
 assert.equal(readBoundary('[[[181,0],[179,1]]]'),null);
});


test('a county near negative longitudes fits around its real longitude',()=>{
 const path=[[-122.54,47.08],[-121.06,47.08],[-121.06,47.78],[-122.54,47.78],[-122.54,47.08]];
 const place=fitBoundary(prepareBoundary([path],{lat:47.49,lng:-121.816}),390,400);
 assert.ok(place.lng>-123&&place.lng<-121);
 assert.ok(place.z>=7);
});
