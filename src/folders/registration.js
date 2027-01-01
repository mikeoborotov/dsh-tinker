import { createStore } from '../store.js';

const SLOT = 'sidebar.workspaces';
const HEADER = `${SLOT}.header.action`;
const ROW_ACTION = `${SLOT}.session.row.action`;
const supports = (api, methods) => methods.every(name => typeof api?.[name] === 'function');

// The shell supplies data hooks but not the browser's commands. Accept the
// shipped browser's action factory only if both its declaration and its face
// match. Share the view handle through the same root slot, never instantiate
// the store ourselves, remove the original entry or claim its children.
function nativeActions(entry) {
  if (entry?.locale !== 'workspace' || (entry.options?.priority ?? 0) !== 0 || !entry.children?.[HEADER]
    || !entry.store || typeof entry.store !== 'object' || typeof entry.store.create !== 'function'
    || !entry.children['sidebar.session.row.trailing'] || typeof entry.inject !== 'function') return null;
  const native = entry.inject();
  if (!supports(native, ['open', 'requestSessionRename', 'notifyArchivedNotOpenable', 'insertWorkspaceBefore',
    'searchSessions', 'requestSearch', 'requestAddWorkspace', 'closeAddWorkspace', 'startSession',
    'createWorkspace', 'setDirectoryBusy'])) return null;
  for (const key of ['workspaceActionRequest', 'workspaceShortcuts', 'shortcuts', 'directoryFlow']) {
    if (!supports(native.hooks?.[key], ['getSnapshot', 'subscribe'])) return null;
  }
  return native;
}

export function watchBrowser({ slots, folders, availability, namespace, component, flagAction }) {
  let original, native, offRequest, remove, stopped = false, fault = false;
  const publish = reason => availability.set(reason);
  function withdraw() {
    const dispose = remove;
    remove = undefined;
    dispose?.();
  }
  function unbind() {
    withdraw();
    offRequest?.();
    original = native = offRequest = undefined;
  }
  function fail() {
    fault = true;
    unbind();
    publish('navFailed');
  }
  function sync() {
    if (stopped) return;
    try {
      const { enabled, error } = folders.getSnapshot();
      if (!enabled) fault = false;
      if (fault) return;
      const entries = slots.entries(SLOT).filter(entry => entry.component !== component);
      const candidate = entries.length === 1 ? entries[0] : null;
      if (original !== candidate) unbind();
      const spec = slots.spec(SLOT);
      // Only the original browser can render its declared action slots. Do not
      // silently drop an extension's command, even when it shadows a known id.
      const conflict = entries.length > 1 || slots.entriesOfSlot(HEADER).length || (candidate &&
        slots.entriesOfSlot(ROW_ACTION).some(entry => !(flagAction && entry.component === flagAction)
          && !(entry.module === candidate.module && entry.registrant === candidate.registrant
            && entry.locale === candidate.locale && ['archive', 'pin'].includes(entry.options.id))));
      if (!candidate || spec?.kind !== 'single' || spec.scope !== 'root' || conflict
        || (!remove && slots.entriesOfSlot(SLOT)[0] !== candidate)) {
        unbind();
        publish(conflict ? 'navConflict' : 'navUnavailable');
        return;
      }
      if (!original) {
        native = nativeActions(candidate);
        if (!native) { publish('navUnavailable'); return; }
        original = candidate;
        offRequest = native.hooks.workspaceActionRequest.subscribe(sync);
      }
      publish('');
      // The native Delete confirmation lives inside WorkspaceBrowser, unlike
      // Edit and Rename. Yield only while its provider has a pending request.
      if (!enabled || error || native.hooks.workspaceActionRequest.getSnapshot() != null) { withdraw(); return; }
      if (!remove) {
        const actions = native;
        remove = slots.register({ name: SLOT, priority: -100, locale: namespace, store: candidate.store,
          inject: () => ({ native: actions }) }, component);
      }
      if (slots.entriesOfSlot(SLOT)[0]?.component !== component) fail();
    } catch { fail(); }
  }
  const offSlot = slots.subscribe(SLOT, sync);
  const offHeader = slots.subscribe(HEADER, sync);
  const offRow = slots.subscribe(ROW_ACTION, sync);
  const offFolders = folders.subscribe(sync);
  const offError = slots.onEntryError((key, entry) => {
    // A previous mount may report an error after OFF/ON or a native dialog.
    // An abdicated current entry is still in the raw registration ledger.
    if (key === SLOT && entry.component === component && !stopped && remove && slots.entries(SLOT).includes(entry)) fail();
  });
  sync();
  return () => {
    stopped = true;
    offSlot(); offHeader(); offRow(); offFolders(); offError(); unbind();
    publish('navUnavailable');
  };
}

export function registerNavigation(ctx, { folders, namespace, makePanel, flagAction }) {
  const availability = createStore('navUnavailable');
  if (typeof ctx.inject !== 'function' || !supports(ctx.slots, ['entries', 'entriesOfSlot', 'spec', 'subscribe', 'onEntryError'])) return availability;
  ctx.inject(['uiWorkspace', 'contextMenus', 'remoteAccess', 'uiSession', 'uiSession:sessionStatus'], function navigation(scope) {
    if (!supports(scope.uiWorkspace, ['openWorkspace']) || !supports(scope.remoteAccess, ['source'])
      || !supports(scope.contextMenus, ['register', 'resolve']) || !supports(scope.contextMenus.opener, ['getSnapshot', 'subscribe'])) return;
    scope.slots.inject(SLOT, () => watchBrowser({ slots: scope.slots, folders, availability, namespace, flagAction, component: makePanel(scope) }));
  });
  return availability;
}
