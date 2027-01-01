import React from 'react';
import { createRoot } from 'react-dom/client';
import { dictionaries } from '../src/locales.js';
import { CSS } from '../src/styles.js';
import { COMMON_CSS } from '../src/folders/common.jsx';
import { DIALOG_CSS, FolderDialogs } from '../src/folders/dialogs.jsx';
import { DIALOG_EN } from '../src/folders/dialogs-en.js';
import { MENU_EN } from '../src/folders/menus-en.js';
import { createFolderStore } from '../src/folders/store.js';

const root = createRoot(document.querySelector('#root'));
const folders = createFolderStore(localStorage);
const labels = { ...dictionaries.en, ...DIALOG_EN, ...MENU_EN };
const workspace = { id: 'w', workspaceId: 'w', kind: 'workspace', name: 'Design' };
const session = { id: 's', workspaceId: 'w', kind: 'session', name: 'Roadmap' };
const env = { folders, t: key => labels[key] ?? key, lang: 'en', rows: [session], spaces: [workspace], reveal() {} };
const targets = { workspace, session };
let request;
function render() {
  root.render(<><style>{CSS + COMMON_CSS + DIALOG_CSS}</style><FolderDialogs env={env} request={request} onClose={() => { request = null; render(); }} /></>);
}
window.fixture = {
  folders,
  async seed() {
    const add = (name, workspaceId, parentId = null) => folders.createFolder({ name, workspaceId, parentId });
    targets.parent = await add('Parent', 'w');
    targets.child = await add('Child', 'w', targets.parent.id);
    await add('Other', 'other');
    targets.projects = await add('Projects', null);
  },
  open(action, key) {
    const row = folders.getSnapshot().folders.find(folder => folder.id === targets[key]?.id) ?? targets[key];
    request = { action, row }; render();
  },
  async concurrent(action) {
    const other = createFolderStore(localStorage);
    if (action === 'expand') await other.setExpanded({ [`folder:${targets.projects.id}`]: true });
    else if (action === 'move') await other.move(session, targets.parent.id);
    else if (action === 'icon') await other.setAppearance(targets.parent.id, { kind: 'emoji', emoji: '🌍' });
    else await other.renameFolder(targets.parent.id, 'Remote');
    folders.refresh();
  },
  removeSession() { env.rows = []; render(); },
  removeChild() { return folders.dissolveFolder(targets.child.id); },
};
