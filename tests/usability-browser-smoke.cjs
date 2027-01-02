const {chromium} = require('playwright');
const assert = require('node:assert/strict');

const root = process.env.IDEAS_TEST_URL || 'http://127.0.0.1:8765/';
const boardId = '10000000-0000-4000-8000-000000000071';
const otherId = '10000000-0000-4000-8000-000000000072';
const ownerId = '10000000-0000-4000-8000-000000000073';
const visitorId = '10000000-0000-4000-8000-000000000074';
const code = 'AB12CD34';
const created = '2026-01-01T00:00:00Z';
const board = {
  id:boardId, owner_id:ownerId, title:'Workshop', layout:'Grid', sections:['Ideas','Scoped'],
  visibility:'private', color:'#ddeeff', fields:[], created_at:created
};
const other = {...board,id:otherId,title:'Other workshop',sections:['Discussion']};
const testPost = (title, position, section='Ideas') => ({
  id:crypto.randomUUID(),board_id:boardId,user_id:ownerId,title,position,section,status:'approved',
  body:'Workshop notes and questions.',color:'#ffffff',attachments:[],author:'Test author',created_at:created
});

function actions(page) {
  const modal = page.locator('#modal');
  return {
    modal,
    close: () => modal.locator('.modalhead [data-act=close]').click(),
    press: name => modal.getByRole('button',{name,exact:true}).click(),
    openBoard: name => page.getByRole('button',{name:'Open '+name,exact:true}).click(),
    post: title => page.locator('.boardcontent .post').filter({has:page.getByRole('heading',{name:title,exact:true})})
  };
}

async function desktop(browser) {
  const context = await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
  try {
    const posts = Array.from({length:72},(_,i) => testPost('Topic '+i,i)).concat(testPost('Outside filter',100,'Scoped'));
    await context.addInitScript(data => {
      if (!localStorage.getItem('ideaboard-v1')) localStorage.setItem('ideaboard-v1',JSON.stringify(data));
    },{boards:[board,other],posts,comments:[],reactions:[],visual_objects:[]});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',err => errors.push(err.message));
    page.setDefaultTimeout(10000);
    const ui = actions(page);
    await page.goto(root);
    await ui.openBoard('Workshop');
    await page.getByRole('button',{name:'Filters',exact:true}).click();
    await ui.modal.locator('[name=section]').selectOption('Ideas');
    await ui.press('Apply');
    assert.equal(await ui.post('Outside filter').count(),0);

    const post = ui.post('Topic 36');
    const openPostMenu = () => post.locator('[data-act=postmenu]').click();
    await post.scrollIntoViewIfNeeded();
    await openPostMenu();
    const scroll = await page.evaluate(() => scrollY);
    assert.ok(scroll > 500);
    await ui.press('Focus post');
    await ui.modal.getByRole('heading',{name:'Topic 36',exact:true}).waitFor();
    await ui.close();
    await page.waitForFunction(y => Math.abs(scrollY-y) < 3,scroll);
    await page.evaluate(() => document.querySelector('.boardhead [data-act=home],.board-chrome [data-act=home]').click());
    await ui.openBoard('Other workshop');
    await page.evaluate(() => document.querySelector('.boardhead [data-act=home],.board-chrome [data-act=home]').click());
    await ui.openBoard('Workshop');
    await page.waitForFunction(y => Math.abs(scrollY-y) < 3,scroll);
    assert.equal(await ui.post('Outside filter').count(),0);

    const undo = () => page.locator('#toast').getByRole('button',{name:'Undo',exact:true}).click();
    await openPostMenu();
    await ui.press('Archive post');
    await post.waitFor({state:'detached'});
    await undo();
    await post.waitFor();

    await openPostMenu();
    await ui.press('Edit');
    await ui.modal.locator('[name=section]').selectOption('Scoped');
    await ui.press('Publish');
    await post.waitFor({state:'detached'});
    await undo();
    await post.waitFor();

    await openPostMenu();
    await ui.press('Move to board');
    await ui.modal.getByLabel(/I understand/).check();
    await ui.press('Move to board');
    await post.waitFor({state:'detached'});
    await undo();
    await post.waitFor();
    const restored = await page.evaluate(title => JSON.parse(localStorage.getItem('ideaboard-v1')).posts.find(p => p.title===title),'Topic 36');
    assert.equal(restored.board_id,boardId);
    assert.equal(restored.section,'Ideas');
    assert.equal(restored.position,36);
    assert.deepEqual(errors,[]);
    console.log('PASS desktop view restoration and Undo');
  } finally {
    await context.close();
  }
}

async function spreadsheetAndLanding(browser,width) {
  const context = await browser.newContext({
    viewport:{width,height:850},hasTouch:width<600,isMobile:width<600,serviceWorkers:'block'
  });
  try {
    const spreadsheet = {...board,layout:'Table',presentation:{table_columns:Array.from({length:9},(_,i) => (
      {id:'col'+i,title:'Column '+(i+1),width:145}
    ))}};
    const posts = [testPost('First response',1),testPost('Second response',2)];
    await context.addInitScript(data => {
      localStorage.setItem('ideaboard-v1',JSON.stringify(data));
      const [source,target] = data.posts;
      localStorage.setItem('ib-p13-local:knowledge_edges',JSON.stringify([
        {id:crypto.randomUUID(),source_post:source.id,target_post:target.id}
      ]));
    },{boards:[spreadsheet,other],posts,comments:[],reactions:[],visual_objects:[]});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const ui = actions(page);
    await page.goto(root);
    await page.locator('.workspace-launcher').waitFor();
    const widths = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const sizes = selector => [...document.querySelectorAll(selector)]
        .map(el => el.getBoundingClientRect()).filter(box => box.width>0).map(box => box.height);
      return {
        actions:sizes('.sectionhead .dashboard-view-controls button'),
        header:sizes('#app > .compact-header :is(.nav-global-search,.nav-trigger,.nav-notifications)'),
        tiles:sizes('.tile .tile-actions button'),
        launch:sizes('.workspace-launcher > button'),
        launchEdge:rect('.workspace-launcher').right,
        searchEdge:rect('.sectionhead #search').right,
        sectionEdge:rect('.sectionhead').right,
        pageWidth:document.documentElement.scrollWidth,
        viewportWidth:document.documentElement.clientWidth,
        color:getComputedStyle(document.documentElement).getPropertyValue('--page').trim()
      };
    });
    for (const sizes of [widths.actions,widths.header,widths.tiles,widths.launch]) {
      assert.ok(sizes.length>=2);
      assert.equal(new Set(sizes).size,1);
    }
    assert.ok(Math.abs(widths.searchEdge-widths.sectionEdge)<2);
    assert.ok(Math.abs(widths.launchEdge-widths.sectionEdge)<2);
    assert.ok(widths.pageWidth<=widths.viewportWidth+2);
    assert.equal(widths.color,'#f5f8fc');
    await page.getByRole('textbox',{name:'Search boards',exact:true}).fill('First response');
    assert.equal(await page.locator('.tile').count(),1);
    await ui.openBoard('Workshop');
    const boardSearchAligned = () => page.evaluate(() => {
      const toolbar = document.querySelector('#board-toolbar');
      const style = getComputedStyle(toolbar);
      const innerRight = toolbar.getBoundingClientRect().right-parseFloat(style.paddingRight)-parseFloat(style.borderRightWidth);
      return Math.abs(innerRight-toolbar.querySelector('.board-toolbar-search').getBoundingClientRect().right)<2;
    });
    assert.ok(await boardSearchAligned());
    await page.getByRole('button',{name:'Expand board toolbar',exact:true}).click();
    assert.ok(await boardSearchAligned());

    const table = page.locator('.editable-table');
    const scroll = page.locator('.table-editor .tablewrap');
    await table.waitFor();
    await table.getByRole('button',{name:'Connection: Second response',exact:true}).waitFor();
    const rowActionsFit = () => table.locator('tbody tr').first().locator('.table-cell-actions').evaluate(group => {
      const cell = group.closest('td').getBoundingClientRect();
      const buttons = [...group.querySelectorAll(':scope > button,:scope > .touch-drag,.ck-post-controls button')]
        .map(control => control.getBoundingClientRect());
      const centers = buttons.map(rect => (rect.top+rect.bottom)/2);
      return buttons.length >= 5 && Math.max(...centers)-Math.min(...centers)<2 &&
        buttons.every(rect => rect.right <= cell.right);
    });
    assert.ok(await rowActionsFit(),'Spreadsheet row actions should fit on one line');
    await page.getByRole('button',{name:'+ Add column',exact:true}).click();
    await table.getByRole('textbox',{name:'Column title New column',exact:true}).waitFor();
    assert.ok(await rowActionsFit(),'Row actions should still fit after a column is added');
    assert.ok(await scroll.evaluate(el => el.scrollWidth>el.clientWidth &&
      document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
    await scroll.evaluate(el => {el.scrollLeft=120});
    await page.getByRole('button',{name:'Select posts',exact:true}).click();
    const first = table.getByRole('checkbox',{name:'Select First response',exact:true});
    const second = table.getByRole('checkbox',{name:'Select Second response',exact:true});
    await first.evaluate(el => el.focus({preventScroll:true}));
    await first.press('Space');
    assert.equal(await first.isChecked(),true);
    assert.equal(await first.evaluate(el => el===document.activeElement),true);
    assert.equal(await scroll.evaluate(el => el.scrollLeft),120);
    await second.check();
    assert.equal(await second.isChecked(),true);

    await page.getByRole('button',{name:'Selected (2)',exact:true}).click();
    await ui.modal.locator('[name=operation]').selectOption('Archive');
    await ui.press('Apply');
    await first.waitFor({state:'detached'});
    assert.equal(await table.locator('tbody tr').count(),0);
    const archived = await page.evaluate(() => JSON.parse(localStorage.getItem('ideaboard-v1')).posts);
    assert.equal(archived.filter(post => post.archived).length,2);
    await page.getByRole('button',{name:'Done selecting',exact:true}).click();
    assert.equal(await table.getByRole('columnheader',{name:'Select',exact:true}).count(),0);
    console.log('PASS spreadsheet selection, right-aligned search and landing controls at '+width+'px');
  } finally {
    await context.close();
  }
}

async function cloudFixture(context, role, guest) {
  const state = {joined:false,posts:[],uploads:[],redirect:null};
  const session = {access_token:'qa-invite',refresh_token:'qa-refresh',expires_in:7200,user:{id:visitorId,is_anonymous:guest}};
  const fulfill = (route,result,status=200) => route.fulfill({
    status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)
  });
  await context.route('**/auth/v1/**',route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/user')) return fulfill(route,session.user);
    if (url.pathname.endsWith('/signup') && url.searchParams.has('redirect_to')) {
      state.redirect = url.searchParams.get('redirect_to');
      return fulfill(route,{user:session.user});
    }
    return fulfill(route,session);
  });
  await context.route('**/rest/v1/**',route => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split('/').at(-1);
    if (table === 'phase9h_sync') return fulfill(route,{code:'PGRST202'},404);
    if (table === 'join_board') {
      assert.equal(request.postDataJSON().input_code,code);
      state.joined = true;
      return fulfill(route,boardId);
    }
    if (table === 'posts' && request.method()==='POST') {
      state.posts.push(request.postDataJSON());
      return fulfill(route,[state.posts.at(-1)]);
    }
    const tables = {boards:state.joined?[board]:[],posts:state.posts,board_members:state.joined?
      [{board_id:boardId,user_id:visitorId,role,section_name:'Scoped'}]:[]};
    return fulfill(route,tables[table]||[]);
  });
  await context.route('**/storage/v1/object/ideaboard-media/**',route => {
    const name = new URL(route.request().url()).pathname.split('-').at(-1);
    state.uploads.push(name);
    if (name==='second.txt' && state.uploads.filter(item => item===name).length===1) {
      return fulfill(route,{message:'Temporary upload failure'},400);
    }
    return fulfill(route,{});
  });
  return state;
}

async function mobile(browser) {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  try {
    const state = await cloudFixture(context,'writer',true);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',err => errors.push(err.message));
    page.setDefaultTimeout(10000);
    const ui = actions(page);
    await page.goto(root+'#join='+code);
    await ui.press('Join');
    await page.waitForFunction(() => document.activeElement?.dataset.act==='add');
    await page.getByRole('button',{name:'+ New post',exact:true}).click();
    await ui.modal.getByLabel('Title',{exact:true}).fill('Scoped mobile draft');
    await ui.modal.getByRole('textbox',{name:'Your ideas'}).fill('Ready to retry the attachment.');
    await page.setViewportSize({width:390,height:425});
    const publish = ui.modal.getByRole('button',{name:'Publish',exact:true});
    await page.waitForFunction(() => {
      const bounds = document.querySelector('#modal button[type=submit]').getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= window.visualViewport.height + 1;
    });
    await ui.modal.locator('[name=file]').setInputFiles([
      {name:'first.txt',mimeType:'text/plain',buffer:Buffer.from('one')},
      {name:'second.txt',mimeType:'text/plain',buffer:Buffer.from('two')}
    ]);
    await publish.click();
    await ui.modal.getByText(/Your draft is ready to retry/).waitFor();
    assert.equal(await ui.modal.getByLabel('Title',{exact:true}).inputValue(),'Scoped mobile draft');
    assert.equal(await ui.modal.getByRole('textbox',{name:'Your ideas'}).innerText(),'Ready to retry the attachment.');
    assert.equal(state.posts.length,0);
    await publish.click();
    await ui.modal.waitFor({state:'hidden'});
    assert.deepEqual(state.uploads,['first.txt','second.txt','second.txt']);
    assert.equal(state.posts[0].section,'Scoped');
    assert.equal(state.posts[0].attachments.length,2);
    assert.deepEqual(errors,[]);
    console.log('PASS mobile guest invitation, scoped posting, keyboard-height layout and upload retry');
  } finally {
    await context.close();
  }
}

async function signIn(browser, confirmEmail) {
  const context = await browser.newContext({serviceWorkers:'block'});
  try {
    const state = await cloudFixture(context,'reader',false);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const ui = actions(page);
    await page.goto(root+'#'+boardId);
    await ui.modal.getByRole('heading',{name:'Board access needed'}).waitFor();
    await ui.press('Enter invitation code');
    await ui.modal.getByLabel('Joining code').fill(code);
    await ui.press('Sign in to join');
    await ui.modal.getByLabel('Email').fill('test@example.invalid');
    await ui.modal.getByLabel('Password').fill('browser-fixture-only');
    if (confirmEmail) await ui.modal.getByLabel('Create account instead').check();
    await ui.press('Continue');
    let joinedPage = page;
    if (confirmEmail) {
      await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Check your email'));
      assert.equal(new URL(state.redirect).searchParams.get('invite'),code);
      joinedPage = await context.newPage();
      await joinedPage.goto(state.redirect+'#access_token=qa-invite&refresh_token=qa-refresh&expires_in=7200&type=signup');
    }
    await joinedPage.locator('.boardhead').waitFor();
    assert.equal(state.joined,true);
    assert.equal(await joinedPage.getByRole('button',{name:'+ New post',exact:true}).count(),0);
    await joinedPage.getByRole('button',{name:'Share',exact:true}).click();
    await actions(joinedPage).modal.getByText(/People who already have access can open this private board link/).waitFor();
    console.log('PASS invitation through '+(confirmEmail?'account confirmation in a new tab':'registered sign-in')+' and reader link guidance');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless:true,args:['--no-sandbox'],
    ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  try {
    for (const width of [320,390,768,1280,1440]) await spreadsheetAndLanding(browser,width);
    await desktop(browser);
    await mobile(browser);
    await signIn(browser,false);
    await signIn(browser,true);
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1});
