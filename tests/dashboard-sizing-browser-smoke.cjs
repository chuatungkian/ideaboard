const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});try{for(const width of [320,390,768,1440]){
 const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<600,isMobile:width<600}),page=await ctx.newPage();await page.goto('http://127.0.0.1:8765/');await page.getByRole('heading',{name:'Your ideas visible'}).waitFor();
 assert.equal(await page.locator('.hero,.p14-hint').count(),0);assert.equal(await page.locator('.workspace-launcher button').count(),2);if(width<=700){assert.equal(await page.locator('.workspace-dock button').count(),5);assert.ok((await page.locator('.workspace-quick').boundingBox()).height<130);}
 for(const scale of [1,1.5]){
 await page.evaluate(s=>document.documentElement.style.setProperty('--font-scale',s),scale);
 await page.evaluate(()=>{const cards=document.querySelectorAll('.tiles>.tile');if(cards.length>1){cards[0].querySelector('h3').textContent='Very long board title '.repeat(14);cards[0].querySelector('.tilebody p').textContent='An exceptionally long board description '.repeat(30);cards[1].querySelector('.tilebody p').textContent='Short';}});
 const dims=await page.evaluate(()=>({actions:[...document.querySelectorAll('.workspace-launcher>button')].map(x=>{const r=x.getBoundingClientRect();return [r.width,r.height]}),cards:[...document.querySelectorAll('.tiles>.tile')].map(x=>{const r=x.getBoundingClientRect();return [r.width,r.height]}),spill:[...document.querySelectorAll('.workspace-launcher>button,.tiles>.tile')].some(x=>{const a=x.getBoundingClientRect(),b=x.parentElement.getBoundingClientRect();return a.left<b.left-1||a.right>b.right+1})}));
 assert.equal(dims.actions.length,2);assert.ok(dims.cards.length>1);for(const group of [dims.actions,dims.cards]){for(const size of group){assert.ok(size.every((v,i)=>Math.abs(v-group[0][i])<=1),JSON.stringify({width,scale,group}));}}
 assert.ok(!dims.spill,'Dashboard tile overflow at '+width+'/'+scale+': '+JSON.stringify(dims));
 }
 await page.getByRole('button',{name:'List view',exact:true}).click();assert.equal(await page.locator('.tiles-list').count(),1);
 const modal=page.locator('#modal');const close=()=>modal.locator('[data-act=close]').click();
 // Exercise actual modal layout and category filtering with both normal & enlarged text.
 for(const scale of [1,1.5]){
  await page.getByRole('button',{name:'Templates',exact:true}).click();
  await modal.getByRole('heading',{name:'Board templates'}).waitFor();await page.evaluate(s=>document.documentElement.style.setProperty('--font-scale',s),scale);
  const filters=modal.locator('.p14-template-filters');
  if(width<=450){
   const f=await filters.evaluate(el=>{const r=el.getBoundingClientRect();return {overflow:el.scrollWidth>el.clientWidth,space:r.bottom-Math.max(...[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect().bottom)),pad:parseFloat(getComputedStyle(el).paddingBottom)}});
   assert.ok(f.overflow,'category buttons still horizontally scroll');assert.ok(f.space>=14&&f.pad>=14,'the scroll strip must be below the buttons: '+JSON.stringify(f));
  }
  await filters.getByRole('button',{name:'Manage projects',exact:true}).click();assert.ok(await modal.locator('.template-card:not([hidden])').count()>0);
  const gallery=modal.locator('#template-gallery');assert.ok(await gallery.evaluate(el=>el.getBoundingClientRect().bottom-Math.max(...[...el.querySelectorAll('.template-card:not([hidden])')].map(c=>c.getBoundingClientRect().bottom))>=14),'preview scroll strip must be separated');
  await close();
  await page.getByRole('button',{name:'My dashboard',exact:true}).click();await modal.locator('.p18-widgets').waitFor();await page.evaluate(s=>document.documentElement.style.setProperty('--font-scale',s),scale);
  const bounds=await modal.locator('.p18-shell>.p18-actions>button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right}}));
  assert.equal(bounds.length,4);for(const b of bounds)assert.ok(Math.abs(b.width-bounds[0].width)<=1&&Math.abs(b.height-bounds[0].height)<=1,'dashboard actions equal at '+width+'/'+scale+': '+JSON.stringify(bounds));
  const panel=modal.locator('.p18-panel').filter({hasText:'My tasks and notes'});const sizes=[];for(const name of ['Add personal item','Set task assignee name']){const action=panel.getByRole('button',{name,exact:true});await action.waitFor();sizes.push(await action.evaluate(x=>[x.offsetWidth,x.offsetHeight]));}assert.equal(sizes.length,2);assert.ok(sizes.every(x=>x[0]===sizes[0][0]&&Math.abs(x[1]-sizes[0][1])<=1),'task actions equal dimensions');
  await close();
 }

 await ctx.close();console.log('PASS equal dashboard tiles at '+width+'px, 100% and 150% font scale');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
