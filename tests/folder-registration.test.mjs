import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { registerNavigation, watchBrowser } from '../src/folders/registration.js';
import { createStore } from '../src/store.js';

const slot = 'sidebar.workspaces';
const header = `${slot}.header.action`;
const rowAction = `${slot}.session.row.action`;
const Flag = () => null;
const Panel = () => null;
const Browser = () => null;
const noop = () => {};

function observable(value) {
  const store = createStore(value);
  let count = 0;
  return {
    ...store,
    subscribers: () => count,
    subscribe(fn) {
      const off = store.subscribe(fn);
      count++;
      return () => { count--; off(); };
    },
  };
}

function browser() {
  const request = observable(null);
  const idle = createStore(null);
  const native = {
    hooks: { workspaceActionRequest: request, workspaceShortcuts: idle, shortcuts: idle, directoryFlow: idle },
    open: noop, requestSessionRename: noop, notifyArchivedNotOpenable: noop, insertWorkspaceBefore: noop,
    searchSessions: noop, requestSearch: noop, requestAddWorkspace: noop, closeAddWorkspace: noop, startSession: noop,
    createWorkspace: noop, setDirectoryBusy: noop,
  };
  return {
    request, native,
    entry: {
      component: Browser, registrant: 'ui-workspace', locale: 'workspace', inject: () => native, store: { create: assert.fail },
      children: { [header]: {}, 'sidebar.session.row.trailing': {} },
    },
  };
}

function fixture(entry, enabled = true) {
  const folders = observable({ enabled });
  const availability = createStore('navUnavailable');
  const ledger = new Map([[slot, entry ? [entry] : []], [header, []], [rowAction, []]]);
  const errors = new Set();
  const listeners = new Map([[slot, new Set()], [header, new Set()], [rowAction, new Set()]]);
  const retired = new Set();
  const dirty = new Set();
  function replace(key, entries) {
    ledger.set(key, entries);
    if (dirty.has(key)) return;
    dirty.add(key);
    queueMicrotask(() => {
      dirty.delete(key);
      for (const fn of listeners.get(key)) fn();
    });
  }
  const slots = {
    spec: () => ({ kind: 'single', scope: 'root' }),
    entries: key => ledger.get(key),
    entriesOfSlot: key => ledger.get(key).filter(item => !retired.has(item)).slice(0, key === slot ? 1 : undefined),
    subscribe(key, fn) { listeners.get(key).add(fn); return () => listeners.get(key).delete(fn); },
    onEntryError(fn) { errors.add(fn); return () => errors.delete(fn); },
    register({ name, priority, locale, inject, store }, component) {
      const item = { component, locale, inject, store, options: { priority } };
      replace(name, [...ledger.get(name), item].sort((a, b) => (a.options?.priority ?? 0) - (b.options?.priority ?? 0)));
      return () => replace(name, ledger.get(name).filter(other => other !== item));
    },
  };
  return {
    slots, folders, replace, reason: availability.getSnapshot,
    start: () => watchBrowser({ slots, folders, availability, component: Panel, flagAction: Flag, namespace: 'tinker' }),
    entries: () => slots.entries(slot),
    winner: () => slots.entriesOfSlot(slot)[0],
    subscriptions: () => errors.size + listeners.get(slot).size + listeners.get(header).size + listeners.get(rowAction).size + folders.subscribers(),
    crash(item) {
      // DSH retires the winner before reporting, but keeps it in the raw ledger.
      retired.add(item);
      replace(slot, ledger.get(slot));
      for (const fn of errors) fn(slot, item, new Error('render'), { abdicated: true });
    },
  };
}

test('older hosts without injection or slot supervision stay native', () => {
  const { slots, folders } = fixture(browser().entry);
  for (const ctx of [{ slots }, { inject: assert.fail, slots: { ...slots, onEntryError: undefined } }]) {
    const availability = registerNavigation(ctx, { folders, makePanel: assert.fail });
    assert.equal(availability.getSnapshot(), 'navUnavailable');
    assert.equal(folders.subscribers(), 0);
  }
});

test('OFF preserves the browser; ON wins by priority without duplicating or replacing native', async t => {
  const { entry, native } = browser();
  const f = fixture(entry, false);
  t.after(f.start());
  assert.deepEqual(f.entries(), [entry]);
  assert.equal(f.reason(), '');
  f.folders.set({ enabled: true });
  const panel = f.winner();
  assert.equal(panel.component, Panel);
  assert.equal(panel.locale, 'tinker');
  assert.equal(panel.store, entry.store);
  assert.ok(panel.options.priority < 0);
  assert.equal(panel.inject().native, native);
  f.folders.set({ enabled: true });
  await flush();
  assert.equal(f.winner(), panel);
  assert.deepEqual(f.entries(), [panel, entry]);
  f.folders.set({ enabled: false });
  await flush();
  assert.deepEqual(f.entries(), [entry]);
});

test('a missing or unshareable native order handle leaves Workspaces in place', t => {
  for (const store of [undefined, () => assert.fail(), {}, null]) {
    const entry = { ...browser().entry, store };
    const f = fixture(entry);
    t.after(f.start());
    assert.equal(f.winner(), entry);
    assert.equal(f.reason(), 'navUnavailable');
  }
});

test('empty slot tolerates OFF/ON and binds only a compatible late browser', async t => {
  const f = fixture(null, false);
  t.after(f.start());
  f.folders.set({ enabled: true });
  assert.equal(f.reason(), 'navUnavailable');
  assert.deepEqual(f.entries(), []);
  const incompatible = browser();
  delete incompatible.native.startSession;
  f.replace(slot, [incompatible.entry]);
  await flush();
  assert.equal(f.reason(), 'navUnavailable');
  assert.deepEqual(f.entries(), [incompatible.entry]);
  const { entry } = browser();
  f.replace(slot, [entry]);
  await flush();
  assert.equal(f.winner().component, Panel);
  assert.equal(f.reason(), '');
});

test('native reload rebinds actions and requests even when the component is reused', async t => {
  const first = browser(), second = browser();
  const f = fixture(first.entry);
  t.after(f.start());
  f.replace(slot, [f.winner(), second.entry]);
  await flush();
  assert.equal(first.request.subscribers(), 0);
  assert.equal(second.request.subscribers(), 1);
  assert.equal(f.winner().inject().native, second.native);
  assert.deepEqual(f.entries(), [f.winner(), second.entry]);
  f.replace(slot, [f.winner()]);
  await flush();
  assert.deepEqual(f.entries(), []);
  assert.equal(second.request.subscribers(), 0);
  assert.equal(f.reason(), 'navUnavailable');
});

for (const key of [header, slot, rowAction]) {
  test(`another entry in ${key} causes automatic fallback until removed`, async t => {
    const { entry } = browser();
    const f = fixture(entry);
    t.after(f.start());
    const dispose = f.slots.register({ name: key, priority: 10 }, noop);
    await flush();
    assert.equal(f.reason(), 'navConflict');
    assert.equal(f.winner(), entry);
    assert.ok(f.slots.entries(key).some(item => item.component === noop));
    dispose();
    await flush();
    assert.equal(f.reason(), '');
    assert.equal(f.winner().component, Panel);
  });
}

test('only the built-in row commands and the actual Tinker flag can be replaced', async t => {
  const { entry } = browser();
  const f = fixture(entry);
  const builtins = ['pin', 'archive'].map(id => ({ options: { id }, registrant: entry.registrant, locale: 'workspace' }));
  const flag = { options: { id: 'workspace-plus-unread' }, component: Flag };
  f.replace(rowAction, [...builtins, flag]);
  t.after(f.start());
  await flush();
  assert.equal(f.winner().component, Panel);
  for (const other of [{ ...builtins[0], registrant: 'other' }, { ...flag, component: noop }]) {
    f.replace(rowAction, [other]);
    await flush();
    assert.equal(f.reason(), 'navConflict');
    assert.equal(f.winner(), entry);
  }
  f.replace(rowAction, builtins);
  await flush();
  assert.equal(f.winner().component, Panel);
});

test('pending workspace action yields to native until cleared, respecting OFF', async t => {
  const { entry, request } = browser();
  const f = fixture(entry);
  t.after(f.start());
  request.set({ workspaceId: 'w' });
  await flush();
  assert.deepEqual(f.entries(), [entry]);
  assert.equal(f.reason(), '');
  request.set(null);
  assert.equal(f.winner().component, Panel);
  request.set({ workspaceId: 'w' });
  f.folders.set({ enabled: false });
  request.set(null);
  await flush();
  assert.deepEqual(f.entries(), [entry]);
});

test('corrupt folder data withdraws the panel until the store recovers', async t => {
  const { entry } = browser();
  const f = fixture(entry);
  t.after(f.start());
  assert.equal(f.winner().component, Panel);
  f.folders.set({ enabled: true, error: 'corrupt' });
  await flush();
  assert.deepEqual(f.entries(), [entry]);
  f.folders.set({ enabled: true, error: null });
  assert.equal(f.winner().component, Panel);
});

for (const failure of ['register', 'priority', 'render']) {
  test(`${failure} failure leaves native active and retries only after OFF/ON`, async t => {
    const { entry, request } = browser();
    const f = fixture(entry);
    const { register } = f.slots;
    if (failure === 'register') f.slots.register = () => { throw new Error('registration rejected'); };
    if (failure === 'priority') f.slots.register = (opts, component) => register({ ...opts, priority: 1 }, component);
    t.after(f.start());
    if (failure === 'render') f.crash(f.winner());
    f.slots.register = register;
    f.folders.set({ enabled: true });
    await flush();
    assert.equal(f.reason(), 'navFailed');
    assert.deepEqual(f.entries(), [entry]);
    assert.equal(request.subscribers(), 0);
    f.folders.set({ enabled: false });
    f.folders.set({ enabled: true });
    await flush();
    assert.equal(f.reason(), '');
    assert.equal(f.winner().component, Panel);
    assert.equal(request.subscribers(), 1);
  });
}

test('a delayed error for a disposed panel must not retire its successor', async t => {
  const f = fixture(browser().entry);
  t.after(f.start());
  const previous = f.winner();
  f.folders.set({ enabled: false });
  f.folders.set({ enabled: true });
  const current = f.winner();
  assert.notEqual(current, previous);
  assert.equal(current.component, Panel);
  f.crash(previous);
  await flush();
  assert.equal(f.reason(), '');
  assert.equal(f.winner(), current);
});

test('cleanup removes every listener and queued slot changes cannot register again', async () => {
  const { entry, request } = browser();
  const f = fixture(entry);
  const stop = f.start();
  assert.equal(f.subscriptions(), 5);
  assert.equal(request.subscribers(), 1);
  stop();
  assert.equal(f.subscriptions(), 0);
  assert.equal(request.subscribers(), 0);
  f.folders.set({ enabled: false });
  f.folders.set({ enabled: true });
  request.set({ workspaceId: 'w' });
  request.set(null);
  await flush();
  assert.deepEqual(f.entries(), [entry]);
  assert.equal(f.reason(), 'navUnavailable');
});
