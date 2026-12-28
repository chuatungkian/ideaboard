const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try {
 for(const viewport of [{width:1360,height:900},{width:390,height:844}]){
 const uid=crypto.randomUUID(),a=crypto.randomUUID(),b=crypto.randomUUID(),postId=crypto.randomUUID();
 const source={boards:[{id:a,title:'Local Alpha',layout:'Grid',color:'#dce5f2',sections:[],visibility:'private',description:'A',created_at:'2026-01-01',presentation:{gradient:'#ffffff'}},{id:b,title:'Local Beta',layout:'Columns',color:'#f2dce3',sections:['Ideas'],visibility:'private',created_at:'2026-01-01'}],posts:[{id:postId,board_id:a,section:'',title:'Original post',body:'Local content',author:'orionbanana',status:'approved',color:'#ffffff',created_at:'2026-01-01'}],comments:[],reactions:[],visual_objects:[]};
 const ctx=await browser.newContext({viewport});
 await ctx.addInitScript(source=>{if(!localStorage.getItem('ideaboard-v1'))localStorage.setItem('ideaboard-v1',JSON.stringify(source))},source);
 const rows={boards:[],posts:[]},calls=[];
 const fulfill=(route,result)=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)});
 await ctx.route('**/auth/v1/**',route=>fulfill(route,{access_token:'mock',expires_at:Math.floor(Date.now()/1000)+7200,user:{id:uid,email:'qa@example.invalid',is_anonymous:false}}));
 await ctx.route('**/rest/v1/**',async route=>{
  const req=route.request(),table=new URL(req.url()).pathname.split('/').at(-1);
  if(table==='transfer_local_board'){
   const body=req.postDataJSON();calls.push(body);const old=body.backup.board,cloudId=crypto.randomUUID();
   rows.boards.push({...old,id:cloudId,owner_id:uid,local_source_id:old.id});
   rows.posts.push(...body.backup.posts.map(p=>({...p,id:crypto.randomUUID(),board_id:cloudId,user_id:uid})));
   return fulfill(route,{board_id:cloudId,already_imported:false});
  }
  return fulfill(route,rows[table]||[]);
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('heading',{name:'Local Alpha'}).waitFor();
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByRole('textbox',{name:'Email',exact:true}).fill('qa@example.invalid');
 await page.locator('input[name="password"]').fill('test-password');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 const dialog=page.locator('#modal');
 await dialog.getByRole('heading',{name:'Upload local boards'}).waitFor();
 assert.equal(await dialog.locator('[name="local_board"]:checked').count(),0);
 assert.equal(await dialog.locator('[name="local_board"]').count(),2);
 assert.ok(await dialog.evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth+1));
 await dialog.locator('[name="local_board"]').first().check();
 await dialog.getByRole('button',{name:'Upload selected boards'}).click();
 await page.getByRole('heading',{name:'Local Alpha'}).waitFor();
 assert.equal(calls.length,1);assert.equal(calls[0].backup.board.id,a);assert.equal(calls[0].backup.posts[0].title,'Original post');assert.equal(calls[0].retain_access,false);
 assert.equal(await page.getByRole('heading',{name:'Local Beta'}).count(),0);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ideaboard-v1'))),source);
 await page.getByRole('button',{name:'Upload local boards',exact:true}).click();
 await dialog.getByRole('heading',{name:'Upload local boards'}).waitFor();
 assert.equal(await dialog.locator('[name="local_board"]:disabled').count(),1);
 await dialog.locator('#transfer-all').check();
 assert.equal(await dialog.locator('[name="local_board"]:checked').count(),1);
 await dialog.getByRole('button',{name:'Upload selected boards'}).click();
 await page.getByRole('heading',{name:'Local Beta'}).waitFor();
 assert.equal(calls.length,2);assert.equal(calls[1].backup.board.id,b);assert.deepEqual(errors,[]);
 await ctx.close();
 console.log('PASS local board transfer '+viewport.width+'px');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
