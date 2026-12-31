import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, Switch } from '@deepseek-ai/dsh-client-ui-primitives';
import { name as bundleName } from '../package.json';
import { createPreferences, createStore, storageErrorKey, STORAGE_KEY } from './store.js';
import { ICON_IDS } from './icons.js';
import { createDOMAdapter, attachComposerIcon } from './adapters.js';
import { nativeWorkspaceMenuLabels } from './appearance-menu.js';
import { attachModelMenuIcons } from './model-menu.js';
import { createWorkspacePickerAdapter } from './workspace-picker.js';
import { CSS } from './styles.js';
import { dictionaries } from './locales.js';
import { AppearanceDialog } from './appearance-dialog.jsx';
import { useStore } from './use-store.js';
import { createUnreadStore, flagFailure, UNREAD_STORAGE_KEY, UNREAD_CHANGE_EVENT, withSettingsLock } from './unread.js';
import { registerSidebarFeatures, SESSION_ACTION_CSS } from './session-actions.jsx';
import { BRANDING_CSS } from './sidebar-branding.js';
import { createProfilePreferences, PROFILE_STORAGE_KEY } from './profile-store.js';
import { ProfileDialog } from './profile-dialog.jsx';
import { createProfileAdapter, PROFILE_ADAPTER_CSS } from './profile-adapter.js';
import { SettingsSectionIcon } from './settings-icon.jsx';
import { createBackupStorage } from './backup-storage.js';
import { BackupTab } from './backup-tab.jsx';
import { BACKUP_CSS } from './backup-styles.js';
import { GitHubButton } from './github-button.jsx';
import { createFolderStore, FOLDER_STORAGE_KEY } from './folders/store.js';
import { registerNavigation } from './folders/registration.js';
import { registerFolderIcons } from './folders/menus.jsx';
import { makeFolderPanel, NAV_CSS } from './folders/panel.jsx';

export const inject = ['slots', 'locale', 'sessions', 'workspaces', 'modelDirectories', 'remote', 'remote.session'];
const NS = 'workspacePlus';

function SettingsFeature({ label, description, checked, onChange, disabled = false }) {
  return <div className="wsp-settings-feature">
    <div className="wsp-settings-feature-copy"><div className="wsp-settings-feature-label">{label}</div><div className="wsp-settings-feature-description">{description}</div></div>
    <Switch label={label} checked={checked} onChange={onChange} disabled={disabled} />
  </div>;
}

function Settings({ prefs, profilePrefs, reminders, folders, availability, backups, directories, t }) {
  const state = useStore(prefs), profileState = useStore(profilePrefs), unreadState = useStore(reminders), [error, setError] = useState('');
  const layout = useStore(folders), unavailable = useStore(availability);
  const navigationError = layout.errorKey || unavailable;
  const [activeTab, setActiveTab] = useState('features'), tabsId = useId(), tabRefs = useRef([]);
  const tabs = ['features', 'recovery'];
  function onTabKeyDown(event, index) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing || event.nativeEvent?.isComposing) return;
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActiveTab(tabs[next]);
    tabRefs.current[next]?.focus();
  }
  async function safe(fn, fallback) {
    try { await fn(); setError(''); }
    catch (e) { setError(profilePrefs.getSnapshot().error && e.code === profilePrefs.getSnapshot().error ? '' : storageErrorKey(e, fallback)); }
  }
  const feature = (key, label = key) => <SettingsFeature key={key} label={t(label)} description={t(key + 'Description')} checked={state.features[key]} onChange={next => safe(() => withSettingsLock(() => prefs.toggle(key, next)))} />;
  return <section className="wsp-panel">
    <div className="wsp-settings-heading"><h2>Tinker</h2><GitHubButton /></div>
    <div className="wsp-settings-tabs" role="tablist" aria-label={t('settingsTabsLabel')}>
      {tabs.map((tab, index) => <button key={tab} ref={node => { tabRefs.current[index] = node; }} type="button" className="wsp-settings-tab" role="tab"
        id={`${tabsId}-${tab}-tab`} aria-controls={`${tabsId}-${tab}-panel`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1}
        onClick={() => setActiveTab(tab)} onKeyDown={event => onTabKeyDown(event, index)}>{t(tab + 'Tab')}</button>)}
    </div>
    {(state.error || error) && <div role="alert" className="wsp-error">{t(error || state.errorKey)}</div>}
    {(unreadState.error || unreadState.lastError) && <div role="alert" className="wsp-error">{flagFailure(t, unreadState)}</div>}
    <div className="wsp-settings-tabpanel" role="tabpanel" id={`${tabsId}-features-panel`} aria-labelledby={`${tabsId}-features-tab`} hidden={activeTab !== 'features'} tabIndex={0}>
      <section className="wsp-settings-group">
        <h3>{t('settingsAppearance')}</h3><div className="wsp-settings-card">
          {feature('workspaces')}
          <SettingsFeature label={t('profileFeature')} description={t('profileFeatureDescription')} checked={profileState.enabled} disabled={Boolean(profileState.error)} onChange={next => safe(() => withSettingsLock(() => profilePrefs.toggle(next)))} />
          {feature('branding')}
        </div>
        {profileState.error && <div role="alert" className="wsp-error">{t(profileState.error)} <Button size="sm" onClick={() => safe(() => profilePrefs.retry())}>{t('retry')}</Button></div>}
      </section>
      <section className="wsp-settings-group"><h3>{t('settingsModelLogos')}</h3><div className="wsp-settings-card">{feature('composer')}{feature('sessions')}</div></section>
      <section className="wsp-settings-group"><h3>{t('settingsChats')}</h3><div className="wsp-settings-card">{feature('unread', 'unreadRecoveryTitle')}</div></section>
      {(unavailable !== 'navUnavailable' || layout.enabled || layout.error) && <section className="wsp-settings-group">
        <h3>{t('navNavigation')}</h3>
        <div className="wsp-settings-card">
          <SettingsFeature label={t('navFeature')} description={t('navFeatureDescription')} checked={layout.enabled}
            disabled={Boolean(navigationError && !layout.enabled)} onChange={next => safe(() => folders.setEnabled(next), 'navFolderWrite')} />
        </div>
        {navigationError && <div role="alert" className="wsp-error">{t(navigationError)}
          {layout.error && <Button size="sm" onClick={folders.refresh}>{t('retry')}</Button>}
        </div>}
      </section>}
    </div>
    <div className="wsp-settings-tabpanel" role="tabpanel" id={`${tabsId}-recovery-panel`} aria-labelledby={`${tabsId}-recovery-tab`} hidden={activeTab !== 'recovery'} tabIndex={0}>
      {activeTab === 'recovery' && <BackupTab {...{ backups, directories, t, prefs, profilePrefs, reminders, state, unreadState, profileState, tabsId, safe }} onRestored={() => setError('')} />}
    </div>
  </section>;
}

export function apply(ctx) {
  const locale = ctx.locale, prefs = createPreferences(window.localStorage, ICON_IDS, withSettingsLock), ui = createStore({ target: null }), currentModels = createStore({});
  const reminders = createUnreadStore(window.localStorage), profilePrefs = createProfilePreferences(window.localStorage);
  const folders = createFolderStore(window.localStorage);
  const backups = createBackupStorage({ storage: window.localStorage, prefs, profilePrefs, reminders, iconIds: ICON_IDS });
  const directories = { workspaces: ctx.workspaces.list, sessions: ctx.sessions.list, defaultName: () => locale.bind('workspace')('workspace.defaultName') };
  const closeProfile = () => { if (ui.getSnapshot().profileTarget) ui.set({ target: null }); };
  ctx.effect(() => locale.register(NS, dictionaries));
  const t = locale.bind(NS);
  ctx.effect(() => { const style = document.createElement('style'); style.dataset.wspOwned = ''; style.textContent = CSS + BACKUP_CSS + SESSION_ACTION_CSS + BRANDING_CSS + PROFILE_ADAPTER_CSS + NAV_CSS; document.head.append(style); return () => style.remove(); });
  const editWorkspaceIcon = (id, anchor) => ui.set({ target: { id, anchor } });
  let adapter;
  ctx.effect(() => {
    adapter = createDOMAdapter({ document, preferences: prefs, sessions: ctx.sessions, workspaces: ctx.workspaces, currentModels, onEdit: editWorkspaceIcon, translate: t, workspaceMenuLabels: () => nativeWorkspaceMenuLabels(locale) });
    const unsubscribe = ctx.on('connection/reset', () => adapter.reconnect());
    return () => { unsubscribe(); adapter.dispose(); };
  });
  ctx.effect(() => createWorkspacePickerAdapter({ document, preferences: prefs, workspaces: ctx.workspaces, defaultName: () => locale.bind('workspace')('workspace.defaultName') }).dispose);
  ctx.effect(() => {
    const adapter = createProfileAdapter({ document, preferences: profilePrefs, translate: t,
      onEdit: profileTarget => { if (profilePrefs.getSnapshot().enabled) ui.set({ target: null, profileTarget }); },
      onUnavailable: closeProfile });
    const unsubscribe = profilePrefs.subscribe(() => { if (!profilePrefs.getSnapshot().enabled) closeProfile(); });
    const disconnect = ctx.on('connection/reset', () => { closeProfile(); adapter.refresh(); });
    return () => { disconnect(); unsubscribe(); adapter.dispose(); closeProfile(); };
  });
  ctx.effect(() => {
    const onStorage = event => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === STORAGE_KEY || event.key === null) prefs.refresh();
      if (event.key === UNREAD_STORAGE_KEY || event.key === null) reminders.refresh();
      if (event.key === PROFILE_STORAGE_KEY || event.key === null) profilePrefs.refresh();
      if (event.key === FOLDER_STORAGE_KEY || event.key === null) folders.refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(UNREAD_CHANGE_EVENT, reminders.onChange);
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener(UNREAD_CHANGE_EVENT, reminders.onChange); };
  });
  const flagAction = registerSidebarFeatures(ctx, { prefs, reminders, namespace: NS });
  registerFolderIcons(ctx);
  const availability = registerNavigation(ctx, { folders, namespace: NS, flagAction,
    makePanel: scope => makeFolderPanel(scope, { prefs, reminders, folders, currentModels, editWorkspaceIcon,
      ensureProjection: id => adapter.ensureProjection(id) }),
  });
  function SettingsPage({ t, view = 'page' }) {
    return view === 'page' ? <Settings {...{ prefs, profilePrefs, reminders, folders, availability, backups, directories, t }} /> : null;
  }
  function Overlay(props) {
    const { target, profileTarget } = useStore(ui), profileState = useStore(profilePrefs);
    if (profileTarget && profileState.enabled) return <ProfileDialog prefs={profilePrefs} baseline={profileTarget.baseline} anchor={profileTarget.anchor} t={props.t} onClose={closeProfile} />;
    return target ? <AppearanceDialog key={target.id} target={target} prefs={prefs} ui={ui} workspaces={ctx.workspaces} t={props.t} lang={props.lang} /> : null;
  }
  function Composer({ directory, sessionId }) {
    const state = useStore(directory), settings = useStore(prefs), marker = useRef(null);
    useEffect(() => {
      currentModels.set(s => ({ ...s, [sessionId]: state.pending ?? state.current }));
      return () => currentModels.set(s => { const next = { ...s }; delete next[sessionId]; return next; });
    }, [sessionId, state.current, state.pending]);
    useLayoutEffect(() => {
      if (!marker.current || !settings.features.composer) return;
      return attachComposerIcon(marker.current, state.pending ?? state.current);
    }, [state.current, state.pending, settings.features.composer]);
    useLayoutEffect(() => {
      if (!marker.current || !settings.features.composer) return;
      return attachModelMenuIcons(marker.current, directory);
    }, [directory, settings.features.composer]);
    // The slot gives a scoped lifecycle and shared ModelDirectory. Discovery does not register a second picker.
    return <span ref={marker} data-wsp-owned="" style={{ display: 'none' }} />;
  }
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'workspace-plus-dialog', order: 90, locale: NS }, Overlay));
  ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: 'workspace-plus', order: 80, label: 'Tinker', locale: NS }, SettingsPage));
  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({ name: 'plugins.bundle.config', key: bundleName, locale: NS }, SettingsPage));
  ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
    name: 'plugins.detail.actions', id: 'dsh-tinker-project',
  }, ({ subject }) => subject?.kind === 'bundle' && subject.pkg.name === bundleName ? <GitHubButton /> : null));
  // Older Hosts have no icon seat: public inject waits without registering an unknown slot.
  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name: 'settings.section.icon', id: 'workspace-plus' }, SettingsSectionIcon));
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right', id: 'workspace-plus-model', order: 10,
    inject: sessionId => ({ sessionId, directory: ctx.modelDirectories.directoryFor(sessionId).store }),
  }, Composer));
}
