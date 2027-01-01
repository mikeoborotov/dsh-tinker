import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRows, buildTree, orderAccount } from '../src/folders/model.js';
import { searchableRows } from '../src/folders/search.js';

const hostT = key => `host:${key}`;
const workspace = (workspaceId, path, ...sessionIds) => ({ workspaceId, path, title: workspaceId, sessionIds });
const folder = (id, workspaceId = null, parentId = null) => ({ kind: 'folder', id, workspaceId, parentId, name: id });
const snapshot = (view = {}, folders = [], bindings = {}) => ({
  folders, bindings, view: { mode: 'tree', order: 'manual', archive: 'hide', ...view },
});
function project(items, summaries, extra = {}) {
  const ids = Object.keys(summaries);
  const byId = Object.fromEntries(ids.map(id => [id, { id, updatedAt: 0, ...summaries[id] }]));
  return projectRows({ hostT, ...extra, workspaces: { items, ...extra.workspaces }, sessions: { ids, byId, ...extra.sessions } });
}
const ids = rows => rows.map(row => row.id);
const shape = rows => rows.map(row => row.children ? [row.id, shape(row.children)] : row.id);

test('main view follows hidden origins; only the selected blank survives, forks are ordinary sessions', () => {
  const summaries = {
    sub: { origin: 'subagent', retainedBy: { mainView: 1 }, parentId: 'side' },
    side: { origin: 'side', parentId: 'new' }, new: { blank: true, title: 'ignore' }, other: { blank: true },
    fork: { origin: 'fork', parentId: 'missing', title: '  Fork  ', updatedAt: 123,
      projectionValues: { workingDirectory: '/checkout', modelSelection: { next: { model: 'gpt-test' } } } },
    stray: { cwd: '/root', title: ' ' },
  };
  const items = [workspace('default-workspace', '/root', 'sub', 'side', 'new', 'other', 'missing', 'fork')];
  const { spaces, rows, currentId } = project(items, summaries);
  assert.equal(currentId, 'new');
  assert.deepEqual(spaces.map(w => w.name), ['host:workspace.defaultName', 'host:group.ungrouped']);
  assert.deepEqual(rows.map(r => [r.id, r.name, r.selected, r.workspaceId]), [
    ['new', 'host:session.new', true, 'default-workspace'], ['fork', 'Fork', false, 'default-workspace'],
    ['stray', 'host:session.untitled', false, null],
  ]);
  assert.equal(rows[1].cwd, '/checkout');
  assert.deepEqual(rows[1].model, { model: 'gpt-test' });
  assert.equal(rows[1].time, 123);
  const panel = project(items, summaries, { panelActive: true });
  assert.equal(panel.currentId, null);
  assert.equal(panel.viewedId, 'new');
  assert.equal(panel.rows[0].selected, false);
  assert.equal(panel.rows[0].blank, true);
});

test('missing or cyclic parents do not create orphan service rows', () => {
  for (const parentId of ['gone', 'sub']) {
    const model = project([], { sub: { origin: 'subagent', parentId, retainedBy: { mainView: 1 } } });
    assert.equal(model.currentId, 'sub');
    assert.deepEqual(model.rows, []);
    assert.deepEqual(model.spaces, []);
  }
});

test('a folded branch counts each primary status once, independently of manual flags', () => {
  const statuses = new Map([
    ['wait', { running: true, pendingInteraction: { kind: 'approval' }, completionUnread: true }],
    ['run', { running: true, completionUnread: true }], ['child', { running: true }],
    ['done', { running: false, completionUnread: true }], ['error', { completionUnread: true, completionFailed: true }],
    ['archive', { completionUnread: true, running: true }],
  ]);
  const summaries = { wait: {}, run: {}, parent: {}, child: { origin: 'subagent' }, done: { running: true }, error: {}, archive: {}, fallback: { running: true } };
  const model = project([workspace('w', '/', ...Object.keys(summaries))], summaries, {
    statuses, sessions: { projectionsBySession: { parent: { values: { subagentCatalog: [{ id: 'child' }] } } } },
    workspaces: { archivedSessionIds: ['archive'], pinnedSessionIds: ['archive'] },
  });
  for (const row of model.rows) row.flagged = ['archive', 'wait'].includes(row.id);
  assert.deepEqual(model.rows.map(r => r.status), ['waiting', 'running', 'running', 'done', 'error', 'idle', 'running']);
  assert.equal(model.rows[0].unread, true);
  assert.equal(model.rows[2].runningSubagentCount, 1);
  assert.equal(model.rows[5].pinned, false);
  const state = snapshot({ archive: 'all' }, [folder('g'), folder('f', 'w')], { 'workspace:w': 'g', 'session:done': 'f' });
  const [group] = buildTree({ ...model, snapshot: state });
  assert.deepEqual(group.aggregate, { total: 7, running: 3, flagged: 2, done: 1, waiting: 1, error: 1 });
  assert.deepEqual(group.children[0].aggregate, group.aggregate);
});

test('a pending host deletion hides the chat everywhere without losing its manual slot on failure', () => {
  const items = [workspace('w', '/', 'first', 'gone', 'last')];
  const byId = { first: { updatedAt: 3 }, gone: { title: 'Search target', updatedAt: 2 }, last: { updatedAt: 1 } };
  const order = Object.keys(byId);
  const state = snapshot({}, [folder('f', 'w')], { 'session:gone': 'f' });
  const workspaceView = { orderBy: 'manual', sessionOrderByAccount: { w: order, __flat_session_order__: order } };
  const workspaces = { items, deletingSessionIds: ['gone'] };
  const model = project(items, byId, { workspaces });
  const env = { ...model, workspaces, workspaceView, snapshot: state, sessions: { ids: order, byId } };
  assert.deepEqual(ids(searchableRows(model.rows, 'all')), ['first', 'last']);
  assert.equal(buildTree(env)[0].aggregate.total, 2);
  assert.equal(buildTree(env)[0].children[0].aggregate.total, 0);
  assert.deepEqual(orderAccount(model.rows[0], env).ids, order);
  state.view.mode = 'flat';
  assert.deepEqual(ids(buildTree(env)), ['first', 'last']);
  assert.deepEqual(orderAccount(model.rows[0], env).ids, order);
  assert.deepEqual(orderAccount(model.rows[0], { ...env, workspaceView: { orderBy: 'updated' } }).ids, order);
  const removed = project(items, { first: byId.first, last: byId.last }, { workspaces });
  assert.deepEqual(orderAccount(removed.rows[0], { ...env, ...removed }).ids, ['first', 'last']);
  workspaces.deletingSessionIds = [];
  const restored = project(items, byId, { workspaces });
  assert.deepEqual(restored, project(items, byId));
  assert.deepEqual(ids(buildTree({ ...env, ...restored })), order);
});

test('two virtual hierarchies, workspace nesting only within a group, empty folders and deferred data', () => {
  const items = [workspace('a', 'C:\\repo\\', 'x'), workspace('b', 'C:/repo/lib', 'y', 'x'),
    workspace('c', 'C:/repo/lib/src', 'z'), workspace('d', 'C:/repo2'), workspace('e', 'c:/repo/sub')];
  const state = snapshot({}, [folder('team'), folder('group', null, 'team'), folder('one', 'a'), folder('two', 'a', 'one'), folder('empty', 'a'), folder('pending', 'missing')], {
    'workspace:a': 'group', 'workspace:b': 'group', 'session:x': 'two', 'session:y': 'two',
  });
  const model = project(items, { x: {}, y: {}, z: {} });
  const before = structuredClone(model);
  const tree = buildTree({ ...model, snapshot: state });
  assert.deepEqual(shape(tree), [['team', [['group', [['a', [['b', ['y']], ['one', [['two', ['x']]]], ['empty', []]]]]]]], ['c', ['z']], ['d', []], ['e', []]]);
  assert.equal(tree[0].aggregate.total, 2);
  state.view.mode = 'ws';
  assert.deepEqual(ids(buildTree({ ...model, snapshot: state })[0].children[0].children), ['a', 'b']);
  state.view.mode = 'flat';
  assert.deepEqual(ids(buildTree({ ...model, snapshot: state })), ['x', 'y', 'z']);
  assert.deepEqual(model, before);
  assert.deepEqual(projectRows({ hostT }), { rows: [], orderRows: [], spaces: [], currentId: null, viewedId: null });
  assert.deepEqual(project(items, {}).rows, []);
  assert.equal(project([], { x: {} }).rows[0].workspaceId, null);
});

test('nearest native ancestor respects root, segment boundaries, literal POSIX backslashes and UNC', () => {
  const model = project([workspace('root', '/'), workspace('a', '/a'), workspace('b', '/a/b'), workspace('c', '/a/b/x'),
    workspace('literal', '/a\\b')], {});
  assert.deepEqual(shape(buildTree({ ...model, snapshot: snapshot() })), [
    ['root', [['a', [['b', [['c', []]]]]], ['literal', []]]],
  ]);
  const unc = project([workspace('share', '\\\\srv\\share'), workspace('sub', '\\\\srv\\share\\sub')], {});
  assert.deepEqual(shape(buildTree({ ...unc, snapshot: snapshot() })), [['share', [['sub', []]]]]);
});

test('archive-only prunes empty ancestors; hidden rows remain in complete manual orders', () => {
  const items = [workspace('a', '/a'), workspace('b', '/a/b', 'x', 'y', 'z', 'p', 'q', 'n', 'new')];
  const model = project(items, {
    x: { updatedAt: 1 }, y: { updatedAt: 9 }, z: { updatedAt: 8 }, p: {}, q: { updatedAt: 5 }, n: { updatedAt: 10 },
    new: { blank: true, retainedBy: { mainView: 1 } }, loose: {},
  }, { workspaces: { pinnedSessionIds: ['p', 'q'], archivedSessionIds: ['y', 'loose'] } });
  const state = snapshot({}, [folder('f', 'b'), folder('empty')], { 'session:z': 'f' });
  const workspaceView = { orderBy: 'manual', sessionOrderByAccount: { b: ['x', 'y', 'q', 'gone'] } };
  const sessions = { ids: ids(model.rows), byId: Object.fromEntries(model.rows.map(row => [row.id, row])) };
  const env = { ...model, snapshot: state, workspaceView, workspaces: { items }, sessions };
  const tree = () => buildTree(env);
  const account = id => {
    const { key, ids } = orderAccount(model.rows.find(r => r.id === id), env);
    return { key, ids };
  };
  assert.deepEqual(account('x'), { key: 'b', ids: ['new', 'p', 'x', 'y', 'q', 'n', 'z'] });
  assert.deepEqual(account('z'), account('x'));
  assert.deepEqual(account('loose'), { key: '', ids: ['loose'] });
  assert.deepEqual(ids(tree()), ['empty', 'a']);
  assert.deepEqual(ids(tree()[1].children[0].children), ['f', 'new', 'p', 'q', 'x', 'n']);
  state.view.archive = 'only';
  assert.deepEqual(shape(tree()), [['b', ['y']], ['', ['loose']]]);
  state.view.mode = 'flat';
  state.view.order = 'time';
  assert.deepEqual(account('x'), { key: '__flat_session_order__', ids: ['new', 'n', 'y', 'z', 'q', 'x', 'loose', 'p'] });
  state.view.archive = 'all';
  assert.deepEqual(ids(tree()), ['new', 'q', 'p', 'n', 'y', 'z', 'x', 'loose']);
});
