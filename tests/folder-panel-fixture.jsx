import React from 'react';
import { createRoot } from 'react-dom/client';
import { makeFolderPanel, NAV_CSS } from '../src/folders/panel.jsx';
import { createFolderStore } from '../src/folders/store.js';
import { createStore, DEFAULT_FEATURES } from '../src/store.js';
import { useStore } from '../src/use-store.js';
import { createUnreadStore } from '../src/unread.js';
import { dictionaries } from '../src/locales.js';
import { CSS } from '../src/styles.js';

// Offline panel only. The test origin supplies Web Locks and randomUUID; no profile data.
const data = new Map(), calls = [], failures = {};
const storage = {
  getItem: key => data.get(key) ?? null,
  setItem(key, value) {
    if (failures.write) throw new DOMException('Full', 'QuotaExceededError');
    data.set(key, value);
  },
};
const folders = createFolderStore(storage), reminders = createUnreadStore(storage);
const prefs = createStore({ features: DEFAULT_FEATURES, appearances: {} });
const titles = { run: 'Build', done: 'Notes', wait: 'Review', error: 'Lint', old: 'History', loose: 'Ideas' };
const ids = Object.keys(titles);
const byId = Object.fromEntries(ids.map((id, i) => [id, { id, title: titles[id], updatedAt: Date.now() - (i + 1) * 60000 }]));
const sessions = createStore({ phase: 'ready', ids, byId });
const workspaces = createStore({ phase: 'ready', archivedSessionIds: ['old'], items: [
  { workspaceId: 'lab', title: 'Lab', path: '/lab', sessionIds: ids },
] });
const statuses = createStore(new Map([
  ['run', { running: true }], ['done', { completionUnread: true }],
  ['wait', { pendingInteraction: { kind: 'question' } }], ['error', { completionUnread: true, completionFailed: true }],
]));
const noop = () => {};
const actions = createStore([
  { id: 'session.archive/archive', label: 'Archive' }, { id: 'session.read-state/mark', label: 'Mark read' },
  { id: 'session.rename/rename', label: 'Rename' },
]);
const hostT = key => ({ 'actions.newSession': 'New session', 'session.new': 'New chat', 'status.compact.answer': 'Answer' }[key] ?? key);
const ctx = {
  locale: { bind: () => hostT },
  remoteAccess: { source: () => ({ getSnapshot: () => true }) },
  slots: { subscribe: () => noop, entriesOfSlot: () => [] },
  contextMenus: {
    opener: createStore(null), register: () => noop,
    resolve: target => ({ source: actions, dispose: noop, select: id => calls.push([id, target.value.sessionId]) }),
  },
  uiWorkspace: { async openWorkspace(id, select) {
    calls.push(['new', id]);
    if (failures.new) throw new Error('Rejected');
    select('draft');
  } },
};
const native = {
  hooks: { workspaceShortcuts: createStore({ searchRequest: 0 }), workspaceActionRequest: createStore(null),
    shortcuts: createStore([]), directoryFlow: createStore(false) },
  requestAddWorkspace: () => native.hooks.workspaceShortcuts.set(s => s.directoryBusy ? s : { ...s, addRequested: true }),
  closeAddWorkspace: () => native.hooks.workspaceShortcuts.set(s => ({ ...s, addRequested: false })),
  setDirectoryBusy: directoryBusy => native.hooks.workspaceShortcuts.set(s => ({ ...s, directoryBusy })),
  async createWorkspace({ path, acceptInstallationDirectory }) {
    calls.push(acceptInstallationDirectory === undefined ? ['create', path] : ['create', path, acceptInstallationDirectory]);
    if (failures.installation && !acceptInstallationDirectory) throw Object.assign(new Error('Withheld'), {
      name: 'WorkspaceCreateError', rpcError: { code: 'workspace/installation-directory', details: { path } },
    });
    if (failures.create) throw new Error('Rejected');
    if (failures.wait) await new Promise(resolve => { failures.resume = resolve; });
    return { workspaceId: path === '/lab' ? 'lab' : 'added' };
  },
  open: id => calls.push(['open', id]), notifyArchivedNotOpenable: () => calls.push(['archived']),
  async *searchSessions({ query, archived }) {
    calls.push(['search', query, archived]);
    if (failures.search) throw new Error('Offline');
    if (query === 'needle') yield { type: 'hits', items: [
      { sessionId: 'done', snippet: 'Found needle' }, { sessionId: 'old', snippet: 'Archived needle' },
      { sessionId: 'missing', snippet: 'Stale needle' },
    ] };
    yield { type: 'done' };
  },
};
const selectorHook = store => function useSelection(select) { return select(useStore(store)); };
const panelInfo = createStore({ activePanelId: null });
const workspaceView = createStore({ orderBy: 'updated', sessionOrderByAccount: {} });
const props = {
  native, wide: true, t: key => dictionaries.en[key],
  useStore: selectorHook(workspaceView), actions: {
    setSessionOrder(key, ids, initial) {
      calls.push(['order', key, ids]);
      workspaceView.set({ orderBy: 'manual', sessionOrderByAccount: { ...initial, [key]: ids } });
    },
  },
  useWorkspaces: selectorHook(workspaces), useSessions: selectorHook(sessions), useSessionStatus: selectorHook(statuses),
  usePanelInfo: selectorHook(panelInfo), useSectionScroller: () => ({ bindScrollerRef: noop }),
  useSessionAccess: (id, command) => command !== 'workspace/insertSessionBefore' || failures.reorder !== id,
  useWorkspaceAccess: () => true, useContextMenu: () => ({ getTriggerProps: () => ({}) }),
  // Match the host's size: 'row' target and its 16px layout footprint.
  renderFactorySlot: (name, owner) => name === 'directory.browser' && owner.open ? <div role="dialog" aria-label="Select folder">
    <button disabled={owner.busy} onClick={() => owner.onPicked('/new')}>Open</button>
    <button onClick={() => owner.onPicked('/lab')}>Existing</button>
    <button onClick={owner.onCancel}>Cancel</button>
    <button onClick={() => owner.onError('Chooser failed')}>Fail</button>
  </div> : name === 'workspace.picker' ? <div role="menu">Workspace picker</div>
    : name === 'contextMenu.button' ? <button type="button" aria-label="Menu" data-context-menu-trigger=""
    style={{ flex: 'none', width: 24, height: 24, padding: 0, border: 0, margin: -4 }}><svg width="14" height="14" aria-hidden="true" /></button> : null,
};
const Panel = makeFolderPanel(ctx, { folders, reminders, prefs, currentModels: createStore({}), ensureProjection: noop });
const root = createRoot(document.getElementById('panel'));
const style = document.createElement('style');
style.textContent = CSS + NAV_CSS;
document.head.append(style);

function render(language = 'en') {
  root.render(language ? <Panel {...props} t={key => dictionaries[language][key]} /> : null);
}
async function mount() {
  await folders.setEnabled(true);
  const group = await folders.createFolder({ name: 'Team', workspaceId: null, parentId: null });
  await folders.move({ kind: 'workspace', id: 'lab', workspaceId: 'lab' }, group.id);
  const folder = await folders.createFolder({ name: 'QA', workspaceId: 'lab', parentId: null });
  for (const id of ['run', 'done', 'wait', 'error', 'old']) await folders.move({ kind: 'session', id, workspaceId: 'lab' }, folder.id);
  await reminders.markUnread('run');
  await reminders.markUnread('old');
  render();
}
window.fixture = { mount, render, workspaceView, panelInfo, hooks: native.hooks, calls, failures, statuses, sessions, workspaces, folders, reminders };
