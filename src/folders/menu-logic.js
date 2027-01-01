const FOLDER = 'wsp-nav-folder';

// The registry passes target.value by reference. Keep local ownership and focus
// out of the JSON target, including when another panel shows the same object.
const owners = new WeakMap();

export function menuTarget(row, anchor) {
  const { kind, id, name: displayTitle, workspaceId, path } = row;
  if (!id || row.ungrouped || row.blank || (kind === 'workspace' && !path)) return;
  const value = kind === 'session' ? { sessionId: id, displayTitle }
    : kind === 'workspace' ? { workspaceId: id, path, displayTitle } : { folderId: id };
  owners.set(value, { anchor, workspaceId });
  return { kind: kind === 'folder' ? FOLDER : kind, value };
}

function available(env, action) {
  return env.ready !== false || (action !== 'move' && action !== 'create');
}

function currentRow(env, target, value) {
  const owner = owners.get(value);
  if (!owner) return;
  const snapshot = env.folders.getSnapshot();
  if (!snapshot.enabled || snapshot.error) return;
  if (target === FOLDER) return snapshot.folders.find(row => row.id === value.folderId && row.workspaceId === owner.workspaceId);
  if (target === 'workspace') return env.spaces.find(row => row.id === value.workspaceId && row.path === value.path);
  if (owner.workspaceId && env.spaces.some(row => row.id === owner.workspaceId)) {
    return env.rows.find(row => row.id === value.sessionId && !row.blank && row.workspaceId === owner.workspaceId);
  }
}

export const menuGlyphs = {
  rename: 'pencil-simple', icon: 'paint-brush', move: 'arrow-bend-up-right', create: 'folder-simple', dissolve: 'folder-simple-minus',
};

const commandGlyphs = {
  'workspace.rename': 'pencil-simple', 'workspace.delete': 'trash',
  'workspace.pin': 'push-pin', 'workspace.unpin': 'push-pin-slash',
  'workspace.archive': 'box-arrow-down', 'workspace.unarchive': 'box-arrow-up',
  'workspace.fork': 'git-fork', 'workspace.copy': 'copy',
  'workspace.markRead': 'envelope-open', 'workspace.markUnread': 'envelope',
  'open-in-app.reveal': 'folder-open', 'open-in-app.application': 'arrow-up-right',
};

// Some keys are also used by file and session-header menus. Only shadow
// stock artwork for the lifetime of a popup opened from one of our rows.
export function watchMenuIcons({ slots, contextMenus: { active } }, render) {
  const name = 'contextMenu.icon';
  const removers = [];
  function clear() {
    for (const remove of removers.splice(0)) remove();
  }
  function sync() {
    clear();
    const target = active.getSnapshot();
    if (!owners.has(target?.value) || target.kind === FOLDER) return;
    const entries = slots.entries(name);
    try {
      for (const [key, glyph] of Object.entries(commandGlyphs)) {
        const matches = entries.filter(entry => entry.options.key === key);
        if (matches.length !== 1 || (matches[0].options.priority ?? 0) !== 0) continue;
        removers.push(slots.register({ name, key, priority: -1 }, render(glyph, key)));
      }
    } catch {
      // Registration can race an unload. Leave the host menu intact.
      clear();
    }
  }
  const unsubscribe = active.subscribe(sync);
  sync();
  return () => { unsubscribe(); clear(); };
}

export function registerFolderMenus(getEnv) {
  const { ctx, folders, prefs } = getEnv();
  const menus = ctx.contextMenus;
  const removers = [];
  function dispose() {
    if (owners.has(menus.active?.getSnapshot()?.value)) menus.close();
    for (const remove of removers.splice(0)) remove();
  }
  function register(target, order, commands) {
    removers.push(menus.register({
      target, order, id: `wsp-nav.${commands[0]}`,
      observe: value => owners.has(value) ? [folders, prefs, ctx.locale] : [],
      resolve(value) {
        const env = getEnv();
        const row = currentRow(env, target, value);
        if (!row) return [];
        const group = target === FOLDER && !row.workspaceId;
        const labels = {
          rename: 'navRename', icon: 'navEditIcon', dissolve: 'navDissolve',
          move: group || target === 'workspace' ? 'navMoveWorkspaceFolder' : 'navMoveSessionFolder',
          create: group ? 'navNewWorkspaceFolder' : 'navNewSessionFolder',
        };
        if (target === 'workspace' && commands[0] === 'icon' && !prefs.getSnapshot().features.workspaces) return [];
        return commands.filter(action => available(env, action)).map(action => ({
          id: action, label: env.t(labels[action]),
          icon: { key: `wsp-nav.${action}` },
          separatorBefore: action === 'move' || action === 'dissolve', danger: action === 'dissolve',
          run() {
            const latest = getEnv();
            const current = currentRow(latest, target, value);
            if (!current || !available(latest, action)) return;
            const anchor = owners.get(value).anchor.current?.closest('[role="treeitem"]');
            if (action === 'icon' && target === 'workspace') {
              if (prefs.getSnapshot().features.workspaces) latest.editWorkspaceIcon(current.id, anchor);
            } else latest.openDialog({ action, row: current, anchor });
          },
        }));
      },
    }));
  }
  try {
    register(FOLDER, 100, ['rename', 'icon', 'move', 'create', 'dissolve']);
    register('workspace', 150, ['icon']);
    register('workspace', 225, ['move', 'create']);
    register('session', 550, ['move']);
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
