import {escapeHtml as escape} from './model.js?v=1.7.0';
import {related, search} from './phase17-model.js?v=1.4.0';
import {statusNames} from './phase13-model.js?v=1.1.0';

const kinds = {board:'Board', post:'Post', document:'Document', decision:'Decision', task:'Task'};
const stages = {discussion:'Discussion', decision:'Decision', implementation:'Implementation', outcome:'Outcome', reference:'Reference'};
const recordKey = (kind, id) => kind + ':' + id;
const button = (label, action, id = '', classes = '') =>
  '<button type="button" data-act="hub-' + action + '" data-id="' + escape(id) + '" class="' + classes + '">' + escape(label) + '</button>';
const options = (values, selected = '') => Object.entries(values).map(([value, label]) =>
  '<option value="' + escape(value) + '"' + (value === selected ? ' selected' : '') + '>' + escape(label) + '</option>').join('');

export function createKnowledgeHub(ctx) {
  const modal = () => document.querySelector('#modal');
  const scope = () => ctx.uid() + ':' + (ctx.workspace() || 'personal');
  const localKey = table => 'ideas-knowledge:' + scope() + ':' + table;
  const list = (table, key = localKey(table)) => {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); }
    catch { return []; }
  };
  const save = (table, rows) => localStorage.setItem(localKey(table), JSON.stringify(rows));
  const collectionsTable = 'knowledge_collections';
  const entriesTable = 'knowledge_collection_entries';
  let state;
  let serial = 0;
  let term = '';
  let kind = 'all';

  function show(title, body) {
    ctx.dialog(title, '<div class="knowledge-hub">' + body + '</div>');
    modal().dataset.studioPanel = 'knowledge-hub';
    return modal().querySelector('.knowledge-hub');
  }

  function guard(expected = state?.scope) {
    if (expected !== scope()) throw Error('Workspace changed. Open Knowledge Hub again.');
    if (ctx.offline()) throw Error('Reconnect to open cloud knowledge.');
  }

  function onSubmit(root, fn) {
    const form = root.closest('form');
    form.onsubmit = async event => {
      event.preventDefault();
      const submit = form.querySelector('[type=submit]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        guard();
        await fn(new FormData(form));
      } catch (error) {
        ctx.toast(error.message);
      } finally {
        submit.disabled = false;
      }
    };
  }

  async function planningItems(boards) {
    const tasks = [];
    if (ctx.online()) {
      for (let offset = 0; offset < boards.length && tasks.length < 2000; offset += 35) {
        const ids = boards.slice(offset, offset + 35).map(board => board.id).join(',');
        for (let skip = 0; tasks.length < 2000; skip += 250) {
          const rows = await ctx.request('project_items', 'GET', '?board_id=in.(' + ids +
            ')&kind=in.(task,milestone)&select=id,board_id,title,description,status,completed_at,section&order=id.asc&limit=250&offset=' + skip);
          tasks.push(...rows);
          if (rows.length < 250) break;
        }
      }
    } else {
      for (const board of boards) tasks.push(...list(null, 'ib-p13-local:project_items:' + board.id));
    }
    const map = new Map(boards.map(board => [board.id, board]));
    const decisions = boards.flatMap(board => (Array.isArray(board.presentation?.ideas19_decisions) ?
      board.presentation.ideas19_decisions : []).filter(item => item?.id).map(item => ({
      id:item.id, board:board.id, boardName:board.title, kind:'decision', title:item.title || 'Decision', text:item.rationale || ''
    })));
    return [...decisions, ...tasks.slice(0, 2000).filter(task => {
      const board = map.get(task.board_id);
      return board && ctx.sections(board).includes(task.section) && !['sprint','retro'].includes(task.kind);
    }).map(task => ({
      id:task.id, board:task.board_id, boardName:map.get(task.board_id).title, kind:'task',
      title:task.title, text:task.description || '', status:statusNames[task.status], complete:task.status === 'done'
    }))];
  }

  async function collections() {
    if (!ctx.online()) return list(collectionsTable);
    const workspace = ctx.workspace();
    return ctx.request(collectionsTable, 'GET', '?organisation_id=' +
      (workspace ? 'eq.' + encodeURIComponent(workspace) : 'is.null') + '&order=title.asc,id.asc&limit=200');
  }

  async function start() {
    const expected = scope();
    const run = ++serial;
    state = null;
    guard(expected);
    const root = show('Knowledge Hub', '<p role="status">Loading accessible knowledge…</p>');
    const boards = ctx.boards().filter(board => !board.archived && !board.presentation?.recycle);
    try {
      const [catalog, planning, groups] = await Promise.all([ctx.catalog(), planningItems(boards), collections()]);
      if (!root.isConnected || !modal().open || run !== serial) return;
      guard(expected);
      const items = [...catalog.items.filter(item => kinds[item.kind]), ...planning];
      state = {scope:expected, items, edges:catalog.edges, groups, limited:catalog.limited || planning.length >= 2000};
      home();
    } catch (error) {
      if (root.isConnected) root.textContent = error.message;
      throw error;
    }
  }

  function home() {
    const canAI = ctx.canAI();
    const root = show('Knowledge Hub',
      '<div class="knowledge-actions">' + button('New collection', 'new', '', 'primary') +
      button('Refresh', 'open') + button('Knowledge graph', 'graph') + '</div>' +
      '<h3>Collections</h3><div class="knowledge-grid">' + (state.groups.map(group =>
        '<article class="knowledge-card"><small>' + (group.team_board_id ? 'Team' : 'Personal') + '</small>' +
        '<h4>' + escape(group.title) + '</h4><p>' + escape(group.description) + '</p>' +
        button('Open ' + group.title, 'collection', group.id) + '</article>').join('') ||
        '<p>Collect source posts, decisions and follow-up tasks in one place.</p>') +
      '</div><h3>Find workspace knowledge</h3><div class="knowledge-actions">' +
      '<label>Search workspace knowledge<input type="search" value="' + escape(term) + '"></label>' +
      '<label>Type<select>' + options({all:'All items', ...kinds}, kind) + '</select></label>' +
      (canAI ? button('BYOK semantic search', 'ai') : '') +
      '</div><p role="status" class="knowledge-count"></p><div class="knowledge-results"></div>');
    const query = root.querySelector('input[type=search]');
    const type = root.querySelector('select');
    const draw = () => {
      term = query.value;
      kind = type.value;
      const matches = search(state.items, term, kind);
      root.querySelector('.knowledge-count').textContent = matches.length + ' results' +
        (state.limited ? ' in the indexed workspace sample.' : '.');
      root.querySelector('.knowledge-results').innerHTML = matches.slice(0, 60).map(result).join('') || '<p>No matching items.</p>';
    };
    query.oninput = draw;
    type.onchange = draw;
    draw();
  }

  function result(item) {
    return '<article class="knowledge-card"><small>' + escape([kinds[item.kind], item.boardName, item.status].filter(Boolean).join(' · ')) +
      '</small><h4>' + escape(item.title) + '</h4><p>' + escape(item.text.slice(0, 180)) + '</p>' +
      button('Inspect ' + item.title, 'item', recordKey(item.kind, item.id)) + '</article>';
  }

  function editable(group) {
    return !group.team_board_id || ctx.manage(ctx.boards().find(board => board.id === group.team_board_id));
  }

  function edit(group) {
    if (group && !editable(group)) throw Error('Collection editor access required.');
    const managed = ctx.boards().filter(board => !board.archived && !board.presentation?.recycle && ctx.manage(board));
    const audience = {'':'Personal', ...Object.fromEntries(managed.map(board => [board.id, 'Team · ' + board.title]))};
    const root = show(group ? 'Edit collection' : 'New collection',
      '<label>Collection name<input name="title" maxlength="100" required value="' + escape(group?.title) +
      '"></label><label>Description<textarea name="description" maxlength="500">' + escape(group?.description) + '</textarea></label>' +
      (group ? '' : '<label>Audience<select name="team">' + options(audience) + '</select></label>') +
      '<div class="knowledge-actions"><button type="submit" class="primary">Save collection</button>' +
      button('Cancel', group ? 'collection' : 'back', group?.id) + '</div>');
    onSubmit(root, async form => {
      const title = String(form.get('title')).trim();
      if (!title) throw Error('Enter a collection name.');
      const patch = {title, description:String(form.get('description')).trim()};
      const fields = {...patch, organisation_id:ctx.workspace() || null, team_board_id:form.get('team') || null};
      let saved;
      if (ctx.online()) {
        [saved] = await ctx.request(collectionsTable, group ? 'PATCH' : 'POST',
          group ? '?id=eq.' + encodeURIComponent(group.id) : '', group ? patch : fields);
        if (!saved) throw Error('Collection could not be saved.');
      } else {
        saved = group ? {...group, ...patch} : {...fields, id:crypto.randomUUID()};
        save(collectionsTable, [...list(collectionsTable).filter(item => item.id !== saved.id), saved]);
      }
      guard();
      if (!root.isConnected || !modal().open) return;
      state.groups = await collections();
      await collection(saved);
    });
  }

  async function readEntries(group) {
    return ctx.online() ? ctx.request(entriesTable, 'GET', '?collection_id=eq.' + encodeURIComponent(group.id) +
      '&order=created_at.asc,id.asc&limit=500') : list(entriesTable).filter(item => item.collection_id === group.id);
  }

  async function collection(group) {
    const root = show(group.title, '<p role="status">Loading collection…</p>');
    const entries = await readEntries(group);
    guard();
    if (!root.isConnected || !modal().open) return;
    const allowed = new Map(state.items.map(item => [recordKey(item.kind, item.id), item]));
    root.innerHTML = '<p>' + escape(group.description) + '</p><div class="knowledge-actions">' + button('Knowledge Hub', 'back') +
      (editable(group) ? button('Edit collection', 'edit', group.id) + button('Remove collection', 'remove', group.id) : '') +
      '</div>' + Object.entries(stages).map(([stage, label]) => {
        const records = entries.filter(row => row.stage === stage).flatMap(row => {
          const item = allowed.get(recordKey(row.source_kind, row.source_id));
          if (!item) return [];
          return ['<div>' + result(item) + (editable(group) ?
            button('Remove ' + item.title + ' from ' + label, 'unlink', row.id) : '') + '</div>'];
        });
        return '<section><h3>' + label + '</h3><div class="knowledge-grid">' + (records.join('') || '<p>No entries.</p>') + '</div></section>';
      }).join('') + (entries.length >= 500 ? '<p>Showing the first 500 accessible entries.</p>' : '');
    root.dataset.collection = group.id;
    root.entries = entries;
  }

  function itemView(item) {
    const available = new Map(state.items.map(row => [row.id, row]));
    const relations = state.edges.flatMap(edge => {
      if (edge.from === item.id && available.has(edge.to)) return [available.get(edge.to)];
      if (edge.to === item.id && available.has(edge.from)) return [available.get(edge.from)];
      return [];
    });
    const similar = related(state.items, item).filter(other => other.board !== item.board).slice(0, 5);
    show(item.title, '<p class="muted">' + escape([kinds[item.kind], item.boardName, item.status].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="knowledge-body">' + escape(item.text) + '</p><div class="knowledge-actions">' +
      button('Open original', 'source', recordKey(item.kind, item.id)) +
      button('Knowledge Hub', 'back') +
      (state.groups.some(editable) ? button('Add to collection', 'add', recordKey(item.kind, item.id)) : button('New collection', 'new')) +
      '</div>' + (relations.length ? '<h3>Connections and backlinks</h3><div class="knowledge-grid">' +
        [...new Set(relations)].map(result).join('') + '</div>' : '') +
      (similar.length ? '<h3>Related across boards</h3><div class="knowledge-grid">' + similar.map(result).join('') + '</div>' : ''));
  }

  function add(item) {
    const groups = state.groups.filter(editable);
    const stage = item.kind === 'decision' ? 'decision' : item.kind === 'post' ? 'discussion' :
      item.kind === 'task' ? (item.complete ? 'outcome' : 'implementation') : 'reference';
    const root = show('Add to collection', '<p>' + escape(item.title) + '</p><label>Collection<select name="collection" required>' +
      options(Object.fromEntries(groups.map(group => [group.id, group.title]))) +
      '</select></label><label>Stage<select name="stage">' + options(stages, stage) + '</select></label>' +
      '<button type="submit" class="primary">Add reference</button>');
    onSubmit(root, async form => {
      const group = groups.find(group => group.id === form.get('collection'));
      if (!group || !editable(group) || !Object.hasOwn(stages, form.get('stage'))) throw Error('Choose a collection and stage.');
      const existing = await readEntries(group);
      const candidate = {collection_id:group.id, source_board_id:item.board, source_kind:item.kind,
        source_id:item.id, stage:form.get('stage')};
      if (!existing.some(row => row.source_kind === item.kind && row.source_id === item.id && row.stage === candidate.stage)) {
        if (ctx.online()) {
          try { await ctx.request(entriesTable, 'POST', '', candidate); }
          catch (error) { if (error.code !== '23505') throw error; }
        } else save(entriesTable, [...list(entriesTable), {...candidate, id:crypto.randomUUID()}]);
      }
      guard();
      if (root.isConnected && modal().open) await collection(group);
    });
  }

  async function action(name, id) {
    if (name === 'open') return start();
    guard();
    const group = state.groups.find(item => item.id === id);
    const item = state.items.find(item => recordKey(item.kind, item.id) === id);
    switch (name) {
      case 'back': return home();
      case 'new': return edit();
      case 'edit': if (group) return edit(group); break;
      case 'collection': if (group) return collection(group); break;
      case 'item': if (item) return itemView(item); break;
      case 'source': if (item) return ctx.open(item); break;
      case 'add': if (item) return add(item); break;
      case 'graph': return ctx.graph();
      case 'ai': return ctx.ai(term);
      case 'remove':
        if (!group || !editable(group) || !confirm('Remove this collection and its references?')) return;
        if (ctx.online()) await ctx.request(collectionsTable, 'DELETE', '?id=eq.' + encodeURIComponent(group.id));
        else {
          save(collectionsTable, list(collectionsTable).filter(row => row.id !== group.id));
          save(entriesTable, list(entriesTable).filter(row => row.collection_id !== group.id));
        }
        guard();
        state.groups = await collections();
        return home();
      case 'unlink': {
        const root = modal().querySelector('[data-collection]');
        const parent = state.groups.find(group => group.id === root?.dataset.collection);
        if (!parent || !editable(parent) || !root.entries.some(entry => entry.id === id)) return;
        if (ctx.online()) await ctx.request(entriesTable, 'DELETE', '?id=eq.' + encodeURIComponent(id));
        else save(entriesTable, list(entriesTable).filter(row => row.id !== id));
        if (root.isConnected && modal().open) return collection(parent);
        break;
      }
    }
  }

  return {action};
}
