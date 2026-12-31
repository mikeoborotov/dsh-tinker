import React, { useLayoutEffect, useRef, useState } from 'react';
import { MenuItemButton, Tooltip, Toast } from '@deepseek-ai/dsh-client-ui-primitives';
import { useStore } from './use-store.js';
import { attachSidebarBranding } from './sidebar-branding.js';
import { registerUnreadShortcuts, UNREAD_COMMAND_ID } from './unread-shortcuts.js';
import { createStore, storageErrorKey } from './store.js';
import { flagFailure } from './unread.js';

export const SESSION_ACTION_CSS = `
.wsp-session-action-root{display:contents}
.wsp-session-action{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;margin:-4px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font:inherit}
.wsp-session-action:hover{color:var(--dsw-alias-label-primary)}
.wsp-session-action:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:-2px;border-radius:3px}
.wsp-session-action:disabled{opacity:.5;cursor:default}
.wsp-manual-unread,.wsp-session-action[aria-pressed=true]{color:var(--dsw-alias-state-business-primary)}
.wsp-manual-unread{display:inline-flex;align-items:center;justify-content:center;line-height:1}
.wsp-unread-error{display:block;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;max-width:260px}
`;

export function FlagIcon({ size = 16, filled = false }) {
  return <svg width={size} height={size} viewBox="0 0 16 16" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 14.5V2.4M3 3Q5.5 1 8.5 2.5T14 2V9Q11.4 10.65 8.5 9.2T3 10Z" />
  </svg>;
}

export function registerSidebarFeatures(ctx, { prefs, reminders, namespace }) {
  const unreadShortcut = registerUnreadShortcuts(ctx, { prefs, reminders, t: key => ctx.locale.bind(namespace)(key) });
  const structured = createStore(false), trailing = createStore(false);
  function toggle(sessionId) {
    if (prefs.getSnapshot().features.unread) void reminders.toggle(sessionId).catch(reason => reminders.reportError(reason));
  }
  ctx.inject?.(['contextMenus'], scope => {
    if (typeof scope.contextMenus?.register !== 'function') return;
    const t = ctx.locale.bind(namespace);
    scope.effect(() => {
      const remove = scope.contextMenus.register({
        id: 'workspace-plus.flag', target: 'session', order: 275,
        observe: () => [prefs, reminders, ctx.locale],
        resolve: ({ sessionId }) => prefs.getSnapshot().features.unread ? [{
          id: 'toggle', label: t(reminders.isUnread(sessionId) ? 'removeFlag' : 'markUnread'),
          icon: { key: 'workspace-plus.flag' }, commandId: UNREAD_COMMAND_ID,
          run: () => toggle(sessionId),
        }] : [],
      });
      structured.set(true);
      return () => { remove(); structured.set(false); };
    });
  });
  ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
    name: 'contextMenu.icon', key: 'workspace-plus.flag',
  }, FlagIcon));
  function MenuItem({ sessionId, useMenuOpenState, t }) {
    const settings = useStore(prefs), state = useStore(reminders), shortcut = useStore(unreadShortcut);
    const [, setOpen] = useMenuOpenState();
    if (useStore(structured) || !settings.features.unread) return null;
    return <div data-wsp-owned="">
      <MenuItemButton icon={<FlagIcon />} shortcut={shortcut} onSelect={() => {
        // Native Menu returns keyboard focus only for a synchronous selection close.
        // The flag appears only after the durable locked write; failure
        // uses a native Toast, not a success indicator or an unmounted menu message.
        setOpen(false);
        toggle(sessionId);
      }}>{t(Object.hasOwn(state.unread, sessionId) ? 'removeFlag' : 'markUnread')}</MenuItemButton>
      {state.error && <span role="alert" className="wsp-unread-error">{flagFailure(t, state)}</span>}
    </div>;
  }
  function RowAction({ sessionId, t }) {
    const settings = useStore(prefs), state = useStore(reminders), [error, setError] = useState('');
    if (!settings.features.unread) return null;
    const flagged = Object.hasOwn(state.unread, sessionId), label = t(flagged ? 'removeFlag' : 'markUnread');
    // Keep the ownership wrapper out of row layout; Tooltip still anchors to the button.
    return <span data-wsp-owned="" className="wsp-session-action-root">
      <Tooltip label={label} side="bottom" align="end" delayMs={500}>
        <button type="button" className="wsp-session-action" aria-label={label} aria-pressed={flagged} onClick={async event => {
          event.stopPropagation();
          try { await reminders.toggle(sessionId); setError(''); }
          catch (reason) { setError(storageErrorKey(reason, 'unreadFailed')); reminders.reportError(reason); }
        }}><FlagIcon size={14} filled={flagged} /></button>
      </Tooltip>
      {(error || state.error) && <span role="alert" className="wsp-unread-error">{flagFailure(t, state, error)}</span>}
    </span>;
  }
  function Marker({ sessionId, t }) {
    const settings = useStore(prefs), state = useStore(reminders);
    if (!settings.features.unread || !Object.hasOwn(state.unread, sessionId)) return null;
    return <span className="wsp-manual-unread" data-wsp-owned="" role="img" aria-label={t('unreadLabel')} title={t('unreadLabel')}><FlagIcon size={14} filled /></span>;
  }
  function Leading(props) {
    return useStore(trailing) ? null : <Marker {...props} />;
  }
  function FailureNotice({ t }) {
    const state = useStore(reminders), [dismissed, setDismissed] = useState(0);
    if (!state.lastError || state.errorSequence === dismissed) return null;
    return <span data-wsp-owned=""><Toast key={state.errorSequence} text={flagFailure(t, state)} icon={<FlagIcon />} holdMs={8000} onDone={() => setDismissed(state.errorSequence)} /></span>;
  }
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay', id: 'workspace-plus-unread-error', order: 95, locale: namespace,
  }, FailureNotice));
  function BrandName() {
    const marker = useRef(null);
    useLayoutEffect(() => marker.current ? attachSidebarBranding(marker.current) : undefined, []);
    // A failed shape guard leaves a readable fallback name and the original
    // mark intact instead of hiding unrelated navigation or model logos.
    return <span ref={marker} data-wsp-owned="">DeepSeek Harness</span>;
  }
  ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
    name: 'sidebar.workspaces.session.menu.item', id: 'workspace-plus-unread', order: 250, locale: namespace,
  }, MenuItem));
  ctx.slots.inject('sidebar.workspaces.session.row.action', () => ctx.slots.register({
    name: 'sidebar.workspaces.session.row.action', id: 'workspace-plus-unread', order: 50, locale: namespace,
  }, RowAction));
  ctx.slots.inject('sidebar.session.row.trailing', () => {
    const remove = ctx.slots.register({ name: 'sidebar.session.row.trailing', id: 'workspace-plus-unread', order: 0, locale: namespace }, Marker);
    trailing.set(true);
    return () => { remove(); trailing.set(false); };
  });
  ctx.slots.inject('sidebar.session.row.leading', () => ctx.slots.register({
    name: 'sidebar.session.row.leading', id: 'workspace-plus-unread', order: 0, locale: namespace,
  }, Leading));
  ctx.slots.inject('sidebar.brand.name', () => {
    let remove;
    function sync() {
      if (prefs.getSnapshot().features.branding && !remove) remove = ctx.slots.register({
        name: 'sidebar.brand.name', id: 'workspace-plus-brand-name', priority: -100,
      }, BrandName);
      else if (!prefs.getSnapshot().features.branding && remove) { remove(); remove = undefined; }
    }
    const unsubscribe = prefs.subscribe(sync);
    sync();
    return () => { unsubscribe(); remove?.(); };
  });
  return RowAction;
}
