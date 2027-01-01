import assert from 'node:assert/strict';
import test from 'node:test';
import { ancestors, canLift, commitDrop, indexTree, planDrop } from '../src/folders/drag.js';
import { buildTree } from '../src/folders/model.js';
import { parentOf, rowKey } from '../src/folders/store.js';

const space = (id, path = '/' + id) => ({ kind: 'workspace', workspaceId: id, id, path });
const folder = (id, workspaceId = null, parentId = null) => ({ kind: 'folder', id, workspaceId, parentId });
const session = (id, workspaceId, time, options) => ({
  kind: 'session', id, workspaceId, time, pinned: false, archived: false, status: 'idle', ...options,
});

function fixture(mode = 'tree') {
  const spaces = [space('a'), space('nested', '/a/deeper'), space('b'), space('c'), space('d')];
  const rows = [session('one', 'a', 6), session('two', 'a', 4), session('other', 'b', 5),
    session('archived', 'a', 3, { archived: true }), session('last', 'a', 2),
    session('pin', 'a', 1, { pinned: true }), session('draft', 'a', 0, { blank: true }),
    session('loose', 'a', 8)];
  const snapshot = {
    enabled: true, view: { mode, order: 'manual', archive: 'hide' },
    folders: [folder('g'), folder('child', null, 'g'), folder('tasks', 'a'), folder('sub', 'a', 'tasks'), folder('own', 'b')],
    bindings: { 'workspace:a': 'g', 'workspace:nested': 'g', 'session:one': 'tasks', 'session:two': 'tasks',
      'session:archived': 'tasks', 'session:last': 'tasks', 'session:pin': 'tasks', 'session:draft': 'tasks' },
  };
  const calls = [];
  const workspaceView = { orderBy: 'manual', sessionOrderByAccount: { a: ['one', 'archived', 'pin', 'two', 'last'] } };
  const index = indexTree(buildTree({ spaces, rows, snapshot, workspaceView }));
  const env = { spaces, rows, snapshot, index, ready: true, workspaceView,
    workspaces: { items: spaces.map(space => ({ workspaceId: space.id,
      sessionIds: rows.filter(row => row.workspaceId === space.id).map(row => row.id) })) },
    sessions: { ids: rows.map(row => row.id), byId: Object.fromEntries(rows.map(row => [row.id, { updatedAt: row.time }])) },
    props: { actions: { setSessionOrder: (key, ids, initial) => calls.push(['order', key, ids, initial]) } },
    ctx: { remoteAccess: { source: () => ({ getSnapshot: () => true }) } },
    native: { insertWorkspaceBefore: (...args) => calls.push(['reorder', ...args]) },
    folders: {
      move: (row, parent) => calls.push(['move', rowKey(row), parent]),
      setView: patch => calls.push(['view', patch]),
    },
    reveal: row => calls.push(['reveal', rowKey(row)]),
  };
  function drag(key) {
    const { row } = env.index.get(key);
    return { key, workspaceId: row.workspaceId, pinned: row.pinned, parentId: parentOf(snapshot, row) };
  }
  const drop = (from, to, half = 'before') => planDrop(env, drag(from), to, half);
  return { env, drag, drop, calls };
}

test('a workspace folder moves as a branch, never into its descendant or a session folder', async () => {
  const { env, drop, calls } = fixture();
  assert.deepEqual(ancestors(env.index, 'workspace:nested'), ['workspace:a', 'folder:g']);
  assert.equal(drop('folder:g', 'folder:child'), undefined);
  assert.equal(drop('folder:g', 'folder:own'), undefined);
  assert.equal(drop('workspace:a', 'folder:tasks'), undefined);
  assert.equal(drop('workspace:nested', null)?.parentId, null);
  assert.equal(drop('workspace:a', 'folder:g'), undefined);
  assert.equal(drop('folder:g', null), undefined);
  await commitDrop(env, drop('folder:child', null));
  assert.deepEqual(calls, [['move', 'folder:child', null], ['reveal', 'folder:child']]);
});

test('session branches and chats can return to their own workspace, not a foreign one', async () => {
  const { env, drop, calls } = fixture();
  assert.equal(drop('folder:tasks', 'folder:sub'), undefined);
  assert.equal(drop('folder:sub', 'workspace:b'), undefined);
  assert.equal(drop('session:one', 'folder:own'), undefined);
  assert.equal(drop('session:one', 'workspace:b'), undefined);
  assert.equal(drop('session:loose', 'workspace:a'), undefined);
  assert.equal(drop('session:one', 'session:loose'), undefined);
  assert.equal(drop('session:one', null), undefined);
  assert.equal(canLift(env.index.get('folder:sub').row, env.snapshot), true);
  await commitDrop(env, drop('session:one', 'workspace:a'));
  await commitDrop(env, drop('folder:sub', 'workspace:a'));
  await commitDrop(env, drop('session:loose', 'folder:sub'));
  assert.deepEqual(calls.filter(([kind]) => kind === 'move'), [
    ['move', 'session:one', null], ['move', 'folder:sub', null], ['move', 'session:loose', 'sub'],
  ]);
});

test('invalid, obsolete, pinned-crossing, blank and no-op drops have no plan', () => {
  const { env, drag, drop } = fixture();
  assert.equal(drop('session:one', 'session:one'), undefined);
  assert.equal(drop('session:one', 'session:two'), undefined);
  assert.equal(drop('session:two', 'session:one', 'after'), undefined);
  assert.equal(drop('session:one', 'session:missing'), undefined);
  assert.equal(drop('session:pin', 'session:one'), undefined);
  assert.equal(drop('session:draft', 'folder:sub'), undefined);
  assert.equal(drop('session:one', 'session:draft'), undefined);
  const source = drag('session:one');
  for (const change of [{ parentId: null }, { workspaceId: 'b' }, { key: 'session:gone' }]) {
    assert.equal(planDrop(env, { ...source, ...change }, 'folder:sub', 'after'), undefined);
  }
});

test('losing the original pin state or archiving a dragged chat cancels a reorder', () => {
  const { env, drag } = fixture();
  const source = drag('session:last');
  const row = env.index.get(source.key).row;
  row.pinned = true;
  env.index.get('session:one').row.pinned = true;
  assert.equal(planDrop(env, source, 'session:one', 'before'), undefined);
  row.pinned = false;
  row.archived = true;
  assert.equal(planDrop(env, source, 'session:two', 'before'), undefined);
});

test('reordering calls the host once with the complete account, including hidden and ungrouped sessions', async () => {
  const { env, drop, calls } = fixture();
  env.sessions.ids.push('side', 'blank', 'orphan');
  env.workspaces.items[0].sessionIds.push('side', 'blank');
  Object.assign(env.sessions.byId, { side: { origin: 'side', updatedAt: 7 }, blank: { blank: true, updatedAt: 0 }, orphan: {} });
  await commitDrop(env, drop('session:last', 'session:two'));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 3), ['order', 'a', ['draft', 'one', 'archived', 'pin', 'last', 'two', 'loose', 'side', 'blank']]);
  const initial = calls[0][3];
  assert.deepEqual(initial.a, ['draft', 'one', 'archived', 'pin', 'two', 'last', 'loose', 'side', 'blank']);
  assert.deepEqual(initial.b, ['other']);
  assert.deepEqual(initial[''], ['orphan']);
  assert.equal(initial.__flat_session_order__.includes('side'), false);
  assert.equal(initial.__flat_session_order__.includes('archived'), true);
  assert.ok(!Object.keys(initial).some(key => key.includes('folder:')));
});

test('partial summaries keep already ordered members, but do not promote unknown ones', async () => {
  const { env, drop, calls } = fixture();
  env.workspaces.items[0].sessionIds.push('retained', 'pending');
  env.workspaceView.sessionOrderByAccount.a.splice(1, 0, 'retained');
  await commitDrop(env, drop('session:last', 'session:two'));
  assert.deepEqual(calls[0][2], ['draft', 'one', 'retained', 'archived', 'pin', 'last', 'two', 'loose']);
});

test('drag from Last updated preserves manual slots in another folder, hidden archives and pins', async () => {
  const { env, drop, calls } = fixture();
  env.snapshot.view.order = 'time';
  env.snapshot.bindings['session:loose'] = 'sub';
  env.snapshot.bindings['session:elsewhere'] = 'sub';
  env.rows.push(session('elsewhere', 'a', 1));
  env.sessions.ids.push('elsewhere');
  env.sessions.byId.elsewhere = { updatedAt: 1 };
  env.workspaces.items[0].sessionIds.push('elsewhere');
  env.workspaceView.sessionOrderByAccount.a = ['elsewhere', 'two', 'pin', 'archived', 'last', 'loose', 'one'];
  env.index = indexTree(buildTree(env));
  await commitDrop(env, drop('session:two', 'session:one'));
  const [, key, next, initial] = calls[0];
  assert.equal(key, 'a');
  assert.deepEqual(initial.a, ['draft', 'elsewhere', 'two', 'pin', 'archived', 'last', 'loose', 'one']);
  assert.deepEqual(next, ['draft', 'elsewhere', 'two', 'pin', 'archived', 'one', 'loose', 'last']);
  assert.deepEqual(calls[1], ['view', { order: 'manual' }]);
});

test('flat order spans workspaces without changing bindings and can be created from time order', async () => {
  const { env, drop, calls } = fixture('flat');
  env.snapshot.view.order = 'time';
  const before = structuredClone(env.snapshot.bindings);
  await commitDrop(env, drop('session:one', 'session:other', 'after'));
  assert.equal(calls.length, 2);
  const order = calls.find(([verb]) => verb === 'order');
  assert.deepEqual(order.slice(0, 3), ['order', '__flat_session_order__', ['draft', 'loose', 'other', 'one', 'two', 'archived', 'last', 'pin']]);
  assert.deepEqual(calls.find(([verb]) => verb === 'view'), ['view', { order: 'manual' }]);
  assert.deepEqual(env.snapshot.bindings, before);
});

test('a session reorder checks current permissions again before touching the native account', async () => {
  const { env, drop, calls } = fixture();
  env.ctx.remoteAccess.source = (...args) => {
    assert.deepEqual(args, ['session', 'last', 'workspace/insertSessionBefore']);
    return { getSnapshot: () => false };
  };
  await commitDrop(env, drop('session:last', 'session:two'));
  assert.deepEqual(calls, []);
});

test('only same-level workspace peers issue a native reorder, checking the permission again at drop', async () => {
  const { env, drop, calls } = fixture();
  assert.equal(drop('workspace:nested', 'workspace:a'), undefined);
  assert.equal(drop('workspace:a', 'workspace:b'), undefined);
  await commitDrop(env, drop('workspace:d', 'workspace:b'));
  await commitDrop(env, drop('workspace:b', 'workspace:c', 'after'));
  await commitDrop(env, drop('workspace:b', 'workspace:d', 'after'));
  assert.deepEqual(calls, [['reorder', 'd', 'b'], ['reorder', 'b', 'd'], ['reorder', 'b', undefined]]);
  env.ctx.remoteAccess.source = (...args) => {
    assert.deepEqual(args, ['workspace', 'b', 'workspace/insertBefore']);
    return { getSnapshot: () => false };
  };
  await commitDrop(env, drop('workspace:b', 'workspace:d', 'after'));
  assert.equal(calls.length, 3);
});

test('a failed native reorder reports its own error and does not change virtual bindings', async () => {
  const { env, drop, calls } = fixture();
  env.t = key => key;
  env.notify = text => calls.push(text);
  env.native.insertWorkspaceBefore = async () => { throw new Error('Rejected'); };
  await commitDrop(env, drop('workspace:d', 'workspace:c'));
  assert.deepEqual(calls, ['navReorderFailed']);
});
