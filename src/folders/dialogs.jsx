import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Modal, observeComposition } from '@deepseek-ai/dsh-client-ui-primitives';
import { AppearanceDialog } from '../appearance-dialog.jsx';
import { storageErrorKey } from '../store.js';
import { useStore } from '../use-store.js';
import { Artwork, folderDefault, Glyph, Tool } from './common.jsx';
import { editChanged, parentOf } from './store.js';

const named = (label, name) => label.replace('{name}', () => name);

// Use the same host-selected desktop or web directory dialog as the sidebar.
// The general workspace.picker factory also lists existing workspaces.
export function AddWorkspace({ env, onClose }) {
  const { native, props, hostT } = env;
  const [busy, setBusy] = useState(false), [error, setError] = useState(null);
  const [installationPath, setInstallationPath] = useState(null);
  const active = useRef(false), saving = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    native.setDirectoryBusy(true);
    return () => { active.current = false; native.setDirectoryBusy(false); };
  }, [native]);
  useLayoutEffect(() => {
    if (!env.canAddWorkspace && installationPath === null && error === null) onClose();
  }, [env.canAddWorkspace, installationPath, error, onClose]);
  async function create(input) {
    if (!active.current || saving.current) return;
    saving.current = true;
    setBusy(true);
    let workspace;
    try { workspace = await native.createWorkspace(input); }
    catch (reason) {
      if (!active.current) return;
      saving.current = false;
      setBusy(false);
      // The Host alone decides which directories require confirmation.
      if (!input.acceptInstallationDirectory && reason instanceof Error && reason.name === 'WorkspaceCreateError'
        && reason.rpcError?.code === 'workspace/installation-directory') {
        setInstallationPath(input.path);
        return;
      }
      setInstallationPath(null);
      setError(reason instanceof Error ? reason.message : String(reason));
      return;
    }
    if (!active.current) return;
    onClose();
    void env.newSession(workspace.workspaceId, null, true);
  }
  // Keep the native chooser unmounted during the retry: mounting it opens it.
  if (installationPath !== null) return busy ? null : <Modal open title={hostT('installationDirectory.title')}
    description={hostT('installationDirectory.body')} closeLabel={hostT('close')} onClose={onClose}
    footer={<>
      <Button variant="outline" onClick={() => create({ path: installationPath, acceptInstallationDirectory: true })}>{hostT('installationDirectory.proceed')}</Button>
      <Button variant="primary" disabled={!env.canAddWorkspace} onClick={() => setInstallationPath(null)}>{hostT('folderError.retry')}</Button>
    </>} />;
  if (error !== null) return <Modal open title={hostT('folderError.title')} closeLabel={hostT('close')} onClose={onClose}
    footer={<>
      <Button variant="outline" onClick={onClose}>{hostT('cancel')}</Button>
      <Button variant="primary" disabled={!env.canAddWorkspace} onClick={() => setError(null)}>{hostT('folderError.retry')}</Button>
    </>}><div role="alert">{error}</div></Modal>;
  if (!env.canAddWorkspace) return null;
  return props.renderFactorySlot('directory.browser', {
    open: true, busy, onPicked: path => create({ path }), onCancel: () => { if (!saving.current) onClose(); }, onError: setError,
  });
}

// Resolve the captured identity against live rows, never against the selected session.
function resolveRow(env, snapshot, source) {
  if (!source) return null;
  const rows = source.kind === 'folder' ? snapshot.folders : source.kind === 'workspace' ? env.spaces : env.rows;
  const row = rows.find(item => item.kind === source.kind && item.id === source.id && item.workspaceId === source.workspaceId);
  if (!row || row.blank || row.ungrouped || (row.kind === 'session' && !row.workspaceId)) return null;
  if (row.workspaceId && !env.spaces.some(space => space.id === row.workspaceId && !space.ungrouped)) return null;
  return row;
}

export function FolderDialogs({ env, request, onClose }) {
  const snapshot = useStore(env.folders);
  const source = request?.row, action = request?.action;
  const row = resolveRow(env, snapshot, source);
  const missing = request && (action === 'create' ? source != null && !['folder', 'workspace'].includes(row?.kind)
    : action === 'move' ? !row : row?.kind !== 'folder');
  useEffect(() => { if (missing) onClose(); }, [missing]);
  if (!request || missing) return null;
  const key = JSON.stringify([action, row?.kind, row?.id, row?.workspaceId]);
  return <FolderEdit key={key} env={env} request={request} row={row} snapshot={snapshot} onClose={onClose} />;
}

function FolderEdit({ env, request, row, snapshot, onClose }) {
  const [opened] = useState(() => ({ row: request.row, snapshot }));
  if (request.action === 'icon') return <AppearanceDialog target={request} t={env.t} lang={env.lang}
    folder={{ store: env.folders, onClose, opened, changed: editChanged(snapshot, opened), defaultAppearance: folderDefault(row) }} />;
  return <FolderForm env={env} action={request.action} row={row} opened={opened} snapshot={snapshot} onClose={onClose} />;
}

function ancestry(byId, id) {
  const path = [];
  for (let folder = byId.get(id); folder; folder = byId.get(folder.parentId)) path.push(folder);
  return path.reverse();
}

function FolderForm({ env, action, row, opened, snapshot, onClose }) {
  const { t, folders } = env;
  const move = action === 'move', create = action === 'create', dissolve = action === 'dissolve';
  const workspaceId = move && row.kind === 'workspace' ? null : row?.workspaceId ?? null;
  const tree = snapshot.folders.filter(folder => folder.workspaceId === workspaceId);
  const byId = new Map(tree.map(folder => [folder.id, folder]));
  const from = create ? (row?.kind === 'folder' ? row.id : null) : parentOf(opened.snapshot, opened.row);
  const [destination, select] = useState(from);
  const [name, setName] = useState(action === 'rename' ? opened.row.name : '');
  const [draft, setDraft] = useState(false), [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const input = useRef(null), observer = useRef(null), body = useRef(null);
  const path = ancestry(byId, move ? destination : from);
  const unavailable = move && destination !== null && (!path.length || (row.kind === 'folder' && path.includes(row)));
  const changed = !create && editChanged(snapshot, opened, move ? destination : null);
  const disabled = saving || changed || unavailable || (move && !draft && destination === from);
  const title = move ? t(workspaceId ? 'navMoveSessionFolder' : 'navMoveWorkspaceFolder')
    : dissolve ? t(workspaceId ? 'navDissolveSessionFolder' : 'navDissolveWorkspaceFolder')
    : create ? t(workspaceId ? 'navNewSessionFolder' : 'navNewWorkspaceFolder')
    : t(workspaceId ? 'navRenameSessionFolder' : 'navRenameWorkspaceFolder');
  const location = path.length ? path.map(folder => folder.name).join(' / ') : env.spaces.find(space => space.id === workspaceId)?.name;
  const note = move ? row.name : dissolve ? named(t('navDissolveNote'), row.name)
    : location ? named(t('navFolderIn'), location) : t('navTopLevel');
  const submit = move ? t(draft ? 'navCreateAndMove' : 'navMove') : dissolve ? t('navDissolve') : create ? t('navCreate') : t('save');
  useLayoutEffect(() => {
    const composition = observeComposition(document);
    observer.current = composition;
    return () => composition.dispose();
  }, []);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, [draft]);

  async function save() {
    if (disabled) return;
    if (row && !resolveRow(env, folders.getSnapshot(), row)) return onClose();
    const value = name.trim();
    if ((create || action === 'rename' || draft) && !value) {
      setError('navFolderNameInvalid'); input.current?.focus(); return;
    }
    let target = row;
    setSaving(true);
    try {
      if (create) target = await folders.createFolder({ name: value, workspaceId, parentId: from });
      else if (action === 'rename') await folders.renameFolder(row.id, value, opened);
      else if (dissolve) await folders.dissolveFolder(row.id, opened);
      else if (draft) await folders.moveToNew(row, { name: value, parentId: destination }, opened);
      else await folders.move(row, destination, opened);
    } catch (reason) {
      setError(storageErrorKey(reason, 'navFolderWrite')); setSaving(false); return;
    }
    if (!body.current) return;
    onClose();
    if (!dissolve) env.reveal(target);
  }
  function changeDraft(next) { setDraft(next); setName(''); setError(''); }
  const label = draft ? t('navFolderName') : t('navName');
  const field = <input ref={input} className="wsp-appearance-input" aria-label={label} placeholder={label} data-modal-autofocus
    maxLength={72} autoComplete="off" value={name} onChange={event => { setName(event.target.value); setError(''); }}
    onKeyDown={event => {
      if (event.key !== 'Enter' || observer.current.guards(event.nativeEvent)) return;
      event.preventDefault(); if (!event.repeat) save();
    }} />;
  return <Modal open className="wsp-nav-dialog" contentClassName="wsp-nav-dialog-content" title={title} description={note}
    closeLabel={t('close')} onClose={() => { if (!saving) onClose(); }} footer={<>
      <Button variant="outline" disabled={saving} data-modal-autofocus={dissolve || undefined} onClick={onClose}>{t('cancel')}</Button>
      <Button variant="primary" disabled={disabled} onClick={save}>{submit}</Button>
    </>}>
    <div ref={body} inert={saving}>
      {move ? <DestinationTree t={t} row={row} folders={tree} path={path} selected={destination} unavailable={unavailable}
        onSelect={id => { select(id); changeDraft(false); }} onDraft={changeDraft} draft={draft && field} /> : !dissolve && field}
      {(changed || unavailable || error) && <div role="alert" className="wsp-error">{t(changed ? 'navFolderChanged' : unavailable ? 'navFolderDestination' : error)}</div>}
    </div>
  </Modal>;
}

function DestinationTree({ t, row, folders, path, selected, unavailable, onSelect, onDraft, draft }) {
  const [collapsed, setCollapsed] = useState(new Set());
  const current = useRef(null);
  useLayoutEffect(() => { current.current?.closest('label').scrollIntoView({ block: 'nearest' }); }, []);
  const children = new Map();
  for (const folder of folders) {
    // Omitting the moving folder also cuts off its entire subtree.
    if (row.kind === 'folder' && folder.id === row.id) continue;
    if (!children.has(folder.parentId)) children.set(folder.parentId, []);
    children.get(folder.parentId).push(folder);
  }
  function toggle(folder) {
    const next = new Set(collapsed);
    if (!next.delete(folder.id)) next.add(folder.id);
    setCollapsed(next);
  }
  function startDraft() {
    const next = new Set(collapsed);
    for (const folder of path) next.delete(folder.id);
    setCollapsed(next); onDraft(true);
  }
  const editor = draft && !unavailable && <li className="wsp-nav-draft"><Glyph name="folder-simple" />{draft}
    <Tool label={t('navCancelNewFolder')} onClick={() => { onDraft(false); current.current?.focus(); }}><Glyph name="x" /></Tool>
  </li>;
  function line(folder) {
    const id = folder?.id ?? null, checked = selected === id;
    const name = folder?.name ?? t(row.kind === 'folder' ? 'navTopLevel' : 'navNoFolder');
    const branch = children.get(id), open = !collapsed.has(id);
    const editing = checked && editor;
    return <li key={id} className={folder ? undefined : 'wsp-nav-pick-root'}>
      <div className="wsp-nav-pick-line">
        {folder && branch ? <Tool className="wsp-nav-toggle" label={named(t('navToggleFolder'), name)} aria-expanded={open}
          disabled={Boolean(editor && path.includes(folder))} onClick={() => toggle(folder)}><Glyph name={open ? 'caret-down' : 'caret-right'} size={14} /></Tool>
          : <span className="wsp-nav-toggle" />}
        <label><input ref={checked ? current : null} type="radio" name="wsp-nav-destination" checked={checked}
          data-modal-autofocus={checked || undefined} onChange={() => onSelect(id)} />
          {folder ? <Artwork appearance={folder.appearance ?? folderDefault(folder)} /> : <Glyph name="stack" />}
          <span className="wsp-nav-pick-name">{name}</span>{checked && !editor && <Glyph name="check" />}
        </label>
      </div>
      {folder && open && (branch || editing) && <ul>{editing}{branch?.map(line)}</ul>}
    </li>;
  }
  return <>
    <div className="wsp-nav-picker"><ul>{line(null)}{selected === null && editor}{children.get(null)?.map(line)}</ul></div>
    {!editor && <Button variant="ghost" className="wsp-nav-add" disabled={unavailable} onClick={startDraft}>
      <Glyph name="folder-simple" />{t('navNewFolder')}
    </Button>}
  </>;
}

export const DIALOG_CSS = `
.wsp-nav-dialog[role=dialog]{width:min(440px,100%);max-height:100%;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.wsp-nav-dialog-content{overflow:auto;overscroll-behavior:contain}
.wsp-nav-dialog .wsp-appearance-input{box-sizing:border-box}
.wsp-nav-dialog>div:last-child{flex-wrap:wrap}
.wsp-nav-picker{max-height:min(42vh,380px);overflow:auto;font-size:14px;overscroll-behavior:contain}
.wsp-nav-picker ul{list-style:none;padding:0;margin:0}
.wsp-nav-picker li>ul{margin-left:11px;padding-left:4px;border-left:1px solid var(--dsw-alias-border-l3)}
.wsp-nav-pick-root{margin-bottom:4px;padding-bottom:4px;border-bottom:1px solid var(--dsw-alias-border-l3)}
.wsp-nav-pick-line,.wsp-nav-pick-line label,.wsp-nav-draft{display:flex;align-items:center;min-width:0;gap:7px}
.wsp-nav-pick-line{gap:0;border-radius:8px;min-height:34px}
.wsp-nav-pick-line:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wsp-nav-pick-line .wsp-nav-toggle{display:flex;justify-content:center;align-items:center;flex:none;width:23px;height:28px;padding:0;color:var(--dsw-alias-label-secondary)}
.wsp-nav-pick-line label{position:relative;cursor:pointer;flex:1;padding:6px 8px 6px 0}
.wsp-nav-pick-name{flex:1;min-width:80px}
.wsp-nav-pick-line input{position:absolute;width:1px;height:1px;opacity:0}
.wsp-nav-pick-line:has(:focus-visible){outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.wsp-nav-picker:not(:has(.wsp-nav-draft)) .wsp-nav-pick-line:has(:checked){background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent)}
.wsp-nav-dialog .wsp-nav-add,.wsp-nav-draft{color:var(--dsw-alias-state-business-primary);gap:7px;padding-left:23px;margin-top:5px}
.wsp-nav-draft{padding-block:4px;min-width:190px}
.wsp-nav-draft .wsp-appearance-input{min-width:0;height:32px}
`;
