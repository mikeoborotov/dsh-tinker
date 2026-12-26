import assert from 'node:assert/strict';
import test from 'node:test';
import { backupChanges } from '../src/backup-changes.js';
import { DEFAULT_FEATURES } from '../src/store.js';

const base = {
  settings: { version: 2, features: DEFAULT_FEATURES, appearances: {} },
  profile: { version: 1, enabled: true, name: null, image: null },
  flags: { version: 1, unread: {} },
};
const icon = { kind: 'icon', icon: 'folder', color: '#4176e6' };

test('all six switches are compared, independently of saved values in disabled sections', () => {
  const saved = structuredClone(base);
  for (const key of Object.keys(saved.settings.features)) saved.settings.features[key] = false;
  saved.profile.enabled = false;
  saved.profile.name = 'Local';
  saved.settings.appearances.ws = icon;
  saved.flags.unread.chat = true;
  const { groups } = backupChanges(base, saved, [{ workspaceId: 'ws', title: 'Workspace' }], { chat: { title: 'Chat' } });
  assert.deepEqual(groups.settings.map(row => row.key).sort(), [...Object.keys(DEFAULT_FEATURES), 'profileFeature'].sort());
  assert.ok(groups.settings.every(row => row.before === true && row.after === false));
  assert.equal(groups.profile[0].after, 'Local');
  assert.equal(groups.icons[0].title, 'Workspace');
  assert.equal(groups.flags[0].title, 'Chat');
});

test('metadata, property order and missing directories alone are not changes', () => {
  const a = structuredClone(base), b = structuredClone(base);
  a.settings.appearances.x = icon;
  b.settings.appearances.x = { color: icon.color, icon: 'folder', kind: 'icon' };
  a.flags.unread.y = b.flags.unread.y = true;
  b.tinkerVersion = '1.2.3';
  const changes = backupChanges(a, b, [], {});
  assert.equal(changes.same, true);
  assert.equal(changes.missing, false);
});

test('IDs like object properties remain distinct, removals do not claim a missing item was saved', () => {
  const saved = structuredClone(base);
  saved.settings.appearances.toString = icon;
  saved.flags.unread.valueOf = true;
  const removed = backupChanges(saved, base, [], {});
  assert.equal(removed.missing, true);
  assert.equal(removed.savesMissing, false);
  assert.equal(removed.groups.icons[0].after, null);
  assert.equal(removed.groups.flags[0].after, null);
  const added = backupChanges(base, saved, [], {});
  assert.equal(added.savesMissing, true);
  assert.equal(added.groups.flags[0].before, null);
});

test('a damaged current section never counts as matching an empty backup', () => {
  for (const [section, group] of [['settings', 'icons'], ['profile', 'profile'], ['flags', 'flags']]) {
    const changes = backupChanges({ ...base, [section]: null }, base, [], {});
    assert.equal(changes.same, false);
    assert.equal(changes.damaged[group], true);
    assert.ok(changes.groups[group].every(row => row.before === undefined));
  }
});
