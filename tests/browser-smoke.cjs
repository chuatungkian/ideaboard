const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try {
 for (const [name,width,height,touch] of [['desktop',1440,900,false],['tablet',768,1024,true],['mobile',390,844,true]]) {
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
 const page=await context.newPage(); page.setDefaultTimeout(10000); const errors=[]; page.on('pageerror',e=>errors.push(e.message)); await page.route('https://tile.openstreetmap.org/**',r=>r.abort());
 await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('button',{name:'+ Create board'}).click();
 await page.getByRole('textbox',{name:'Board title'}).fill('Device QA '+name);
 await page.getByRole('combobox',{name:'Layout',exact:true}).selectOption('Whiteboard');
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
 const svg=page.locator('#visual-surface svg'); await svg.scrollIntoViewIfNeeded();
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
 await page.getByRole('combobox',{name:'Colour scheme'}).selectOption('Maroon');
 await page.getByRole('button',{name:'Switch to dark mode'}).click();
 for(const scale of ['50%','100%','150%']){
  await page.getByRole('combobox',{name:'Font size'}).selectOption({label:scale});
  const dims=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:innerWidth}));
  console.log(name,scale,JSON.stringify(dims));
  if(dims.scroll>dims.viewport+2)console.log('OVERFLOW',name,scale,await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{let b=e.getBoundingClientRect();return b.width>0&&b.right>document.documentElement.clientWidth+4}).slice(0,12).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width}))));
  assert.ok(dims.scroll<=dims.viewport+2, name+' '+scale+' horizontal overflow');
 }
 await page.getByRole('button',{name:'Singapore QA',exact:true}).click();
 await page.getByRole('dialog').getByRole('heading',{name:'Singapore QA'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS',name,'note undo redo, '+(touch?'touch ellipse':'pen drawing')+', mind map, map and theme');
 await context.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

