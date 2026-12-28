const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1360,height:900},{width:390,height:844}]){
 const uid='11111111-1111-4111-8111-111111111111',oid='22222222-2222-4222-8222-222222222222',bid='33333333-3333-4333-8333-333333333333',personal='44444444-4444-4444-8444-444444444444';
 const rows={organisations:[{id:oid,name:'QA School',allow_guests:false,allow_ai:false,retention_days:365,archived:false}],org_members:[{organisation_id:oid,user_id:uid,role:'owner',display_name:'QA Owner',suspended:false}],boards:[{id:bid,organisation_id:oid,owner_id:uid,title:'Institutional board',layout:'Columns',sections:['Ideas'],visibility:'private',color:'#dce5f2',created_at:'2026-01-01',archived:false},{id:personal,owner_id:uid,title:'Personal board',layout:'Columns',sections:['Ideas'],visibility:'private',color:'#dce5f2',created_at:'2026-01-01',archived:false}],org_units:[],org_folders:[],org_resources:[],org_invites:[],org_unit_members:[],org_roster:[],org_audit:[],org_board_versions:[]};
 const ctx=await browser.newContext({viewport});await ctx.addInitScript(({uid})=>sessionStorage.setItem('ib-session',JSON.stringify({access_token:'mock-test-token',expires_at:Math.floor(Date.now()/1000)+7200,user:{id:uid,is_anonymous:false}})),{uid});
 await ctx.route('**/rest/v1/**',async route=>{const req=route.request(),url=new URL(req.url()),table=url.pathname.split('/').at(-1),body=req.postDataJSON();let result=rows[table]||[];if(req.method()==='POST'){const newRow={id:crypto.randomUUID(),...body};rows[table]||=[];rows[table].push(newRow);result=[newRow]}else if(req.method()==='PATCH'){const id=url.searchParams.get('id')?.slice(3);result=result.filter(x=>x.id===id);for(const r of result)Object.assign(r,body)}await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)})});
 const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(12000);const settled=()=>page.waitForFunction(()=>document.querySelector('#org-root')?.getAttribute('aria-busy')!=='true');page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('button',{name:'Organisations',exact:true}).waitFor();
 assert.equal(await page.getByText('Personal board',{exact:true}).count(),1);
 assert.equal(await page.getByText('Institutional board',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Collapse sidebar'}).click();
 await page.getByRole('button',{name:'Switch workspace: Personal workspace'}).click();
 await page.locator('#nav-panel-workspace').getByRole('button',{name:'QA School',exact:true}).click();
 await page.getByText('Institutional board',{exact:true}).waitFor();
 assert.equal(await page.getByText('Personal board',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Switch workspace: QA School'}).waitFor();
 await page.getByRole('button',{name:'Notifications',exact:true}).click();
 await page.getByRole('heading',{name:'Recent activity'}).waitFor();
 await page.getByRole('button',{name:'✕'}).click();
 await page.getByRole('button',{name:'Account menu',exact:true}).click();
 await page.locator('#nav-panel-account').getByRole('button',{name:'Sign out',exact:true}).waitFor();
 await page.locator('#nav-panel-account').getByRole('button',{name:'Manage organisations',exact:true}).click();
 await page.getByRole('button',{name:'Classes & teams',exact:true}).click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Class 1A');
 await page.getByRole('combobox',{name:'Type',exact:true}).selectOption('class');
 await page.getByRole('button',{name:'Create group',exact:true}).click();await settled();
 await page.getByText('Class 1A · class').waitFor();
 await page.getByRole('button',{name:'Boards',exact:true}).click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Curriculum');
 await page.getByRole('button',{name:'Create folder / collection',exact:true}).click();await settled();
 await page.getByRole('button',{name:'Organise',exact:true}).click();
 await page.getByRole('combobox',{name:'Folder / collection'}).selectOption({label:'Curriculum'});
 await page.getByRole('combobox',{name:'Assigned class / team'}).selectOption({label:'Class 1A'});
 await page.getByRole('button',{name:'Save',exact:true}).click();await settled();
 await page.getByText('Columns · Curriculum · Class 1A').waitFor();
 await page.getByRole('button',{name:'Governance',exact:true}).click();
 await page.getByRole('checkbox',{name:'Allow board-level BYOK AI opt-in'}).check();
 await Promise.all([page.waitForResponse(r=>r.url().includes('/rest/v1/organisations?')&&r.request().method()==='PATCH'),page.getByRole('button',{name:'Save policies'}).click()]);
 await settled();await page.waitForFunction(()=>document.querySelector('#toast')?.textContent==='Saved');
 assert.equal(rows.organisations[0].allow_ai,true);
 await page.getByText('Create or join organisation',{exact:true}).click();
 await page.getByRole('button',{name:'Recover into new organisation'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
 assert.deepEqual(errors,[]);
 console.log('Organisation workspace smoke passed: '+viewport.width+'px');await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
