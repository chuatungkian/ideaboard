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
 await ctx.close();console.log('PASS equal dashboard tiles at '+width+'px, 100% and 150% font scale');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
