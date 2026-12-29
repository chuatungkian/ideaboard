const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1360,height:900},{width:390,height:844}]){
 const uid='11111111-1111-4111-8111-111111111111',oid='22222222-2222-4222-8222-222222222222',bid='33333333-3333-4333-8333-333333333333',personal='44444444-4444-4444-8444-444444444444';
 const rows={organisations:[{id:oid,name:'QA School',allow_guests:false,allow_ai:false,retention_days:365,archived:false}],org_members:[{organisation_id:oid,user_id:uid,role:'owner',display_name:'QA Owner',suspended:false}],boards:[{id:bid,organisation_id:oid,owner_id:uid,title:'Institutional board',layout:'Columns',sections:['Ideas'],visibility:'private',color:'#dce5f2',created_at:'2026-01-01',archived:false},{id:personal,owner_id:uid,title:'Personal board',layout:'Columns',sections:['Ideas'],visibility:'private',color:'#dce5f2',created_at:'2026-01-01',archived:false}],org_units:[],org_folders:[],org_resources:[],org_invites:[],org_unit_members:[],org_roster:[],org_audit:[],org_board_versions:[],posts:[{id:'60000000-0000-4000-8000-000000000001',board_id:bid,user_id:uid,section:'Ideas',title:'Image QA',body:'',author:'QA',created_at:'2026-01-01',color:'#ffffff',status:'approved',media_path:'qa/image.png',media_name:'image.png',media_type:'image/png'},{id:'60000000-0000-4000-8000-000000000002',board_id:bid,user_id:uid,section:'Ideas',title:'Video QA',body:'',author:'QA',created_at:'2026-01-01',color:'#ffffff',status:'approved',media_path:'qa/video.webm',media_name:'video.webm',media_type:'video/webm'}],board_invites:[{id:'55555555-5555-4555-8555-555555555555',board_id:bid,code:'X7M4N2K9',role:'writer',section_name:null}]};
 const ctx=await browser.newContext({viewport});await ctx.addInitScript(({uid})=>sessionStorage.setItem('ib-session',JSON.stringify({access_token:'mock-test-token',expires_at:Math.floor(Date.now()/1000)+7200,user:{id:uid,is_anonymous:false}})),{uid});
 await ctx.route('**/rest/v1/**',async route=>{const req=route.request(),url=new URL(req.url()),table=url.pathname.split('/').at(-1),body=req.postDataJSON();let result=rows[table]||[];if(req.method()==='POST'){const newRow={id:crypto.randomUUID(),...body};rows[table]||=[];rows[table].push(newRow);result=[newRow]}else if(req.method()==='PATCH'){const id=url.searchParams.get('id')?.slice(3);result=result.filter(x=>x.id===id);for(const r of result)Object.assign(r,body)}await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)})});
 const previewPng=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP438AARAwQCgAt7gX9iz9uhAAAAABJRU5ErkJggg==','base64'),previewVideo=Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAPtEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggPX7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAj0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIdj7p8b9SQv6cgQAitZyDdW5kiIEAhoVWX1ZQOYOBASPjg4QCYloA4JCwgSC6gRiagQJVsIRVuYEBElTDZ0B/c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS43LjEwM3Nz2mPAi2PFiHY+6fG/UkL+Z8ilRaOHRU5DT0RFUkSHmExhdmM2MS4xOS4xMDEgbGlidnB4LXZwOWfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVCKeeBAKOsgQAAgIJJg0IAAfABdgA4JBwYSgAAMGAAABDf//bVh/////4E3P////+DMACjk4EAKACGAECSnABQAAADIAAAQ0Cjk4EAUACGAECSnABO4AADIAAAQ0Cjk4EAeACGAECSnABQAAADIAAAQ0Cjk4EAoACGAECSnABNQAADIAAAQ0Cjk4EAyACGAECSnABQAAADIAAAQ0Cjk4EA8ACGAECSnABO4AADIAAAQ0Cjk4EBGACGAECSnABQAAADIAAAQ0Cjk4EBQACGAECSnABKIAADIAAAQ0Cjk4EBaACGAECSnABQAAADIAAAQ0Cjk4EBkACGAMCSnABKIAADIAAAQ0Cjk4EBuACGAECSnABQAAADIAAAQ0Cjk4EB4ACGAECSnABNQAADIAAAQ0Cjk4ECCACGAECSnABQAAADIAAAQ0Cjk4ECMACGAECSnABO4AADIAAAQ0Cjk4ECWACGAECSnABQAAADIAAAQ0Cjk4ECgACGAECSnABKIAADIAAAQ0Cjk4ECqACGAECSnABQAAADIAAAQ0Cjk4EC0ACGAECSnABO4AADIAAAQ0Cjk4EC+ACGAECSnABQAAADIAAAQ0Cjk4EDIACGAMCSnABKIAADIAAAQ0Cjk4EDSACGAECSnABQAAADIAAAQ0Cjk4EDcACGAECSnABO4AADIAAAQ0Cjk4EDmACGAECSnABQAAADIAAAQ0Cjk4EDwACGAECSnABKIAADIAAAQ0AcU7trkbuPs4EAt4r3gQHxggGo8IED','base64');
 await ctx.route('**/storage/v1/object/sign/ideaboard-media/**',async route=>{const req=route.request(),url=new URL(req.url());if(req.method()==='POST')return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({signedURL:url.pathname.replace('/storage/v1','')+'?token=qa'})});const video=url.pathname.endsWith('.webm');return route.fulfill({status:200,contentType:video?'video/webm':'image/png',body:video?previewVideo:previewPng,headers:{'access-control-allow-origin':'*'}})});
 const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(12000);const settled=()=>page.waitForFunction(()=>document.querySelector('#org-root')?.getAttribute('aria-busy')!=='true');page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/');
 if(viewport.width>700){
 await page.getByRole('button',{name:'Organisations',exact:true}).waitFor();
 assert.equal(await page.getByText('Personal board',{exact:true}).count(),1);
 assert.equal(await page.getByText('Institutional board',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Collapse sidebar'}).click();
 const rail=page.locator('#workspace-sidebar-content');
 assert.equal(await rail.getByRole('button',{name:'Organisations',exact:true}).locator('.sidebar-icon').isVisible(),true);
 await rail.getByRole('button',{name:'QA School',exact:true}).click();
 await page.getByText('Institutional board',{exact:true}).waitFor();
 assert.equal(await rail.getByRole('button',{name:'QA School',exact:true}).getAttribute('aria-current'),'true');
 await rail.getByRole('button',{name:'Personal',exact:true}).click();
 await page.getByText('Personal board',{exact:true}).waitFor();
 await rail.getByRole('button',{name:'QA School',exact:true}).click();
 await page.getByText('Institutional board',{exact:true}).waitFor();
 assert.equal(await page.getByText('Personal board',{exact:true}).count(),0);

 }else{
  await page.getByText('Personal board',{exact:true}).waitFor();
  const selectWorkspace=async label=>{await page.getByRole('button',{name:'More',exact:true}).click();await page.locator('#modal').getByRole('button',{name:label,exact:true}).click()};
  await selectWorkspace('QA School');await page.getByText('Institutional board',{exact:true}).waitFor();
  await selectWorkspace('Personal');await page.getByText('Personal board',{exact:true}).waitFor();
  await selectWorkspace('QA School');await page.getByText('Institutional board',{exact:true}).waitFor();assert.equal(await page.getByText('Personal board',{exact:true}).count(),0);
 }
 await page.getByRole('button',{name:'Switch workspace: QA School'}).waitFor();
 await page.getByText('Institutional board',{exact:true}).click();
 const image=page.locator('.post-media img');await image.locator('..').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.post-media img')?.naturalWidth===2);
 const video=page.locator('.post-media video');await video.locator('..').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.post-media video')?.videoWidth===32);
 await page.getByRole('button',{name:'Share',exact:true}).click();
 await page.getByText('X7M4N2K9',{exact:true}).waitFor();
 assert.equal(await page.locator('.invite-code-block').count(),1);
 assert.equal(await page.locator('.invite-qr-block .join-qr').count(),1);
 assert.ok(await page.locator('.invite-qr-block').evaluate(el=>{const r=el.getBoundingClientRect(),q=el.querySelector('svg').getBoundingClientRect();return Math.abs((r.left+r.right-q.left-q.right)/2)<3}));
 await page.getByRole('button',{name:'✕'}).click();
 await page.getByRole('button',{name:'← Boards',exact:true}).click();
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
 await page.getByRole('combobox',{name:'Backup format'}).selectOption('csv');
 await page.getByRole('combobox',{name:'Backup format'}).selectOption('xlsx');
 const roundtrip=await page.evaluate(async()=>{const m=await import('./org-backup.js?v=0.6.3');const obj={format:'ideaboard-org-export-v1',organisation:{name:'A'},boards:[{id:'a',title:'Test'}],posts:[{id:'p',body:'Hi, 世界'}],visual_objects:[]};const result=await m.readOrganisationBackup(new Blob([m.backupXlsx(obj)]),'xlsx');return result.posts[0].body});
 assert.equal(roundtrip,'Hi, 世界');

 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
 assert.deepEqual(errors,[]);
 console.log('Organisation workspace smoke passed: '+viewport.width+'px');await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
