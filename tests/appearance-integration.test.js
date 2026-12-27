import test from 'node:test';import assert from 'node:assert/strict';
test('header appearance controls update the root and persist without changing the workspace',async()=>{
 const values=new Map(),listeners={};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const attrs={};const root={dataset:{},style:{setProperty:(k,v)=>attrs[k]=v}};
 const app={innerHTML:''},modal={open:false},scheme={value:''},size={value:''},meta={content:''},toggle={textContent:'',setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},dataset:{act:'mode'},closest(){return this}};
 const nodes={'#app':app,'#modal':modal,'#scheme-select':scheme,'#font-size':size,'#mode-toggle':toggle,'meta[name="theme-color"]':meta};
 Object.assign(globalThis,{document:{documentElement:root,querySelector:s=>nodes[s],addEventListener:(n,fn)=>listeners[n]=fn},localStorage:storage,sessionStorage:storage,matchMedia:()=>({matches:false}),getComputedStyle:()=>({getPropertyValue:()=> '#fff'}),location:{hash:''}});
 const timer=globalThis.setInterval;globalThis.setInterval=()=>0;
 try{await import('../app.js');assert.match(app.innerHTML,/id="scheme-select"/);assert.match(app.innerHTML,/id="font-size"/);assert.match(app.innerHTML,/id="mode-toggle"/);const boards=storage.getItem('ideaboard-v1');listeners.change({target:{id:'scheme-select',value:'maroon'}});listeners.change({target:{id:'font-size',value:'150'}});listeners.click({target:toggle,preventDefault(){}});assert.equal(root.dataset.scheme,'maroon');assert.equal(root.dataset.mode,'dark');assert.equal(attrs['--font-scale'],'1.5');assert.equal(toggle['aria-pressed'],'true');assert.equal(storage.getItem('ideaboard-v1'),boards);assert.deepEqual(JSON.parse(storage.getItem('ideaboard-appearance-v1')),{scheme:'maroon',dark:true,fontSize:150});}finally{globalThis.setInterval=timer}
});
