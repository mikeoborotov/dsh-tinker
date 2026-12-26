import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { createBackup, parseBackup, validateBackupImages, validateBackupSettings, validateBackupProfile } from '../src/backup-format.js';
import { MAX_SETTINGS_BYTES, MAX_IMAGE_LENGTH } from '../src/store.js';
import { MAX_FLAGS_BYTES } from '../src/unread.js';
import { MAX_UPLOAD_PIXELS } from '../src/image-upload.js';

const icons = ['rocket', 'folder'];
const prefix = 'data:image/png;base64,';
const gallery = prefix + 'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAMAAABhq6zVAAAAD1BMVEX/2I3/d03/+91pOIkzKWyAsBDFAAAANklEQVR42m3KQRIAIAgCQBH+/+YyyekQB4cdjPgk8+0WHgCYN6CFAb2Tu9cp0jnQFaWQ5NqYLCXQAOKnD/olAAAAAElFTkSuQmCC';
const avatar = prefix + 'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAMAAABhq6zVAAAAD1BMVEXE6d0SZlz/zXP///8VPUB2QDt6AAAALklEQVR42mNgwAOYkCkmJgQJpCAAC4cFxGTBJsPMzATCEEOZwQBmEyMQILPBPAAg6ACBU5FqNgAAAABJRU5ErkJggg==';
const icon = { kind: 'icon', icon: 'rocket', color: '#8b5cf6' };
const image = data => ({ kind: 'image', data });
const file = text => new File([text], 'renamed.json');
const read = value => parseBackup(file(JSON.stringify(value)), icons);
const save = value => createBackup(value, icons, '0.4.0');
const plain = value => JSON.parse(JSON.stringify(value));
const error = translationKey => ({ translationKey, message: translationKey });
async function rejectBoth(value, key = 'backupInvalid') {
  await assert.rejects(read(value), error(key));
  await assert.rejects(save(value), error('backupReadFailed'));
}
function copy() {
  return {
    format: 'dsh-tinker-backup', formatVersion: 1, tinkerVersion: '0.4.0', exportedAt: '2026-12-24T15:30:00Z',
    settings: { version: 2, features: { workspaces: true, composer: true, sessions: true, unread: true, branding: false }, appearances: {} },
    profile: { version: 1, enabled: true, name: null, image: null }, flags: { version: 1, unread: {} },
  };
}

// Node does not decode images. Record the browser boundary and simulate its results.
function decoder(t, onDecode) {
  const calls = [], original = globalThis.Image;
  t.after(() => { if (original) globalThis.Image = original; else delete globalThis.Image; });
  globalThis.Image = class {
    async decode() {
      calls.push(this.src);
      const bytes = Buffer.from(this.src.slice(prefix.length), 'base64');
      this.naturalWidth = bytes.readUInt32BE(16);
      this.naturalHeight = bytes.readUInt32BE(20);
      await onDecode?.(this);
    }
  };
  return calls;
}

test('portable v1 example preserves both PNGs, original IDs, flags and disabled settings', async t => {
  const calls = decoder(t), data = copy();
  data.settings.appearances = { 'workspace-alpha': icon, 'workspace-beta': { kind: 'emoji', emoji: '🌿' }, 'workspace-gallery': image(gallery) };
  data.profile = { version: 1, enabled: true, name: 'Ира', image: avatar };
  data.flags.unread = { 'session-01': true, 'session-02': true };
  const parsed = await read(data);
  assert.deepEqual(plain(parsed), data);
  assert.deepEqual(calls, [gallery, avatar]);
  parsed.profile.enabled = false;
  const date = new Date(2026, 0, 2, 3, 4, 5, 6), version = '0.4.0-develop.s123456789abc+build.01';
  const snapshot = { ...parsed, raw: 'private', get account() { throw new Error('must not read'); } };
  const pending = createBackup(snapshot, icons, version, date);
  parsed.profile.name = 'later';
  parsed.flags.unread.extra = true;
  const { text, name } = await pending;
  assert.equal(name, 'tinker-backup-2026-01-02_03-04-05.json');
  assert.ok(text.endsWith('\n'));
  data.profile.enabled = false;
  data.tinkerVersion = version;
  data.exportedAt = date.toISOString();
  assert.deepEqual(JSON.parse(text), data);
  assert.deepEqual(plain(await parseBackup(file(text), icons)), data);
  assert.deepEqual(calls, [gallery, avatar, gallery, avatar, gallery, avatar]);
});

test('empty sections, disabled features and null overrides round-trip without defaults', async () => {
  const data = copy();
  for (const key of Object.keys(data.settings.features)) data.settings.features[key] = false;
  data.profile.enabled = false;
  const { text } = await save(data);
  const actual = plain(await parseBackup(file(text), icons));
  assert.deepEqual(actual, { ...data, exportedAt: actual.exportedAt });
  for (const section of ['settings', 'flags', 'profile']) await rejectBoth({ ...data, [section]: null });
});

test('export never reads inherited sections, getters, or hidden data as valid snapshot fields', async () => {
  let calls = 0;
  const snapshot = copy();
  Object.defineProperty(snapshot, 'settings', { get() { calls++; return copy().settings; } });
  const hidden = copy();
  Object.defineProperty(hidden.flags, 'raw', { value: 'private' });
  const getter = copy();
  getter.settings.appearances.w = { ...icon, get kind() { calls++; return 'icon'; } };
  for (const value of [snapshot, hidden, getter, Object.create(copy())])
    await assert.rejects(save(value), error('backupReadFailed'));
  assert.equal(calls, 0);
});

test('only full copies are accepted; old recovery data and unknown formats get distinct errors', async () => {
  const data = copy();
  for (const old of [{ version: 1, profiles: {}, bindings: {} }, data.settings, data.flags])
    await assert.rejects(read(old), error('backupLegacy'));
  await assert.rejects(read({ ...data, formatVersion: 2 }), error('backupVersion'));
  for (const invalid of [null, [], 1, {}, { ...data, format: 'other' }, { ...data, formatVersion: '1' }, { ...data, extra: true }])
    await assert.rejects(read(invalid), error('backupInvalid'));
  for (const field of Object.keys(data)) {
    const incomplete = copy();
    delete incomplete[field];
    await assert.rejects(read(incomplete), error('backupInvalid'));
  }
});

test('metadata must be SemVer and an actual UTC calendar instant, not a local date or normalized rollover', async () => {
  const data = copy();
  for (const tinkerVersion of [null, 1, 'v1.0.0', '01.2.3', '1.2.3-00', '1.2.3+bad..build', '0.4.0-' + 'a'.repeat(74)]) {
    await assert.rejects(read({ ...data, tinkerVersion }), error('backupInvalid'));
    await assert.rejects(createBackup(data, icons, tinkerVersion), error('backupReadFailed'));
  }
  await read({ ...data, tinkerVersion: '1.2.3-' + 'a'.repeat(73), exportedAt: '2024-02-29T23:59:59.999Z' });
  for (const exportedAt of [1, null, '2026', '2026-02-29T00:00:00Z', '2026-01-05T24:00:00Z', '2026-01-01T10:00:00', '2026-01-01T10:00:00+02:00'])
    await assert.rejects(read({ ...data, exportedAt }), error('backupInvalid'));
  await assert.rejects(createBackup(data, icons, '1.2.3', new Date(NaN)), error('backupReadFailed'));
});

test('no extra or missing fields, normalization or type coercion in any section', async () => {
  for (const section of [d => d.settings, d => d.settings.features, d => d.profile, d => d.flags]) {
    const data = copy();
    section(data).private = true;
    await rejectBoth(data);
    for (const key of Object.keys(section(copy()))) {
      const missing = copy();
      delete section(missing)[key];
      await rejectBoth(missing);
    }
  }
  for (const patch of [{ version: '2' }, { version: 1 }, { appearances: [] }, { features: null }, { features: { ...copy().settings.features, unread: 1 } }]) {
    const data = copy(); Object.assign(data.settings, patch); await rejectBoth(data);
  }
  for (const patch of [{ version: 2 }, { name: '' }, { name: ' name ' }, { name: 'a'.repeat(81) }, { name: '\ud800' }, { name: false }, { enabled: 0 }, { image: '' }]) {
    const data = copy(); Object.assign(data.profile, patch); await rejectBoth(data);
  }
  for (const patch of [{ version: '1' }, { unread: [] }, { unread: { session: false } }, { unread: { session: 1 } }]) {
    const data = copy(); Object.assign(data.flags, patch); await rejectBoth(data);
  }
});

test('IDs, icons, colors and emoji are checked even for disabled features', async () => {
  const data = copy();
  data.settings.features.workspaces = data.settings.features.unread = false;
  for (const id of ['', ' ', '\u0000', '__proto__', 'prototype', 'constructor', 'x'.repeat(201)]) {
    data.settings.appearances = { [id]: icon };
    await rejectBoth(data);
    data.settings.appearances = {};
    data.flags.unread = { [id]: true };
    await rejectBoth(data);
    data.flags.unread = {};
  }
  for (const bad of [null, [], { ...icon, path: 'private' }, { ...icon, icon: 'missing' }, { ...icon, color: ['#ffcc11'] }, { ...icon, color: '#faf' },
    { kind: 'emoji', emoji: 'abc' }, { kind: 'emoji', emoji: '🌿🌿' }, { kind: 'emoji', emoji: ' 🌿' }, { kind: 'emoji', emoji: '🌿', title: 'other' },
    { kind: 'unknown', data: gallery }, { ...image(gallery), url: 'unexpected' }]) {
    data.settings.appearances = { workspace: bad };
    await rejectBoth(data);
  }
  data.profile.name = 'И'.repeat(80);
  data.flags.unread = { ['s'.repeat(200)]: true };
  data.settings.appearances = { ['w'.repeat(200)]: { kind: 'emoji', emoji: '👩🏽‍💻' }, other: { ...icon, color: '#12aBcF' } };
  assert.deepEqual(plain(await read(data)), data);
});

test('malformed UTF-8, duplicate keys (including escapes), unreadable files and JSON errors never expose raw data', async () => {
  const data = copy();
  data.profile.name = '"quote": \\ test';
  const text = JSON.stringify(data);
  assert.deepEqual(plain(await read(data)), data);
  const corrupt = Buffer.from(text);
  corrupt[corrupt.indexOf('quote')] = 255;
  for (const raw of ['', 'not JSON', text + ' other', corrupt, text.replace('"enabled":', '"enabl\\u0065d":false,"enabled":')])
    await assert.rejects(parseBackup(file(raw), icons), error('backupInvalid'));
  const unreadable = { size: 23, arrayBuffer() { throw new Error('private file path'); } };
  await assert.rejects(parseBackup(unreadable, icons), error('backupInvalid'));
});

test('5 MiB file limit is inclusive and enforced before reading the contents', async () => {
  const raw = JSON.stringify(copy()), max = 5 * 1024 * 1024;
  const input = file(raw.padEnd(max));
  assert.equal(input.size, max);
  await parseBackup(input, icons);
  let readCount = 0;
  const tooLarge = { size: max + 1, arrayBuffer() { readCount++; } };
  await assert.rejects(parseBackup(tooLarge, icons), error('backupTooLarge'));
  assert.equal(readCount, 0);
});

// Fill each map with unique, short multibyte IDs. The last ID supplies the
// remaining bytes, so each section reaches the actual UTF-8 storage limit.
function fill(section, map, value, limit) {
  const entryBytes = Buffer.byteLength(JSON.stringify({ '0000': value })) - 1;
  const available = limit - Buffer.byteLength(JSON.stringify(section)) + 1;
  const count = Math.ceil(available / (entryBytes + 540));
  let remaining = available - count * entryBytes;
  for (let i = 0; i < count; i++) {
    const bytes = Math.min(540, remaining);
    map[String(i).padStart(4, '0') + '界'.repeat(Math.floor(bytes / 3)) + 'x'.repeat(bytes % 3)] = value;
    remaining -= bytes;
  }
  assert.equal(Buffer.byteLength(JSON.stringify(section)), limit);
}
test('settings and flags use their independent 2 MiB and 1 MiB UTF-8 limits on import and export', async () => {
  for (const name of ['settings', 'flags']) {
    const data = copy(), settings = name === 'settings';
    const map = settings ? data.settings.appearances : data.flags.unread;
    fill(data[name], map, settings ? icon : true, settings ? MAX_SETTINGS_BYTES : MAX_FLAGS_BYTES);
    const { text } = await save(data);
    assert.deepEqual(plain(await parseBackup(file(text), icons))[name], data[name]);
    const first = Object.keys(map)[0];
    map[first + 'x'] = map[first];
    delete map[first];
    await rejectBoth(data, 'backupTooLarge');
  }
});

test('10,000 flags are legal, 10,001 are not even if serialized size is small', async () => {
  const data = copy();
  for (let i = 0; i < 10000; i++) data.flags.unread['s' + i] = true;
  assert.equal(Object.keys((await read(data)).flags.unread).length, 10000);
  data.flags.unread.more = true;
  await rejectBoth(data, 'backupTooLarge');
});

function chunk(type, payload = Buffer.alloc(0)) {
  const bytes = Buffer.alloc(payload.length + 12);
  bytes.writeUInt32BE(payload.length);
  bytes.write(type, 4);
  payload.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}
const grayscale = deflateSync(Buffer.alloc(129 * 128));
const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const url = bytes => prefix + bytes.toString('base64');
function png({ width = 128, height = 128, extra = [], pixels = grayscale } = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  return Buffer.concat([signature, chunk('IHDR', header), ...extra, chunk('IDAT', pixels), chunk('IEND')]);
}
const labeled = label => url(png({ extra: [chunk('tEXt', Buffer.from('Label\0' + label))] }));

test('rejects non-PNGs, alternate base64, corrupt chunks, animation, bad dimensions and trailing data before decode', async t => {
  const calls = decoder(t), corrupt = png();
  corrupt[45] ^= 1;
  const invalid = [
    'https://example.invalid/avatar.png', 'data:image/svg+xml;base64,AAAA', url(Buffer.from('<svg/>')),
    avatar.slice(0, -1), avatar.slice(0, -3) + 'h==', gallery + '\n', prefix + 'AAAA',
    url(corrupt), url(png().subarray(0, -12)), url(Buffer.concat([png(), Buffer.of(0)])),
    url(png({ pixels: Buffer.alloc(0) })), url(png({ extra: [chunk('acTL', Buffer.alloc(8))] })),
    url(png({ width: 0 })), url(png({ height: 0 })), url(png({ width: 129 })), url(png({ height: 0xffffffff })),
  ];
  for (const bad of invalid) {
    const data = copy();
    data.settings.appearances = { valid: image(gallery), bad: image(bad) };
    assert.throws(() => validateBackupSettings(data.settings, icons));
    await rejectBoth(data);
    delete data.settings.appearances.bad;
    data.profile.image = bad;
    assert.throws(() => validateBackupProfile(data.profile));
    await rejectBoth(data);
  }
  assert.deepEqual(calls, []);
});

test('accepts 128 x 128 and the largest canonical data URL under 180,000 characters, not the next base64 quartet', async t => {
  const calls = decoder(t), data = copy();
  const bytes = Math.floor((MAX_IMAGE_LENGTH - prefix.length) / 4) * 3;
  const label = 'a'.repeat(bytes - Buffer.from(labeled('').slice(prefix.length), 'base64').length);
  const valid = labeled(label), oversized = labeled(label + 'b');
  assert.equal(valid.length, 179998);
  assert.equal(oversized.length, 180002);
  data.profile.image = valid;
  assert.equal((await read(data)).profile.image, valid);
  data.profile.image = oversized;
  await rejectBoth(data, 'backupTooLarge');
  data.profile.image = null;
  data.settings.appearances = { workspace: image(oversized) };
  await rejectBoth(data, 'backupTooLarge');
  assert.deepEqual(calls, [valid]);
});

test('decode failures and inconsistent dimensions reject both directions and identify the damaged section for preview', async t => {
  decoder(t, img => {
    if (img.src === gallery) throw new Error('private decoder error');
    img.naturalHeight = 0;
  });
  const data = copy();
  data.settings.appearances = { workspace: image(gallery) };
  await assert.rejects(validateBackupImages(data.settings, null), { ...error('backupInvalid'), section: 'settings' });
  await rejectBoth(data);
  data.settings.appearances = {};
  data.profile.image = avatar;
  await assert.rejects(validateBackupImages(null, data.profile), { ...error('backupInvalid'), section: 'profile' });
  await rejectBoth(data);
});

test('validates unique PNGs sequentially and checks the combined pixel budget before invoking a decoder', async t => {
  let active = 0, peak = 0;
  const calls = decoder(t, async () => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
  });
  const data = copy(), count = Math.floor(MAX_UPLOAD_PIXELS / (128 * 128));
  for (let i = 0; i < count; i++) data.settings.appearances['w' + i] = image(labeled(i));
  data.profile.image = data.settings.appearances.w0.data;
  await read(data);
  assert.equal(calls.length, count);
  assert.equal(peak, 1);
  data.profile.image = labeled(count);
  await rejectBoth(data, 'backupTooLarge');
  assert.equal(calls.length, count);
});
