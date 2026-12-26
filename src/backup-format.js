import { DEFAULT_FEATURES, MAX_IMAGE_LENGTH, MAX_SETTINGS_BYTES, validateSettings } from './store.js';
import { MAX_FLAGS_BYTES, validateFlags } from './unread.js';
import { validateProfile } from './profile-store.js';
import { MAX_UPLOAD_PIXELS, rasterType } from './image-upload.js';

const FORMAT = 'dsh-tinker-backup';
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PNG = 'data:image/png;base64,';
const byteLength = text => new TextEncoder().encode(text).length;

class BackupError extends Error {
  constructor(key = 'backupInvalid') { super(key); this.translationKey = key; }
}
function check(condition, key) { if (!condition) throw new BackupError(key); }

// Storage readers can fill defaults or normalize older records. A portable copy
// must instead contain every field, unchanged, and no private or unknown fields.
function ownField(value, key) {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  check(descriptor?.enumerable && Object.hasOwn(descriptor, 'value'));
  return descriptor.value;
}
function fields(value, expected) {
  check(value && typeof value === 'object' && !Array.isArray(value));
  const proto = Object.getPrototypeOf(value);
  check(proto === Object.prototype || proto === null);
  const keys = Reflect.ownKeys(value);
  if (expected) check(keys.length === expected.length && expected.every(key => Object.hasOwn(value, key)));
  for (const key of keys) {
    ownField(value, key);
    if (!expected) check(typeof key === 'string' && key.trim() && !/[\p{Cc}\p{Cs}]/u.test(key));
  }
  return keys;
}

function settingsOf(value, iconIds) {
  fields(value, ['version', 'features', 'appearances']);
  fields(value.features, Object.keys(DEFAULT_FEATURES));
  check(Object.values(value.features).every(enabled => typeof enabled === 'boolean'));
  for (const id of fields(value.appearances)) {
    const item = value.appearances[id], kind = ownField(item, 'kind');
    if (kind === 'icon') {
      fields(item, ['kind', 'icon', 'color']);
      check(typeof item.icon === 'string' && typeof item.color === 'string');
    } else if (kind === 'emoji') {
      fields(item, ['kind', 'emoji']);
      check(typeof item.emoji === 'string' && item.emoji === item.emoji.trim());
    } else {
      fields(item, ['kind', 'data']);
      check(kind === 'image' && typeof item.data === 'string');
      check(item.data.length <= MAX_IMAGE_LENGTH, 'backupTooLarge');
    }
  }
  const settings = validateSettings(value, iconIds);
  check(byteLength(JSON.stringify(settings)) <= MAX_SETTINGS_BYTES, 'backupTooLarge');
  return settings;
}

function profileOf(value) {
  fields(value, ['version', 'enabled', 'name', 'image']);
  if (typeof value.image === 'string') check(value.image.length <= MAX_IMAGE_LENGTH, 'backupTooLarge');
  const profile = validateProfile(value);
  check(profile.name === value.name && profile.image === value.image);
  check(profile.name === null || !/[\p{Cc}\p{Cs}]/u.test(profile.name));
  return profile;
}

export function validateBackupFlags(value) {
  fields(value, ['version', 'unread']);
  fields(value.unread);
  let flags;
  try { flags = validateFlags(value); }
  catch (reason) { throw new BackupError(reason.translationKey === 'flagsLimit' ? 'backupTooLarge' : 'backupInvalid'); }
  check(byteLength(JSON.stringify(flags)) <= MAX_FLAGS_BYTES, 'backupTooLarge');
  return flags;
}

// Some image decoders tolerate bad checksums, truncation or bytes after IEND.
function pngCrc(bytes, start, end) {
  let crc = -1;
  for (let i = start; i < end; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

function pngSize(data) {
  check(typeof data === 'string' && data.length <= MAX_IMAGE_LENGTH && data.startsWith(PNG));
  const encoded = data.slice(PNG.length), binary = atob(encoded);
  check(btoa(binary) === encoded);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0)), view = new DataView(bytes.buffer);
  check(bytes.length >= 33 && rasterType(bytes) === 'image/png' && view.getUint32(8) === 13);
  const width = view.getUint32(16), height = view.getUint32(20);
  check(width > 0 && height > 0 && width <= 128 && height <= 128);
  let hasPixels = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = view.getUint32(offset), end = offset + 8 + size;
    const type = binary.slice(offset + 4, offset + 8);
    check(end + 4 <= bytes.length && pngCrc(bytes, offset + 4, end) === view.getUint32(end));
    check((offset === 8) === (type === 'IHDR') && /^[a-zA-Z]{4}$/.test(type));
    check(!['acTL', 'fcTL', 'fdAT'].includes(type)); // Saved images are static, not animations.
    if (type === 'IDAT' && size) hasPixels = true;
    if (type === 'IEND') {
      check(hasPixels && size === 0 && end + 4 === bytes.length);
      return { width, height };
    }
    offset = end + 4;
  }
  throw new BackupError();
}

function imagesOf(settings, profile) {
  const images = new Map();
  let pixels = 0;
  function add(data, section) {
    if (images.has(data)) return;
    try {
      const { width, height } = pngSize(data);
      pixels += width * height;
      check(pixels <= MAX_UPLOAD_PIXELS, 'backupTooLarge');
      images.set(data, { width, height, section });
    } catch (reason) {
      throw Object.assign(reason instanceof BackupError ? reason : new BackupError(), { section });
    }
  }
  if (settings) for (const item of Object.values(settings.appearances)) if (item.kind === 'image') add(item.data, 'settings');
  if (profile && profile.image !== null) add(profile.image, 'profile');
  return images;
}

// Synchronous checks for a storage snapshot. The browser decode happens only
// outside the storage transaction, before export or showing a restore preview.
export function validateBackupSettings(value, iconIds) {
  const settings = settingsOf(value, iconIds);
  imagesOf(settings, null);
  return settings;
}
export function validateBackupProfile(value) {
  const profile = profileOf(value);
  imagesOf(null, profile);
  return profile;
}
export async function validateBackupImages(settings, profile) {
  for (const [data, { width, height, section }] of imagesOf(settings, profile)) {
    try {
      const image = new Image();
      image.src = data;
      await image.decode();
      check(image.naturalWidth === width && image.naturalHeight === height);
    } catch { throw Object.assign(new BackupError(), { section }); }
  }
}

function checkMetadata(version, time) {
  check(typeof version === 'string' && version.length < 80);
  const match = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/.exec(version);
  check(match && !match[1]?.split('.').some(id => /^0\d+$/.test(id)));
  check(typeof time === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(time));
  check(new Date(time).toISOString() === (time.length === 20 ? time.slice(0, -1) + '.000Z' : time));
}

async function backupOf(value, iconIds, tinkerVersion, exportedAt) {
  checkMetadata(tinkerVersion, exportedAt);
  const settings = settingsOf(ownField(value, 'settings'), iconIds);
  const profile = profileOf(ownField(value, 'profile'));
  const flags = validateBackupFlags(ownField(value, 'flags'));
  await validateBackupImages(settings, profile);
  return { format: FORMAT, formatVersion: 1, tinkerVersion, exportedAt, settings, profile, flags };
}

// JSON.parse keeps just the last occurrence of a key. Even differently escaped
// duplicates lose a separator when the parsed object is serialized again.
function fieldCount(text) {
  let count = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (quoted && text[i] === '\\') i++;
    else if (text[i] === '"') quoted = !quoted;
    else if (!quoted && text[i] === ':') count++;
  }
  return count;
}

export function parseUniqueJSON(text, parse = JSON.parse) {
  const value = parse(text);
  check(fieldCount(text) === fieldCount(JSON.stringify(value)));
  return value;
}

export async function parseBackup(file, iconIds) {
  try {
    check(Number.isSafeInteger(file.size) && file.size > 0);
    check(file.size <= MAX_FILE_BYTES, 'backupTooLarge');
    const bytes = await file.arrayBuffer();
    check(bytes.byteLength === file.size);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const value = parseUniqueJSON(text);
    if (value && !Object.hasOwn(value, 'format') && [1, 2].includes(value.version)
      && ['profiles', 'appearances', 'unread'].some(field => Object.hasOwn(value, field))) throw new BackupError('backupLegacy');
    check(value?.format === FORMAT && Number.isSafeInteger(value.formatVersion));
    check(value.formatVersion === 1, 'backupVersion');
    fields(value, ['format', 'formatVersion', 'tinkerVersion', 'exportedAt', 'settings', 'profile', 'flags']);
    return await backupOf(value, iconIds, value.tinkerVersion, value.exportedAt);
  } catch (reason) {
    if (reason instanceof BackupError) throw reason;
    throw new BackupError();
  }
}

export async function createBackup(snapshot, iconIds, tinkerVersion, date = new Date()) {
  try {
    const two = n => String(n).padStart(2, '0');
    const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
    const time = `${two(date.getHours())}-${two(date.getMinutes())}-${two(date.getSeconds())}`;
    const data = await backupOf(snapshot, iconIds, tinkerVersion, date.toISOString());
    let text = JSON.stringify(data, null, 2) + '\n';
    // Many short IDs can push the indented file over the import limit.
    if (byteLength(text) > MAX_FILE_BYTES) text = JSON.stringify(data) + '\n';
    check(byteLength(text) <= MAX_FILE_BYTES);
    return { text, name: `tinker-backup-${day}_${time}.json` };
  } catch { throw new BackupError('backupReadFailed'); }
}
