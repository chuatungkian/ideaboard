import {escapeHtml as escape} from './model.js?v=1.7.0';

export const layouts = {report:'Report', site:'Site', portfolio:'Portfolio', deck:'Presentation'};
export const themes = {slate:'Slate', forest:'Forest', plum:'Plum'};
export const maxPosts = 40;
export const validLink = id => /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id || '');

export function publicationURL(base, id, embed = false) {
  const url = new URL('publication.html', base);
  url.searchParams.set('id', id);
  if (embed) url.searchParams.set('embed', '1');
  return url.href;
}

export function publicationFields(row, posts = row.posts) {
  return {
    title:String(row.title || '').trim().slice(0, 140),
    intro:String(row.intro || '').trim().slice(0, 1000),
    layout:Object.hasOwn(layouts, row.layout) ? row.layout : 'report',
    theme:Object.hasOwn(themes, row.theme) ? row.theme : 'slate',
    navigation:row.navigation !== false,
    mode:row.mode === 'live' ? 'live' : 'snapshot',
    posts:(Array.isArray(posts) ? posts : []).slice(0, maxPosts).map(post => ({
      title:String(post.title || '').slice(0, 250),
      body:String(post.body || '').slice(0, 4000)
    }))
  };
}

export function publicationMarkup(data, {prefix = 'publication', preview = false, embedded = false} = {}) {
  const content = publicationFields(data);
  const deck = content.layout === 'deck' && content.posts.length > 0;
  const links = content.navigation && !deck && content.posts.length > 1 ?
    '<nav class="publication-nav" aria-label="Contents">' + content.posts.map((post, index) =>
      '<a href="#' + prefix + '-' + (index + 1) + '">' + escape(post.title || 'Untitled post') + '</a>').join('') + '</nav>' : '';
  const articles = content.posts.map((post,index) => '<article class="publication-post" id="' + prefix + '-' + (index + 1) +
    '"' + (deck && index ? ' hidden' : '') + '><h3>' + escape(post.title || 'Untitled post') +
    '</h3><p>' + escape(post.body) + '</p></article>').join('');
  const header = preview ? 'h3' : 'h1';
  return '<div class="publication-content layout-' + content.layout + ' theme-' + content.theme + '">' +
    '<header class="publication-header"><' + header + '>' + escape(content.title || 'Untitled publication') + '</' + header + '>' +
    (content.intro ? '<p>' + escape(content.intro) + '</p>' : '') + '</header>' + links +
    '<div class="publication-posts">' + (articles || '<p>No posts are currently visible.</p>') + '</div>' +
    (deck ? '<div class="publication-deck-controls"><button type="button" class="publication-prev">Previous slide</button>' +
      '<span class="publication-slide-count" role="status"></span><button type="button" class="publication-next">Next slide</button></div>' : '') +
    (!preview && !embedded ? '<footer><a href="./">ideate</a> · ' + (content.mode === 'live' ? 'Live board view' : 'Published snapshot') + '</footer>' : '') + '</div>';
}

export function bindPublicationDeck(root, initial = 0) {
  const slides = [...root.querySelectorAll('.publication-post')];
  const previous = root.querySelector('.publication-prev');
  const next = root.querySelector('.publication-next');
  const count = root.querySelector('.publication-slide-count');
  if (!previous || !slides.length) return;
  let index = Math.max(0, Math.min(slides.length - 1, initial));
  const draw = () => {
    slides.forEach((slide,i) => { slide.hidden = i !== index; });
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    count.textContent = 'Slide ' + (index + 1) + ' of ' + slides.length;
    root.dataset.slide = index;
  };
  const move = change => {
    index = Math.max(0, Math.min(slides.length - 1, index + change));
    draw();
  };
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  root.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  };
  draw();
}
