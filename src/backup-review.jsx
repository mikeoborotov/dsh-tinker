import React, { useLayoutEffect, useRef, useState } from 'react';
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives';
import { iconLabel, iconSVG } from './icons.js';
import catalog from './workspace-icons.json' with { type: 'json' };

const symbols = {
  save: 'floppy-disk', open: 'folder-open', file: 'file-text', settings: 'sliders-horizontal',
  icons: 'folder-simple', profile: 'user', flags: 'flag', check: 'check', close: 'x', info: 'info',
};
export function BackupIcon({ name }) {
  return <svg className="wsp-backup-symbol" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
    {catalog.icons[symbols[name]].regular.map(d => <path key={d} d={d} />)}
  </svg>;
}

const groupNames = { settings: 'backupSettings', icons: 'backupIcons', profile: 'backupProfile', flags: 'unreadRecoveryTitle' };
function subject(group, row, t, defaultName) {
  const { key, title } = row;
  if (group === 'settings') return t(({ composer: 'backupComposer', sessions: 'backupSessions', unread: 'unreadRecoveryTitle' })[key] ?? key);
  if (group === 'profile') return t(key === 'name' ? 'backupName' : 'backupPicture');
  if (row.missing) return <>{t(group === 'icons' ? 'backupMissingWorkspace' : 'backupMissingChat')}<small><bdi>ID: {key}</bdi></small></>;
  return <bdi>{group === 'icons' && title === 'default-workspace' ? defaultName() : title || `ID: ${key}`}</bdi>;
}

function valueFor(group, key, value, t) {
  if (value === undefined) return t('backupUnknown');
  if (group === 'settings') return <span className={'wsp-backup-switch' + (value ? ' is-on' : '')}>{t(value ? 'backupOn' : 'backupOff')}</span>;
  if (group === 'flags') return value ? <><BackupIcon name="flags" />{t('backupFlag')}</> : t('backupNoFlag');
  if (group === 'profile') {
    if (key === 'name') return <bdi>{value || t('backupAccountName')}</bdi>;
    return value ? <img className="wsp-backup-avatar" src={value} alt={t('backupCustomPicture')} /> : <><BackupIcon name="profile" />{t('backupAccountPicture')}</>;
  }
  if (!value) return <span className="wsp-backup-default" title={t('backupDefault')}><BackupIcon name="icons" /><span>{t('backupDefault')}</span></span>;
  if (value.kind === 'emoji') return <span className="wsp-backup-emoji">{value.emoji}</span>;
  if (value.kind === 'image') return <img src={value.data} alt={t('backupCustomIcon')} />;
  const label = `${iconLabel(value.icon, t)} ${value.color}`;
  // Only the bundled icon catalog supplies SVG markup, never the chosen file.
  return <span role="img" title={label} aria-label={label} style={{ color: value.color }} dangerouslySetInnerHTML={{ __html: iconSVG(value.icon) }} />;
}

function ChangeGroup({ group, rows, damaged, t, defaultName }) {
  const [limit, setLimit] = useState(6);
  return <tbody>
    <tr className="wsp-backup-group"><th scope="rowgroup" colSpan={3}><div><BackupIcon name={group} />{t(groupNames[group])}
      {!rows.length && <span>{t(damaged ? 'backupUnknown' : 'backupUnchanged')}</span>}
    </div></th></tr>
    {rows.slice(0, limit).map(row => <tr key={row.key} className="wsp-backup-change">
      <th scope="row">{subject(group, row, t, defaultName)}</th>
      <td>{row.missing && row.before === null ? t('backupAbsent') : valueFor(group, row.key, row.before, t)}</td>
      <td>{row.missing && !row.after ? t('backupRemoved') : valueFor(group, row.key, row.after, t)}
        {row.missing && row.after && <small>{t('backupLater')}</small>}
      </td>
    </tr>)}
    {limit < rows.length && <tr><td colSpan={3}><button type="button" className="wsp-backup-link" onClick={() => setLimit(limit + 20)}>{t('showMore')} ({rows.length - limit})</button></td></tr>}
  </tbody>;
}

function ChangeTable({ changes, t, defaultName }) {
  const list = useRef(null), [direction, setDirection] = useState(null);
  useLayoutEffect(() => {
    const el = list.current;
    function update() {
      const overflow = el.scrollHeight - el.clientHeight;
      setDirection(overflow <= 1 ? null : el.scrollTop >= overflow - 2 ? 'up' : 'down');
    }
    const observer = new ResizeObserver(update);
    observer.observe(el); observer.observe(el.firstElementChild);
    el.addEventListener('scroll', update);
    return () => { observer.disconnect(); el.removeEventListener('scroll', update); };
  }, []);
  return <>
    <div ref={list} className="wsp-backup-list" tabIndex={0} role="region" aria-label={t('backupChanges')}><div>
      {Object.values(changes.damaged).some(Boolean) && <aside role="alert"><strong>{t('backupDamaged')}</strong><p>{t('backupDamagedHint')}</p></aside>}
      {changes.missing && <aside><strong>{t('backupMissing')}</strong><p>{t('backupMissingHint')}</p></aside>}
      <table className="wsp-backup-table">
        <thead><tr><th scope="col">{t('backupChanges')}</th><th scope="col">{t('backupNow')}</th><th scope="col"><span>{t('backupAfter')}</span><span>{t('backupShortAfter')}</span></th></tr></thead>
        {Object.entries(changes.groups).map(([group, rows]) => <ChangeGroup key={group} {...{ group, rows, t, defaultName }} damaged={changes.damaged[group]} />)}
      </table>
    </div></div>
    {direction && <button type="button" className="wsp-backup-link" onClick={() => {
      const el = list.current;
      el.scrollTop = direction === 'up' ? 0 : el.scrollTop + Math.max(50, el.clientHeight - 36);
    }}>{t(direction === 'up' ? 'backupTop' : 'backupNext')} {direction === 'up' ? '↑' : '↓'}</button>}
  </>;
}

export function BackupReview({ review, t, defaultName, close, restore, busy }) {
  const { data, name, changes } = review;
  const lang = t('language');
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(data.exportedAt));
  return <Modal open headless title={t('backupReview')} onClose={close} className="wsp-backup-review">
    <header><h2 data-modal-autofocus tabIndex={-1} onKeyDown={event => {
      // The initial heading is not a tab stop in the host's Modal focus loop.
      if (event.key === 'Tab' && event.shiftKey) {
        event.preventDefault();
        event.currentTarget.closest('[role=dialog]').querySelector('footer button:last-child')?.focus();
      }
    }}>{t('backupReview')}</h2>
      <button type="button" aria-label={t('close')} disabled={busy} onClick={close}><BackupIcon name="close" /></button>
    </header>
    <div className="wsp-settings-card wsp-backup-source"><BackupIcon name="file" />
      <div><strong>{t('backupFrom')}{lang === 'zh' || lang === 'ja' ? '' : ' '}{date}</strong><div><bdi>{name}</bdi><span>Tinker {data.tinkerVersion}</span></div></div>
    </div>
    <ChangeTable changes={changes} t={t} defaultName={defaultName} />
    <footer><p>{t('backupReplace')}</p><div>
      <Button variant="outline" disabled={busy} onClick={close}>{t('cancel')}</Button>
      <Button variant="primary" disabled={busy} onClick={restore}>{busy ? t('loading') : t('backupApply')}</Button>
    </div></footer>
  </Modal>;
}

export function BackupResult({ result, close, t }) {
  const ok = result.title === 'backupDoneTitle' || result.title === 'backupSameTitle';
  return <Modal open headless title={t(result.title)} className="wsp-backup-result" onClose={event => { if (event?.type !== 'click') close(); }}>
    <div className={ok ? 'wsp-backup-ok' : 'wsp-backup-problem'}><BackupIcon name={ok ? 'check' : 'info'} /></div>
    <h2>{t(result.title)}</h2><p>{t(result.body)}</p>
    <Button variant="primary" data-modal-autofocus onClick={close}>{t('close')}</Button>
  </Modal>;
}
