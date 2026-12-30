const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});try{
 for(const width of [320,390,768,1440]){
  const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<600,isMobile:width<600,colorScheme:'light'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/');await page.getByRole('heading',{name:'Your ideas visible'}).waitFor();
  const root=page.locator('html');assert.equal(await root.getAttribute('data-background-style'),'artisan');
  const gear=page.getByRole('button',{name:'Appearance settings',exact:true});
  const select=page.getByLabel('Background style',{exact:true}),slider=page.getByLabel('Pattern intensity',{exact:true});
  await gear.click();await select.waitFor();assert.equal(await select.inputValue(),'artisan');assert.equal(await slider.inputValue(),'20');
  const getPattern=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundImage);
  const gallery=new Set(),palette=page.getByLabel('Colour palette',{exact:true}),weight=page.getByLabel('Stroke weight',{exact:true});
  for(const style of ['artisan','silk','watercolour','calligraphy','marble','abstract']){
   await select.selectOption(style);await palette.waitFor();const pattern=await getPattern();assert.match(pattern,/data:image\/svg\+xml/);gallery.add(pattern);
  }
  assert.equal(gallery.size,6);await select.selectOption('artisan');const original=await getPattern();
  await palette.selectOption('rose');assert.notEqual(await getPattern(),original);const pink=await getPattern();
  await weight.focus();await weight.press('End');assert.equal(await weight.inputValue(),'100');assert.notEqual(await getPattern(),pink);
  await weight.press('Home');assert.equal(await weight.inputValue(),'0');const delicate=await getPattern();
  await page.getByRole('button',{name:'Regenerate artwork',exact:true}).click();const generated=await getPattern();assert.notEqual(generated,delicate);assert.ok(await palette.isVisible());
  const prefs=await page.evaluate(()=>JSON.parse(localStorage.getItem('ideaboard-appearance-v1')));assert.equal(prefs.artPalette,'rose');assert.equal(prefs.strokeWeight,0);
  // Validate the generated vector resource actually decodes in the browser.
  const decoded=await page.evaluate(async()=>{const v=getComputedStyle(document.body).backgroundImage;const src=v.match(/^url\(["']?(.*?)["']?\)$/)?.[1];if(!src)return false;const img=new Image();img.src=src;try{await img.decode();return img.naturalWidth>0&&img.naturalHeight>0}catch{return false}});assert.ok(decoded,'vector artwork must decode');
  await page.reload();await gear.waitFor();assert.equal(await getPattern(),generated);await gear.click();assert.equal(await palette.inputValue(),'rose');assert.equal(await weight.inputValue(),'0');
  await slider.focus();await slider.press('Home');assert.equal(await getPattern(),'none');await slider.press('End');assert.match(await getPattern(),/data:image\/svg\+xml/);
  await slider.press('Home');for(let i=0;i<20;i++)await slider.press('ArrowRight');
  const patterns=new Set();
  for(const style of ['plain','architectural','glass','contour','connected','hybrid']){
   await select.selectOption(style);assert.equal(await root.getAttribute('data-background-style'),style);
   const pattern=await getPattern();patterns.add(pattern);
   if(style==='plain'){assert.equal(pattern,'none');assert.ok(await slider.isDisabled());}else{assert.notEqual(pattern,'none');assert.ok(await slider.isEnabled());}
   assert.equal(await page.locator('.background-preview').evaluate(x=>getComputedStyle(x).backgroundImage),pattern);
  }
  assert.equal(patterns.size,6);assert.ok(await palette.isHidden());
  await slider.focus();await slider.press('End');assert.equal(await slider.inputValue(),'100');assert.equal(await page.locator('#pattern-intensity-value').innerText(),'100%');assert.equal(await root.evaluate(el=>el.style.getPropertyValue('--ib-pattern-strength')),'45%');
  await slider.press('Home');assert.equal(await slider.inputValue(),'0');assert.equal(await root.evaluate(el=>el.style.getPropertyValue('--ib-pattern-strength')),'0%');await slider.press('ArrowRight');assert.equal(await slider.inputValue(),'1');
  await select.selectOption('contour');await page.getByLabel('Colour scheme',{exact:true}).selectOption('maroon');
  await page.getByRole('button',{name:'Switch to dark mode'}).click();assert.equal(await root.getAttribute('data-mode'),'dark');
  await page.getByLabel('Font size',{exact:true}).selectOption('150');
  const panel=page.locator('#nav-panel-appearance'),dims=await panel.evaluate(el=>({r:el.getBoundingClientRect().toJSON(),scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}));assert.ok(dims.r.left>=0&&dims.r.right<=width+1&&dims.scrollWidth<=dims.clientWidth+2,'appearance panel overflow '+JSON.stringify({width,dims}));
  await page.reload();await gear.waitFor();assert.equal(await root.getAttribute('data-background-style'),'contour');assert.equal(await root.getAttribute('data-scheme'),'maroon');assert.equal(await root.getAttribute('data-mode'),'dark');
  await gear.click();assert.equal(await slider.inputValue(),'1');assert.equal(await page.getByLabel('Font size',{exact:true}).inputValue(),'150');
  await page.getByLabel('Font size',{exact:true}).selectOption('100');await page.getByRole('button',{name:'Switch to light mode'}).click();await select.selectOption('hybrid');await slider.focus();await slider.press('End');await gear.click();
  // Existing saved board custom gradients are layered below the pattern.
  await page.evaluate(()=>{const state=JSON.parse(localStorage.getItem('ideaboard-v1'));const board=state.boards.find(x=>x.title==='Learning reflections');board.presentation={...board.presentation,gradient:'#e0f5e0'};localStorage.setItem('ideaboard-v1',JSON.stringify(state));});await page.reload();
  await page.getByRole('button',{name:'Open Learning reflections',exact:true}).click();const canvas=page.locator('.boardcontent');
  const bg=await canvas.evaluate(el=>({image:getComputedStyle(el).backgroundImage,base:getComputedStyle(el).backgroundColor,gradient:el.style.getPropertyValue('--ib-board-gradient')}));
  assert.match(bg.image,/repeating-radial-gradient/);assert.match(bg.image,/linear-gradient/);assert.match(bg.gradient,/#e0f5e0/);
  await gear.click();await select.selectOption('plain');const plain=await canvas.evaluate(el=>({image:getComputedStyle(el).backgroundImage,base:getComputedStyle(el).backgroundColor}));assert.equal(plain.base,bg.base);assert.match(plain.image,/linear-gradient/);assert.doesNotMatch(plain.image,/repeating-radial-gradient/);
  await select.selectOption('artisan');assert.match(await canvas.evaluate(el=>getComputedStyle(el).backgroundImage),/data:image\/svg\+xml/);await page.getByRole('button',{name:'Accessibility settings',exact:true}).click();const modal=page.locator('#modal');await modal.getByLabel('High contrast',{exact:true}).check();await modal.locator('button[type=submit]').click();await modal.waitFor({state:'hidden'});assert.equal(await root.getAttribute('data-high-contrast'),'true');assert.equal(await getPattern(),'none');
  const canvasHC=await canvas.evaluate(el=>getComputedStyle(el).backgroundImage);assert.doesNotMatch(canvasHC,/data:image\/svg\+xml|repeating-radial-gradient/);assert.match(canvasHC,/linear-gradient/);
  await page.getByRole('button',{name:'+ New post',exact:true}).click();await page.getByRole('heading',{name:'New submission',exact:true}).waitFor();await modal.locator('[data-act=close]').click();
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS background preferences, board gradient, 150% scale and high contrast '+width+'px');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
