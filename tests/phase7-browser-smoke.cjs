const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});try{
for(const [width,height] of [[1440,900],[854,808],[390,844]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<500});const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('button',{name:'Open Team brainstorming'}).click();
 for(const label of ['Collaborate','Tools']){
  const summary=page.locator('.board-menu summary').filter({hasText:label});
  await summary.click();
  const panel=summary.locator('..').locator('.board-menu-panel');
  await panel.waitFor({state:'visible'});
  await page.waitForFunction(()=>{const p=document.querySelector('.board-menu[open] .board-menu-panel');return p&&p.style.left!==''&&p.style.maxHeight!=='none'});
  const r=await panel.boundingBox();
  assert.ok(r.x>=0&&r.x+r.width<=width+1&&r.y>=0&&r.y+r.height<=height+1,label+' menu outside viewport '+width+' '+JSON.stringify(r));
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(),false);
 }

 await page.locator('.column[data-section=Ideas]').getByRole('button',{name:'Edit',exact:true}).click();
 await page.getByRole('textbox',{name:'Column name'}).fill('Discussion');
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await page.locator('.column[data-section=Discussion]').waitFor();
 await page.locator('.column[data-section=Discussion]').getByRole('button',{name:'Collapse',exact:true}).click();
 assert.equal(await page.locator('.column[data-section=Discussion] .cards').isVisible(),false);
 await page.locator('.column[data-section=Discussion]').getByRole('button',{name:'Expand',exact:true}).click();
 await page.locator('.column[data-section=Discussion]').getByRole('button',{name:'+ Quick post',exact:true}).click();
 await page.getByRole('textbox',{name:'Quick post title'}).fill('Quick entry');
 await page.getByRole('textbox',{name:'Quick post body'}).fill('New idea');
 await page.getByRole('button',{name:'Post',exact:true}).click();
 await page.getByRole('heading',{name:'Quick entry'}).waitFor();
 await page.getByRole('checkbox',{name:'Select Quick entry'}).check();
 await page.getByRole('button',{name:'Selected (1)'}).click();
 await page.getByRole('combobox',{name:'Action'}).selectOption('Archive');
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 assert.equal(await page.getByRole('heading',{name:'Quick entry'}).count(),0);
 await page.getByRole('button',{name:'Undo edit'}).click();
 await page.getByRole('heading',{name:'Quick entry'}).waitFor();
 await page.getByRole('button',{name:'+ New post'}).click();
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Rich entry');
 await page.getByRole('textbox',{name:'Your ideas'}).fill('Rich content');
 const editor=page.getByRole('textbox',{name:'Your ideas'}),toolbar=page.getByRole('group',{name:'Text formatting'});
 assert.equal(await toolbar.getByRole('button').count(),12);
 assert.equal(await toolbar.getByRole('combobox').count(),3);
 const shell=page.locator('.rich-editor-shell');
 assert.equal(await shell.locator('#rich-editor').count(),1);
 const box=await shell.boundingBox(),bar=await toolbar.boundingBox(),field=await editor.boundingBox();
 assert.ok(bar.x>=box.x&&bar.x+bar.width<=box.x+box.width+1&&Math.abs(bar.y+bar.height-field.y)<=1);
 await editor.evaluate(el=>{const s=getSelection(),r=document.createRange();r.selectNodeContents(el);s.removeAllRanges();s.addRange(r)});
 await toolbar.getByRole('button',{name:'Bold',exact:true}).click();
 assert.equal(await editor.locator('strong,b').textContent(),'Rich content');
 assert.equal(await toolbar.getByRole('button',{name:'Bold',exact:true}).getAttribute('aria-pressed'),'true');
 const selectText=()=>editor.evaluate(el=>{el.focus();const s=getSelection(),r=document.createRange();r.selectNodeContents(el);s.removeAllRanges();s.addRange(r)});
 await selectText();await toolbar.getByRole('combobox',{name:'Font type'}).selectOption('Georgia');
 await selectText();await toolbar.getByRole('combobox',{name:'Font size'}).selectOption('5');
 await selectText();await toolbar.getByRole('button',{name:'Text colour'}).click();
 await page.locator('#rich-colour-picker').fill('#123456');await page.locator('#rich-panel').getByRole('button',{name:'Apply',exact:true}).click();
 await selectText();await toolbar.getByRole('button',{name:'Text highlighting'}).click();
 await page.locator('#rich-colour-picker').fill('#ffeb3b');await page.locator('#rich-panel').getByRole('button',{name:'Apply',exact:true}).click();
 await selectText();await toolbar.getByRole('combobox',{name:'Text alignment'}).selectOption('center');
 const savedHTML=await page.locator('[name=body_html]').inputValue();
 assert.match(savedHTML,/font-family:\s*Georgia/i);assert.match(savedHTML,/font-size:\s*24px/i);assert.match(savedHTML,/color:\s*rgb\(18, 52, 86\)/i);assert.match(savedHTML,/background-color:/i);assert.match(savedHTML,/text-align:\s*center/i);
 await selectText();await toolbar.getByRole('button',{name:'Link',exact:true}).click();
 await page.locator('#rich-link-url').fill('https://example.com/');
 await page.getByRole('button',{name:'Insert link'}).click();
 assert.equal(await editor.locator('a').getAttribute('href'),'https://example.com/');
 await toolbar.getByRole('button',{name:'Save block',exact:true}).click();
 await page.locator('#rich-block-name').fill('QA block');
 await page.locator('#rich-panel').getByRole('button',{name:'Save block',exact:true}).click();
 await editor.fill('');await toolbar.getByRole('button',{name:'Use block',exact:true}).click();
 await page.locator('#rich-panel').getByRole('button',{name:'Insert block',exact:true}).click();
 assert.match(await editor.innerText(),/Rich content/);
 const dialogBounds=await page.locator('#modal').boundingBox(),scrollBounds=await page.locator('.modal-scroll').boundingBox();
 assert.ok(scrollBounds.x>dialogBounds.x&&scrollBounds.y>dialogBounds.y&&scrollBounds.x+scrollBounds.width<dialogBounds.x+dialogBounds.width&&scrollBounds.y+scrollBounds.height<dialogBounds.y+dialogBounds.height);


 await page.getByRole('textbox',{name:'Tags (comma separated)'}).fill('science, inquiry');
 await page.getByRole('textbox',{name:'Equation (LaTeX, optional)'}).fill('x^2');
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await page.getByRole('heading',{name:'Rich entry'}).waitFor();
 assert.equal(await page.locator('.post').filter({has:page.getByRole('heading',{name:'Rich entry'})}).locator('math').count(),1);
 assert.match(await page.locator('.post').filter({has:page.getByRole('heading',{name:'Rich entry'})}).locator('.rich-body').innerText(),/Rich content/);
 const postLink=page.locator('.post').filter({has:page.getByRole('heading',{name:'Rich entry'})}).locator('.rich-body a[href]');
 await postLink.waitFor();
 const linkStyle=await postLink.evaluate(el=>({color:getComputedStyle(el).color,body:getComputedStyle(el.closest('.rich-body')).color,decoration:getComputedStyle(el).textDecorationLine}));
 assert.equal(linkStyle.color,'rgb(6, 69, 173)');assert.notEqual(linkStyle.color,linkStyle.body);assert.match(linkStyle.decoration,/underline/);
 assert.equal(await postLink.getAttribute('href'),'https://example.com/');

 assert.deepEqual(errors,[]);await context.close();
}
console.log('PASS Phase 7 desktop and mobile authoring flows');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
