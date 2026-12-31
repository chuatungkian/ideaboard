import {SUPABASE_URL, SUPABASE_KEY} from './config.js?v=1.7.0';
import {user, request} from './backend.js?v=1.7.4';
import {validLink, publicationMarkup, bindPublicationDeck} from './publication-model.js?v=1.7.3';

const root = document.querySelector('#publication');
const params = new URLSearchParams(location.search);
const id = params.get('id');
let previous = null;
let loading = false;

async function read() {
  const body = {link_id:id};
  if (user()) {
    try { return await request('rpc/resolve_ideas_publication', 'POST', '', body); }
    catch (error) { if (![401,403].includes(error.status) && user()) throw error; }
  }
  const response = await fetch(SUPABASE_URL + '/rest/v1/rpc/resolve_ideas_publication', {
    method:'POST',
    headers:{apikey:SUPABASE_KEY, 'Content-Type':'application/json'},
    body:JSON.stringify(body),
    cache:'no-store'
  });
  if (!response.ok) throw Error('Publication request failed');
  return response.json();
}

function unavailable(message) {
  previous = null;
  document.title = 'ideate publication';
  root.replaceChildren();
  const title = document.createElement('h1');
  title.textContent = message;
  const text = document.createElement('p');
  const signIn = validLink(id) && !user();
  text.textContent = signIn ?
    'If this is a live view, sign in with an account that can access its board.' :
    'Ask the publication owner to confirm that this link is active and your account has access.';
  const link = document.createElement('a');
  link.href = signIn ? './?viewPublication=' + encodeURIComponent(id) : './';
  if (params.has('embed')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  link.textContent = signIn ? 'Sign in to ideate' : 'Open ideate';
  root.append(title, text, link);
}

async function refresh() {
  if (loading) return;
  loading = true;
  try {
    const content = await read();
    if (!content) return unavailable('Publication unavailable');
    const current = JSON.stringify(content);
    if (current === previous) return;
    const slide = Number(root.dataset.slide) || 0;
    const keepFocus = root.contains(document.activeElement) ? document.activeElement.className : '';
    root.innerHTML = publicationMarkup(content, {embedded:params.has('embed')});
    bindPublicationDeck(root, slide);
    if (['publication-prev','publication-next'].includes(keepFocus)) {
      root.querySelector('.' + keepFocus)?.focus();
    }
    document.title = content.title + ' · ideate';
    previous = current;
  } catch {
    unavailable('Could not load publication');
  } finally {
    loading = false;
  }
}

if (!validLink(id)) unavailable('Publication unavailable');
else {
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
