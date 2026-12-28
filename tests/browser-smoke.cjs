const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try {
 for (const [name,width,height,touch] of [['desktop',1440,900,false],['tablet',768,1024,true],['annotation',854,808,false],['mobile',390,844,true]]) {
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
 const page=await context.newPage(); page.setDefaultTimeout(10000); const errors=[]; page.on('pageerror',e=>errors.push(e.message)); await page.route('https://tile.openstreetmap.org/**',r=>r.abort());
 await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('heading',{name:'Your ideas visible',exact:true}).waitFor();
 assert.equal(await page.locator('.wordmark').textContent(),'ideaBoard');
 assert.equal(await page.locator('.brand .mark i').count(),4);
 assert.equal(await page.getByRole('button',{name:'Appearance settings'}).locator('svg.ib-icon').count(),1);
 const header=await page.locator('.compact-header').boundingBox();
 assert.ok(header.height<=76,name+' header should stay compact at 100%');
 assert.equal(await page.locator('header #sidebar-toggle').count(),0);
 assert.equal(await page.locator('#workspace-sidebar #sidebar-toggle').count(),1);
 await page.getByRole('button',{name:'Join',exact:true}).click();
 await page.getByRole('button',{name:'Join board',exact:true}).click();
 await page.getByRole('heading',{name:'Join a board'}).waitFor();
 await page.getByRole('button',{name:'✕'}).click();
 await page.getByRole('button',{name:'Join',exact:true}).click();
 await page.getByRole('button',{name:'Join organisation',exact:true}).click();
 await page.getByRole('heading',{name:'Join an organisation'}).waitFor();
 await page.getByRole('button',{name:'✕'}).click();
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByRole('heading',{name:'Cloud sign in'}).waitFor();
 await page.getByRole('button',{name:'✕'}).click();
 const before=await page.locator('main').boundingBox();
 const collapse=page.getByRole('button',{name:'Collapse sidebar',exact:true});
 await collapse.click();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),false);
 assert.equal(await page.getByRole('button',{name:'Expand sidebar',exact:true}).getAttribute('aria-expanded'),'false');
 const rail=page.locator('#workspace-sidebar-content');
 for(const label of ['All boards','Favourites','Archived','Setup & roadmap','AI studio']){
  const icon=rail.getByRole('button',{name:label,exact:true});
  assert.equal(await icon.getAttribute('title'),label);
  assert.equal(await icon.locator('.sidebar-icon').isVisible(),true);
 }
 for(const label of ['Favourites','Archived','All boards']){
  await rail.getByRole('button',{name:label,exact:true}).click();
  await page.getByRole('heading',{name:label,exact:true}).waitFor();
  assert.equal(await rail.getByRole('button',{name:label,exact:true}).getAttribute('aria-current'),'true');
 }
 await rail.getByRole('button',{name:'Setup & roadmap',exact:true}).click();
 await page.getByRole('heading',{name:'Release roadmap'}).waitFor();
 await page.getByRole('button',{name:'✕'}).click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),true);

 const after=await page.locator('main').boundingBox();
 if(width>700)assert.ok(after.width>before.width+150,'collapsed dashboard should reclaim sidebar width');
 else assert.ok(after.y<before.y,'collapsed mobile dashboard should reclaim navigation height');
 await page.reload();
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).waitFor();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),false);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),true);
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).waitFor();
 assert.equal(await page.locator('#workspace-sidebar').isVisible(),true);
 const heroGap=await page.locator('.hero-actions').evaluate(el=>parseFloat(getComputedStyle(el).gap));
 assert.ok(heroGap>=8,'hero actions must have spacing');
 const buttons=await page.locator('.hero-actions button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}));
 assert.ok(buttons[1].left-buttons[0].right>=8||buttons[1].top-buttons[0].bottom>=8,'hero buttons must not touch');
 assert.ok(await page.locator('.tiles').evaluate(el=>parseFloat(getComputedStyle(el).gap))>=12,'board tile gap');
 await page.getByRole('button',{name:'Appearance settings'}).click();
 for(const scale of ['50%','100%','150%']){
  await page.getByRole('combobox',{name:'Font size'}).selectOption({label:scale});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),name+' dashboard '+scale+' horizontal overflow');
 }
 await page.getByRole('combobox',{name:'Font size'}).selectOption({label:'100%'});
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#nav-panel-appearance').isVisible(),false);
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();
 console.log('PASS',name,'compact header, join/account dialogs, appearance menu, sidebar rail and persisted preference, dashboard scaling');
 const seedTile=page.locator('.tile').filter({has:page.getByRole('heading',{name:'Team brainstorming',exact:true})});
 assert.equal(await seedTile.locator('.tile-post-snippet').count(),2);
 assert.ok((await seedTile.locator('.tile-post-snippets').textContent()).includes('Start with a question'));
 await page.getByRole('button',{name:'Templates',exact:true}).click();
 await page.getByRole('heading',{name:'Board templates'}).waitFor();
 assert.equal(await page.locator('.template-preview').count(),8);
 assert.equal(await page.locator('.template-mini-columns').count(),5);
 assert.equal(await page.locator('.template-mini-canvas').count(),1);
 assert.equal(await page.locator('.template-mini-mindmap').count(),1);
 assert.equal(await page.locator('.template-mini-map').count(),1);
 assert.ok(await page.locator('#template-gallery').evaluate(el=>el.scrollWidth>el.clientWidth));
 await page.getByRole('button',{name:'Next templates'}).click();
 await page.waitForFunction(()=>document.querySelector('#template-gallery').scrollLeft>0);
 await page.locator('.template-card').filter({has:page.locator('input[value="Project planning"]')}).click();
 assert.equal(await page.getByRole('radio',{name:'Project planning — Columns',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Create board',exact:true}).click();
 await page.getByRole('heading',{name:'Project planning',exact:true}).waitFor();
 assert.deepEqual(await page.locator('.column').evaluateAll(els=>els.map(el=>el.dataset.section)),['To do','In progress','Done']);
 assert.equal(await page.locator('.post').count(),0);
 await page.getByRole('button',{name:'ideaBoard home'}).click();
 const templateTile=page.locator('.tile').filter({has:page.getByRole('heading',{name:'Project planning',exact:true})});
 assert.equal(await templateTile.locator('.tile-preview-empty').textContent(),'No published posts yet');
 await templateTile.getByRole('button',{name:'Board management'}).click();
 await page.getByRole('button',{name:'Delete board',exact:true}).click();
 await page.getByRole('heading',{name:'Delete board?'}).waitFor();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal(await templateTile.count(),1);
 await templateTile.getByRole('button',{name:'Board management'}).click();
 await page.getByRole('button',{name:'Delete board',exact:true}).click();
 await page.getByRole('checkbox',{name:'I understand this cannot be undone.'}).check();
 await page.getByRole('button',{name:'Delete board permanently'}).click();
 assert.equal(await templateTile.count(),0);

 await page.getByRole('button',{name:'+ Create board'}).click();
 await page.getByRole('textbox',{name:'Board title'}).fill('Device QA '+name);
 const layoutGallery=page.locator('#layout-gallery');
 assert.equal(await layoutGallery.locator('.layout-card').count(),11);
 assert.equal(await layoutGallery.getByRole('radio',{name:'Columns',exact:true}).isChecked(),true);
 assert.equal(await layoutGallery.locator('.template-preview').count(),11);
 await page.getByRole('button',{name:'Next layouts'}).click();
 await page.waitForFunction(()=>document.querySelector('#layout-gallery').scrollLeft>0);
 await layoutGallery.locator('.layout-card[data-layout="Grid"]').click();
 assert.equal(await layoutGallery.getByRole('radio',{name:'Grid',exact:true}).isChecked(),true);
 await layoutGallery.locator('.layout-card[data-layout="Columns"]').click();
 assert.equal(await layoutGallery.getByRole('radio',{name:'Columns',exact:true}).isChecked(),true);
 const layoutBounds=await layoutGallery.boundingBox();assert.ok(layoutBounds.x>=0&&layoutBounds.x+layoutBounds.width<=width+1);

 await page.getByRole('button',{name:'Save board'}).click();
 assert.equal(await page.locator('.column').count(),0);
 await page.getByRole('button',{name:'+ Add column',exact:true}).click();
 await page.getByRole('textbox',{name:'Column name'}).fill('Temporary');
 await page.getByRole('button',{name:'Add column',exact:true}).click();
 await page.getByRole('button',{name:'+ Add post',exact:true}).click();
 const nameInput=page.getByRole('textbox',{name:'Display name'});
 const generated=await nameInput.inputValue();assert.match(generated,/^[a-z]{6,35}$/);
 await page.getByRole('button',{name:'Generate another display name'}).click();
 assert.notEqual(await nameInput.inputValue(),generated);
 await nameInput.fill('QA author');
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Preserve this post');
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await page.getByRole('button',{name:'Delete column Temporary'}).click();
 await page.getByRole('button',{name:'Remove section',exact:true}).click();
 assert.equal(await page.locator('.column[data-section="Temporary"]').count(),0);
 assert.equal(await page.locator('.column[data-section=""] .post').count(),1);
 await page.getByRole('button',{name:'ideaBoard home'}).click();
 const newTile=page.locator('.tile').filter({has:page.getByRole('heading',{name:'Device QA '+name,exact:true})});
 assert.equal(await newTile.locator('.tile-post-snippet strong').textContent(),'Preserve this post');
 await newTile.getByRole('button',{name:'Open Device QA '+name,exact:true}).click();

 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'+ Add field'}).click();
 await page.getByRole('textbox',{name:'Custom field label'}).fill('Temporary field');
 await page.getByRole('button',{name:'Save board'}).click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Remove field Temporary field'}).click();
 await page.locator('#layout-gallery .layout-card[data-layout="Whiteboard"]').click();
 assert.equal(await page.getByRole('radio',{name:'Whiteboard',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Save board'}).click();
 await page.getByRole('button',{name:'Note',exact:true}).click();
 await page.getByRole('button',{name:'Add at centre'}).click();
 await page.getByRole('textbox',{name:'Selected object text'}).fill('Device note');
 await page.getByRole('button',{name:'Apply text'}).click();
 await page.getByRole('button',{name:'note Device note',exact:true}).waitFor();
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await page.getByRole('button',{name:'note New note',exact:true}).waitFor();
 await page.getByRole('button',{name:'Redo',exact:true}).click();
 await page.getByRole('button',{name:'note Device note',exact:true}).waitFor();
 const svg=page.locator('#visual-surface .visual-stage > svg'); await svg.scrollIntoViewIfNeeded();
 let box;
 if(touch){await page.getByRole('button',{name:'Ellipse',exact:true}).tap(); await svg.scrollIntoViewIfNeeded(); box=await svg.boundingBox(); await page.touchscreen.tap(box.x+Math.min(box.width-25,50),box.y+50);}
 else {await page.getByRole('button',{name:'Pen',exact:true}).click(); await svg.scrollIntoViewIfNeeded(); box=await svg.boundingBox(); await page.mouse.move(box.x+35,box.y+35);await page.mouse.down();await page.mouse.move(box.x+100,box.y+100,{steps:8});await page.mouse.up();}
 await page.getByRole('button',{name:touch?/^ellipse/:/^stroke/}).waitFor();
 await page.getByRole('combobox',{name:'Board layout'}).selectOption('Mind Map');
 await page.getByRole('button',{name:'Mind node',exact:true}).click();
 await page.getByRole('button',{name:'Add at centre'}).click();
 await page.getByRole('button',{name:'Add child'}).click();
 assert.equal(await page.getByRole('button',{name:'node New idea',exact:true}).count(),2);
 assert.equal(await page.getByRole('button',{name:/^connector/}).count(),1);
 await page.getByRole('button',{name:'Arrange',exact:true}).click();
 await page.getByRole('combobox',{name:'Board layout'}).selectOption('Map');
 await page.getByRole('button',{name:'Add coordinates'}).click();
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Singapore QA');
 await page.getByRole('spinbutton',{name:'Latitude'}).fill('1.3521');
 await page.getByRole('spinbutton',{name:'Longitude'}).fill('103.8198');
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await page.getByRole('button',{name:'Singapore QA',exact:true}).waitFor();
 await page.getByRole('button',{name:'Appearance settings'}).click();
 await page.getByRole('combobox',{name:'Colour scheme'}).selectOption('Maroon');
 await page.getByRole('button',{name:'Switch to dark mode'}).click();
 for(const scale of ['50%','100%','150%']){
  await page.getByRole('combobox',{name:'Font size'}).selectOption({label:scale});
  const dims=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:innerWidth}));
  console.log(name,scale,JSON.stringify(dims));
  if(dims.scroll>dims.viewport+2)console.log('OVERFLOW',name,scale,await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{let b=e.getBoundingClientRect();return b.width>0&&b.right>document.documentElement.clientWidth+4}).slice(0,12).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width}))));
  assert.ok(dims.scroll<=dims.viewport+2, name+' '+scale+' horizontal overflow');
 }
 await page.getByRole('button',{name:'Appearance settings'}).click();
 await page.getByRole('button',{name:'Singapore QA',exact:true}).click();
 await page.getByRole('dialog').getByRole('heading',{name:'Singapore QA'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS',name,'note undo redo, '+(touch?'touch ellipse':'pen drawing')+', mind map, map and theme');
 await context.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

