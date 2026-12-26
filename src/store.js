// Keep the v1 key so existing installations are migrated in place exactly once.
export const STORAGE_KEY = 'dsh-workspace-plus:v1';
export const LEGACY_BACKUP_KEY = STORAGE_KEY + ':legacy-backup';
export const DEFAULT_FEATURES = Object.freeze({ workspaces: true, composer: true, sessions: true, unread: true, branding: true });
export const MAX_SETTINGS_BYTES = 2 * 1024 * 1024;
export const MAX_IMAGE_LENGTH = 180000;

// Store diagnostics stay independent of the current UI language.
export function storageError(key, message) {
  return Object.assign(new Error(message), { translationKey: key });
}
export function storageErrorKey(reason, fallback = 'settingsWrite') {
  if (reason?.name === 'QuotaExceededError') return 'storageFull';
  return reason?.translationKey ?? fallback;
}

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getSnapshot: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    set(next, pending) {
      next = typeof next === 'function' ? next(state) : next;
      if (next === state) return;
      state = next;
      // A restore updates all three snapshots before the first observer runs.
      if (pending) pending.push(...listeners);
      else for (const fn of listeners) fn();
    },
  };
}

export function validateAppearance(value, iconIds) {
  if (!value || typeof value !== 'object') throw new Error('Invalid appearance');
  if (value.kind === 'icon' && iconIds.includes(value.icon) && /^#[0-9a-f]{6}$/i.test(value.color))
    return { kind: 'icon', icon: value.icon, color: value.color };
  if (value.kind === 'emoji' && typeof value.emoji === 'string' && value.emoji.length <= 32) {
    const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value.emoji.trim())];
    if (parts.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(parts[0].segment))
      return { kind: 'emoji', emoji: parts[0].segment };
  }
  if (value.kind === 'image' && typeof value.data === 'string' && value.data.length <= MAX_IMAGE_LENGTH
    && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.data))
    return { kind: 'image', data: value.data };
  throw new Error('Invalid icon, emoji, color or image');
}

const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
function validateId(id) {
  if (!id.trim() || id.length > 200 || ['__proto__', 'prototype', 'constructor'].includes(id)) throw new Error('Invalid workspace ID');
}
function featuresOf(input) {
  const features = { ...DEFAULT_FEATURES };
  for (const key of Object.keys(features)) if (typeof input?.[key] === 'boolean') features[key] = input[key];
  return Object.freeze(features);
}

export function validateSettings(input, iconIds) {
  if (!input || input.version !== 2) throw storageError('settingsVersion', 'Unsupported settings version');
  if (!isRecord(input.appearances)) throw new Error('Invalid workspace appearances');
  // Never silently discard legacy fields in an incorrectly labelled v2 document.
  if (Object.hasOwn(input, 'profiles') || Object.hasOwn(input, 'bindings')) throw new Error('Legacy fields require version 1 migration');
  const appearances = Object.create(null);
  for (const [id, appearance] of Object.entries(input.appearances)) {
    validateId(id);
    appearances[id] = Object.freeze(validateAppearance(appearance, iconIds));
  }
  return { version: 2, appearances: Object.freeze(appearances), features: featuresOf(input.features) };
}

// This parser is only used at the backwards-read boundary, never as a current operating mechanism.
function migrateLegacy(input, iconIds) {
  if (!isRecord(input.profiles) || Object.keys(input.profiles).length > 100) throw new Error('Invalid legacy appearances');
  const saved = Object.create(null);
  for (const [name, appearance] of Object.entries(input.profiles)) {
    if (!name.trim() || name.length > 80 || ['__proto__', 'prototype', 'constructor'].includes(name)) throw new Error('Invalid legacy appearance name');
    saved[name] = validateAppearance(appearance, iconIds);
  }
  const bindings = input.bindings ?? {};
  if (!isRecord(bindings)) throw new Error('Invalid legacy workspace bindings');
  const appearances = Object.create(null);
  for (const [id, name] of Object.entries(bindings)) {
    validateId(id);
    if (typeof name !== 'string' || !Object.hasOwn(saved, name)) throw new Error('Missing legacy workspace appearance');
    appearances[id] = { ...saved[name] }; // Every workspace gets an independent value, including formerly shared images.
  }
  return validateSettings({ version: 2, appearances, features: input.features }, iconIds);
}

function serialize(settings) {
  const raw = JSON.stringify(settings);
  if (new TextEncoder().encode(raw).length > MAX_SETTINGS_BYTES) throw storageError('settingsSize', 'Settings exceed 2 MB');
  return raw;
}

export function createPreferences(storage, iconIds, scheduleMigration) {
  const empty = () => validateSettings({ version: 2, appearances: {}, features: DEFAULT_FEATURES }, iconIds);
  let legacyPending = false;
  function load(mode = 'read') {
    let recoveryAvailable = false, fallback = empty();
    try {
      const raw = storage.getItem(STORAGE_KEY);
      const backup = storage.getItem(LEGACY_BACKUP_KEY);
      recoveryAvailable = backup !== null;
      if (raw === null) return Object.freeze({ ...empty(), error: null, recoveryAvailable });
      const input = JSON.parse(raw);
      let settings;
      if (mode !== 'read' && input?.version === 1) {
        try {
          settings = migrateLegacy(input, iconIds);
          // Existing feature flags are already durable even if the new appearance records cannot be written.
          fallback = { ...fallback, features: settings.features };
          const migrated = serialize(settings);
          if (mode === 'preview') {
            legacyPending = true;
            return Object.freeze({ ...fallback, error: null, recoveryAvailable });
          }
          if (mode === 'denied') throw storageError('migrationFailed', 'Could not acquire the settings lock');
          // Preserve ALL original bytes, including unused saved appearances, outside the active schema.
          // If either write fails, the original primary key is untouched and nothing is published.
          if (backup !== null && backup !== raw) throw storageError('migrationConflict', 'A different pre-upgrade recovery copy already exists');
          if (backup === null) storage.setItem(LEGACY_BACKUP_KEY, raw);
          recoveryAvailable = true;
          storage.setItem(STORAGE_KEY, migrated);
        } catch (reason) {
          const key = reason.name === 'QuotaExceededError' ? 'migrationFull' : storageErrorKey(reason, 'migrationFailed');
          throw storageError(key, 'Saved appearances could not be migrated: ' + reason.message);
        }
      } else {
        settings = validateSettings(input, iconIds);
        serialize(settings);
      }
      return Object.freeze({ ...settings, error: null, recoveryAvailable });
    } catch (reason) { return Object.freeze({ ...fallback, error: reason.message, errorKey: storageErrorKey(reason, 'settingsRead'), recoveryAvailable }); }
  }
  const state = createStore(load(scheduleMigration ? 'preview' : 'migrate'));
  // Only legacy records need an initial write. Reread under the same lock as
  // restore rather than migrating stale bytes while another window replaces them.
  if (legacyPending) {
    async function migrate() {
      try { await scheduleMigration(() => state.set(load('migrate'))); }
      catch { state.set(load('denied')); }
    }
    void migrate();
  }
  function latest() {
    // Another window may have restored settings before its storage event arrives.
    const current = load();
    if (state.getSnapshot().error || current.error) throw storageError('settingsRead', 'Saved settings are unavailable. Retry or save a recovery copy before resetting.');
    return current;
  }
  function publish(next, pending) {
    state.set(Object.freeze({ ...next, error: null, recoveryAvailable: state.getSnapshot().recoveryAvailable }), pending);
  }
  function commit(next) {
    next = validateSettings(next, iconIds);
    const raw = serialize(next);
    storage.setItem(STORAGE_KEY, raw); // Publish only after a successful durable write.
    publish(next);
  }
  return {
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    appearance(id) { return state.getSnapshot().appearances[id]; },
    save(id, appearance) {
      validateId(id);
      const s = latest();
      commit({ ...s, appearances: { ...s.appearances, [id]: appearance } });
    },
    resetWorkspace(id) {
      validateId(id);
      const s = latest(), appearances = { ...s.appearances };
      delete appearances[id]; commit({ ...s, appearances });
    },
    toggle(key, enabled) {
      if (!Object.hasOwn(DEFAULT_FEATURES, key)) return;
      if (typeof enabled !== 'boolean') throw new Error('Invalid feature value');
      const s = latest(); commit({ ...s, features: { ...s.features, [key]: enabled } });
    },
    // Recovery copies are the original bytes, not the portable backup format.
    backup({ active = false } = {}) {
      if (active) {
        const raw = storage.getItem(STORAGE_KEY);
        if (typeof raw !== 'string') throw storageError('backupFailed', 'No active settings to recover');
        return raw;
      }
      return (state.getSnapshot().error ? storage.getItem(STORAGE_KEY) : storage.getItem(LEGACY_BACKUP_KEY))
        ?? storage.getItem(STORAGE_KEY) ?? '{}';
    },
    refresh() { state.set(load()); },
    publishRestored: publish,
    retry() { state.set(load('migrate')); },
    resetAll() { commit(empty()); },
  };
}
