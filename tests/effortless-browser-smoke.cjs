const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});try{for(const width of [320,390,768,1440]){
 const ctx=await browser.newContext({viewport:{width,height:850},isMobile:width<600,hasTouch:width<600}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/');await page.getByRole('heading',{name:'Your ideas visible'}).waitFor();
 const modal=page.locator('#modal'),close=()=>modal.locator('.modalhead [data-act=close]').click();
 const board=page.locator('.tile').filter({has:page.getByRole('button',{name:'Open Learning reflections',exact:true})});
 await board.getByRole('button',{name:'Pin board',exact:true}).click();
 assert.match(await page.locator('.tile').first().innerText(),/Learning reflections/);
 await page.getByRole('button',{name:'Templates',exact:true}).click();await modal.getByLabel('Search templates').fill('Brainstorm');await modal.locator('.ideas-template-sample button').first().click();assert.equal(await modal.locator('.ideas-template-sample button').first().getAttribute('aria-expanded'),'true');await close();
 await page.getByRole('button',{name:'Open Learning reflections',exact:true}).click();
 await page.locator('.ideas-board-meta [data-act=ideas-design]').click();await modal.locator('[name=backgroundStyle]').selectOption('plain');await modal.locator('[name=font]').selectOption('Georgia');await modal.getByRole('button',{name:'Apply design',exact:true}).click();await modal.waitFor({state:'hidden'});
 assert.equal(await page.locator('.boardcontent').getAttribute('data-design'),'custom');assert.equal(await page.locator('.boardcontent').evaluate(x=>x.style.getPropertyValue('--ideas-font')),'Georgia');
 await page.locator('.ideas-board-meta [data-act=ideas-mode]').click();await modal.getByRole('button',{name:'Preview as participant',exact:true}).click();assert.match(await modal.innerText(),/Read-only simulation/);await close();
 await page.getByRole('button',{name:'+ New post',exact:true}).click();await modal.locator('.ideas-compose').waitFor();assert.equal(await modal.locator('input[name=title]').getAttribute('placeholder'),'Title (optional)');await close();
 assert.deepEqual(errors,[]);await ctx.close();console.log('PASS Phase 18 board-first UX '+width+'px');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
