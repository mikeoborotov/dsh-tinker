import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnreadStore, UNREAD_STORAGE_KEY, UNREAD_CHANGE_EVENT } from '../src/unread.js';

function storage(initial) {
  const values = new Map(initial ? [[UNREAD_STORAGE_KEY, initial]] : []);
  return { values, fail: false, getItem: key => values.get(key) ?? null,
    setItem(key, value) { if (this.fail) throw new Error('QuotaExceededError'); values.set(key, value); },
    removeItem(key) { if (this.fail) throw new Error('QuotaExceededError'); values.delete(key); } };
}

test('manual toggles persist across reloads without migrating existing flags', async () => {
  const raw = '{"version":1, "unread":{"s1":true,"s2":true}}';
  const disk = storage(raw), reminders = createUnreadStore(disk);
  assert.equal(reminders.isUnread('s1'), true);
  assert.equal(disk.getItem(UNREAD_STORAGE_KEY), raw);
  await reminders.toggle('s1');
  assert.deepEqual(JSON.parse(disk.getItem(UNREAD_STORAGE_KEY)), { version: 1, unread: { s2: true } });
  await createUnreadStore(disk).toggle('s1');
  reminders.refresh();
  assert.equal(reminders.isUnread('s1'), true);
  assert.equal(reminders.isUnread('s2'), true);
});

test('quota failure does not publish false success or remove a durable reminder', async () => {
  const disk = storage(), reminders = createUnreadStore(disk); disk.fail = true;
  await assert.rejects(reminders.toggle('s1'), /Quota/); assert.equal(reminders.isUnread('s1'), false);
  disk.fail = false; await reminders.markUnread('s1'); const raw = disk.getItem(UNREAD_STORAGE_KEY);
  disk.fail = true; await reminders.toggle('s1').catch(reminders.reportError);
  assert.equal(reminders.isUnread('s1'), true); assert.equal(disk.getItem(UNREAD_STORAGE_KEY), raw);
  assert.match(reminders.getSnapshot().lastError, /Quota/);
});

test('invalid/corrupt storage is preserved until explicit recovery reset', async () => {
  const disk = storage('{broken'), reminders = createUnreadStore(disk);
  assert.ok(reminders.getSnapshot().error); await assert.rejects(reminders.markUnread('s1'), /JSON/);
  reminders.refresh(); assert.equal(disk.getItem(UNREAD_STORAGE_KEY), '{broken');
  disk.fail = true; await assert.rejects(reminders.resetAll(), /Quota/);
  assert.ok(reminders.getSnapshot().error); assert.equal(disk.getItem(UNREAD_STORAGE_KEY), '{broken');
  disk.fail = false; await reminders.resetAll();
  assert.equal(reminders.getSnapshot().error, null); assert.equal(disk.getItem(UNREAD_STORAGE_KEY), null);
  await reminders.markUnread('s1'); assert.equal(reminders.isUnread('s1'), true);
});

test('malicious IDs and unknown schema cannot become reminder records', async () => {
  const reminders = createUnreadStore(storage());
  for (const id of ['', '__proto__', 'constructor', null, 'x'.repeat(201)]) await assert.rejects(reminders.toggle(id), /session ID/);
  assert.ok(createUnreadStore(storage(JSON.stringify({ version: 99, unread: {} }))).getSnapshot().error);
});

test('bare UUID child IDs are accepted without requiring a session prefix', async () => {
  const reminders = createUnreadStore(storage()); await reminders.markUnread('21cb488b-2167-482d-9fca-e06e683a41be');
  assert.equal(reminders.isUnread('21cb488b-2167-482d-9fca-e06e683a41be'), true);
});

test('two windows serialize mutations before a storage event can arrive', async () => {
  const disk = storage(), a = createUnreadStore(disk), b = createUnreadStore(disk);
  await Promise.all([a.markUnread('s1'), b.markUnread('s2')]); a.refresh(); b.refresh();
  assert.equal(a.isUnread('s1'), true); assert.equal(a.isUnread('s2'), true);
  assert.equal(b.isUnread('s1'), true); assert.equal(b.isUnread('s2'), true);
});

test('each toggle reads the latest locked map, even before storage events arrive', async () => {
  const disk = storage(), a = createUnreadStore(disk), b = createUnreadStore(disk);
  await a.toggle('s2');
  await Promise.all([a.toggle('s1'), b.toggle('s1')]);
  assert.deepEqual(JSON.parse(disk.getItem(UNREAD_STORAGE_KEY)).unread, { s2: true });
  await Promise.all([a.toggle('s2'), b.toggle('s1')]);
  assert.deepEqual(JSON.parse(disk.getItem(UNREAD_STORAGE_KEY)).unread, { s1: true });
});

test('a stale window cannot overwrite newly corrupt storage before its event', async () => {
  const disk=storage(), stale=createUnreadStore(disk); disk.setItem(UNREAD_STORAGE_KEY,'{broken');
  await assert.rejects(stale.markUnread('s1'),/JSON/); await assert.rejects(stale.toggle('s1'),/JSON/);
  assert.equal(disk.getItem(UNREAD_STORAGE_KEY),'{broken'); assert.ok(stale.getSnapshot().error);
});

test('missing secure-context Web Locks fails explicitly without unlocked writes', async () => {
  const disk=storage(), reminders=createUnreadStore(disk,{locks:null});
  await assert.rejects(reminders.markUnread('s1'),/Web Locks/); assert.equal(disk.getItem(UNREAD_STORAGE_KEY),null);
  await reminders.toggle('s1').catch(reason=>reminders.reportError(reason));
  assert.equal(reminders.getSnapshot().lastErrorKey,'flagsLocks');
});

test('flag failures share translation keys, not display text, and accept old event payloads',()=>{
  const reminders=createUnreadStore(storage());
  for(const [errorKey,expected] of [['storageFull','storageFull'],['flagsLimit','flagsLimit'],[undefined,'unreadFailed'],['resetConfirm','unreadFailed']]) {
    reminders.onChange({detail:{error:'raw diagnostic',errorKey}});
    assert.equal(reminders.getSnapshot().lastErrorKey,expected);
    assert.equal(reminders.getSnapshot().lastError,'raw diagnostic');
  }
});

for (const fail of [false,true]) test(`a queued ${fail?'failed':'successful'} old-owner write notifies the current owner without event loops`, async () => {
  const disk=storage(), before=globalThis.window;
  const target=Object.assign(new EventTarget(),{localStorage:disk,CustomEvent});globalThis.window=target;
  let release;const gate=new Promise(resolve=>{release=resolve;}), locks={request:(_key,operation)=>gate.then(operation)};
  try {
    const old=createUnreadStore(disk,{locks}), pending=old.toggle('s1').catch(reason=>old.reportError(reason));
    const current=createUnreadStore(disk);let events=0;
    target.addEventListener(UNREAD_CHANGE_EVENT,()=>{events++;});
    target.addEventListener(UNREAD_CHANGE_EVENT,old.onChange);target.addEventListener(UNREAD_CHANGE_EVENT,current.onChange);
    disk.fail=fail;release();await pending;
    assert.equal(events,1);assert.equal(current.isUnread('s1'),!fail);
    if(fail) assert.match(current.getSnapshot().lastError,/Quota/);
  } finally {if(before===undefined)delete globalThis.window;else globalThis.window=before;}
});

test('refresh synchronizes durable changes', async () => {
  const disk=storage(), reminders=createUnreadStore(disk); await reminders.toggle('s1');
  disk.removeItem(UNREAD_STORAGE_KEY); reminders.refresh(); assert.equal(reminders.isUnread('s1'), false);
});
