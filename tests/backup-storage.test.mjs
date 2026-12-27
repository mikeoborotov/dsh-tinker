import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackupStorage } from '../src/backup-storage.js';
import { createPreferences, DEFAULT_FEATURES, LEGACY_BACKUP_KEY, STORAGE_KEY } from '../src/store.js';
import { createProfilePreferences, PROFILE_STORAGE_KEY } from '../src/profile-store.js';
import { createUnreadStore, MAX_FLAGS_BYTES, UNREAD_CHANGE_EVENT, UNREAD_STORAGE_KEY } from '../src/unread.js';

const keys = [STORAGE_KEY, PROFILE_STORAGE_KEY, UNREAD_STORAGE_KEY];
const iconIds = ['folder'];
const plain = value => JSON.parse(JSON.stringify(value));
const defaults = {
  settings: { version: 2, appearances: {}, features: DEFAULT_FEATURES },
  profile: { version: 1, enabled: true, name: null, image: null },
  flags: { version: 1, unread: {} },
};
const data = {
  settings: { version: 2, appearances: { project: { kind: 'icon', icon: 'folder', color: '#123456' } },
    features: { ...DEFAULT_FEATURES, workspaces: false, unread: false } },
  profile: { version: 1, enabled: false, name: 'Local', image: null },
  flags: { version: 1, unread: { chat: true } },
};
const old = [
  [STORAGE_KEY, ' {"version":2,"appearances":{"old":{"kind":"emoji","emoji":"🌿"}},"features":{"sessions":false}} '],
  [PROFILE_STORAGE_KEY, '{"version":1,"enabled":true,"name":" A ","image":""}'],
  [UNREAD_STORAGE_KEY, '{ "version":1, "unread": {"old":true} }'],
];
const quota = () => Object.assign(new Error('full'), { name: 'QuotaExceededError' });

function fixture(initial = [], locks = { request: (name, fn) => fn() }) {
  const disk = new Map([...initial, [LEGACY_BACKUP_KEY, 'legacy'], ['other', 'unrelated']]);
  const reads = [], writes = [];
  const storage = {
    getItem(key) { reads.push(key); return disk.get(key) ?? null; },
    setItem(key, value) { writes.push(key); disk.set(key, value); },
    removeItem(key) { writes.push(key); disk.delete(key); },
  };
  const prefs = createPreferences(storage, iconIds), profilePrefs = createProfilePreferences(storage);
  const reminders = createUnreadStore(storage, { locks });
  const backup = createBackupStorage({ storage, prefs, profilePrefs, reminders, iconIds, locks });
  const notices = [];
  const snapshots = () => [prefs, profilePrefs, reminders].map(store => store.getSnapshot());
  for (const store of [prefs, profilePrefs, reminders]) store.subscribe(() => notices.push(snapshots()));
  reads.length = 0;
  return { disk, storage, reads, writes, prefs, profilePrefs, reminders, backup, notices, snapshots };
}

test('capture reads only the active keys, supplies absent defaults and never writes or publishes', () => {
  const { disk, reads, writes, backup, notices } = fixture();
  assert.deepEqual(plain(backup.capture()), defaults);
  for (const [key, value] of old) disk.set(key, value);
  const current = backup.capture();
  assert.deepEqual(plain(current), {
    settings: { version: 2, appearances: { old: { kind: 'emoji', emoji: '🌿' } }, features: { ...DEFAULT_FEATURES, sessions: false } },
    profile: { ...defaults.profile, name: 'A' }, flags: { version: 1, unread: { old: true } },
  });
  disk.set(STORAGE_KEY, '{"version":2,"appearances":{}}');
  assert.deepEqual(plain(backup.capture().settings), defaults.settings);
  assert.deepEqual(new Set(reads), new Set(keys));
  assert.deepEqual(writes, []); assert.deepEqual(notices, []);
});

test('damage is section-local, never replaced with defaults or silently normalized into a portable record', () => {
  const { disk, backup, writes } = fixture();
  for (const [section, key, invalid] of [
    ['settings', STORAGE_KEY, ['null', '{bad', '{"version":2,"appearances":{},"features":null}',
      '{"version":2,"appearances":{},"features":{"composer":1}}', '{"version":1,"profiles":{}}',
      '{"version":2,"appearances":{"a":{"kind":"image","data":"data:image/png;base64,AAAA"}}}']],
    ['settings', STORAGE_KEY, ['{"version":2,"appearances":{"x":{"kind":"emoji","emoji":"🌿"}},"appearances":{}}']],
    ['profile', PROFILE_STORAGE_KEY, ['', '{"version":1}', ' '.repeat(190000) + JSON.stringify(defaults.profile),
      '{"version":1,"enabled":true,"name":"A","name":null,"image":null}']],
    ['flags', UNREAD_STORAGE_KEY, ['', '{"version":1,"unread":{"bad":false}}', ' '.repeat(MAX_FLAGS_BYTES) + JSON.stringify(defaults.flags),
      '{"version":1,"unread":{"old":true},"unread":{}}']],
  ]) {
    for (const raw of invalid) {
      disk.set(key, raw);
      assert.deepEqual(plain(backup.capture()), { ...defaults, [section]: null });
      disk.delete(key);
    }
  }
  assert.deepEqual(writes, []);
});

test('capture fails on unreadable storage or an inconsistent read instead of exporting a fabricated snapshot', () => {
  const { disk, backup, storage, writes } = fixture();
  const get = storage.getItem;
  storage.getItem = key => {
    if (key === PROFILE_STORAGE_KEY) disk.set(STORAGE_KEY, 'external');
    return get(key);
  };
  assert.throws(backup.capture, { translationKey: 'backupStale' });
  storage.getItem = () => { throw new Error('unavailable'); };
  assert.throws(backup.capture, /unavailable/);
  assert.deepEqual(writes, []);
});

test('stores expose no individual backup methods and capture keeps original bytes separate', () => {
  const { disk, prefs, profilePrefs, reminders, backup, writes } = fixture(old);
  for (const store of [prefs, profilePrefs, reminders]) assert.equal('backup' in store, false);
  const current = backup.capture();
  assert.equal(current.profile.name, 'A'); assert.equal(current.settings.features.sessions, false);
  assert.deepEqual(keys.map(key => [key, disk.get(key)]), old);
  assert.equal(disk.get(LEGACY_BACKUP_KEY), 'legacy');
  disk.set(PROFILE_STORAGE_KEY, ' {broken');
  assert.equal(profilePrefs.retry().error, 'profileInvalidData'); assert.equal(backup.capture().profile, null);
  assert.equal(disk.get(PROFILE_STORAGE_KEY), ' {broken');
  disk.delete(PROFILE_STORAGE_KEY); assert.equal(profilePrefs.retry().error, null);
  assert.equal(disk.has(PROFILE_STORAGE_KEY), false);
  assert.deepEqual(writes, []);
});

test('restore replaces all sections under the flags lock and observers see only the final state', async t => {
  const requests = [];
  const { disk, storage, backup, prefs, reminders, writes, notices, snapshots } = fixture(old, {
    request: (name, fn) => { requests.push(name); return fn(); },
  });
  const previous = globalThis.window;
  globalThis.window = Object.assign(new EventTarget(), { localStorage: storage, CustomEvent });
  t.after(() => { if (previous === undefined) delete globalThis.window; else globalThis.window = previous; });
  const other = createUnreadStore(storage), events = [];
  window.addEventListener(UNREAD_CHANGE_EVENT, reminders.onChange);
  window.addEventListener(UNREAD_CHANGE_EVENT, other.onChange);
  window.addEventListener(UNREAD_CHANGE_EVENT, () => events.push(snapshots()));
  prefs.subscribe(() => { throw new Error('observer failure'); });
  await backup.restore(backup.capture(), data);
  assert.deepEqual(requests, [UNREAD_STORAGE_KEY]);
  assert.deepEqual(new Set(writes), new Set(keys));
  assert.deepEqual(plain(backup.capture()), data);
  assert.equal(disk.get(LEGACY_BACKUP_KEY), 'legacy'); assert.equal(disk.get('other'), 'unrelated');
  assert.deepEqual(plain(snapshots()), [{ ...data.settings, error: null },
    { ...data.profile, error: null }, { ...data.flags, error: null, lastError: null }]);
  assert.deepEqual(notices, [snapshots(), snapshots(), snapshots()]); assert.deepEqual(events, [snapshots()]);
  assert.equal(other.isUnread('chat'), true); assert.equal(other.isUnread('old'), false);
});

test('a verified backup can replace corrupt originals and clear all store errors', async () => {
  const { backup, snapshots, disk } = fixture(keys.map(key => [key, '']));
  assert.ok(snapshots().every(s => s.error));
  const preview = backup.capture();
  assert.deepEqual(preview, { settings: null, profile: null, flags: null });
  await backup.restore(preview, defaults);
  assert.ok(snapshots().every(s => !s.error));
  assert.deepEqual(plain(backup.capture()), defaults); assert.equal(disk.get(LEGACY_BACKUP_KEY), 'legacy');
});

test('lack or denial of a Web Lock never falls back to unlocked writes', async () => {
  for (const locks of [null, { request: async () => { throw new Error('denied'); } }]) {
    const { backup, writes } = fixture([], locks);
    await assert.rejects(backup.restore(backup.capture(), data), { translationKey: 'backupLocks' });
    assert.deepEqual(writes, []);
  }
});

test('waiting for migration preserves legacy switches and rereads the latest version under the lock', async () => {
  const { disk, storage, reads, writes } = fixture();
  disk.set(STORAGE_KEY, JSON.stringify({ version: 1, profiles: {}, features: { branding: false, unread: false } }));
  let migrate;
  const prefs = createPreferences(storage, iconIds, callback => { migrate = callback; });
  assert.equal(prefs.getSnapshot().error, null);
  assert.deepEqual(prefs.getSnapshot().features, { ...DEFAULT_FEATURES, branding: false, unread: false });
  disk.set(STORAGE_KEY, JSON.stringify(data.settings));
  await migrate();
  assert.deepEqual(prefs.getSnapshot().features, data.settings.features);
  assert.equal(reads.includes(LEGACY_BACKUP_KEY), false);
  assert.deepEqual(writes, []);
});

test('a denied migration lock keeps disabled features and reports a migration failure, not a bad version', async () => {
  const { disk, storage, reads, writes } = fixture();
  disk.set(STORAGE_KEY, JSON.stringify({ version: 1, profiles: {}, features: { branding: false, unread: false } }));
  const prefs = createPreferences(storage, iconIds, async () => { throw new Error('denied'); });
  await new Promise(resolve => prefs.subscribe(resolve));
  assert.equal(prefs.getSnapshot().errorKey, 'migrationFailed');
  assert.deepEqual(prefs.getSnapshot().features, { ...DEFAULT_FEATURES, branding: false, unread: false });
  assert.equal(reads.includes(LEGACY_BACKUP_KEY), false);
  assert.deepEqual(writes, []);
});

test('a queued restore is discarded when its preview is unmounted', async () => {
  let release, active = true;
  const wait = new Promise(resolve => { release = resolve; });
  const { backup, writes, notices } = fixture(old, { request: (_, fn) => wait.then(fn) });
  const pending = backup.restore(backup.capture(), data, () => active);
  active = false; release();
  await assert.rejects(pending, { translationKey: 'backupStale' });
  assert.deepEqual(writes, []); assert.deepEqual(notices, []);
});

for (const key of keys) test(`stale ${key} is detected after waiting for the lock, even for whitespace-only changes`, async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const { backup, disk, writes, notices } = fixture(old, { request: (_, fn) => wait.then(fn) });
  const pending = backup.restore(backup.capture(), data);
  const changed = disk.get(key) + ' ';
  disk.set(key, changed); release();
  await assert.rejects(pending, { translationKey: 'backupStale' });
  assert.deepEqual(writes, []); assert.deepEqual(notices, []); assert.equal(disk.get(key), changed);
});

test('restore rejects an unrecognized snapshot, malformed payload or failed preflight read without writing', async () => {
  const { backup, writes, storage } = fixture(old);
  const preview = backup.capture();
  await assert.rejects(backup.restore({ ...preview }, data), { translationKey: 'backupStale' });
  await assert.rejects(backup.restore(preview, { ...data, flags: null }), { translationKey: 'backupWriteFailed' });
  storage.getItem = () => { throw new Error('unavailable'); };
  await assert.rejects(backup.restore(preview, data), { translationKey: 'backupWriteFailed' });
  assert.deepEqual(writes, []);
});

for (const failAt of keys) test(`quota failure at ${failAt} rolls back exact bytes and never publishes`, async () => {
  const { backup, storage, notices, disk } = fixture(old);
  const original = new Map(disk), set = storage.setItem;
  storage.setItem = (key, value) => { if (key === failAt) throw quota(); set(key, value); };
  await assert.rejects(backup.restore(backup.capture(), data), { translationKey: 'storageFull' });
  assert.deepEqual(disk, original); assert.deepEqual(notices, []);
});

for (const failure of ['ignored write', 'throw after write', 'verification read']) test(`${failure} undoes new keys and restores corrupt bytes`, async () => {
  const { backup, storage, notices, disk } = fixture([[PROFILE_STORAGE_KEY, '{broken']]);
  const original = new Map(disk), set = storage.setItem, get = storage.getItem;
  storage.setItem = (key, value) => {
    if (key !== UNREAD_STORAGE_KEY) return set(key, value);
    if (failure === 'ignored write') return;
    set(key, value);
    if (failure === 'throw after write') throw new Error('write failed');
    storage.getItem = () => { storage.getItem = get; throw new Error('read failed'); };
  };
  await assert.rejects(backup.restore(backup.capture(), data), { translationKey: 'backupWriteFailed' });
  assert.deepEqual(disk, original); assert.deepEqual(notices, []);
});

test('a concurrent write to a pending key stops the restore and survives rollback', async () => {
  const { backup, disk, storage, notices } = fixture();
  const set = storage.setItem;
  storage.setItem = (key, value) => { set(key, value); disk.set(PROFILE_STORAGE_KEY, 'external'); };
  await assert.rejects(backup.restore(backup.capture(), data), { translationKey: 'backupStale' });
  assert.equal(disk.get(PROFILE_STORAGE_KEY), 'external'); assert.equal(disk.has(STORAGE_KEY), false);
  assert.equal(disk.has(UNREAD_STORAGE_KEY), false); assert.deepEqual(notices, []);
});

for (const failure of ['concurrent edit', 'silent removal failure', 'read unavailable']) test(`incomplete rollback: ${failure} is reported, other keys still roll back`, async () => {
  const { backup, disk, storage, notices } = fixture();
  const set = storage.setItem, get = storage.getItem, remove = storage.removeItem;
  storage.setItem = (key, value) => {
    set(key, value);
    if (key !== UNREAD_STORAGE_KEY) return;
    if (failure === 'concurrent edit') { disk.set(PROFILE_STORAGE_KEY, 'external'); return; }
    if (failure === 'read unavailable') storage.getItem = k => { if (k === PROFILE_STORAGE_KEY) throw new Error('blocked'); return get(k); };
    if (failure === 'silent removal failure') storage.removeItem = k => { if (k !== PROFILE_STORAGE_KEY) remove(k); };
    throw quota();
  };
  await assert.rejects(backup.restore(backup.capture(), data), { translationKey: 'backupRollbackFailed' });
  assert.equal(disk.has(STORAGE_KEY), false); assert.equal(disk.has(UNREAD_STORAGE_KEY), false);
  assert.equal(disk.has(PROFILE_STORAGE_KEY), true); assert.deepEqual(notices, []);
  if (failure === 'concurrent edit') assert.equal(disk.get(PROFILE_STORAGE_KEY), 'external');
});

test('another window edits the latest settings before its storage event; refresh never migrates or writes', async () => {
  const { storage, backup, disk, writes, prefs } = fixture();
  const other = createPreferences(storage, iconIds);
  await backup.restore(backup.capture(), data);
  other.toggle('branding', false); prefs.refresh();
  assert.deepEqual(prefs.getSnapshot().features, { ...data.settings.features, branding: false });
  assert.deepEqual(prefs.appearance('project'), data.settings.appearances.project);
  writes.length = 0;
  disk.set(STORAGE_KEY, '{"version":1,"profiles":{}}'); prefs.refresh();
  assert.ok(prefs.getSnapshot().error); assert.throws(() => other.save('other', data.settings.appearances.project));
  assert.equal(backup.capture().settings, null); assert.equal(disk.get(LEGACY_BACKUP_KEY), 'legacy');
  assert.deepEqual(writes, []);
});
