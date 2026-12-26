import { DEFAULT_FEATURES, STORAGE_KEY, storageError } from './store.js';
import { parseProfile, PROFILE_STORAGE_KEY } from './profile-store.js';
import { MAX_FLAGS_BYTES, UNREAD_STORAGE_KEY } from './unread.js';
import { parseUniqueJSON, validateBackupFlags, validateBackupProfile, validateBackupSettings } from './backup-format.js';

const keys = { settings: STORAGE_KEY, profile: PROFILE_STORAGE_KEY, flags: UNREAD_STORAGE_KEY };
const stale = () => storageError('backupStale', 'Settings changed since the preview');
const writeFailed = () => storageError('backupWriteFailed', 'Could not write or verify the backup');

function readSection(parse) {
  try { return parse(); } catch { return null; }
}

function readSettings(raw, iconIds) {
  const value = raw === null ? { version: 2, appearances: {} } : parseUniqueJSON(raw);
  // Older v2 records may predate some switches. Never replace a malformed value with a default.
  const features = value.features;
  if (features === undefined || (features && typeof features === 'object' && !Array.isArray(features)))
    value.features = { ...DEFAULT_FEATURES, ...features };
  return validateBackupSettings(value, iconIds);
}

function readFlags(raw) {
  if (raw === null) return { version: 1, unread: Object.create(null) };
  if (new TextEncoder().encode(raw).length > MAX_FLAGS_BYTES) return null;
  return validateBackupFlags(parseUniqueJSON(raw));
}

function rollback(storage, attempted) {
  for (const { key, before, after } of attempted.reverse()) {
    try {
      // Do not undo a change another writer made after our write.
      if (storage.getItem(key) !== after) continue;
      if (before === null) storage.removeItem(key);
      else storage.setItem(key, before);
    } catch { /* Continue undoing the other writes and verify the actual result below. */ }
  }
  try { return attempted.every(({ key, before }) => storage.getItem(key) === before); }
  catch { return false; }
}

// localStorage has no multi-key transaction. Keep the write window synchronous and
// recheck even under the shared lock: older plugin versions may still write without it.
function replace(storage, entries) {
  const attempted = [];
  try {
    for (const { key, before } of entries) if (storage.getItem(key) !== before) throw stale();
    // Free space before growing other records. Roll back in the opposite order.
    const shrinks = entry => entry.after.length < (entry.before?.length ?? 0);
    for (const entry of entries.sort((a, b) => shrinks(b) - shrinks(a))) {
      const { key, before, after } = entry;
      if (before === after) continue;
      if (storage.getItem(key) !== before) throw stale();
      attempted.push(entry);
      storage.setItem(key, after);
      if (storage.getItem(key) !== after) throw writeFailed();
    }
    for (const { key, after } of entries) if (storage.getItem(key) !== after) throw stale();
  } catch (reason) {
    if (!rollback(storage, attempted)) throw storageError('backupRollbackFailed', 'Could not verify the original settings');
    if (reason?.name === 'QuotaExceededError') throw storageError('storageFull', 'Storage quota exceeded');
    if (reason?.translationKey === 'backupStale') throw stale();
    throw writeFailed();
  }
}

export function createBackupStorage({ storage, prefs, profilePrefs, reminders, iconIds, locks = globalThis.navigator?.locks }) {
  // Original bytes, including unreadable records, must never leak into a downloaded file.
  const originals = new WeakMap();
  function capture() {
    const raw = {};
    for (const [name, key] of Object.entries(keys)) raw[name] = storage.getItem(key);
    for (const [name, key] of Object.entries(keys)) if (storage.getItem(key) !== raw[name]) throw stale();
    const snapshot = {
      settings: readSection(() => readSettings(raw.settings, iconIds)),
      profile: readSection(() => validateBackupProfile(raw.profile === null ? parseProfile(null) : parseUniqueJSON(raw.profile, parseProfile))),
      flags: readSection(() => readFlags(raw.flags)),
    };
    originals.set(snapshot, raw);
    return snapshot;
  }

  async function restore(snapshot, data, isActive = () => true) {
    const raw = originals.get(snapshot);
    if (!raw) throw stale();
    // The file was already checked, including image decoding. Take private copies
    // before waiting for the lock so the bytes written and snapshots published agree.
    let next;
    try {
      next = {
        settings: validateBackupSettings(data.settings, iconIds),
        profile: validateBackupProfile(data.profile),
        flags: validateBackupFlags(data.flags),
      };
    } catch { throw writeFailed(); }
    const entries = Object.entries(keys).map(([name, key]) => ({ key, before: raw[name], after: JSON.stringify(next[name]) }));
    let acquired = false;
    try {
      await locks.request(UNREAD_STORAGE_KEY, async () => {
        acquired = true;
        if (!isActive()) throw stale();
        replace(storage, entries);
        const pending = [];
        prefs.publishRestored(next.settings, pending);
        profilePrefs.publishRestored(next.profile, pending);
        reminders.publishRestored(next.flags, pending);
        for (const notify of pending) {
          try { notify(); } catch { /* One observer cannot undo a verified restore or block others. */ }
        }
      });
    } catch (reason) {
      if (!acquired) throw storageError('backupLocks', 'Could not acquire the settings lock');
      throw reason;
    }
  }
  return { capture, restore };
}
