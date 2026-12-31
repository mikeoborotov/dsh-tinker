import test from 'node:test';
import assert from 'node:assert/strict';
import { menuTarget, registerFolderMenus } from '../src/folders/menu-logic.js';
import { MENU_EN } from '../src/folders/menus-en.js';

const space = { kind: 'workspace', id: 'w', workspaceId: 'w', path: '/test', name: 'Test' };
const chat = { kind: 'session', id: 's', workspaceId: 'w', name: 'Test', archived: true };
const group = { kind: 'folder', id: 'g', workspaceId: null, name: 'Test' };
const folder = { ...group, id: 'f', workspaceId: 'w' };
const anchor = { current: { closest: selector => selector === '[role="treeitem"]' ? 'row' : null } };

function fixture() {
  const providers = new Set(), calls = [];
  const snapshot = { enabled: true, folders: [group, folder] };
  const features = { workspaces: true };
  const menus = {
    register(provider) { providers.add(provider); return () => providers.delete(provider); },
    close() { calls.push('close'); },
  };
  const env = {
    ctx: { contextMenus: menus }, currentId: 'another', rows: [chat], spaces: [space],
    folders: { getSnapshot: () => snapshot }, prefs: { getSnapshot: () => ({ features }) },
    t: key => MENU_EN[key], openDialog: request => calls.push(request),
    editWorkspaceIcon: (id, opener) => calls.push([id, opener]),
  };
  function actions({ kind, value }) {
    return [...providers].filter(provider => provider.target === kind)
      .sort((a, b) => a.order - b.order).flatMap(provider => provider.resolve(value));
  }
  return { env, features, menus, actions, providers, calls, snapshot };
}

test('native targets retain row identity and path, without metadata or actions on foreign triggers', () => {
  const { env, actions } = fixture();
  registerFolderMenus(() => env);
  const workspace = menuTarget(space, anchor), session = menuTarget(chat, anchor);
  assert.deepEqual(workspace, { kind: 'workspace', value: { workspaceId: 'w', path: '/test', displayTitle: 'Test' } });
  assert.deepEqual(session, { kind: 'session', value: { sessionId: 's', displayTitle: 'Test' } });
  for (const target of [workspace, session]) assert.deepEqual(actions(structuredClone(target)), []);
  for (const row of [{ ...space, path: undefined }, { ...space, ungrouped: true }, { ...chat, blank: true }]) {
    assert.equal(menuTarget(row, anchor), undefined);
  }
  assert.deepEqual(actions(menuTarget({ ...chat, workspaceId: null }, anchor)), []);
});

test('workspace icon is conditional, create and move route the clicked object, archived sessions can move', () => {
  const { env, actions, features, calls } = fixture();
  registerFolderMenus(() => env);
  const workspace = menuTarget(space, anchor), session = menuTarget(chat, anchor);
  assert.deepEqual(actions(workspace).map(a => a.label), ['Edit icon', 'Move to workspace folder', 'New session folder']);
  assert.deepEqual(actions(session).map(a => a.label), ['Move to session folder']);
  for (const action of [...actions(workspace), ...actions(session)]) action.run();
  assert.deepEqual(calls, [['w', 'row'], { action: 'move', row: space, anchor: 'row' },
    { action: 'create', row: space, anchor: 'row' }, { action: 'move', row: chat, anchor: 'row' }]);
  const icon = actions(workspace)[0];
  features.workspaces = false;
  icon.run();
  assert.equal(calls.length, 4);
  assert.deepEqual(actions(workspace).map(a => a.id), ['move', 'create']);
});

test('virtual folders share the host renderer, preserve scope and open real dialogs', () => {
  const { env, actions, calls } = fixture();
  registerFolderMenus(() => env);
  for (const row of [group, folder]) {
    const items = actions(menuTarget(row, anchor));
    const scope = row.workspaceId ? 'session' : 'workspace';
    assert.deepEqual(items.map(a => a.label), ['Rename', 'Edit icon', `Move to ${scope} folder`, `New ${scope} folder`, 'Dissolve']);
    assert.deepEqual(items.filter(a => a.separatorBefore).map(a => a.id), ['move', 'dissolve']);
    for (const action of items) action.run();
    assert.deepEqual(calls.splice(0), ['rename', 'icon', 'move', 'create', 'dissolve'].map(action => ({ action, row, anchor: 'row' })));
  }
});

test('recheck membership, readiness, feature lifetime and directory against the latest snapshot', () => {
  const { env, actions, calls, snapshot } = fixture();
  let latest = env;
  registerFolderMenus(() => latest);
  const session = menuTarget(chat, anchor), workspace = menuTarget(space, anchor);
  const stale = [...actions(session), ...actions(workspace), ...actions(menuTarget(folder, anchor))];
  latest = { ...env, ready: false };
  assert.deepEqual(actions(session), []);
  stale[0].run();
  latest = { ...env, rows: [{ ...chat, workspaceId: null }], spaces: [{ ...space, path: '/changed' }] };
  snapshot.folders = [];
  for (const action of stale) action.run();
  latest = env;
  snapshot.enabled = false;
  for (const action of stale) action.run();
  assert.deepEqual(calls, []);
});

test('unmount only closes owned menus, registration failure rolls back partial contributions', () => {
  const { env, menus, calls, providers } = fixture();
  const target = menuTarget(chat, anchor);
  menus.active = { getSnapshot: () => structuredClone(target) };
  registerFolderMenus(() => env)();
  assert.deepEqual(calls, []);
  menus.active = { getSnapshot: () => target };
  registerFolderMenus(() => env)();
  assert.deepEqual(calls, ['close']);
  assert.equal(providers.size, 0);
  const register = menus.register;
  menus.register = item => {
    if (item.target === 'session') throw new Error('registration failed');
    return register(item);
  };
  assert.throws(() => registerFolderMenus(() => env), /registration failed/);
  assert.equal(providers.size, 0);
});
