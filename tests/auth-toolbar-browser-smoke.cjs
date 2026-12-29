const {chromium}=require('playwright');const assert=require('node:assert/strict');
const base='http://127.0.0.1:8765/';
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});try{
 for(const width of [320,390,768,1440]){
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<600,isMobile:width<600});const page=await ctx.newPage(),errors=[],calls=[];
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/auth/v1/**',async route=>{const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();if(method!=='OPTIONS')calls.push({path,method,body:req.postDataJSON?.(),auth:req.headers().authorization,redirect:url.searchParams.get('redirect_to')});await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, PUT, OPTIONS'},body:JSON.stringify(path.endsWith('/user')?{id:'qa-account'}:{})})});
  await page.goto(base);const modal=page.locator('#modal');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await modal.getByLabel('Email',{exact:true}).fill('qa@example.invalid');
  await modal.getByRole('button',{name:'Forgot password?',exact:true}).click();
  await modal.getByRole('heading',{name:'Reset your password'}).waitFor();
  assert.equal(await modal.getByLabel('Email',{exact:true}).inputValue(),'qa@example.invalid');
  await modal.getByRole('button',{name:'Back to sign in',exact:true}).click();
  assert.equal(await modal.getByLabel('Email',{exact:true}).inputValue(),'qa@example.invalid');
  await modal.getByRole('button',{name:'Forgot password?',exact:true}).click();
  await modal.getByRole('button',{name:'Send reset link',exact:true}).click();await modal.waitFor({state:'hidden'});
  assert.deepEqual(calls[0].body,{email:'qa@example.invalid'});assert.equal(calls[0].redirect,base);
  const recovery=await ctx.newPage();recovery.on('pageerror',e=>errors.push(e.message));
  await recovery.goto(base+'#access_token=fake-recovery&refresh_token=refresh&expires_in=3600&type=recovery');
  const reset=recovery.locator('#modal');await reset.getByRole('heading',{name:'Set a new password'}).waitFor();
  assert.equal(await recovery.evaluate(()=>location.hash),'');assert.equal(await recovery.evaluate(()=>sessionStorage.getItem('ib-session')),null);
  await reset.getByLabel('New password',{exact:true}).fill('new-password');
  await reset.getByLabel('Confirm new password',{exact:true}).fill('different-password');
  await reset.getByRole('button',{name:'Reset password',exact:true}).click();await recovery.getByText('Passwords do not match',{exact:true}).waitFor();
  assert.equal(calls.filter(c=>c.method==='PUT').length,0);
  await reset.getByLabel('Confirm new password',{exact:true}).fill('new-password');
  await reset.getByRole('button',{name:'Reset password',exact:true}).click();await reset.waitFor({state:'hidden'});
  assert.deepEqual(calls.find(c=>c.method==='PUT').body,{password:'new-password'});assert.equal(calls.find(c=>c.method==='PUT').auth,'Bearer fake-recovery');assert.ok(calls.some(c=>c.path.endsWith('/logout')));assert.equal(await recovery.evaluate(()=>sessionStorage.getItem('ib-session')),null);await recovery.close();
  await page.getByRole('button',{name:'Open Learning reflections',exact:true}).click();
  await page.getByRole('button',{name:'Expand board toolbar',exact:true}).click();
  for(const scale of [1,1.5]){
   await page.evaluate(s=>document.documentElement.style.setProperty('--font-scale',s),scale);
   const layout=await page.locator('#board-toolbar').evaluate(el=>{const bounds=x=>{let r=x.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height}};return {toolbar:bounds(el),groups:[...el.querySelectorAll(':scope>.board-tool-group')].map(g=>({box:bounds(g),buttons:[...g.children].map(c=>bounds(c.matches('details')?c.querySelector('summary'):c))})),search:bounds(el.querySelector('.board-toolbar-search')),toggle:bounds(el.querySelector('.board-toolbar-toggle'))}});
   for(const group of layout.groups){assert.ok(group.buttons.every(b=>Math.abs(b.width-group.buttons[0].width)<=1&&Math.abs(b.height-group.buttons[0].height)<=1),'unequal buttons '+JSON.stringify({width,scale,group}));assert.ok(group.buttons.every(b=>b.height>=44&&b.left>=group.box.left-1&&b.right<=group.box.right+1),'button overflow '+JSON.stringify({width,scale,group}));}
   if(width<=900){for(const b of [...layout.groups.map(g=>g.box),layout.search,layout.toggle])assert.ok(b.width>=layout.toolbar.width-20&&b.right<=layout.toolbar.right,'full-width rows '+JSON.stringify({width,scale,b,toolbar:layout.toolbar}));}
   await page.locator('summary[aria-label="Collaborate"]').click(); const menu=page.locator('.board-menu[open] .board-menu-panel');await menu.waitFor();const box=await menu.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width+1,'menu viewport '+JSON.stringify({width,box}));await page.locator('summary[aria-label="Collaborate"]').click();
  }
  await page.getByRole('button',{name:'Collapse board toolbar',exact:true}).click();assert.ok(await page.locator('#board-toolbar.is-compact').count());assert.deepEqual(errors,[]);await ctx.close();console.log('PASS recovery and expanded toolbar at '+width+'px (100% and 150%)');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
