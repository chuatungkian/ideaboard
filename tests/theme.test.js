import test from 'node:test';import assert from 'node:assert/strict';import {themes,fontSizes,normalizeTheme,initialTheme,storeTheme,applyTheme,colorVars,contrastInk,darkColor,themeKey} from '../theme.js';
test('four schemes; valid persisted settings',()=>{assert.equal(themes.length,4);assert.deepEqual(fontSizes,[50,60,70,80,90,100,110,120,130,140,150]);for(const scheme of themes)assert.deepEqual(normalizeTheme({scheme,dark:true,fontSize:100}),{scheme,dark:true,fontSize:100});assert.deepEqual(normalizeTheme({scheme:'invalid',dark:'yes'}),{scheme:'navy',dark:false,fontSize:100})});
test('system mode and persisted selection',()=>{const map=new Map();const s={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};assert.equal(initialTheme(s,true).dark,true);storeTheme(s,{scheme:'maroon',dark:false,fontSize:100});assert.deepEqual(initialTheme(s,true),{scheme:'maroon',dark:false,fontSize:100});map.set(themeKey,'not-json');assert.equal(initialTheme(s,true).dark,true)});
test('root attributes, contrast, safe custom colors',()=>{const root={dataset:{}};applyTheme(root,{scheme:'black',dark:true});assert.deepEqual(root.dataset,{scheme:'black',mode:'dark'});assert.equal(contrastInk('#ffffff'),'#000000');assert.equal(contrastInk('#000000'),'#ffffff');assert.match(darkColor('#ffffff'),/^#[0-9a-f]{6}$/);assert(!colorVars('red;display:none').includes('display:none'));assert.match(colorVars('#aabbcc'),/--custom-color:#aabbcc/)});
test('font scaling normalizes and persists 50–150 percent',()=>{const root={dataset:{},style:{setProperty(k,v){this[k]=v}}};applyTheme(root,{scheme:'navy',dark:true,fontSize:150});assert.equal(root.style['--font-scale'],'1.5');assert.equal(normalizeTheme({fontSize:55}).fontSize,100);const m=new Map();const storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};storeTheme(storage,{scheme:'white',fontSize:50});assert.equal(initialTheme(storage).fontSize,50)});

test('hyperlink colours remain distinguishable on light, dark and custom card colours',async()=>{
 const {contrastLink,colorVars,darkColor}=await import('../theme.js');
 const luminance=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 for(const color of ['#ffffff','#000000','#ff0000','#008000','#767676','#aaaaaa','#f2dce3','#dce5f2','#a8efcb']){
  for(const bg of [color,darkColor(color)])assert.ok(contrast(bg,contrastLink(bg))>=4.5,bg);
  assert.match(colorVars(color),/--custom-link:#[a-f0-9]{6};--custom-dark-link:#[a-f0-9]{6};/);
 }
 assert.equal(contrastLink('#ffffff'),'#0645ad');
});
