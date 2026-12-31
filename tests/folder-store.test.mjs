import test from 'node:test';
import assert from 'node:assert/strict';
import { createFolderStore, FOLDER_STORAGE_KEY, parentOf, rowKey } from '../src/folders/store.js';
import { ICON_IDS } from '../src/icon-catalog.js';

function fixture() {
  const storage = {
    raw: null, writes: 0,
    getItem(key) { assert.equal(key, FOLDER_STORAGE_KEY); return this.raw; },
    setItem(key, value) { assert.equal(key, FOLDER_STORAGE_KEY); this.writes++; this.raw = value; },
  };
  let tail = Promise.resolve();
  const locks = { request(key, run) {
    assert.equal(key, FOLDER_STORAGE_KEY);
    const result = tail.then(run);
    tail = result.catch(() => {});
    return result;
  } };
  const open = () => createFolderStore(storage, { locks });
  return { storage, open, store: open() };
}
const workspace = { kind: 'workspace', id: 'a', workspaceId: 'a', name: 'Private project', path: '/private' };
const session = { kind: 'session', id: 'a', workspaceId: 'a', name: 'Private chat' };
const create = (store, name, workspaceId = null, parentId = null) => store.createFolder({ name, workspaceId, parentId });

test('starts disabled without writing, publishes immutable snapshots and persists view and expansion patches', async () => {
  const { storage, open, store } = fixture();
  const start = store.getSnapshot();
  assert.equal(start.enabled, false);
  assert.equal(start.error, null);
  assert.deepEqual(start.view, { mode: 'tree', order: 'manual', archive: 'hide' });
  assert.equal(storage.raw, null);
  let calls = 0;
  const unsubscribe = store.subscribe(() => calls++);
  await store.setEnabled(true);
  unsubscribe();
  await store.setView({ mode: 'ws', archive: 'all' });
  await store.setView({ order: 'time' });
  await store.setExpanded({ [rowKey(workspace)]: false });
  await store.setExpanded({ 'workspace:': true });
  assert.equal(calls, 1);
  assert.deepEqual(store.getSnapshot().view, { mode: 'ws', order: 'time', archive: 'all' });
  await store.setView({ order: 'manual' });
  const saved = open().getSnapshot();
  assert.equal(saved.enabled, true);
  assert.equal(start.enabled, false);
  assert.equal(saved.view.order, 'manual');
  assert.ok(!('orders' in saved));
  assert.throws(() => { saved.expanded['workspace:a'] = true; });
  assert.deepEqual(saved.expanded, { 'workspace:a': false, 'workspace:': true });
  assert.ok(!('error' in JSON.parse(storage.raw)));
});

for (const row of [workspace, session]) {
  test(`${row.kind}: move a subtree, promote direct contents on dissolve and keep unseen bindings`, async () => {
    const { store, storage, open } = fixture();
    const scope = row === workspace ? null : 'a';
    const root = await create(store, 'Root', scope);
    const branch = await store.moveToNew(row, { name: 'Branch', parentId: null });
    const leaf = await create(store, 'Leaf', scope, branch.id);
    const hidden = { ...row, id: 'hidden', workspaceId: scope ?? 'hidden' };
    await store.move(hidden, leaf.id);
    await store.setExpanded({ [rowKey(branch)]: true, [rowKey(leaf)]: false });
    await store.move(branch, root.id);
    assert.equal(parentOf(store.getSnapshot(), branch), root.id);
    assert.equal(parentOf(store.getSnapshot(), row), branch.id);
    await store.dissolveFolder(branch.id);
    await store.setEnabled(false);
    const saved = open().getSnapshot();
    assert.equal(parentOf(saved, leaf), root.id);
    assert.equal(parentOf(saved, row), root.id);
    assert.equal(parentOf(saved, hidden), leaf.id);
    assert.deepEqual(saved.expanded, { [rowKey(leaf)]: false });
    assert.doesNotMatch(storage.raw, /private/i);
    await store.dissolveFolder(root.id);
    assert.equal(parentOf(store.getSnapshot(), row), null);
    assert.equal(parentOf(store.getSnapshot(), leaf), null);
    await store.move(hidden, null);
    assert.equal(parentOf(store.getSnapshot(), hidden), null);
  });
}

test('separates same native IDs, refuses invalid scopes, cycles and partial create-and-move', async () => {
  const { store, storage } = fixture();
  const group = await store.moveToNew(workspace, { name: 'A', parentId: null });
  const a = await store.moveToNew(session, { name: 'A', parentId: null });
  assert.equal(storage.writes, 2);
  const b = await create(store, 'A', 'b');
  const child = await create(store, 'A', 'a', a.id);
  assert.equal(parentOf(store.getSnapshot(), workspace), group.id);
  assert.equal(parentOf(store.getSnapshot(), session), a.id);
  assert.equal(parentOf(store.getSnapshot(), { ...session, workspaceId: 'b' }), null);
  const raw = storage.raw;
  for (const [source, id] of [[a, a.id], [a, child.id], [a, b.id], [group, a.id], [session, group.id],
    [workspace, a.id], [session, b.id], [{ ...session, workspaceId: null }, null], [workspace, 'missing']]) {
    await assert.rejects(store.move(source, id));
  }
  await assert.rejects(store.moveToNew(a, { name: 'Invalid', parentId: child.id }));
  assert.equal(storage.raw, raw);
});

test('rejects duplicate siblings and conflicting promotions, validates icon edits', async () => {
  const { store, storage } = fixture();
  const root = await create(store, ' A ');
  assert.equal(root.name, 'A');
  const other = await create(store, 'B');
  await create(store, 'b', null, root.id);
  const raw = storage.raw;
  await assert.rejects(create(store, 'a'), { translationKey: 'navFolderDuplicate' });
  await assert.rejects(store.renameFolder(root.id, 'b'), { translationKey: 'navFolderDuplicate' });
  await assert.rejects(store.dissolveFolder(root.id), { translationKey: 'navFolderConflict' });
  await assert.rejects(create(store, ' '.repeat(5)));
  await assert.rejects(create(store, 'a'.repeat(73)));
  await assert.rejects(store.setAppearance(root.id, { kind: 'icon', icon: 'missing', color: '#123456' }));
  assert.equal(storage.raw, raw);
  await store.renameFolder(other.id, 'C');
  await store.dissolveFolder(root.id);
  const icon = { kind: 'icon', icon: ICON_IDS[0], color: '#123456' };
  await store.setAppearance(other.id, icon);
  assert.deepEqual(store.getSnapshot().folders[0].appearance, icon);
  await store.setAppearance(other.id, null);
  assert.ok(!('appearance' in store.getSnapshot().folders[0]));
});

test('dissolve releases both bindings without persisting orders or leaving expansion keys', async () => {
  const { store } = fixture();
  const folder = await store.moveToNew(session, { name: 'Group', parentId: null });
  await store.move({ ...session, id: 'b', blank: true }, folder.id);
  await store.setExpanded({ [rowKey(folder)]: true });
  await store.dissolveFolder(folder.id);
  assert.deepEqual(store.getSnapshot().bindings, {});
  assert.ok(!('orders' in store.getSnapshot()));
  assert.ok(!(rowKey(folder) in store.getSnapshot().expanded));
  await assert.rejects(store.setExpanded({ [rowKey(folder)]: true }));
});

test('depth bound applies to the whole relocated subtree, not just its root', async () => {
  const { store, storage } = fixture();
  let parent = null;
  for (let i = 0; i < 63; i++) parent = (await create(store, 'Level', null, parent)).id;
  const source = await create(store, 'Another');
  await create(store, 'Child', null, source.id);
  const raw = storage.raw;
  await assert.rejects(store.move(source, parent), { translationKey: 'navFolderDepth' });
  assert.equal(raw, storage.raw);
});

test('re-reads inside the lock, merges unrelated writes and rejects stale edits', async () => {
  const { store, open, storage } = fixture();
  const folder = await create(store, 'A');
  const other = open();
  await Promise.all([store.renameFolder(folder.id, 'B'), other.setAppearance(folder.id, { kind: 'emoji', emoji: '🌍' })]);
  await Promise.all([store.setView({ archive: 'only' }), other.setView({ mode: 'flat' })]);
  await store.renameFolder(folder.id, 'C');
  await assert.rejects(other.renameFolder(folder.id, 'D'), { translationKey: 'navFolderChanged' });
  await assert.rejects(other.dissolveFolder(folder.id), { translationKey: 'navFolderChanged' });
  other.refresh();
  assert.deepEqual(other.getSnapshot().view, { mode: 'flat', order: 'manual', archive: 'only' });
  assert.equal(other.getSnapshot().folders[0].appearance.emoji, '🌍');
  assert.equal(other.getSnapshot().folders[0].name, 'C');
  await store.dissolveFolder(folder.id);
  const raw = storage.raw;
  await assert.rejects(other.move(workspace, folder.id));
  assert.equal(storage.raw, raw);
});

test('dialog guards survive refresh, reject changed sources and destinations under lock and keep moves atomic', async () => {
  const { store, open, storage } = fixture();
  const parent = await create(store, 'Parent', 'a');
  const child = await create(store, 'Child', 'a', parent.id);
  const other = open();
  const snapshot = store.getSnapshot();
  const source = { row: parent, snapshot }, moving = { row: session, snapshot };
  const changed = { translationKey: 'navFolderChanged' };
  await other.renameFolder(parent.id, 'Remote');
  store.refresh();
  const writes = storage.writes;
  await assert.rejects(store.renameFolder(parent.id, 'Local', source), changed);
  await assert.rejects(store.dissolveFolder(parent.id, source), changed);
  await assert.rejects(store.move(session, child.id, moving), changed);
  await assert.rejects(store.moveToNew(session, { parentId: child.id, name: 'New' }, moving), changed);
  await assert.rejects(store.move(workspace, null, moving), changed);
  assert.equal(storage.writes, writes);
  const icon = { row: store.getSnapshot().folders[0], snapshot: store.getSnapshot() };
  await other.setAppearance(parent.id, { kind: 'emoji', emoji: '🌍' });
  store.refresh();
  await assert.rejects(store.setAppearance(parent.id, null, icon), changed);
  const fresh = { row: session, snapshot: store.getSnapshot() };
  const rename = other.renameFolder(child.id, 'Changed while waiting');
  await assert.rejects(store.moveToNew(session, { parentId: child.id, name: 'New' }, fresh), changed);
  await rename;
  await other.move(session, parent.id);
  store.refresh();
  await assert.rejects(store.move(session, null, fresh), changed);
  assert.equal(storage.writes, writes + 3);
  await other.setExpanded({ [rowKey(child)]: true });
  await store.move(session, null, { row: session, snapshot: store.getSnapshot() });
  assert.equal(store.getSnapshot().expanded[rowKey(child)], true);
});

test('cannot overwrite malformed, unsafe or newer storage; refresh recovers after repair', async () => {
  const { store, storage } = fixture();
  const folder = await create(store, 'A');
  await store.setEnabled(true);
  const raw = storage.raw;
  const state = JSON.parse(raw);
  for (const patch of [{ version: 2 }, { view: {} }, { folders: [{ ...folder, parentId: folder.id }] },
    { folders: [folder, folder] }, { folders: [{ ...folder, appearance: {} }] }, { bindings: { 'session:a': folder.id } },
    { expanded: { 'workspace:constructor': true } }, { orders: { ['__proto__']: [] } }, { orders: { flat: ['x', 'x'] } },
    { bindings: { 'workspace:a': 'missing' } }, { folders: [{ ...folder, id: 'prototype' }] }, null]) {
    storage.raw = patch ? JSON.stringify({ ...state, ...patch }) : '{';
    const broken = storage.raw;
    await assert.rejects(store.setEnabled(false));
    assert.equal(store.getSnapshot().enabled, false);
    assert.ok(store.getSnapshot().error);
    assert.equal(storage.raw, broken);
  }
  storage.raw = raw;
  store.refresh();
  assert.equal(store.getSnapshot().error, null);
  assert.equal(store.getSnapshot().enabled, true);
});

test('invalid changes, quota, denied storage or absent locks never publish unsaved data', async () => {
  const { store, storage } = fixture();
  await assert.rejects(store.setEnabled('true'));
  await assert.rejects(store.setView({ archive: 'invalid' }));
  await assert.rejects(store.setExpanded({ ['__proto__']: true }));
  await assert.rejects(store.setView({ order: 'unknown' }));
  await assert.rejects(store.move({ ...session, id: 'constructor' }, null));
  await assert.rejects(createFolderStore(storage, { locks: null }).setEnabled(true), { translationKey: 'navFolderLocks' });
  storage.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  await assert.rejects(store.setEnabled(true), { name: 'QuotaExceededError' });
  assert.equal(store.getSnapshot().enabled, false);
  assert.equal(storage.raw, null);
  storage.getItem = () => { throw new Error('Denied'); };
  store.refresh();
  assert.equal(store.getSnapshot().errorKey, 'navFolderRead');
  await assert.rejects(store.setEnabled(true), { translationKey: 'navFolderRead' });
});
