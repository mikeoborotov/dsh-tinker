import { ICON_IDS } from '../icon-catalog.js';
import { createStore, storageError, validateAppearance } from '../store.js';

export const FOLDER_STORAGE_KEY = 'dsh-tinker:folders:v1';
const MAX_DEPTH = 64;
const empty = () => ({
  version: 1, enabled: false, folders: [], bindings: {}, expanded: {},
  view: { mode: 'tree', order: 'manual', archive: 'hide' },
});

function check(ok, key = 'navFolderWrite') {
  if (!ok) throw storageError(key, 'Invalid folder layout');
}
function record(value, fields) {
  check(value && typeof value === 'object' && !Array.isArray(value));
  if (fields) check(Object.keys(value).every(key => fields.includes(key)));
}
function validId(id, limit = 200) {
  return typeof id === 'string' && id.length > 0 && id.length <= limit && id.trim() === id
    && !/[\x00-\x1f\x7f]/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
}
function nameOf(name) {
  check(typeof name === 'string' && name.trim() && name.trim().length <= 72 && !/[\x00-\x1f\x7f]/.test(name), 'navFolderNameInvalid');
  return name.trim();
}

export const rowKey = row => `${row.kind}:${row.id}`;
const scope = row => row.kind === 'workspace' ? null : row.workspaceId;
const lookup = (state, id) => state.folders.find(folder => folder.id === id);

export function parentOf(state, row) {
  if (row.kind === 'folder') return lookup(state, row.id)?.parentId ?? null;
  const id = state.bindings[rowKey(row)];
  // A session which changed workspace must not appear in its previous workspace's folder.
  return id && lookup(state, id)?.workspaceId === scope(row) ? id : null;
}

function validateTree(folders, dissolving) {
  check(Array.isArray(folders));
  const byId = new Map(), names = new Set();
  for (const folder of folders) {
    record(folder, ['kind', 'id', 'workspaceId', 'parentId', 'name', 'appearance']);
    const { id, workspaceId, parentId, name } = folder;
    check(folder.kind === 'folder' && validId(id) && !byId.has(id));
    check(workspaceId === null || validId(workspaceId));
    check(parentId === null || validId(parentId), 'navFolderDestination');
    check(nameOf(name) === name);
    const key = JSON.stringify([workspaceId, parentId, name.toLowerCase()]);
    check(!names.has(key), dissolving ? 'navFolderConflict' : 'navFolderDuplicate');
    names.add(key);
    if (Object.hasOwn(folder, 'appearance')) folder.appearance = validateAppearance(folder.appearance, ICON_IDS);
    byId.set(id, folder);
  }
  for (const folder of folders) {
    const path = new Set([folder.id]);
    let parent = folder.parentId;
    while (parent !== null) {
      const target = byId.get(parent);
      check(target && target.workspaceId === folder.workspaceId && !path.has(parent), 'navFolderDestination');
      path.add(parent);
      check(path.size <= MAX_DEPTH, 'navFolderDepth');
      parent = target.parentId;
    }
  }
  return byId;
}

function validate(state, dissolving = false) {
  record(state, Object.keys(empty()));
  check(state.version === 1, 'navFolderVersion');
  check(typeof state.enabled === 'boolean');
  record(state.view, ['mode', 'order', 'archive']);
  check(['tree', 'ws', 'flat'].includes(state.view.mode) && ['manual', 'time'].includes(state.view.order)
    && ['hide', 'all', 'only'].includes(state.view.archive));
  const byId = validateTree(state.folders, dissolving);
  record(state.bindings);
  for (const [key, id] of Object.entries(state.bindings)) {
    const folder = byId.get(id);
    check(folder, 'navFolderDestination');
    const prefix = folder.workspaceId === null ? 'workspace:' : 'session:';
    check(key.startsWith(prefix) && validId(key.slice(prefix.length)), 'navFolderDestination');
  }
  record(state.expanded);
  for (const [key, value] of Object.entries(state.expanded)) {
    const index = key.indexOf(':');
    check(index > 0 && typeof value === 'boolean' && ['folder', 'workspace', 'session'].includes(key.slice(0, index)));
    check(key === 'workspace:' || validId(key.slice(index + 1)));
    if (key.startsWith('folder:')) check(byId.has(key.slice(index + 1)), 'navFolderChanged');
  }
  return state;
}

function snapshot(state, error = null) {
  for (const folder of state.folders) {
    if (folder.appearance) Object.freeze(folder.appearance);
    Object.freeze(folder);
  }
  for (const value of Object.values(state)) Object.freeze(value);
  return Object.freeze({ ...state, error: error?.message ?? null, errorKey: error?.translationKey });
}

function current(state, id) {
  const folder = lookup(state, id);
  check(folder, 'navFolderChanged');
  return folder;
}

// Compare only the captured source and paths, never the whole view or expansion state.
export function editChanged(state, { row, snapshot }, destination) {
  function changedPath(id) {
    while (id) {
      const previous = lookup(snapshot, id), next = lookup(state, id);
      if (!previous || !next || previous.workspaceId !== next.workspaceId || previous.parentId !== next.parentId
        || previous.name !== next.name) return true;
      id = previous.parentId;
    }
    return false;
  }
  if (changedPath(destination)) return true;
  if (row.kind === 'folder') {
    const next = lookup(state, row.id);
    if (next === row && state === snapshot) return false;
    return !next || next.workspaceId !== row.workspaceId || next.parentId !== row.parentId || next.name !== row.name
      || JSON.stringify(next.appearance) !== JSON.stringify(row.appearance) || changedPath(row.parentId);
  }
  const key = rowKey(row);
  return snapshot.bindings[key] !== state.bindings[key] || changedPath(snapshot.bindings[key]);
}

function guardEdit(state, opened, row, destination) {
  if (!opened) return;
  const source = opened.row;
  const same = typeof row === 'string' ? source.kind === 'folder' && source.id === row
    : rowKey(source) === rowKey(row) && source.workspaceId === row.workspaceId;
  check(same && !editChanged(state, opened, destination), 'navFolderChanged');
}

function add(state, { workspaceId, parentId, name }) {
  const folder = { kind: 'folder', id: globalThis.crypto.randomUUID(), workspaceId, parentId, name: nameOf(name) };
  state.folders.push(folder);
  return folder;
}
function relocate(state, before, row, parentId) {
  check(validId(row.id) && !row.ungrouped, 'navFolderDestination');
  check(parentId === null || current(state, parentId).workspaceId === scope(row), 'navFolderDestination');
  if (row.kind === 'folder') {
    const folder = current(state, row.id);
    check(folder.workspaceId === row.workspaceId && folder.parentId === row.parentId, 'navFolderChanged');
    folder.parentId = parentId;
  } else {
    check((row.kind === 'workspace' && row.workspaceId === row.id) || (row.kind === 'session' && validId(row.workspaceId)), 'navFolderDestination');
    const key = rowKey(row);
    check(before.bindings[key] === state.bindings[key], 'navFolderChanged');
    if (parentId === null) delete state.bindings[key];
    else state.bindings[key] = parentId;
  }
}

export function createFolderStore(storage, { locks = globalThis.navigator?.locks } = {}) {
  const store = createStore(snapshot(empty()));
  function read() {
    try {
      const raw = storage.getItem(FOLDER_STORAGE_KEY);
      if (raw === null) return empty();
      const state = JSON.parse(raw);
      check(state?.version === 1, 'navFolderVersion');
      return validate(state);
    } catch (reason) {
      const key = reason?.translationKey === 'navFolderVersion' ? 'navFolderVersion' : 'navFolderRead';
      const error = storageError(key, 'Could not load folder layout');
      store.set(snapshot(empty(), error));
      throw error;
    }
  }
  function refresh() {
    try { store.set(snapshot(read())); }
    catch { /* read already published the disabled fallback */ }
  }
  refresh();

  async function mutate(edit, dissolving = false) {
    check(locks?.request, 'navFolderLocks');
    const before = store.getSnapshot();
    return locks.request(FOLDER_STORAGE_KEY, () => {
      // Never persist a rendered snapshot. Other tabs may have changed unrelated rows.
      const state = read();
      const result = edit(state, before);
      validate(state, dissolving);
      storage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(state));
      store.set(snapshot(state));
      return result;
    });
  }

  return {
    getSnapshot: store.getSnapshot, subscribe: store.subscribe, refresh,
    setEnabled(enabled) { return mutate(state => { state.enabled = enabled; }); },
    setView(patch) {
      return mutate(state => {
        record(patch);
        state.view = { ...state.view, ...patch };
      });
    },
    setExpanded(patch) {
      return mutate(state => {
        record(patch);
        state.expanded = { ...state.expanded, ...patch };
      });
    },
    createFolder(input) { return mutate(state => add(state, input)); },
    renameFolder(id, name, opened) {
      return mutate((state, before) => {
        guardEdit(state, opened, id);
        const folder = current(state, id);
        check(folder.name === current(before, id).name, 'navFolderChanged');
        folder.name = nameOf(name);
      });
    },
    setAppearance(id, value, opened) {
      return mutate((state, before) => {
        guardEdit(state, opened, id);
        const folder = current(state, id);
        check(JSON.stringify(folder.appearance) === JSON.stringify(current(before, id).appearance), 'navFolderChanged');
        if (value === null) delete folder.appearance;
        else folder.appearance = validateAppearance(value, ICON_IDS);
      });
    },
    move(row, parentId, opened) {
      return mutate((state, before) => {
        guardEdit(state, opened, row, parentId);
        relocate(state, before, row, parentId);
      });
    },
    moveToNew(row, input, opened) {
      return mutate((state, before) => {
        const { name, parentId } = input;
        guardEdit(state, opened, row, parentId);
        const folder = add(state, { workspaceId: scope(row), name, parentId });
        relocate(state, before, row, folder.id);
        return folder;
      });
    },
    dissolveFolder(id, opened) {
      return mutate((state, before) => {
        guardEdit(state, opened, id);
        const folder = current(state, id);
        check(JSON.stringify(folder) === JSON.stringify(current(before, id)), 'navFolderChanged');
        state.folders = state.folders.filter(item => item !== folder);
        for (const child of state.folders) if (child.parentId === id) child.parentId = folder.parentId;
        for (const [key, parent] of Object.entries(state.bindings)) {
          if (parent !== id) continue;
          if (folder.parentId === null) delete state.bindings[key];
          else state.bindings[key] = folder.parentId;
        }
        delete state.expanded[rowKey(folder)];
      }, true);
    },
  };
}
