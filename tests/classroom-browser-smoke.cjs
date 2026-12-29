const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
 for(const [width,height] of [[1440,900],[390,844]]){
  const boardId=crypto.randomUUID();
  const board={id:boardId,title:'Classroom QA',description:'',layout:'Grid',color:'#dce5f2',sections:['Ideas','Questions'],visibility:'private',comments:true,reactions:true,moderation:false,frozen:false,fields:[],created_at:'2026-01-01'};
  const make=(title,section,status='approved')=>({id:crypto.randomUUID(),board_id:boardId,section,title,body:'Fixture idea',author:'QA learner',status,color:'#ffffff',created_at:'2026-01-01'});
  const source={boards:[board],posts:[make('Pending response','Questions','pending'),make('Existing idea','Ideas')],comments:[],reactions:[],visual_objects:[]};
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<500,acceptDownloads:true});
  await ctx.addInitScript(s=>{if(!localStorage.getItem('ideaboard-v1'))localStorage.setItem('ideaboard-v1',JSON.stringify(s))},source);
  const page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(15000);
  await page.goto('http://127.0.0.1:8765/');
  await page.getByRole('button',{name:'Open Classroom QA',exact:true}).click();
  const modal=page.locator('#modal');
  const close=()=>modal.getByRole('button',{name:'✕',exact:true}).click();
  const menu=async(label,act)=>{await page.locator('.board-menu summary[aria-label="'+label+'"]').click();await page.locator('.board-menu[open] [data-act="'+act+'"]').click()};
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await modal.locator('#add-field').click();
  await modal.getByRole('textbox',{name:'Custom field label'}).fill('Topic');
  await modal.locator('[name="deadline"]').fill('2030-01-01T12:00');
  await modal.getByRole('button',{name:'Save board'}).click();
  await page.getByRole('button',{name:'+ New post'}).click();
  await modal.getByRole('textbox',{name:'Title',exact:true}).fill('Poll and draft QA');
  await modal.getByRole('textbox',{name:'Your ideas'}).fill('A draft answer');
  await modal.getByRole('textbox',{name:'Display name'}).fill('Draft learner');
  await modal.getByRole('textbox',{name:'Topic',exact:true}).fill('Science');
  await modal.locator('[data-addition=poll] > summary').click();await modal.locator('[name="poll"]').fill('Option A\nOption B');
  await modal.locator('[data-addition=style] > summary').click();await modal.locator('[name="publish"]').fill('2030-01-01T10:00');
  await close();
  await page.getByRole('button',{name:'+ New post'}).click();
  assert.equal(await modal.getByRole('textbox',{name:'Title',exact:true}).inputValue(),'Poll and draft QA');
  assert.equal(await modal.getByRole('textbox',{name:'Topic',exact:true}).inputValue(),'Science');
  assert.equal(await modal.locator('[name="poll"]').inputValue(),'Option A\nOption B');
  assert.equal(await modal.locator('[name="publish"]').inputValue(),'2030-01-01T10:00');
  await modal.getByRole('button',{name:'Publish',exact:true}).click();
  const post=page.locator('.post').filter({has:page.getByRole('heading',{name:'Poll and draft QA',exact:true})});
  await post.waitFor();assert.match(await post.innerText(),/Scheduled:.*\n|Scheduled:/);assert.match(await post.innerText(),/Science/);
  assert.equal(await page.evaluate(id=>localStorage.getItem('ib-draft:local:'+id),boardId),null);
  // Exercise the moderation queue via an imported pending response.
  await menu('Collaborate','moderation');await modal.getByRole('heading',{name:'Moderation queue'}).waitFor();
  await modal.getByRole('button',{name:'Approve',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#modal').open);
  assert.equal(await page.locator('.post').filter({has:page.getByRole('heading',{name:'Pending response',exact:true})}).locator('[data-act="approve"]').count(),0);
  // Owner can vote/comment locally; verify changing a vote never duplicates it.
  await post.locator('[data-act="vote"][data-choice="0"]').click();
  assert.match(await post.locator('[data-choice="0"]').innerText(),/1/);
  await post.locator('[data-act="vote"][data-choice="1"]').click();
  assert.match(await post.locator('[data-choice="0"]').innerText(),/0/);
  assert.match(await post.locator('[data-choice="1"]').innerText(),/1/);
  await post.locator('[data-act="react"]').click();assert.match(await post.locator('[data-act="react"]').innerText(),/1/);
  await post.locator('[data-act="comment"]').click();await modal.getByRole('textbox',{name:'Name',exact:true}).fill('QA commenter');
  await modal.getByRole('textbox',{name:'Comment',exact:true}).fill('Helpful idea');await modal.getByRole('button',{name:'Submit',exact:true}).click();
  await post.locator('[data-act="comment"]').click();await modal.getByText('Helpful idea',{exact:false}).waitFor();await modal.locator('[data-act=close]').click();
  // Search and advanced filters operate on full content and author.
  await page.getByRole('textbox',{name:'Search posts'}).fill('Science');
  assert.equal(await page.locator('.post').count(),1);
  await page.getByRole('textbox',{name:'Search posts'}).fill('');
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  await modal.getByRole('textbox',{name:'Author contains'}).fill('Draft learner');await modal.getByRole('button',{name:'Apply',exact:true}).click();
  assert.equal(await page.locator('.post').count(),1);
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  await modal.getByRole('textbox',{name:'Author contains'}).fill('');await modal.getByRole('button',{name:'Apply',exact:true}).click();
  assert.equal(await page.locator('.post').count(),3);
  await menu('Collaborate','activity');await modal.getByText('Comment by QA commenter',{exact:false}).waitFor();await close();
  await menu('Tools','insights');await modal.getByRole('heading',{name:'Board insights'}).waitFor();assert.match(await modal.innerText(),/1 comments/);await close();
  await menu('Tools','export');await modal.getByRole('heading',{name:'Export board'}).waitFor();
  for(const [name,ext] of [['CSV spreadsheet','csv'],['Excel workbook','xlsx']]){
   const [download]=await Promise.all([page.waitForEvent('download'),modal.getByRole('button',{name,exact:true}).click()]);
   assert.equal(download.suggestedFilename(),'ideaboard.'+ext);
   const bytes=await fs.readFile(await download.path());assert.ok(bytes.length>100);
   if(ext==='csv')assert.match(bytes.toString(),/Poll and draft QA/);else assert.equal(bytes.subarray(0,2).toString(),'PK');
  }
  await close();
  await page.getByRole('button',{name:'Settings',exact:true}).click();await modal.getByRole('checkbox',{name:'Freeze board'}).check();
  await modal.getByRole('button',{name:'Save board'}).click();
  assert.equal(await page.getByRole('button',{name:'+ New post'}).count(),0);
  assert.equal(await post.locator('[data-act="vote"]').first().isDisabled(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  assert.deepEqual(errors,[]);
  console.log('PASS classroom browser '+width+'px: custom field, draft, scheduling, moderation, poll, reaction, comment, search, filters, activity, analytics, CSV/XLSX, freeze');
  await ctx.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
