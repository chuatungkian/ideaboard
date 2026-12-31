import {appBaseURL, escapeHtml as escape} from './model.js?v=1.7.4';
import {bindPublicationDeck, layouts, maxPosts, publicationFields, publicationMarkup, publicationURL, themes} from './publication-model.js?v=1.7.3';

const select = (name, label, values, current) => '<label>' + label + '<select name="' + name + '">' +
  Object.entries(values).map(([key,value]) => '<option value="' + key + '"' + (key === current ? ' selected' : '') +
    '>' + escape(value) + '</option>').join('') + '</select></label>';
const command = (label, name, id = '') => '<button type="button" data-act="publish-' + name + '" data-id="' +
  escape(id) + '">' + label + '</button>';
const columns = 'id,title,intro,layout,theme,navigation,mode,source_ids,published,updated_at';

export function createPublishingStudio(ctx) {
  const modal = () => document.querySelector('#modal');
  const scope = () => ({
    account:ctx.uid(), workspace:ctx.workspace(), board:ctx.board()?.id
  });
  const supported = board => Boolean(board && ctx.owner(board) && !board.archived && !board.presentation?.recycle);
  let state;

  function check(expected) {
    const live = scope();
    if (!expected || live.account !== expected.account || live.workspace !== expected.workspace || live.board !== expected.board ||
        !supported(ctx.board())) throw Error('Open a board you own to use Publishing Studio.');
    if (ctx.offline()) throw Error('Reconnect to manage cloud publications.');
  }

  function show(title, html) {
    ctx.dialog(title, '<div class="publishing-studio">' + html + '</div>');
    modal().dataset.studioPanel = 'publishing';
    return modal().querySelector('.publishing-studio');
  }

  async function open() {
    const expected = scope();
    check(expected);
    const root = show('Publishing Studio', '<p role="status">Loading publications…</p>');
    try {
      const boardFilter = '?board_id=eq.' + encodeURIComponent(expected.board);
      const [publications, posts] = ctx.online() ? await Promise.all([
        ctx.request('idea_publications', 'GET', boardFilter + '&select=' + columns + '&order=updated_at.desc&limit=100'),
        ctx.request('posts', 'GET', boardFilter +
           '&archived=eq.false&status=eq.approved&select=id,title,body,section,updated_at,publish_at&order=created_at.asc,id.asc&limit=501')
      ]) : [[], ctx.posts(ctx.board())];
      if (!root.isConnected || !modal().open) return;
      check(expected);
      const available = posts.filter(post => !post.archived && post.status !== 'pending' &&
        (!post.publish_at || Date.parse(post.publish_at) <= Date.now()));
      state = {scope:expected, publications, posts:available.slice(0,500), limited:posts.length > 500};
      overview();
    } catch (error) {
      if (root.isConnected) root.textContent = error.message;
      throw error;
    }
  }

  function overview() {
    show('Publishing Studio', '<p>Select approved posts for a report, site, portfolio or presentation.</p>' +
      '<div class="publishing-actions">' + command('New publication', 'new') + command('Refresh', 'open') + '</div>' +
      (!ctx.online() ? '<p>Local boards support preview and deck download. Sign in and use a cloud board to publish a shareable link.</p>' : '') +
      state.publications.map(item => {
        const url = publicationURL(appBaseURL(location), item.id);
        return '<article class="publishing-entry"><div><h3>' + escape(item.title) + '</h3><p>' +
          escape(layouts[item.layout] + ' · ' + (item.mode === 'live' ? 'Board access required' : 'Public link') +
          ' · ' + (item.published ? 'Published' : 'Unpublished')) + '</p></div><div class="publishing-actions">' +
          command(item.published ? 'Edit' : 'Review and republish', 'edit', item.id) +
          (item.published ? '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">Open publication</a>' +
            command('Sharing links', 'share', item.id) + command('Unpublish', 'unpublish', item.id) : '') +
          '</div></article>';
      }).join(''));
  }

  function edit(saved = {}) {
    check(state.scope);
    const setup = publicationFields({...saved, title:saved.title ?? ctx.board().title});
    const selected = new Set(saved.source_ids || []);
    const originals = new Map(state.posts.map(post => [post.id, post]));
    const ordered = [...selected].flatMap(id => originals.has(id) ? [originals.get(id)] : []);
    ordered.push(...state.posts.filter(post => !selected.has(post.id)));
    const root = show(saved.id ? 'Edit publication' : 'New publication',
      '<label>Publication title<input name="title" maxlength="140" required value="' + escape(setup.title) + '"></label>' +
      '<label>Introduction<textarea name="intro" maxlength="1000">' + escape(setup.intro) + '</textarea></label>' +
      '<div class="publishing-fields">' + select('layout','Format',layouts,setup.layout) +
      select('theme','Appearance',themes,setup.theme) +
      select('mode','Audience',{'snapshot':'Public link · snapshot','live':'People with board access · live'},setup.mode) + '</div>' +
      '<label class="check"><input type="checkbox" name="navigation"' + (setup.navigation ? ' checked' : '') + '> Show contents navigation</label>' +
      '<label>Find posts<input type="search" id="publishing-filter"></label>' +
      '<div class="publishing-actions"><button type="button" id="publishing-select-visible">Select shown posts</button>' +
      '<button type="button" id="publishing-clear">Clear selection</button><span id="publishing-post-count" role="status"></span></div>' +
      '<div class="publishing-posts">' + (ordered.map(post => '<label data-search="' +
        escape((post.title + ' ' + (post.section || '')).toLowerCase()) + '"><input type="checkbox" name="posts" value="' +
        escape(post.id) + '"' + (selected.has(post.id) ? ' checked' : '') + '><span>' +
        escape(post.title || 'Untitled post') + '</span></label>').join('') || '<p>No approved posts available.</p>') + '</div>' +
      (state.limited ? '<p>Showing the first 500 posts on this board.</p>' : '') +
      '<div class="publishing-actions"><button type="button" id="publishing-preview-action" class="primary">Preview publication</button>' +
      command('Publishing Studio', 'back') + '</div><section id="publishing-preview" aria-label="Publication preview"></section>');
    const form = root.closest('form');
    const field = name => form.elements.namedItem(name);
    const filter = root.querySelector('#publishing-filter');
    const inputs = [...root.querySelectorAll('input[name=posts]')];
    const preview = root.querySelector('#publishing-preview');
    let reviewed;
    const selectedPosts = () => inputs.filter(input => input.checked).map(input => originals.get(input.value));
    const redrawCount = () => {
      root.querySelector('#publishing-post-count').textContent = selectedPosts().length + ' of ' + maxPosts + ' selected';
    };
    const invalidate = () => {
      reviewed = null;
      preview.replaceChildren();
      redrawCount();
    };
    filter.oninput = () => {
      const query = filter.value.trim().toLowerCase();
      for (const input of inputs) input.closest('label').hidden = !input.closest('label').dataset.search.includes(query);
    };
    root.querySelector('#publishing-select-visible').onclick = () => {
      let remaining = maxPosts - selectedPosts().length;
      for (const input of inputs) {
        if (remaining <= 0) break;
        if (!input.checked && !input.closest('label').hidden) { input.checked = true; remaining--; }
      }
      invalidate();
    };
    root.querySelector('#publishing-clear').onclick = () => {
      for (const input of inputs) input.checked = false;
      invalidate();
    };
    root.addEventListener('input', event => {
      if (event.target === filter || preview.contains(event.target)) return;
      if (event.target.name === 'posts' && selectedPosts().length > maxPosts) event.target.checked = false;
      invalidate();
    });
    const local = !ctx.online();
    if (local) field('mode').disabled = true;
    redrawCount();
    root.querySelector('#publishing-preview-action').onclick = () => {
      const posts = selectedPosts();
      if (!form.reportValidity() || !field('title').value.trim() || !posts.length) {
        ctx.toast('Enter a title and select at least one approved post.');
        return;
      }
      reviewed = publicationFields({
        title:field('title').value, intro:field('intro').value, layout:field('layout').value,
        theme:field('theme').value, navigation:field('navigation').checked, mode:field('mode').value
      }, posts);
      preview.innerHTML = publicationMarkup(reviewed, {prefix:'review',preview:true}) +
        '<div class="publishing-actions">' + (reviewed.layout === 'deck' ?
          '<button type="button" id="publication-download">Download presentation</button>' : '') +
        (local ? '' : '<label class="check"><input type="checkbox" id="publication-confirm" required> ' +
          (reviewed.mode === 'snapshot' ? 'Allow anyone with the link to view this copy.' :
            'Share future changes to the selected posts with people who can view them on the board.') +
          '</label><button type="submit" class="primary">' + (saved.id && saved.published ? 'Update publication' : 'Publish') + '</button>') +
        '</div>';
      bindPublicationDeck(preview);
      preview.querySelector('#publication-download')?.addEventListener('click', () => {
        downloadDeck(reviewed).catch(error => ctx.toast(error.message));
      });
      preview.querySelector('.publication-content')?.scrollIntoView({block:'nearest'});
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (local || !reviewed || !preview.querySelector('#publication-confirm')?.checked) return;
      const submit = preview.querySelector('button[type=submit]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const expected = state.scope;
        check(expected);
        const posts = selectedPosts();
        const {title,intro,layout,theme,navigation,mode} = reviewed;
        const payload = {title,intro,layout,theme,navigation,mode, source_ids:posts.map(post => post.id),
          source_versions:Object.fromEntries(posts.map(post => [post.id, post.updated_at])), published:true};
        const [published] = await ctx.request('idea_publications', saved.id ? 'PATCH' : 'POST',
          saved.id ? '?id=eq.' + encodeURIComponent(saved.id) + '&updated_at=eq.' + encodeURIComponent(saved.updated_at) : '', saved.id ? payload : {...payload, board_id:expected.board});
        if (!published?.id) throw Error('Publication changed or could not be saved. Reopen Publishing Studio and review it again.');
        check(expected);
        if (!root.isConnected || !modal().open) return;
        state.publications = [published,...state.publications.filter(item => item.id !== published.id)];
        share(published);
      } catch (error) {
        ctx.toast(error.message);
      } finally {
        submit.disabled = false;
      }
    };
  }

  function share(item) {
    const url = publicationURL(appBaseURL(location), item.id);
    const embed = publicationURL(appBaseURL(location), item.id, true);
    const code = '<iframe src="' + escape(embed) + '" title="' + escape(item.title) +
      '" width="100%" height="560" loading="lazy" referrerpolicy="no-referrer"></iframe>';
    const root = show(item.title, '<p>' + (item.mode === 'live' ?
      'Viewers need a signed-in session with access to the selected posts. External embeds may require opening the link directly to sign in.' :
      'Anyone with the link can view this snapshot until it is unpublished.') +
      '</p><label>Publication link<input readonly value="' + escape(url) + '"></label>' +
      '<label>Embed code<textarea readonly rows="4">' + escape(code) + '</textarea></label>' +
      '<div class="publishing-actions"><a href="' + escape(url) + '" rel="noopener noreferrer" target="_blank">Open publication</a>' +
      '<button type="button" id="publishing-copy">Copy link</button><button type="button" id="publishing-copy-embed">Copy embed code</button>' +
      command('Publishing Studio','back') + '</div>');
    const copy = (value, field, message) => async () => {
      try { await navigator.clipboard.writeText(value); ctx.toast(message); }
      catch { field.select(); ctx.toast('Selected for copying.'); }
    };
    root.querySelector('#publishing-copy').onclick = copy(url,root.querySelector('input'),'Link copied.');
    root.querySelector('#publishing-copy-embed').onclick = copy(code,root.querySelector('textarea'),'Embed code copied.');
  }

  async function downloadDeck(content) {
    const stylesheet = await fetch(new URL('publishing.css?v=1.7.0', import.meta.url));
    if (!stylesheet.ok) throw Error('Could not load presentation styles.');
    const css = await stylesheet.text();
    const markup = publicationMarkup({...content, layout:'deck'}, {embedded:true});
    const controls = `const root=document.querySelector('main'), slides=[...root.querySelectorAll('.publication-post')];
let page=0;const previous=root.querySelector('.publication-prev'),next=root.querySelector('.publication-next');
function draw(){slides.forEach((slide,index)=>slide.hidden=index!==page);previous.disabled=page===0;next.disabled=page===slides.length-1;root.querySelector('.publication-slide-count').textContent='Slide '+(page+1)+' of '+slides.length;}
function move(delta){page=Math.max(0,Math.min(slides.length-1,page+delta));draw();}
previous.onclick=()=>move(-1);next.onclick=()=>move(1);document.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey)return;if(event.key==='ArrowLeft')move(-1);if(event.key==='ArrowRight')move(1);});draw();`;
    const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      escape(content.title) + '</title><style>' + css + '</style><body class="publication-page"><main class="publication-main">' +
      markup + '</main><script>' + controls + '</script></body></html>';
    ctx.download('ideate-presentation.html',html,'text/html');
  }

  async function action(name, id) {
    if (name === 'open') return open();
    check(state?.scope);
    const publication = state.publications.find(item => item.id === id);
    switch (name) {
      case 'back': return overview();
      case 'new': return edit();
      case 'edit': if (publication) return edit(publication); break;
      case 'share': if (publication?.published) return share(publication); break;
      case 'unpublish': {
        if (!publication?.published || !confirm('Unpublish this link and its embeds?')) return;
        const expected = state.scope;
        const [updated] = await ctx.request('idea_publications','PATCH','?id=eq.' + encodeURIComponent(id),{published:false});
        if (!updated) throw Error('Publication could not be unpublished.');
        check(expected);
        state.publications = state.publications.map(item => item.id === id ? updated : item);
        return overview();
      }
    }
  }

  return {action};
}
