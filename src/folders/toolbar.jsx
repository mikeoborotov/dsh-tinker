import React, { useId } from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives';
import { Glyph, Tool } from './common.jsx';
import { sanitizeQuery } from './search.js';

const groups = [
  ['mode', 'navView', 'navView', [
    ['ws', 'navWorkspace', 'cube', true],
    ['tree', 'navWorkspaceTree', 'tree-view', true],
    ['flat', 'navFlat', 'list'],
  ]],
  ['order', 'navSort', 'navOrderBy', [
    ['manual', 'navManual', 'arrows-down-up'],
    ['time', 'navLastUpdated', 'clock'],
  ]],
  ['archive', 'navArchive', 'navFilterSessions', [
    ['hide', 'navHideArchived', 'chat-circle'],
    ['all', 'navAllConversations', 'chats-circle'],
    ['only', 'navArchivedOnly', 'archive'],
  ]],
];

function QuickControls({ env }) {
  const { t, snapshot, folders } = env;
  async function select(group, value) {
    try { await folders.setView({ [group]: value }); }
    catch { env.notify(t('navViewError')); }
  }
  return <div className="wsp-nav-quick" role="group" aria-label={t('navSessionView')}>
    {groups.map(([group, heading, title, choices]) =>
      <div key={group} role="group" aria-label={t(title)}>
        <span>{t(heading)}</span>
        <div className="wsp-nav-keys">
          {choices.map(([value, label, icon, filled]) =>
            <Tool key={value} label={t(label)} aria-pressed={snapshot.view[group] === value}
              onClick={() => select(group, value)}>
              <Glyph name={icon} size={15} filled={filled} />
            </Tool>)}
        </div>
      </div>)}
  </div>;
}

export function Toolbar({ env, onCollapse, onAddWorkspace, searchRef, onEnter }) {
  const { t, query, setQuery, snapshot } = env;
  const id = useId();
  const searchShortcut = env.shortcuts?.find(row => row.id === 'session.search');
  const addShortcut = env.shortcuts?.find(row => row.id === 'workspace.add');
  function clear() {
    setQuery('');
    searchRef.current?.focus();
  }
  function handleKey(event) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key !== 'Escape' && event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') clear();
    else if (query.trim()) onEnter();
  }
  return <div className="wsp-nav-toolbar">
    <QuickControls env={env} />
    <div className="wsp-nav-query">
      <label htmlFor={id}><Glyph name="magnifying-glass" size={14} /></label>
      <Tooltip label={t('navSearchSessions')} shortcutKeys={searchShortcut?.keys}
        side="bottom" portal delayMs={500} focusDelayMs={500}>
        <input ref={searchRef} id={id} maxLength={500} aria-label={t('navSearchSessions')}
          aria-keyshortcuts={searchShortcut?.aria} placeholder={t('navSearchSessions')} value={query}
          onChange={event => setQuery(sanitizeQuery(event.target.value))} onKeyDown={handleKey} />
      </Tooltip>
      {query && <Tool label={t('navClearSearch')} onClick={clear}><Glyph name="x" size={17} /></Tool>}
    </div>
    <div className="wsp-nav-heading">
      <span>{t('navFolders')}</span>
      {snapshot.view.mode !== 'flat' && <Tool label={t('navCollapseAll')} onClick={onCollapse}>
        <Glyph name="arrows-in-simple" size={18} />
      </Tool>}
      <Tool label={t('navNewWorkspaceFolder')}
        onClick={event => env.openDialog({ action: 'create', row: null, anchor: event.currentTarget })}>
        <Glyph name="folder-simple" size={18} />
      </Tool>
      {env.canAddWorkspace !== false && <Tool label={t('navAddWorkspace')}
        shortcut={addShortcut?.keys} aria-keyshortcuts={addShortcut?.aria} onClick={onAddWorkspace}>
        <Glyph name="cube" size={18} />
      </Tool>}
    </div>
  </div>;
}

export const TOOLBAR_CSS = `
.wsp-nav-toolbar{--toolbar-text:var(--dsw-alias-label-primary);--toolbar-muted:var(--dsw-alias-label-secondary);display:flex;flex-direction:column;flex:none;gap:6px;padding:3px 4px 3px 6px;font-size:14px;font-weight:400;color:var(--toolbar-muted)}
.wsp-nav-toolbar button{display:flex;justify-content:center;align-items:center;color:inherit;background:transparent;border:none;border-radius:7px;cursor:pointer;padding:0;width:28px;height:28px;min-width:0}
.wsp-nav-toolbar button:hover{background:color-mix(in srgb,var(--toolbar-text) 7%,transparent);color:var(--toolbar-text)}
.wsp-nav-quick{display:flex;gap:clamp(8px,calc(10% - 18px),16px);padding-right:2px}
.wsp-nav-quick>div{flex:3;min-width:0;display:flex;flex-direction:column;gap:3px;font-size:11.5px;font-weight:500;line-height:15px}
.wsp-nav-quick>div:nth-child(2){flex:2}
.wsp-nav-quick>div>span{padding-left:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.wsp-nav-keys{display:flex;padding:2px;border-radius:9px;background:color-mix(in srgb,var(--toolbar-text) 6%,transparent)}
.wsp-nav-keys button{flex:1;height:25px}
.wsp-nav-keys button[aria-pressed=true]{color:var(--toolbar-text);background:var(--dsw-alias-bg-layer-3);box-shadow:0 1px 3px #0002,inset 0 0 0 1px #8882}
.wsp-nav-query{display:flex;align-items:center;gap:5px;height:30px;box-sizing:border-box;margin:2px 2px 0 0;padding:0 4px 0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--toolbar-text)}
.wsp-nav-query:focus-within{border-color:var(--dsw-alias-state-business-primary)}
.wsp-nav-query label{display:flex;color:var(--toolbar-muted);cursor:text}
.wsp-nav-query input{flex:1;min-width:0;font:inherit;font-size:13px;color:inherit;background:none;border:none;outline:none;padding:0 2px;height:100%}
.wsp-nav-query input::placeholder{color:var(--toolbar-muted)}
.wsp-nav-query button{width:22px;height:22px}
.wsp-nav-heading{display:flex;align-items:center;gap:3px}
.wsp-nav-heading>span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;
