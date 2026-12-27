import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Menu } from '@deepseek-ai/dsh-client-ui-primitives';
import { createDOMAdapter } from '../src/adapters.js';
import { nativeWorkspaceMenuLabels } from '../src/appearance-menu.js';
import { createStore } from '../src/store.js';

// Pinned Menu keyboard/rendering, not an installed host. Shapes: 0.2.0-rc.2 ProjectRowItem,
// 0.2.3-alpha.3 ui-renderer/scoped-slots.tsx and 0.2.3-alpha.4 through 0.3.0-rc.2
// ui-workspace/index.ts and ui-open-in-app/context-menus.tsx. Native actions only log IDs.
const copy = {
  en: {
    workspace: { rename: 'Rename', 'delete.workspace': 'Delete workspace', 'menu.archiveAllSessions': 'Archive all sessions' },
    'open-in-app': { 'menu.reveal': 'Show in folder', 'menu.finder': 'Show in Finder' }, appearance: 'Appearance',
  },
  ru: {
    workspace: { rename: 'Переименовать', 'delete.workspace': 'Удалить рабочую область', 'menu.archiveAllSessions': 'Архивировать все сеансы' },
    'open-in-app': { 'menu.reveal': 'Показать в папке', 'menu.finder': 'Показать в Finder' }, appearance: 'Изменить значок',
  },
};

// DSH 0.4.0-alpha.1 and alpha.2, ui-workspace/src/client/locales.ts. The rename key still exists.
const projectLabels = {
  en: { 'project.edit': 'Edit workspace…' },
  ru: { 'project.edit': 'Изменить рабочее пространство…', 'delete.workspace': 'Удалить рабочее пространство', 'menu.archiveAllSessions': 'Архивировать все сессии' },
};

window.mountArchiveMenu = ({ lang = 'en', reveal = 'menu.reveal', archive = 'enabled', format = 'current', edit = false } = {}) => {
  const minimum = format === 'minimum', metadata = format === 'current';
  const labels = edit ? { ...copy[lang], workspace: { ...copy[lang].workspace, ...projectLabels[lang] } } : copy[lang];
  const locale = { bind: namespace => key => {
    if (minimum && (namespace === 'open-in-app' || key === 'menu.archiveAllSessions' || key === 'project.edit')) throw new Error('Unavailable on old host');
    if ((archive === 'absent' || archive === 'unresolved') && key === 'menu.archiveAllSessions') return key;
    return labels[namespace]?.[key] ?? key;
  } };
  function action(namespace, key, props) {
    const glyph = <svg width="16" height="16" aria-hidden="true"><path d="M2 2h12v12H2z" /></svg>;
    return { id: key, label: labels[namespace][key], ...props,
      icon: minimum ? glyph : <span data-slot="contextMenu.icon" data-plugin={metadata ? '@deepseek-ai/dsh-client-ui-' + namespace : undefined} style={{ display: 'contents' }}>{glyph}</span> };
  }
  const items = [edit ? action('workspace', 'project.edit', { id: 'edit' }) : action('workspace', 'rename')];
  if (reveal) items.push(action('open-in-app', reveal));
  if (archive !== 'absent') items.push(action('workspace', 'menu.archiveAllSessions', { disabled: archive === 'disabled' }));
  if (!minimum) items.push({ type: 'separator', id: 'separator' });
  items.push(action('workspace', 'delete.workspace', { danger: true }));
  const events = [];
  function Row() {
    const [open, setOpen] = useState(false);
    const trigger = minimum ? {} : { 'data-context-menu-trigger': '', 'aria-haspopup': 'menu', 'aria-expanded': open };
    const anchor = <button id="trigger" {...trigger} onClick={() => setOpen(!open)}>Workspace actions</button>;
    return <div role="treeitem" data-row-key="workspace:w2">
      <Menu anchor={anchor} items={items} open={open} autoFocus={!minimum} closeOnPointerLeave={minimum} portal onClose={() => setOpen(false)} onSelect={id => { events.push(id); setOpen(false); }}>
        {!minimum && <div data-slot="contextMenu.content" data-plugin={metadata ? '@deepseek-ai/dsh-client-ui-context-menu' : undefined} style={{ display: 'contents' }} />}
      </Menu>
    </div>;
  }
  createRoot(document.getElementById('root')).render(<Row />);
  const preferences = createStore({ features: { workspaces: true } });
  preferences.appearance = () => undefined;
  const adapter = createDOMAdapter({ document, preferences, sessions: { list: createStore({}) },
    workspaces: { list: createStore({ items: [{ workspaceId: 'w1' }, { workspaceId: 'w2' }] }) },
    workspaceMenuLabels: () => nativeWorkspaceMenuLabels(locale), translate: () => labels.appearance,
    onEdit: (id, anchor) => events.push([id, anchor.id]),
  });
  window.archiveMenu = { events, dispose: adapter.dispose };
};
