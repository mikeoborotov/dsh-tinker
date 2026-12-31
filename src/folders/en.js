import { storeEn } from './store-en.js';
import { toolbarEn } from './toolbar-en.js';
import { DIALOG_EN } from './dialogs-en.js';
import { MENU_EN } from './menus-en.js';

export const en = {
  ...storeEn, ...toolbarEn, ...DIALOG_EN, ...MENU_EN,
  navNavigation: 'Sidebar navigation',
  navFeature: 'Folders for workspaces and chats',
  navFeatureDescription: 'Replace the workspace list with Folders. The layout and this switch stay on this device and are not included in backups',
  navUnavailable: 'This version of Harness does not provide the controls Folders needs. The standard list is still available.',
  navConflict: 'Another plugin changes the workspace list. Folders is inactive.',
  navFailed: 'Harness restored the standard list. Turn Folders off and on to try again.',
  navWorkspaceRole: 'Workspace',
  navWorkspaceFolder: 'Workspace folder',
  navSessionFolder: 'Session folder',
  navTotal: 'Total sessions',
  navWaiting: 'Waiting for you',
  navEmptyFolder: 'Empty folder',
  navNoWorkspaces: 'No workspaces',
  navNoSessions: 'No sessions yet',
  navMoveTop: 'Move to top level',
  navTopIn: 'Top level in {name}',
  navNewFailed: 'Could not open a new session.',
  navReorderFailed: 'Could not reorder workspaces.',
  navBackupHint: 'Save Tinker settings, workspace icons, profile appearance and chat flags in one JSON file. Folders are not included.',
};
