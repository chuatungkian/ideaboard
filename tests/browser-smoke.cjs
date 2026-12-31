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
 assert.equal(await page.locator('.wordmark').textContent(),'ideate');
 assert.equal(await page.locator('.brand .mark i').count(),4);
 assert.equal(await page.locator('.brand .mark i:first-child svg.brand-sun').count(),1);
 assert.match(await page.locator('.brand-i').evaluate(el=>getComputedStyle(el,'::after').backgroundImage),/radial-gradient/);
 const logoSquares=await page.locator('.brand .mark i').evaluateAll(els=>els.map(el=>[el.offsetWidth,el.offsetHeight]));
 assert.ok(logoSquares.every(([w,h])=>Math.abs(w-h)<=1&&Math.abs(w-logoSquares[0][0])<=1),'All four logo tiles must be equal squares: '+JSON.stringify(logoSquares));
 assert.equal(await page.getByRole('button',{name:'Appearance settings'}).locator('svg.ib-icon').count(),1);
 const header=await page.locator('.compact-header').boundingBox();
 assert.ok(header.height<=76,name+' header should stay compact at 100%');
 const about=page.getByRole('button',{name:'About ideate',exact:true});
 assert.equal(await about.locator('svg.ib-icon').count(),1);
 await about.click();
 await page.getByRole('heading',{name:'About ideate',exact:true}).waitFor();
 assert.equal(await page.getByRole('link',{name:'chua_tung_kian@moe.edu.sg'}).getAttribute('href'),'mailto:chua_tung_kian@moe.edu.sg');
 assert.equal(await page.getByRole('heading',{name:'Created by Tung Kian'}).isVisible(),true);
 assert.equal(await page.locator('.about-feature').count(),6);
 assert.equal(await page.locator('.about-steps li').count(),4);
 const aboutBounds=await page.locator('#modal').boundingBox();
 assert.ok(aboutBounds.x>=0&&aboutBounds.x+aboutBounds.width<=width+1&&aboutBounds.y>=0&&aboutBounds.y+aboutBounds.height<=height+1,'About dialog fits viewport');
 await page.getByRole('button',{name:'Got it',exact:true}).click();
 assert.equal(await page.locator('#modal').isVisible(),false);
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
 const rail=page.locator(width>700?'#workspace-sidebar-content':'.workspace-dock');
 if(width>700){
 const before=await page.locator('main').boundingBox();
 const collapse=page.getByRole('button',{name:'Collapse sidebar',exact:true});
 await collapse.click();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),false);
 assert.equal(await page.getByRole('button',{name:'Expand sidebar',exact:true}).getAttribute('aria-expanded'),'false');

 for(const label of ['All boards','Recent boards','Favourites','Archived','Setup & roadmap','AI studio']){
  const icon=rail.getByRole('button',{name:label,exact:true});
  assert.equal(await icon.getAttribute('title'),label);
  assert.equal(await icon.locator('.sidebar-icon').isVisible(),true);
 }
 for(const label of ['Recent boards','Favourites','Archived','All boards']){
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
 else {const dock=await page.locator('#workspace-sidebar').boundingBox();assert.ok(Math.abs(dock.y+dock.height-height)<=2,'compact dock anchored at bottom');assert.ok(after.y===before.y,'navigation should not move the dashboard');}
 await page.reload();
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).waitFor();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),false);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();
 assert.equal(await page.locator('#workspace-sidebar-content').isVisible(),true);
 assert.equal(await page.locator('#workspace-sidebar-content .sidebar-link-label').first().isVisible(),true);
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).waitFor();
 assert.equal(await page.locator('#workspace-sidebar').isVisible(),true);

 }else{
  assert.equal(await page.locator('#workspace-sidebar').isVisible(),false);
  assert.equal(await rail.getByRole('button').count(),5);
  const dock=await rail.boundingBox();assert.ok(Math.abs(dock.y+dock.height-height)<=2,'mobile dock anchored at bottom');
  assert.ok(await rail.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mobile dock must not scroll horizontally');
  for(const label of ['Recent boards','Favourites','All boards']){
   await rail.getByRole('button',{name:label,exact:true}).click();
   await page.getByRole('heading',{name:label,exact:true}).waitFor();
   assert.equal(await rail.getByRole('button',{name:label,exact:true}).getAttribute('aria-current'),'page');
  }
  await rail.getByRole('button',{name:'My dashboard',exact:true}).click();
  await page.getByRole('heading',{name:'My workspace',exact:true}).waitFor();
  await page.getByRole('button',{name:'✕'}).click();
  await rail.getByRole('button',{name:'More',exact:true}).click();
  await page.getByRole('heading',{name:'More workspace tools'}).waitFor();
  await page.locator('#modal').getByRole('button',{name:'Archived',exact:true}).click();
  await page.getByRole('heading',{name:'Archived',exact:true}).waitFor();
  assert.equal(await page.locator('#modal').isVisible(),false);
  await rail.getByRole('button',{name:'More',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Setup & roadmap',exact:true}).click();
  await page.getByRole('heading',{name:'Release roadmap'}).waitFor();
  await page.getByRole('button',{name:'✕'}).click();
  await rail.getByRole('button',{name:'All boards',exact:true}).click();
 }
 const heroGap=await page.locator('.workspace-launcher').evaluate(el=>parseFloat(getComputedStyle(el).gap));
 assert.ok(heroGap>=8,'hero actions must have spacing');
 const buttons=await page.locator('.workspace-launcher button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}));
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
 if(width>700){await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();}
 console.log('PASS',name,'compact header, join/account dialogs, appearance menu, sidebar rail and persisted preference, dashboard scaling');
 await page.getByRole('button',{name:'Open Team brainstorming',exact:true}).click();
 await page.getByRole('button',{name:'ideate home'}).click();
 await page.getByRole('button',{name:'Open Learning reflections',exact:true}).click();
 await page.getByRole('button',{name:'ideate home'}).click();
 await rail.getByRole('button',{name:'Recent boards',exact:true}).click();
 assert.deepEqual(await page.locator('.tile h3').allTextContents(),['Learning reflections','Team brainstorming']);
 await page.reload();
 await rail.getByRole('button',{name:'Recent boards',exact:true}).click();
 assert.deepEqual(await page.locator('.tile h3').allTextContents(),['Learning reflections','Team brainstorming']);
 await rail.getByRole('button',{name:'All boards',exact:true}).click();
 if(width<=700){const dock=await rail.boundingBox();assert.ok(Math.abs(dock.y+dock.height-height)<=2,'dock anchored at bottom');}
 const seedTile=page.locator('.tile').filter({has:page.getByRole('heading',{name:'Team brainstorming',exact:true})});
 assert.equal(await seedTile.locator('.tile-post-snippet').count(),2);
 assert.ok((await seedTile.locator('.tile-post-snippets').textContent()).includes('Start with a question'));
 await page.getByRole('button',{name:'Templates',exact:true}).click();
 await page.getByRole('heading',{name:'Board templates'}).waitFor();
 assert.equal(await page.locator('#template-gallery .template-preview').count(),11);
 assert.equal(await page.locator('#template-gallery .template-mini-columns').count(),5);
 assert.equal(await page.locator('#template-gallery .template-mini-canvas').count(),1);
 assert.equal(await page.locator('#template-gallery .template-mini-mindmap').count(),1);
 assert.equal(await page.locator('#template-gallery .template-mini-map').count(),1);
 assert.ok(await page.locator('#template-gallery').evaluate(el=>el.scrollWidth>el.clientWidth));
 await page.getByRole('button',{name:'Next templates'}).click();
 await page.waitForFunction(()=>document.querySelector('#template-gallery').scrollLeft>0);
 await page.locator('.template-card').filter({has:page.locator('input[value="Project planning"]')}).click();
 assert.equal(await page.getByRole('radio',{name:'Project planning — Columns',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Create board',exact:true}).click();
 await page.getByRole('heading',{name:'Project planning',exact:true}).waitFor();
 await page.getByRole('button',{name:'About ideate',exact:true}).click();
 await page.getByRole('heading',{name:'About ideate',exact:true}).waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#modal').isVisible(),false);

 await page.getByRole('button',{name:'Focus mode',exact:true}).click();
 assert.equal(await page.locator('#app').evaluate(el=>el.classList.contains('is-focus-mode')),true);
 assert.equal(await page.locator('.board-navigation').isVisible(),true);
 assert.equal(await page.locator('.boardhead').isVisible(),false);
 assert.equal(await page.locator('.boardcontent').isVisible(),true);
 await page.getByRole('button',{name:'Exit focus mode',exact:true}).click();
 assert.equal(await page.locator('.boardhead').isVisible(),true);
 
 assert.deepEqual(await page.locator('.column').evaluateAll(els=>els.map(el=>el.dataset.section)),['To do','In progress','Done']);
 assert.equal(await page.locator('.post').count(),0);
 await page.getByRole('button',{name:'ideate home'}).click();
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
 assert.equal(await page.locator('#modal').getAttribute('data-studio-panel'),'editor');
 if(width<=480){const editorBounds=await page.locator('#modal').boundingBox();assert.ok(editorBounds.width>=width-2&&editorBounds.height>=height-2,'Mobile editor fills viewport');}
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
 await page.getByRole('button',{name:'ideate home'}).click();
 const newTile=page.locator('.tile').filter({has:page.getByRole('heading',{name:'Device QA '+name,exact:true})});
 assert.equal(await newTile.locator('.tile-post-snippet strong').textContent(),'Preserve this post');
 await newTile.getByRole('button',{name:'Open Device QA '+name,exact:true}).click();

 await page.getByRole('button',{name:'Settings',exact:true}).click();
 assert.equal(await page.locator('#modal').getAttribute('data-studio-panel'),'drawer');
 const drawer=await page.locator('#modal').boundingBox();
 assert.ok(Math.abs(drawer.x+drawer.width-width)<=2,'Board settings drawer aligns to the right edge');
 
 await page.getByRole('button',{name:'+ Add field'}).click();
 await page.getByRole('textbox',{name:'Custom field label'}).fill('Temporary field');
 await page.getByRole('button',{name:'Save board'}).click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Remove field Temporary field'}).click();
 await page.locator('#layout-gallery .layout-card[data-layout="Whiteboard"]').click();
 assert.equal(await page.getByRole('radio',{name:'Whiteboard',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Save board'}).click();
 const boardNav=page.getByRole('navigation',{name:'Board navigation'});
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 const navRect=await boardNav.boundingBox();assert.ok(navRect&&navRect.y>=0&&navRect.y+navRect.height<height,'board navigation remains visible');
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.getByRole('button',{name:'Note',exact:true}).click();
 await page.getByRole('button',{name:'Add at centre'}).click();
 const inline=page.locator('.visual-note-inline');
 await inline.waitFor({state:'visible'});
 const canvasRail=page.locator('.visual-note-rail');await canvasRail.waitFor({state:'visible'});
 assert.equal(await page.locator('.visual-inspector').isVisible(),false);
 await page.waitForFunction(()=>{const editor=document.querySelector('.visual-note-inline:not([hidden])'),note=document.querySelector('g[aria-label="note New note"] rect');if(!editor||!note)return false;const a=editor.getBoundingClientRect(),b=note.getBoundingClientRect();return a.width>0&&b.width>0&&a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom});
 await page.getByRole('textbox',{name:'Note title'}).fill('Device note');
 await page.getByRole('textbox',{name:'Note body'}).fill('A separate body');
 await page.getByRole('button',{name:'Save note'}).click();
 await page.getByRole('button',{name:'note Device note',exact:true}).waitFor();
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await page.getByRole('button',{name:'note New note',exact:true}).waitFor();
 await page.getByRole('button',{name:'Redo',exact:true}).click();
 await page.getByRole('button',{name:'note Device note',exact:true}).waitFor();
 const savedNote=page.getByRole('button',{name:'note Device note',exact:true});
 assert.equal(await savedNote.locator('.visual-note-title').getAttribute('font-weight'),'700');
 assert.equal(await savedNote.locator('.visual-note-body').getAttribute('font-weight'),'400');
 assert.match(await savedNote.locator('.visual-note-body').textContent(),/A separate body/);
 await savedNote.focus();
 // ResizeObserver rebuilds the SVG scene; keyboard focus must survive that redraw.
 const previousSize=page.viewportSize();await page.setViewportSize({width:previousSize.width-12,height:previousSize.height});
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='note Device note');
 await page.keyboard.press('Enter');await inline.waitFor({state:'visible'});
 await page.setViewportSize(previousSize);
 assert.equal(await page.getByRole('textbox',{name:'Note title'}).inputValue(),'Device note');
 assert.equal(await page.getByRole('textbox',{name:'Note body'}).inputValue(),'A separate body');
 await page.getByRole('button',{name:'Delete note',exact:true}).click();
 assert.equal(await savedNote.count(),0);
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await savedNote.waitFor();
 assert.match(await savedNote.locator('.visual-note-body').textContent(),/A separate body/);
 const svg=page.locator('#visual-surface .visual-stage > svg'); await svg.scrollIntoViewIfNeeded();
 let box;
 if(touch){await page.getByRole('button',{name:'Ellipse',exact:true}).tap(); await svg.scrollIntoViewIfNeeded(); box=await svg.boundingBox(); await page.touchscreen.tap(box.x+Math.min(box.width-25,50),box.y+50);}
 else {await page.getByRole('button',{name:'Pen',exact:true}).click(); await svg.scrollIntoViewIfNeeded(); box=await svg.boundingBox(); await page.mouse.move(box.x+35,box.y+35);await page.mouse.down();await page.mouse.move(box.x+100,box.y+100,{steps:8});await page.mouse.up();}
 await page.getByRole('button',{name:touch?/^ellipse/:/^stroke/}).waitFor();
 await canvasRail.waitFor({state:'visible'});
 assert.equal(await canvasRail.getByRole('button',{name:touch?'Delete ellipse':'Delete stroke'}).count(),1);
 assert.equal(await canvasRail.getByLabel('Selected object colour',{exact:true}).count(),1);
 await page.getByRole('button',{name:'Board layout: Whiteboard',exact:true}).click();
 await page.locator('#layout-gallery .layout-card[data-layout="Grid"]').click();
 await page.getByRole('button',{name:'✕',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Board layout: Whiteboard',exact:true}).count(),1);
 await page.getByRole('button',{name:'Board layout: Whiteboard',exact:true}).click();

 assert.equal(await page.locator('#layout-gallery .layout-card').count(),11);
 assert.equal(await page.getByRole('radio',{name:'Whiteboard',exact:true}).isChecked(),true);
 await page.locator('#layout-gallery .layout-card[data-layout="Mind Map"]').click();
 assert.equal(await page.getByRole('radio',{name:'Mind Map',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Apply layout',exact:true}).click();
 await page.getByRole('button',{name:'Board layout: Mind Map',exact:true}).waitFor();
 await page.getByRole('button',{name:'Mind node',exact:true}).click();
 await page.getByRole('button',{name:'Add at centre'}).click();
 await page.getByRole('button',{name:'Add child'}).click();
 assert.equal(await page.getByRole('button',{name:'node New idea',exact:true}).count(),2);
 assert.equal(await page.getByRole('button',{name:/^connector/}).count(),1);
 const connector=page.getByRole('button',{name:'connector',exact:true});
 await connector.focus();await page.keyboard.press('Enter');
 await canvasRail.getByLabel('Connector colour',{exact:true}).fill('#d13f65');
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('stroke'),'#d13f65');
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('stroke'),'#8390a0');
 await page.getByRole('button',{name:'Redo',exact:true}).click();
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('stroke'),'#d13f65');
 await canvasRail.getByRole('button',{name:'Connector style'}).click();
 await canvasRail.getByLabel('Line thickness',{exact:true}).selectOption('8');
 await canvasRail.getByLabel('Line style',{exact:true}).selectOption('dashed');
 await canvasRail.getByLabel('Arrowheads',{exact:true}).selectOption('both');
 await canvasRail.getByLabel('Arrowhead shape',{exact:true}).selectOption('open');
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('stroke-width'),'8');
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('stroke-dasharray'),'32 20');
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('marker-start'),'url(#ib-arrow-open)');
 assert.equal(await connector.locator('.visual-connector-line').getAttribute('marker-end'),'url(#ib-arrow-open)');
 await page.getByRole('button',{name:'Arrange',exact:true}).click();
 await page.waitForFunction(()=>{const data=JSON.parse(localStorage.getItem('ideaboard-v1'));const nodes=data.visual_objects.filter(o=>o.kind==='node');return nodes.length===2&&nodes.every(o=>o.x===80||o.x===350)});
 await page.getByRole('button',{name:'Board layout: Mind Map',exact:true}).click();
 assert.equal(await page.locator('#layout-gallery .layout-card').count(),11);
 assert.equal(await page.getByRole('radio',{name:'Mind Map',exact:true}).isChecked(),true);
 await page.locator('#layout-gallery .layout-card[data-layout="Map"]').click();
 assert.equal(await page.getByRole('radio',{name:'Map',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Apply layout',exact:true}).click();
 await page.getByRole('button',{name:'Board layout: Map',exact:true}).waitFor();
 await page.getByRole('button',{name:'Add place',exact:true}).click();
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('Singapore QA');
 await page.locator('#form [name=location]').fill('Singapore');
 assert.equal(await page.getByRole('spinbutton',{name:'Latitude'}).inputValue(),'1.367');
 assert.equal(await page.getByRole('spinbutton',{name:'Longitude'}).inputValue(),'103.817');
 assert.equal(await page.getByRole('button',{name:'Add new post',exact:true}).count(),1);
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
 await page.locator('#modal [data-act=close]').click();
 const place = (label,type,lng,lat,parents) => ({
   geometry:{type:'Point',coordinates:[lng,lat]},properties:{name:label,type,...parents}
 });
 const places = {
   'Ontario, Canada':[place('Ontario','state',-86.000977,50.000678,{country:'Canada',osm_type:'R',osm_id:68841})],
   'Bedok North, Singapore':[place('Bedok North','locality',103.9360164,1.3304271,{district:'Bedok',country:'Singapore'})],
   'King, Washington':[place('King','county',-121.816,47.4902,{state:'Washington',country:'United States',osm_type:'R',osm_id:1153346})]
 };
 await page.route('https://photon.komoot.io/api/**',route=>{
   const params=new URL(route.request().url()).searchParams;
   const query=params.get('q');
   if(query==='King, Washington')assert.deepEqual(params.getAll('layer'),['county']);
   return route.fulfill({json:{features:places[query]||[]},headers:{'access-control-allow-origin':'*'}});
 });
 const outlines = {
   '68841':[[-95,42],[-75,42],[-75,56],[-95,56],[-95,42]],
   '1153346':[[-122.54,47.08],[-121.06,47.08],[-121.06,47.78],[-122.54,47.78],[-122.54,47.08]]
 };
 await page.route('https://overpass.private.coffee/api/interpreter**',route=>{
   const query=new URL(route.request().url()).searchParams.get('data');
   const id=query?.match(/relation\((\d+)\)/)?.[1];
   assert.ok(outlines[id],query);
   if(id==='68841')return route.fulfill({status:503,body:'Temporary boundary service failure',headers:{'access-control-allow-origin':'*'}});
   const path=outlines[id];
   const members=[path.slice(0,3),path.slice(2)].map((segment,index)=>({
     type:'way',ref:index+1,role:'outer',geometry:segment.map(([lon,lat])=>({lon,lat}))
   }));
   return route.fulfill({json:{elements:[{type:'relation',id:Number(id),members}]},headers:{'access-control-allow-origin':'*'}});
 });
 await page.route('https://api.openstreetmap.org/api/0.6/relation/68841/full.json',route=>{
   const points=outlines['68841'].slice(0,-1).map(([lon,lat],index)=>({type:'node',id:index+1,lon,lat}));
   const elements=[...points,{type:'way',id:8,nodes:[1,2,3,4,1]},
     {type:'relation',id:68841,members:[{type:'way',ref:8,role:'outer'}]}];
   return route.fulfill({json:{elements},headers:{'access-control-allow-origin':'*'}});
 });
 await page.getByRole('button',{name:'Add place',exact:true}).click();
 await page.getByRole('textbox',{name:'Title',exact:true}).fill('King County QA');
 const location=page.locator('#form [name=location]');
 const latitude=page.getByRole('spinbutton',{name:'Latitude'});
 await location.fill('Ontario, Canada');
 await location.press('Enter');
 await page.getByRole('button',{name:'Ontario, Canada State or province',exact:true}).click();
 assert.equal(await latitude.inputValue(),'50.000678');
 await page.locator('#map-boundary-preview').waitFor();
 await location.fill('Bedok North, Singapore');
 assert.equal(await latitude.inputValue(),'');
 assert.equal(await page.locator('#map-boundary-preview').isHidden(),true);
 await page.getByRole('button',{name:'Find place',exact:true}).click();
 await page.getByRole('button',{name:'Bedok North, Bedok, Singapore Locality',exact:true}).click();
 assert.equal(await latitude.inputValue(),'1.3304271');
 await location.fill('King County, Washington');
 await location.press('Enter');
 await page.getByRole('button',{name:'King, Washington, United States County',exact:true}).click();
 assert.equal(await latitude.inputValue(),'47.4902');
 await page.locator('#map-boundary-preview').waitFor();
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await page.locator('.geo-marker').getByText('King County QA',{exact:true}).waitFor();
 assert.equal(await page.locator('.geo-atlas').isHidden(),true);
 const mapped=await page.evaluate(()=>JSON.parse(localStorage.getItem('ideaboard-v1')).posts.find(post=>post.title==='King County QA'));
 assert.deepEqual([mapped.lat,mapped.lng,mapped.presentation.map_zoom],[47.4902,-121.816,9]);
 assert.equal(mapped.location,'King, Washington, United States');
 assert.equal(mapped.presentation.map_boundary.length,1);
 const outline=page.getByRole('img',{name:'Boundary of King, Washington, United States'});
 await outline.waitFor();
 const fitted=await outline.evaluate(canvas=>{
   const {width,height}=canvas;
   const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
   let left=width,right=0,top=height,bottom=0;
   for(let y=0;y<height;y++) for(let x=0;x<width;x++) if(pixels[(y*width+x)*4+3]){
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   }
   return left>5&&right<width-5&&top>5&&bottom<height-5&&left<right&&top<bottom;
 });
 assert.equal(fitted,true,'The complete outline should fit within the map.');
 await page.getByRole('button',{name:'World',exact:true}).click();
 assert.equal(await outline.isHidden(),true);
 await page.locator('.geo-list').getByRole('button',{name:/King County QA/}).click();
 await outline.waitFor();
 await page.getByRole('button',{name:'Board layout: Map',exact:true}).click();
 await page.locator('#layout-gallery .layout-card[data-layout="Table"]').click();
 await page.getByRole('button',{name:'Apply layout',exact:true}).click();
 await page.locator('.editable-table').waitFor();
 await page.getByRole('button',{name:'+ Add column',exact:true}).click();
 const heading=page.getByRole('textbox',{name:'Column title New column'});
 await heading.fill('Evidence');await heading.press('Tab');
 await page.getByRole('button',{name:'+ Add row',exact:true}).click();
 const newRow=page.locator('.editable-table tbody tr').last();
 await newRow.getByRole('textbox',{name:/Row title/}).fill('Table row QA');
 await newRow.getByRole('textbox',{name:/Row title/}).press('Tab');
 const cell=newRow.getByRole('textbox',{name:/Evidence/});await cell.fill('Inline text QA');await cell.press('Tab');
 await page.getByRole('button',{name:'Add new post',exact:true}).click();
 await page.getByRole('heading',{name:'New submission',exact:true}).waitFor();
 await page.locator('#modal [data-act=close]').click();
 assert.deepEqual(errors,[]);
 console.log('PASS',name,'note undo redo, '+(touch?'touch ellipse':'pen drawing')+', mind map, map and theme');
 await context.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

