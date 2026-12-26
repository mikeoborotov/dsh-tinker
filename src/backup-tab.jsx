import React, { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import { version } from '../package.json';
import { ICON_IDS } from './icons.js';
import { withSettingsLock } from './unread.js';
import { createBackup, parseBackup, validateBackupImages } from './backup-format.js';
import { backupChanges } from './backup-changes.js';
import { BackupIcon, BackupResult, BackupReview } from './backup-review.jsx';

function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  try {
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function BackupCard({ icon, title, hint, label, onClick, disabled, buttonRef }) {
  return <section className="wsp-settings-card wsp-backup-card">
    <BackupIcon name={icon} />
    <div><h3>{title}</h3><p className="wsp-settings-feature-description">{hint}</p></div>
    <Button ref={buttonRef} variant="outline" disabled={disabled} onClick={onClick}>{label}</Button>
  </section>;
}

// Old single-record downloads are for manual recovery, not import. Preserve the
// original bytes even when stricter portable-format checks failed on a PNG.
function Recovery({ prefs, profilePrefs, reminders, state, profileState, unreadState, safe, t, tabsId, damaged }) {
  const broken = state.error || damaged.icons === state;
  return <>
    {(broken || state.recoveryAvailable) && <section className="wsp-settings-recovery">
      <h3>{t('recoveryTitle')}</h3>
      <p>{t('recoveryHint')}</p><p>{t('recoveryScope')}</p><p>{t('recoverySource')}</p>
      <div className="wsp-row">
        <Button size="sm" variant="outline" onClick={() => safe(() => download(prefs.backup({ active: Boolean(broken) }), 'tinker-recovery.json'), 'backupFailed')}>{t('backup')}</Button>
        {state.error && <><Button size="sm" onClick={() => safe(() => withSettingsLock(() => prefs.retry()))}>{t('retry')}</Button><Button size="sm" onClick={() => safe(() => { if (window.confirm(t('resetConfirm'))) return withSettingsLock(() => prefs.resetAll()); })}>{t('resetAll')}</Button></>}
      </div>
    </section>}
    {(profileState.error || damaged.profile === profileState) && <section className="wsp-settings-recovery">
      <h3>{t('profileFeature')}</h3>
      {profileState.error && <p role="alert" className="wsp-error">{t(profileState.error)}</p>}
      <div className="wsp-row"><Button size="sm" variant="outline" onClick={() => safe(() => download(profilePrefs.backup(), 'tinker-profile-recovery.json'), 'backupFailed')}>{t('backup')}</Button>
        <Button size="sm" onClick={() => safe(() => profilePrefs.retry())}>{t('retry')}</Button></div>
    </section>}
    {(unreadState.error || unreadState.lastError || damaged.flags === unreadState) && <section className="wsp-settings-unread-recovery" aria-labelledby={`${tabsId}-unread-recovery-title`}>
      <h3 id={`${tabsId}-unread-recovery-title`}>{t('unreadRecoveryTitle')}</h3>
      <div className="wsp-row"><Button size="sm" variant="outline" onClick={() => safe(() => download(reminders.backup(), 'tinker-unread-recovery.json'), 'backupFailed')}>{t('backup')}</Button>
        <Button size="sm" onClick={() => safe(() => reminders.refresh())}>{t('retryFlags')}</Button>
        <Button size="sm" onClick={() => safe(() => { if (window.confirm(t('unreadResetConfirm'))) return reminders.resetAll(); }, 'unreadFailed')}>{t('resetFlags')}</Button></div>
    </section>}
  </>;
}

export function BackupTab({ backups, directories, t, onRestored, ...stores }) {
  const picker = useRef(null), choose = useRef(null), save = useRef(null), anchor = useRef(null);
  const active = useRef(false), pending = useRef(false);
  const [busy, setBusy] = useState(false), [dialog, setDialog] = useState(null), [damaged, setDamaged] = useState({});
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  function close() {
    if (pending.current) return;
    setDialog(null);
    queueMicrotask(() => { if (active.current) anchor.current?.focus({ preventScroll: true }); });
  }
  async function run(operation, fallbackTitle, fallbackBody) {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try { await operation(); }
    catch (error) {
      if (!active.current) return;
      const body = error?.translationKey ?? fallbackBody;
      const title = ['backupVersion', 'backupLegacy', 'backupStale'].includes(body) ? body + 'Title' : fallbackTitle;
      setDialog({ title, body });
    } finally { pending.current = false; if (active.current) setBusy(false); }
  }
  async function currentValues(snapshot) {
    const current = { settings: snapshot.settings, profile: snapshot.profile, flags: snapshot.flags };
    // Keep the original snapshot as the compare-and-restore token. Only the
    // display copy may mark an otherwise valid but undecodable image unreadable.
    try { await validateBackupImages(current.settings, null); } catch { current.settings = null; }
    try { await validateBackupImages(null, current.profile); } catch { current.profile = null; }
    if (active.current) setDamaged({ icons: !current.settings && stores.state, profile: !current.profile && stores.profileState, flags: !current.flags && stores.unreadState });
    return current;
  }
  function exportFile() {
    anchor.current = save.current;
    return run(async () => {
      let snapshot;
      try { snapshot = await withSettingsLock(backups.capture); }
      catch { setDialog({ title: 'backupExportFailed', body: 'backupReadFailed' }); return; }
      let file;
      try { file = await createBackup(snapshot, ICON_IDS, version); }
      catch (error) { await currentValues(snapshot); throw error; }
      if (active.current) download(file.text, file.name);
    }, 'backupExportFailed', 'backupReadFailed');
  }
  function openFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    anchor.current = choose.current;
    return run(async () => {
      const data = await parseBackup(file, ICON_IDS);
      if (!active.current) return;
      if (!navigator.locks?.request) {
        setDialog({ title: 'backupWriteTitle', body: 'backupLocks' });
        return;
      }
      let snapshot;
      try { snapshot = await withSettingsLock(backups.capture); }
      catch (error) {
        if (error?.translationKey === 'backupStale') throw error;
        setDialog({ title: 'backupWriteTitle', body: error?.name === 'SecurityError' ? 'backupLocks' : 'backupReadFailed' });
        return;
      }
      const current = await currentValues(snapshot);
      if (!active.current) return;
      const changes = backupChanges(current, data, directories.workspaces.getSnapshot()?.items ?? [], directories.sessions.getSnapshot()?.byId ?? {});
      setDialog(changes.same ? { title: 'backupSameTitle', body: 'backupSame' } : { data, name: file.name, snapshot, changes });
    }, 'backupInvalidTitle', 'backupInvalid');
  }
  function restore() {
    return run(async () => {
      await backups.restore(dialog.snapshot, dialog.data, () => active.current);
      if (!active.current) return;
      onRestored();
      setDamaged({});
      setDialog({ title: 'backupDoneTitle', body: dialog.changes.savesMissing ? 'backupSavedMissing' : 'backupDone' });
    }, 'backupWriteTitle', 'backupWriteFailed');
  }
  return <div className="wsp-backup">
    <BackupCard buttonRef={save} icon="save" title={t('backupCreate')} hint={t('backupCreateHint')} label={t('backupDownload')} onClick={exportFile} disabled={busy} />
    <BackupCard buttonRef={choose} icon="open" title={t('backupOpen')} hint={t('backupOpenHint')} label={t('backupChoose')} onClick={() => picker.current?.click()} disabled={busy} />
    <input hidden ref={picker} type="file" accept=".json,application/json" aria-label={t('backupChoose')} onChange={openFile} />
    {busy && !dialog && <progress aria-label={t('loading')} />}
    <Recovery {...stores} t={t} damaged={damaged} />
    {dialog && (dialog.changes ? <BackupReview review={dialog} t={t} defaultName={directories.defaultName} close={close} restore={restore} busy={busy} />
      : <BackupResult result={dialog} t={t} close={close} />)}
  </div>;
}
