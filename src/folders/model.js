import { selectionOf } from '../icons.js';
import { parentOf } from './store.js';

const hidden = session => session.origin === 'subagent' || session.origin === 'side';

function viewedId(byId) {
  let session = Object.values(byId).find(row => row?.retainedBy?.mainView > 0);
  const seen = new Set();
  while (session && hidden(session) && session.parentId && !seen.has(session.id)) {
    seen.add(session.id);
    if (!Object.hasOwn(byId, session.parentId) || !byId[session.parentId]) break;
    session = byId[session.parentId];
  }
  return session?.id ?? null;
}

// Read the entire status table once in the caller, including folded descendants.
// Keep the independent native facts for actions, but count only the primary dot.
function sessionState(session, sessions, statuses, archived) {
  const live = statuses?.get(session.id);
  const kind = live?.pendingInteraction?.kind;
  const pendingInteraction = ['approval', 'question', 'plan-review'].includes(kind) ? kind : undefined;
  const running = live?.running ?? session.running ?? false;
  const children = sessions.projectionsBySession?.[session.id]?.values?.subagentCatalog ?? [];
  const runningSubagentCount = children.filter(({ id }) => statuses?.get(id)?.running ?? sessions.byId[id]?.running).length;
  const completed = live?.completionUnread === true, failed = live?.completionFailed === true;
  let status = 'idle';
  if (!archived) {
    if (pendingInteraction) status = 'waiting';
    else if (running || runningSubagentCount) status = 'running';
    else if (completed) status = failed ? 'error' : 'done';
  }
  return { status, pendingInteraction, running, runningSubagentCount, completed, failed, unread: !archived && completed };
}

export function projectRows({ workspaces, sessions, statuses, panelActive, hostT }) {
  const spaces = [], rows = [], owners = new Map(), seen = new Set();
  const byId = sessions?.byId ?? {}, viewed = viewedId(byId), currentId = panelActive ? null : viewed;
  const archivedIds = new Set(workspaces?.archivedSessionIds);
  const deleting = new Set(workspaces?.deletingSessionIds);
  const pins = new Map(workspaces?.pinnedSessionIds?.map((id, rank) => [id, rank]));
  for (const { workspaceId: id, title, path, sessionIds } of workspaces?.items ?? []) {
    const name = title === 'default-workspace' ? hostT('workspace.defaultName') : title;
    spaces.push({ kind: 'workspace', id, workspaceId: id, name, path });
    for (const sessionId of sessionIds) if (!owners.has(sessionId)) owners.set(sessionId, id);
  }
  // The registry and session catalog can arrive in either order. Never infer
  // membership from a session's cwd (it may even refer to a different checkout).
  for (const id of sessions?.ids ?? []) {
    const session = Object.hasOwn(byId, id) && byId[id];
    if (!session || seen.has(id) || hidden(session) || (session.blank && id !== viewed)) continue;
    seen.add(id);
    const archived = archivedIds.has(id), blank = !!session.blank;
    const title = blank ? '' : session.title?.trim() ?? '';
    const name = blank ? hostT('session.new') : title || hostT('session.untitled');
    const projected = session.projectionValues?.workingDirectory;
    const cwd = (typeof projected === 'string' ? projected : session.cwd) || undefined;
    const time = Number.isFinite(session.updatedAt) ? session.updatedAt : 0;
    rows.push({
      kind: 'session', id, workspaceId: owners.get(id) ?? null, name, title, cwd, blank, archived,
      selected: id === currentId, pinned: !archived && pins.has(id), pinRank: pins.get(id),
      time, updatedAt: time, model: selectionOf(sessions, id), ...sessionState(session, sessions, statuses, archived),
    });
  }
  // The host hides pending deletions before the session catalog changes. Keep
  // their slots for manual reordering in case a deletion fails.
  const visible = deleting.size ? rows.filter(row => !deleting.has(row.id)) : rows;
  if (visible.some(row => row.workspaceId === null)) {
    spaces.push({ kind: 'workspace', id: '', workspaceId: null, name: hostT('group.ungrouped'), ungrouped: true });
  }
  return { spaces, rows: visible, orderRows: rows, currentId, viewedId: viewed };
}

const FLAT = '__flat_session_order__';
const orderKey = (row, snapshot) => snapshot.view.mode === 'flat' ? FLAT : row.workspaceId ?? '';

function displayKey(row, snapshot) {
  if (snapshot.view.mode === 'flat') return 'flat';
  const parent = parentOf(snapshot, row);
  return parent ? `folder:${parent}` : `workspace:${row.workspaceId ?? ''}`;
}

function recent(a, b) {
  return b.time - a.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// As in Workspaces, only new pins precede the saved order. New ordinary
// sessions follow saved members by recency, then new archives. Pinning is a
// display partition, not a rewrite of the saved slots used after unpinning.
function orderedMembers(members, saved) {
  const remaining = new Map(members.map(row => [row.id, row]));
  const blank = members.find(row => row.blank);
  const first = [];
  if (blank) { first.push(blank); remaining.delete(blank.id); }
  if (saved) {
    const retained = [];
    for (const id of saved) {
      if (remaining.has(id)) retained.push(remaining.get(id));
      remaining.delete(id);
    }
    const pins = [...remaining.values()].filter(row => row.pinned).sort((a, b) => a.pinRank - b.pinRank);
    for (const pin of pins) remaining.delete(pin.id);
    first.push(...pins, ...retained);
  }
  const rest = [...remaining.values()].sort((a, b) => (saved && Number(a.archived) - Number(b.archived)) || recent(a, b));
  return first.concat(rest);
}

function nativeOrder(key, workspaceView) {
  return workspaceView?.orderBy === 'manual' ? workspaceView.sessionOrderByAccount[key] ?? [] : null;
}

function panelOrder(key, snapshot, workspaceView) {
  return snapshot.view.order === 'manual' ? nativeOrder(key, workspaceView) ?? [] : null;
}

// Compute the full host order only on drop. A folder, search or archive filter
// must never replace a workspace's complete membership with its visible rows.
export function orderAccount(row, { rows, orderRows = rows, snapshot, workspaceView, workspaces, sessions }) {
  const key = orderKey(row, snapshot);
  const projected = new Map(orderRows.map(member => [member.id, member]));
  const archivedIds = new Set(workspaces.archivedSessionIds);
  const pins = new Map(workspaces.pinnedSessionIds?.map((id, rank) => [id, rank]));
  function members(ids, account) {
    const saved = new Set(nativeOrder(account, workspaceView));
    const result = [];
    for (const id of ids) {
      if (projected.has(id)) { result.push(projected.get(id)); continue; }
      const summary = sessions.byId[id];
      if (!summary && !saved.has(id)) continue;
      const archived = archivedIds.has(id);
      result.push({ id, time: summary?.updatedAt ?? 0, archived, pinned: !archived && pins.has(id), pinRank: pins.get(id) });
    }
    return result;
  }
  const accounts = new Map(), assigned = new Set();
  for (const { workspaceId, sessionIds } of workspaces.items) {
    for (const id of sessionIds) assigned.add(id);
    accounts.set(workspaceId, members(sessionIds, workspaceId));
  }
  accounts.set('', members(sessions.ids.filter(id => sessions.byId[id] && !assigned.has(id)), ''));
  accounts.set(FLAT, orderRows);
  const order = (group, saved) => orderedMembers(group, saved).map(member => member.id);
  const initial = Object.fromEntries([...accounts].map(([account, group]) => [account, order(group, nativeOrder(account, workspaceView))]));
  const ids = order(accounts.get(key) ?? [], panelOrder(key, snapshot, workspaceView));
  return { key, ids, initial };
}

function visibleAccounts(rows, snapshot, workspaceView) {
  const accounts = new Map(), groups = new Map();
  for (const row of rows) {
    const key = orderKey(row, snapshot);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const { archive } = snapshot.view;
  for (const [key, members] of groups) {
    const sorted = orderedMembers(members, panelOrder(key, snapshot, workspaceView));
    sorted.sort((a, b) => Number(b.blank) - Number(a.blank) || Number(b.pinned) - Number(a.pinned));
    for (const row of sorted) {
      if (archive !== 'all' && row.archived !== (archive === 'only')) continue;
      const parent = displayKey(row, snapshot);
      if (!accounts.has(parent)) accounts.set(parent, []);
      accounts.get(parent).push(row);
    }
  }
  return accounts;
}

function branch(row, children) {
  const aggregate = { total: 0, running: 0, flagged: 0, done: 0, waiting: 0, error: 0 };
  for (const child of children) {
    if (child.kind === 'session') {
      aggregate.total++;
      if (child.flagged) aggregate.flagged++;
      if (!child.archived && child.status !== 'idle') aggregate[child.status]++;
    } else {
      for (const key of Object.keys(aggregate)) aggregate[key] += child.aggregate[key];
    }
  }
  return { ...row, children, aggregate };
}

// Host paths are case-sensitive even on Windows. A POSIX backslash is literal.
function pathKey(path) {
  const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\');
  return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '');
}

function nestSpaces(spaces) {
  const paths = new Map(), children = new Map();
  for (const space of spaces) if (space.path) paths.set(pathKey(space.path), space);
  for (const space of spaces) {
    let path = pathKey(space.path ?? ''), parent;
    while (!parent && path.includes('/')) {
      path = path.slice(0, path.lastIndexOf('/'));
      parent = paths.get(path);
    }
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(space);
  }
  function nested(parent) {
    return (children.get(parent) ?? []).map(space => {
      const below = nested(space);
      return below.length ? branch(space, below.concat(space.children)) : space;
    });
  }
  return nested();
}

export function buildTree({ spaces, rows, snapshot, workspaceView }) {
  const accounts = visibleAccounts(rows, snapshot, workspaceView);
  if (snapshot.view.mode === 'flat') return accounts.get('flat') ?? [];
  const folders = new Map(), groups = new Map();
  const keep = node => snapshot.view.archive !== 'only' || node.aggregate.total > 0;
  for (const folder of snapshot.folders) {
    const key = folder.parentId ? `folder:${folder.parentId}` : folder.workspaceId ? `workspace:${folder.workspaceId}` : 'root';
    if (!folders.has(key)) folders.set(key, []);
    folders.get(key).push(folder);
  }
  function contents(key) {
    const subfolders = (folders.get(key) ?? []).map(folder => branch(folder, contents(`folder:${folder.id}`))).filter(keep);
    const peers = groups.get(key) ?? [];
    return subfolders.concat(snapshot.view.mode === 'tree' && peers.length > 1 ? nestSpaces(peers) : peers, accounts.get(key) ?? []);
  }
  // Resolve session folders first. In archive-only mode even a path ancestor
  // needs an archive of its own to participate in the native workspace tree.
  for (const space of spaces) {
    const node = branch(space, contents(`workspace:${space.id}`));
    if (!keep(node) || (space.ungrouped && !node.aggregate.total)) continue;
    const parent = !space.ungrouped && parentOf(snapshot, space);
    const key = parent ? `folder:${parent}` : 'root';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node);
  }
  return contents('root');
}
