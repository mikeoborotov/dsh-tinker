import React, { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FlagIcon } from '../session-actions.jsx';
import { UNREAD_COMMAND_ID } from '../unread-shortcuts.js';
import { Glyph, Tool } from './common.jsx';
import { menuGlyphs, menuTarget } from './menu-logic.js';

export { registerFolderMenus } from './menu-logic.js';

export const MENU_CSS = `
.wsp-nav-menu-anchor { display: contents; }
/* The host button owns focus, availability and menu gestures. Replace only its known artwork. */
.wsp-nav-more { display:inline-flex;flex:none;position:relative;align-items:center;justify-content:center;color:var(--nav-quiet) }
.wsp-nav-more:hover { color:var(--nav-text) }
.wsp-nav-more > .wsp-nav-glyph { display:none;position:absolute;pointer-events:none }
.wsp-nav-more [data-context-menu-trigger] > svg { visibility:hidden }
.wsp-nav-more:has([data-context-menu-trigger] > svg) > .wsp-nav-glyph { display:inline-flex }
.wsp-nav-tools .wsp-nav-tool[aria-pressed=true] { color: var(--dsw-alias-state-business-primary); }
`;

export function registerFolderIcons(ctx) {
  ctx.slots.inject('contextMenu.icon', function* () {
    for (const [action, name] of Object.entries(menuGlyphs)) {
      yield ctx.slots.register({ name: 'contextMenu.icon', key: `wsp-nav.${action}` },
        () => <Glyph name={name} size={16} />);
    }
  });
}

function shortcutProps(shortcuts, commandId) {
  const shortcut = commandId && shortcuts?.find(row => row.id === commandId);
  return { shortcut: shortcut?.keys, 'aria-keyshortcuts': shortcut?.aria };
}

function NewSession({ env, row }) {
  if (!env.props.useWorkspaceAccess(row.workspaceId, 'session/create')) return null;
  return <Tool label={env.hostT('actions.newSession')} {...shortcutProps(env.shortcuts, 'session.new')} onClick={event => {
    event.stopPropagation();
    env.newSession(row.workspaceId, row.kind === 'folder' ? row.id : null);
  }}><Glyph name="plus-circle" size={18} /></Tool>;
}

function Flag({ env: { t, reminders, prefs, shortcuts }, id }) {
  if (!prefs.getSnapshot().features.unread) return null;
  const flagged = reminders.isUnread(id);
  return <Tool label={t(flagged ? 'removeFlag' : 'markUnread')} aria-pressed={flagged} {...shortcutProps(shortcuts, UNREAD_COMMAND_ID)} onClick={event => {
    event.stopPropagation();
    if (prefs.getSnapshot().features.unread) void reminders.toggle(id).catch(reason => reminders.reportError(reason));
  }}><FlagIcon filled={flagged} /></Tool>;
}

// Only resolve while the strip is visible. The host owns permissions, labels,
// disabled state and callbacks. Selecting consumes one occurrence, even if the
// pointer stays on the same row for the next command.
function SessionTools({ env, target }) {
  const menus = env.ctx.contextMenus;
  const [view, setView] = useState(null);
  const [generation, refresh] = useState(0);
  useLayoutEffect(() => {
    const resolution = menus.resolve(target);
    const update = () => setView({ resolution, actions: resolution.source.getSnapshot() });
    const detach = resolution.source.subscribe(update);
    update();
    return () => { detach(); resolution.dispose(); };
  }, [menus, target, generation]);

  function button(id, glyph, alternate, alternateIcon) {
    const action = view?.actions.find(item => item.id === id);
    if (!action) return null;
    return <Tool label={action.label} disabled={action.disabled} {...shortcutProps(env.shortcuts, action.commandId)} onClick={event => {
      event.stopPropagation();
      view.resolution.select(action.id);
      refresh(value => value + 1);
    }}><Glyph name={alternate && action.icon?.key === alternateIcon ? alternate : glyph} size={18} /></Tool>;
  }
  return <>
    {button('session.archive/archive', 'box-arrow-down', 'box-arrow-up', 'workspace.unarchive')}
    <Flag env={env} id={target.value.sessionId} />
    {button('session.read-state/mark', 'envelope', 'envelope-open', 'workspace.markRead')}
    {button('session.rename/rename', 'pencil-simple')}
  </>;
}

export function useRowMenu(env, row) {
  const { props, hostT, t } = env;
  const { getTriggerProps } = props.useContextMenu();
  const opener = useId();
  const source = env.ctx.contextMenus.opener;
  const open = useSyncExternalStore(useCallback(listener => source.subscribe(listener), [source]),
    () => source.getSnapshot() === opener);
  const anchor = useRef(null);
  const target = useMemo(() => menuTarget(row, anchor),
    [row.kind, row.id, row.name, row.workspaceId, row.path, row.ungrouped, row.blank]);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const triggerProps = { ...getTriggerProps(target, undefined, opener) };
  if (target?.kind === 'session') {
    triggerProps.onMouseEnter = () => setHover(true);
    triggerProps.onMouseLeave = () => setHover(false);
    triggerProps.onFocus = () => setFocus(true);
    triggerProps.onBlur = event => {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocus(false);
    };
  }
  const name = row.name;
  const create = row.kind !== 'session' && row.workspaceId && !row.ungrouped && (row.kind !== 'folder' || env.ready !== false);
  const tools = !target && !create ? null : <span className="wsp-nav-menu-anchor" ref={anchor}>
    {create && <NewSession env={env} row={row} />}
    {target?.kind === 'session' && (hover || focus || open) && <SessionTools env={env} target={target} />}
    {target && <span className="wsp-nav-more">
      {props.renderFactorySlot('contextMenu.button', {
        target, opener, size: 'row', label: row.kind === 'folder' ? t('navFolderActions', { name })
          : hostT(row.kind === 'workspace' ? 'actions.workspace.aria' : 'actions.session.aria', { name }),
      })}
      <Glyph name="dots-three" />
    </span>}
  </span>;
  return { triggerProps, tools, open };
}
