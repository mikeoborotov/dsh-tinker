import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICON_IDS, iconById, iconByName, iconSVG } from '../src/icons.js';
import { createPreferences, LEGACY_BACKUP_KEY, STORAGE_KEY } from '../src/store.js';
import { createProfilePreferences } from '../src/profile-store.js';
import { createUnreadStore } from '../src/unread.js';
import { createBackupStorage } from '../src/backup-storage.js';
import { createBackup, parseBackup } from '../src/backup-format.js';
import { backupChanges } from '../src/backup-changes.js';

// Persisted IDs and their filled replacements, independent of the current catalog.
const legacyFills = {
  folder: 'folder-simple', code: 'code-simple', terminal: 'terminal', server: 'hard-drives',
  database: 'database', network: 'network', cloud: 'cloud', cpu: 'cpu', bot: 'robot',
  wrench: 'wrench', settings: 'gear', shield: 'shield', lock: 'lock-simple', 'key-round': 'key',
  home: 'house', briefcase: 'briefcase', 'building-2': 'building-apartment', rocket: 'rocket-launch',
  'flask-conical': 'flask', 'book-open': 'book-open', notebook: 'notebook', 'file-text': 'file-text',
  'chart-no-axes-combined': 'chart-line-up', wallet: 'wallet', calendar: 'calendar-blank',
  mail: 'envelope-simple', globe: 'globe-simple', layers: 'stack', package: 'package', box: 'cube',
  palette: 'palette', image: 'image-square', music: 'music-notes-simple', video: 'video-camera',
  coffee: 'coffee', star: 'star',
};

function assignments(ids) {
  return Object.fromEntries(ids.map((icon, index) => [
    `ws-${icon}`, { kind: 'icon', icon, color: '#aB' + index.toString(16).padStart(4, '0') },
  ]));
}
const appearances = {
  ...assignments(Object.keys(legacyFills)),
  manual: { kind: 'emoji', emoji: '🫠' },
};
const features = { workspaces: false, composer: true, sessions: true, unread: true, branding: true };
const oldCopy = {
  format: 'dsh-tinker-backup', formatVersion: 1, tinkerVersion: '0.5.1', exportedAt: '2026-12-29T12:00:00Z',
  settings: { version: 2, appearances, features },
  profile: { version: 1, enabled: true, name: null, image: null }, flags: { version: 1, unread: {} },
};
const readCopy = data => parseBackup(new Blob([JSON.stringify(data)]), ICON_IDS);

function fixture(raw = JSON.stringify(oldCopy.settings)) {
  const disk = new Map([[STORAGE_KEY, raw]]), writes = [];
  const storage = {
    getItem: key => disk.get(key) ?? null,
    setItem(key, value) { writes.push(key); disk.set(key, value); },
    removeItem(key) { writes.push(key); disk.delete(key); },
  };
  const locks = { request: (_, fn) => fn() };
  const prefs = createPreferences(storage, ICON_IDS);
  const backup = createBackupStorage({
    storage, prefs, iconIds: ICON_IDS, locks,
    profilePrefs: createProfilePreferences(storage), reminders: createUnreadStore(storage, { locks }),
  });
  return { disk, writes, prefs, backup };
}

test('each of the 36 legacy IDs uniquely identifies its filled replacement, not a namesake', () => {
  const ids = new Set(ICON_IDS);
  assert.equal(ICON_IDS.length, 3024);
  assert.equal(ids.size, 3024);
  assert.equal(Object.keys(legacyFills).length, 36);
  assert.deepEqual(new Set(ICON_IDS.filter(id => !id.startsWith('ph:'))), new Set(Object.keys(legacyFills)));
  for (const [id, name] of Object.entries(legacyFills)) {
    const fill = iconById(id);
    assert.deepEqual([fill.name, fill.weight], [name, 'fill'], id);
    assert.equal(iconByName(name, 'fill').id, id);
    assert.equal(ids.has(`ph:fill:${name}`), false, name);
    assert.equal(iconById(`ph:fill:${name}`), undefined, name);
    assert.equal(iconByName(name, 'regular').id, `ph:regular:${name}`);
  }
  assert.equal(new Set(Object.keys(legacyFills).map(iconSVG)).size, 36);
  for (const name of ['folder', 'code', 'lock', 'rocket', 'calendar', 'globe', 'image', 'video']) {
    const id = `ph:fill:${name}`;
    assert.equal(iconByName(name, 'fill').id, id);
    assert.notEqual(iconSVG(id), iconSVG(name), name);
  }
});

test('v1 keeps the original bytes and migrates every binding and custom color while icons are off', () => {
  const profiles = {}, bindings = {};
  for (const [workspace, value] of Object.entries(appearances)) {
    const name = `saved-${workspace}`;
    profiles[name] = value;
    bindings[workspace] = name;
  }
  const raw = ` ${JSON.stringify({ version: 1, profiles, bindings, features }, null, 2)}\n`;
  const { disk, prefs } = fixture(raw);
  assert.equal(prefs.getSnapshot().error, null);
  assert.equal(disk.get(LEGACY_BACKUP_KEY), raw);
  assert.deepEqual(JSON.parse(disk.get(STORAGE_KEY)), oldCopy.settings);
});

test('opening v2 does not rewrite it or report icon changes against a previous full copy', async () => {
  const raw = ` ${JSON.stringify(oldCopy.settings, null, 2)}\n`;
  const { prefs, disk, writes, backup } = fixture(raw);
  assert.equal(prefs.getSnapshot().error, null);
  assert.equal(prefs.getSnapshot().features.workspaces, false);
  assert.deepEqual({ ...prefs.getSnapshot().appearances }, appearances);
  const copy = await readCopy(oldCopy);
  assert.equal(backupChanges(backup.capture(), copy, [], {}).same, true);
  assert.deepEqual(writes, []);
  assert.equal(disk.get(STORAGE_KEY), raw);
});

test('preview distinguishes a namesake, a color change and an outline before restoring old fills', async () => {
  const { prefs, backup } = fixture(), copy = await readCopy(oldCopy);
  const changes = {
    'ws-folder': { ...appearances['ws-folder'], icon: 'ph:fill:folder' },
    'ws-code': { ...appearances['ws-code'], color: '#123456' },
    'ws-rocket': { ...appearances['ws-rocket'], icon: 'ph:regular:rocket-launch' },
  };
  for (const [id, value] of Object.entries(changes)) prefs.save(id, value);
  const current = backup.capture(), { groups, same } = backupChanges(current, copy, [], {});
  assert.equal(same, false);
  assert.deepEqual(groups.settings, []);
  assert.deepEqual(groups.icons.map(row => row.key).sort(), Object.keys(changes).sort());
  for (const { key, before, after } of groups.icons) {
    assert.deepEqual(before, changes[key]);
    assert.deepEqual(after, appearances[key]);
  }
  await backup.restore(current, copy);
  assert.deepEqual({ ...prefs.getSnapshot().appearances }, appearances);
  const { text } = await createBackup(backup.capture(), ICON_IDS, '1.0.0');
  assert.deepEqual(JSON.parse(text).settings, oldCopy.settings);
});

test('both weights across the entire catalog survive import, restore and export with icons off', async () => {
  const { backup, prefs } = fixture();
  const settings = { ...oldCopy.settings, appearances: assignments(ICON_IDS) };
  const copy = await readCopy({ ...oldCopy, tinkerVersion: '1.0.0', settings });
  await backup.restore(backup.capture(), copy);
  assert.deepEqual({ ...prefs.getSnapshot().appearances }, settings.appearances);
  const { text } = await createBackup(backup.capture(), ICON_IDS, '1.0.0');
  assert.deepEqual(JSON.parse(text).settings, settings);
});

test('unknown IDs, duplicate fill aliases and extra icon fields cannot enter a backup or restore', async () => {
  const { backup, prefs, writes } = fixture(), current = backup.capture();
  const unknown = ['folder-simple', 'ph:fill:folder-simple', 'ph:bold:rocket', 'ph:regular:no-such-icon'];
  const invalid = unknown.map(icon => ({ ...appearances['ws-folder'], icon }));
  for (const value of invalid) assert.throws(() => prefs.save('ws-folder', value), /Invalid icon/);
  const extra = { ...appearances['ws-folder'], icon: 'ph:regular:folder-simple', weight: 'regular' };
  for (const value of [...invalid, extra]) {
    const settings = { ...oldCopy.settings, appearances: { ...appearances, 'ws-folder': value } };
    const data = { ...oldCopy, settings };
    await assert.rejects(readCopy(data), { translationKey: 'backupInvalid' });
    await assert.rejects(createBackup(data, ICON_IDS, '1.0.0'), { translationKey: 'backupReadFailed' });
    await assert.rejects(backup.restore(current, data), { translationKey: 'backupWriteFailed' });
  }
  assert.deepEqual(writes, []);
});
