import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StateDot, Toast } from '@deepseek-ai/dsh-client-ui-primitives';
import { useStore } from '../use-store.js';
import { storageErrorKey } from '../store.js';
import { COMMON_CSS, Glyph, Tool } from './common.jsx';
import { projectRows, buildTree } from './model.js';
import { parentOf, rowKey } from './store.js';
import { registerFolderMenus, MENU_CSS } from './menus.jsx';
import { AddWorkspace, FolderDialogs, DIALOG_CSS } from './dialogs.jsx';
import { Toolbar, TOOLBAR_CSS } from './toolbar.jsx';
import { useFolderSearch } from './search.js';
import { ancestors, indexTree } from './drag.js';
import { useDrag } from './use-drag.js';
import { Rows } from './rows.jsx';
import { PANEL_CSS } from './styles.js';

export const NAV_CSS = COMMON_CSS + PANEL_CSS + TOOLBAR_CSS + MENU_CSS + DIALOG_CSS;

function Rail({ env }) {
  const { native, t, shortcuts } = env;
  return <div className="wsp-nav-rail">
    {env.canAddWorkspace && <Tool label={t('navAddWorkspace')} onClick={native.requestAddWorkspace}
      shortcut={shortcuts.find(row => row.id === 'workspace.add')?.keys}><Glyph name="cube" size={18} /></Tool>}
    <Tool label={t('navSearchSessions')} onClick={native.requestSearch}
      shortcut={shortcuts.find(row => row.id === 'session.search')?.keys}><Glyph name="magnifying-glass" size={18} /></Tool>
  </div>;
}

function TopLevel({ env }) {
  const row = env.drag.lift;
  if (!row) return null;
  const text = row.kind === 'workspace' ? env.t('navNoFolder') : row.workspaceId
    ? env.t('navTopIn').replace('{name}', () => env.names.get(row.workspaceId)) : env.t('navMoveTop');
  return <div className="wsp-nav-top" {...env.drag.bind(null, false)}><Glyph name="stack" />
    <span className="wsp-nav-title">{text}</span></div>;
}

function Empty({ env }) {
  const { t, hostT, searching, folders, snapshot } = env;
  if (searching) return <div className="wsp-nav-message">{hostT('search.noMatches')}</div>;
  if (snapshot.view.archive !== 'only') return <div className="wsp-nav-message">
    {t(snapshot.view.mode === 'flat' ? 'navNoSessions' : 'navNoWorkspaces')}</div>;
  return <div className="wsp-nav-message">{hostT('empty.noneArchived')}
    <button type="button" className="wsp-nav-link" onClick={() => folders.setView({ archive: 'hide' }).catch(env.report)}>
      {hostT('empty.viewOthers')}</button></div>;
}

// Actions, overlays and shortcuts stay owned by Harness. The temporary view
// state survives a hand-off to its workspace deletion confirmation only.
export function makeFolderPanel(ctx, services) {
  const hostT = ctx.locale.bind('workspace');
  const memory = { query: '', top: 0, searchRequest: undefined };
  return function FolderPanel(props) {
    return <Browser {...{ ctx, services, props, hostT, memory }} />;
  };
}

function Browser({ ctx, services, props, hostT, memory }) {
  const { prefs, reminders, folders, currentModels } = services;
  const { native, t, wide, collapsed, expandSidebar } = props;
  const lang = t('language');
  const snapshot = useStore(folders), settings = useStore(prefs), flags = useStore(reminders), models = useStore(currentModels);
  const workspaceKeys = useStore(native.hooks.workspaceShortcuts), shortcuts = useStore(native.hooks.shortcuts);
  const canAddWorkspace = useStore(native.hooks.directoryFlow);
  const [adding, setAdding] = useState(false);
  useLayoutEffect(() => {
    // Both the cube and the host shortcut raise the same one-shot request.
    if (workspaceKeys.addRequested) native.closeAddWorkspace();
    if (!canAddWorkspace) setAdding(false);
    else if (workspaceKeys.addRequested) setAdding(true);
  }, [workspaceKeys.addRequested, canAddWorkspace, native]);
  const workspaces = props.useWorkspaces(value => value), sessions = props.useSessions(value => value);
  const workspaceView = props.useStore(value => value);
  if (!['manual', 'updated'].includes(workspaceView?.orderBy) || !workspaceView.sessionOrderByAccount
    || typeof props.actions?.setSessionOrder !== 'function') throw new Error('Unsupported workspace order');
  const statuses = props.useSessionStatus(value => value), panelActive = props.usePanelInfo(info => info.activePanelId !== null);
  const { bindScrollerRef } = props.useSectionScroller();
  const ready = workspaces.phase === 'ready' && workspaces.state !== 'loading' && sessions.phase === 'ready';
  const { spaces, rows, currentId, viewedId } = useMemo(() => {
    const data = projectRows({ workspaces, sessions, statuses, panelActive, hostT });
    for (const row of data.rows) row.flagged = settings.features.unread && Object.hasOwn(flags.unread, row.id);
    return data;
  }, [workspaces, sessions, statuses, panelActive, hostT, lang, flags, settings.features.unread]);
  const names = useMemo(() => new Map(spaces.map(space => [space.id, space.name])), [spaces]);
  const tree = useMemo(() => buildTree({ spaces, rows, snapshot, workspaceView }), [spaces, rows, snapshot, workspaceView]);
  const index = useMemo(() => indexTree(tree), [tree]);
  const [query, setQuery] = useState(memory.query), [request, openDialog] = useState(null);
  const [toast, setToast] = useState(null), [revealTarget, show] = useState(null);
  const notify = text => setToast({ text, key: performance.now() });
  const report = reason => notify(t(storageErrorKey(reason, 'navFolderWrite')));
  const nodes = useRef(new Map()).current, scroller = useRef(null), searchRef = useRef(null);
  const searching = query.trim() !== '';
  const bindScroller = useCallback(node => {
    if (node) node.scrollTop = memory.top;
    scroller.current = node;
    bindScrollerRef(node);
  }, [bindScrollerRef, memory]);
  useLayoutEffect(() => { memory.query = query; }, [query]);
  useLayoutEffect(() => () => {
    if (!native.hooks.workspaceActionRequest.getSnapshot() || !folders.getSnapshot().enabled) {
      memory.query = '';
      memory.top = 0;
      memory.searchRequest = undefined;
    }
  }, [native.hooks.workspaceActionRequest, folders, memory]);
  const focusPending = useRef(false);
  useEffect(() => {
    const id = workspaceKeys.searchRequest;
    const focus = memory.searchRequest != null && id !== memory.searchRequest;
    memory.searchRequest = id;
    if (focus) {
      native.closeAddWorkspace();
      focusPending.current = true;
      if (!wide || collapsed || searchRef.current?.closest('[inert]')) expandSidebar();
    }
    if (focusPending.current && wide && !collapsed && searchRef.current && !searchRef.current.closest('[inert]')) {
      focusPending.current = false;
      searchRef.current.focus({ preventScroll: true });
      searchRef.current.select();
    }
  }, [workspaceKeys.searchRequest, wide, collapsed]);

  const currentPath = useMemo(() => new Set(ancestors(index, `session:${viewedId}`)), [index, viewedId]);
  const isExpanded = key => snapshot.expanded[key] ?? currentPath.has(key);
  const toggle = (key, value) => folders.setExpanded({ [key]: value }).catch(report);
  const collapse = () => {
    const changes = {};
    for (const [key, { row }] of index) if (row.children && isExpanded(key)) changes[key] = false;
    if (Object.keys(changes).length) void folders.setExpanded(changes).catch(report);
  };
  const prior = useRef(viewedId);
  useEffect(() => {
    if (!viewedId) return;
    if (prior.current && viewedId !== prior.current && !searching) {
      const key = `session:${viewedId}`;
      show(target => target?.key === key ? target : { key });
    }
    prior.current = viewedId;
  }, [viewedId, searching]);
  function reveal(row, draftParent) {
    const latest = folders.getSnapshot();
    const patch = {};
    if (row.kind !== 'session' && latest.view.mode === 'flat') patch.mode = 'tree';
    if (latest.view.archive === 'only' && !row.archived) patch.archive = draftParent ? 'hide' : 'all';
    const select = () => { setQuery(''); show({ key: rowKey(row), draftParent }); };
    if (Object.keys(patch).length) void folders.setView(patch).then(select, report);
    else select();
  }
  useLayoutEffect(() => {
    if (!revealTarget || !ready || searching || !wide) return;
    const { key, draftParent } = revealTarget;
    // The draft, its Workspace membership and the main selection are separate
    // notifications. Open its destination now, not a transient Ungrouped row.
    const parent = snapshot.view.mode === 'flat' ? null : draftParent;
    const path = parent ? [parent, ...ancestors(index, parent)] : ancestors(index, key);
    const hidden = path.filter(id => index.has(id) && !isExpanded(id));
    if (hidden.length) {
      const patch = Object.fromEntries(hidden.map(id => [id, true]));
      void folders.setExpanded(patch).catch(reason => { show(null); report(reason); });
      return;
    }
    if (draftParent && (!nodes.has(key) || (parent && index.get(key)?.parent !== parent))) return;
    nodes.get(key)?.scrollIntoView({ block: 'nearest' });
    show(null);
  }, [index, wide, ready, searching, revealTarget, snapshot.view.mode]);

  function openSession(row) {
    if (row.archived) { native.notifyArchivedNotOpenable(); return; }
    if (searching) reveal(row);
    native.open(row.id);
  }
  async function newSession(workspaceId, folderId, picked = false) {
    if (!workspaceId || (!picked && !names.has(workspaceId))) return;
    let draft;
    try {
      await ctx.uiWorkspace.openWorkspace(workspaceId, id => { draft = { id, kind: 'session', workspaceId }; });
    } catch { notify(t('navNewFailed')); return; }
    // The host may reuse its existing empty chat. Bind only the session it
    // selected, never a later mainView or a session inferred from the path.
    if (!draft || !folders.getSnapshot().enabled) return;
    try {
      // Re-adding an existing directory must not move its reusable draft out of a folder.
      const current = parentOf(folders.getSnapshot(), draft);
      const destination = picked ? current : folderId;
      if (current !== destination) await folders.move(draft, destination);
      reveal(draft, destination ? `folder:${destination}` : `workspace:${workspaceId}`);
    } catch (reason) { report(reason); }
  }
  const env = { ...services, ctx, props, native, t, lang, hostT, settings, models, shortcuts, snapshot, ready,
    workspaceView, workspaces, sessions,
    rows, spaces, names, currentId, query, setQuery, searching, index, nodes, openDialog, reveal, openSession,
    isExpanded, toggle, newSession, notify, report, canAddWorkspace };
  const drag = useDrag(env);
  const search = useFolderSearch({ ...env, query: wide && !collapsed ? query : '' });
  const latest = useRef(env);
  useLayoutEffect(() => { latest.current = env; });
  useLayoutEffect(() => registerFolderMenus(() => latest.current), []);
  const roots = searching ? search.results : tree;
  const onEnter = () => { if (search.results[0]) openSession(search.results[0]); };
  return <div data-wsp-owned="" className="wsp-nav" data-wide={wide}>
    <div data-sidebar-workspace-header="" className="wsp-nav-header">
      {wide ? <Toolbar env={env} onCollapse={collapse} onAddWorkspace={native.requestAddWorkspace} {...{ searchRef, onEnter }} />
        : <Rail env={env} />}
      {drag.lift && <TopLevel env={{ ...env, drag }} />}
    </div>
    <div ref={wide ? bindScroller : undefined} className="wsp-nav-scroller" data-sidebar-list-area=""
      onScroll={event => { memory.top = event.currentTarget.scrollTop; }}>
      {wide && <>
        <Rows env={{ ...env, drag }} roots={roots} />
        {(!ready || search.pending) && <div role="status" className="wsp-nav-message"><StateDot state="ongoing" /></div>}
        {search.error && <div role="alert" className="wsp-error">{t('navSearchError')}</div>}
        {search.hasMore && <button className="wsp-nav-link" type="button" onClick={search.loadMore}>{t('navSearchMore')}</button>}
        {!roots.length && ready && !search.pending && !search.error && !search.hasMore && <Empty env={env} />}
      </>}
    </div>
    {canAddWorkspace && adding && <AddWorkspace env={env} onClose={() => setAdding(false)} />}
    {request && <FolderDialogs env={env} request={request} onClose={() => openDialog(null)} />}
    {toast && <Toast key={toast.key} text={toast.text} icon={<Glyph name="warning-circle" />} holdMs={6500} onDone={() => setToast(null)} />}
  </div>;
}
