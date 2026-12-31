const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const root = process.env.IDEAS_TEST_URL || 'http://127.0.0.1:8765/';
const owner = '10000000-0000-4000-8000-000000000001';
const boardId = '10000000-0000-4000-8000-000000000002';
const postId = '10000000-0000-4000-8000-000000000003';
const secondId = '10000000-0000-4000-8000-000000000004';
const decisionId = '10000000-0000-4000-8000-000000000005';
const taskId = '10000000-0000-4000-8000-000000000006';
const updated = '2026-12-28T00:00:00Z';
const launch = {headless:true,args:['--no-sandbox']};
if (process.env.CHROMIUM_PATH) launch.executablePath = process.env.CHROMIUM_PATH;

function fixtures() {
  const post = {board_id:boardId,user_id:owner,section:'Discussion',status:'approved',author:'Test author',
    archived:false,updated_at:updated,created_at:updated,attachments:[]};
  return {
    boards:[{id:boardId,title:'Release planning',owner_id:owner,visibility:'private',layout:'Columns',sections:['Discussion'],
      ai_enabled:true,presentation:{ideas19_decisions:[{id:decisionId,title:'Proceed with the pilot',rationale:'Evidence from discussion'}]}}],
    posts:[{...post,id:postId,title:'Pilot evidence',body:'<img src=x onerror="window.publishingInjection=1"> Pilot discussion'},
      {...post,id:secondId,title:'Feedback notes',body:'Follow-up observations'}],
    project_items:[{id:taskId,board_id:boardId,kind:'task',section:'Discussion',title:'Run the pilot',description:'Collect results',status:'doing'}],
    idea_publications:[], knowledge_collections:[], knowledge_collection_entries:[]
  };
}

async function routeCloud(context, rows) {
  await context.route('**/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const table = url.pathname.split('/').at(-1);
    const body = request.postDataJSON();
    let result = rows[table] || [];
    if (table === 'phase9h_sync') {
      return route.fulfill({status:404,contentType:'application/json',body:'{"code":"PGRST202"}'});
    }
    if (table === 'resolve_ideas_publication') {
      const publication = rows.idea_publications.find(item => item.id === body.link_id && item.published);
      const authenticated = request.headers().authorization === 'Bearer qa-owner';
      result = publication && (publication.mode === 'snapshot' || authenticated) ? {
        title:publication.title, intro:publication.intro, layout:publication.layout, theme:publication.theme,
        navigation:publication.navigation, mode:publication.mode,
        posts:publication.mode === 'snapshot' ? publication.snapshot : rows.posts.filter(post => publication.source_ids.includes(post.id))
      } : null;
    } else if (request.method() === 'GET') {
      for (const [key,value] of url.searchParams) {
        if (value.startsWith('eq.')) result = result.filter(row => String(row[key]) === value.slice(3));
        else if (value.startsWith('in.(')) result = result.filter(row => value.slice(4,-1).split(',').includes(row[key]));
      }
    } else if (request.method() === 'POST') {
      const item = {...body,id:crypto.randomUUID(),updated_at:updated};
      if (table === 'idea_publications') {
        assert.deepEqual(Object.keys(item.source_versions).sort(), [...item.source_ids].sort());
        item.snapshot = rows.posts.filter(post => item.source_ids.includes(post.id)).map(({title,body}) => ({title,body}));
      }
      (rows[table] ||= []).push(item);
      result = [item];
    } else if (request.method() === 'PATCH') {
      result = result.filter(item => item.id === url.searchParams.get('id')?.slice(3));
      result.forEach(item => Object.assign(item,body));
    }
    await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)});
  });
}

async function run(browser,width) {
  const viewport = {width,height:850};
  const options = {viewport,hasTouch:width < 600,isMobile:width < 600,serviceWorkers:'block'};
  const rows = fixtures();
  const context = await browser.newContext(options);
  const external = await browser.newContext(options);
  try {
    await context.addInitScript(id => sessionStorage.setItem('ib-session',JSON.stringify({
      access_token:'qa-owner',expires_at:Math.floor(Date.now()/1000)+7200,user:{id,is_anonymous:false}
    })),owner);
    await routeCloud(context,rows);
    await routeCloud(external,rows);
    await external.route('**/auth/v1/token?grant_type=password', route => route.fulfill({
      status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
      body:JSON.stringify({access_token:'qa-owner',refresh_token:'qa-refresh',expires_in:7200,user:{id:owner,is_anonymous:false}})
    }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.goto(root);
    await page.getByRole('button',{name:'Open Release planning',exact:true}).click();
    const modal = page.locator('#modal');
    const close = () => modal.locator('.modalhead [data-act=close]').click();
    const press = name => modal.getByRole('button',{name,exact:true}).click();
    const tool = async name => {
      await page.locator('.board-menu summary[aria-label=Tools]').click();
      await page.getByRole('button',{name,exact:true}).click();
    };
    await tool('Knowledge Hub');
    await press('New collection');
    await modal.getByLabel('Collection name').fill('Pilot trail');
    await modal.getByLabel('Audience').selectOption(boardId);
    await press('Save collection');
    await modal.getByRole('heading',{name:'Pilot trail',exact:true}).waitFor();
    for (const [title, stage] of [['Pilot evidence','Discussion'],['Proceed with the pilot','Decision'],['Run the pilot','Implementation']]) {
      await press('Knowledge Hub');
      await modal.getByLabel('Search workspace knowledge').fill(title);
      await press('Inspect ' + title);
      await press('Add to collection');
      await press('Add reference');
      await modal.getByRole('heading',{name:stage,exact:true}).waitFor();
      await modal.getByRole('heading',{name:title,exact:true}).waitFor();
    }
    assert.equal(rows.knowledge_collections[0].team_board_id,boardId);
    assert.deepEqual(rows.knowledge_collection_entries.map(entry => entry.stage),['discussion','decision','implementation']);
    await press('Inspect Run the pilot');
    await press('Open original');
    await modal.getByRole('heading',{name:'Project task'}).waitFor();
    await modal.getByRole('heading',{name:'Run the pilot'}).waitFor();
    await close();

    await tool('Knowledge Hub');
    await modal.getByLabel('Search workspace knowledge').fill('find outcomes from the pilot');
    await press('BYOK semantic search');
    await modal.getByRole('heading',{name:'AI studio',exact:true}).waitFor();
    await modal.getByRole('heading',{name:'Create your AI vault',exact:true}).waitFor();
    await close();

    await tool('Publishing Studio');
    await press('New publication');
    await modal.getByLabel('Publication title').fill('Pilot presentation');
    await modal.getByLabel('Format').selectOption('deck');
    await modal.getByLabel('Appearance').selectOption('forest');
    await modal.getByLabel('Pilot evidence').check();
    await modal.getByLabel('Feedback notes').check();
    await press('Preview publication');
    await modal.getByText('Slide 1 of 2',{exact:true}).waitFor();
    await press('Next slide');
    await modal.getByText('Slide 2 of 2',{exact:true}).waitFor();
    assert.equal(await modal.locator('#publishing-preview img').count(),0);
    const downloadPromise = page.waitForEvent('download');
    await press('Download presentation');
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(),'ideate-presentation.html');
    const deck = await readFile(await download.path(),'utf8');
    assert.ok(deck.includes('&lt;img src=x onerror='));
    assert.ok(deck.includes('Slide '));
    await modal.getByLabel(/Allow anyone with the link/).check();
    await press('Publish');
    const publicLink = await modal.getByLabel('Publication link').inputValue();
    assert.match(await modal.getByLabel('Embed code').inputValue(),/iframe.*embed=1/);

    const viewer = await external.newPage();
    viewer.on('pageerror', error => errors.push(error.message));
    await viewer.goto(publicLink);
    await viewer.getByRole('heading',{name:'Pilot presentation',exact:true}).waitFor();
    assert.equal(await viewer.locator('.theme-forest img').count(),0);
    assert.ok(await viewer.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    rows.posts[0].body = 'Edited after the snapshot';
    await viewer.reload();
    await viewer.getByText(/Pilot discussion/).waitFor();

    await press('Publishing Studio');
    await press('New publication');
    await modal.getByLabel('Publication title').fill('Current feedback');
    await modal.getByLabel('Audience').selectOption('live');
    await modal.getByLabel('Pilot evidence').check();
    await press('Preview publication');
    await modal.getByLabel(/Share future changes/).check();
    await press('Publish');
    const liveLink = await modal.getByLabel('Publication link').inputValue();
    await viewer.goto(liveLink);
    await viewer.getByRole('heading',{name:'Publication unavailable'}).waitFor();
    await viewer.getByRole('link',{name:'Sign in to ideate',exact:true}).click();
    await viewer.getByRole('heading',{name:'Cloud sign in'}).waitFor();
    await viewer.locator('input[name=email]').fill('test@example.invalid');
    await viewer.locator('input[name=password]').fill('browser-fixture-only');
    await viewer.getByRole('button',{name:'Continue',exact:true}).click();
    await viewer.getByText('Edited after the snapshot',{exact:true}).waitFor();
    assert.equal(viewer.url(),liveLink);

    await press('Publishing Studio');
    page.once('dialog',dialog => dialog.accept());
    const snapshotRow = modal.locator('.publishing-entry').filter({hasText:'Pilot presentation'});
    await snapshotRow.getByRole('button',{name:'Unpublish',exact:true}).click();
    await snapshotRow.getByText(/Unpublished/).waitFor();
    await viewer.goto(publicLink);
    await viewer.getByRole('heading',{name:'Publication unavailable'}).waitFor();
    assert.deepEqual(errors,[]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    console.log('PASS Knowledge Hub and Publishing Studio at ' + width + 'px');
  } finally {
    await context.close();
    await external.close();
  }
}

(async () => {
  const browser = await chromium.launch(launch);
  try { for (const width of [390,1440]) await run(browser,width); }
  finally { await browser.close(); }
})().catch(error => {console.error(error);process.exit(1);});
