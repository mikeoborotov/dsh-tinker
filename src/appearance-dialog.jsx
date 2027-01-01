import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Modal, Button, IconFolderCloseRegular, observeComposition } from '@deepseek-ai/dsh-client-ui-primitives';
import { DEFAULT_COLOR, ICON_IDS, PALETTE, fillAppearance, iconById } from './icons.js';
import { storageErrorKey, validateAppearance } from './store.js';
import { withSettingsLock } from './unread.js';
import { useStore } from './use-store.js';
import { AppearanceCatalog, useCatalogMenu } from './appearance-catalog.jsx';
import { IMAGE_ACCEPT, imageData } from './image-upload.js';
import { ColorPicker } from './color-picker.jsx';

const DEFAULT_ICON = { kind: 'icon', icon: 'folder', color: DEFAULT_COLOR };
const hasFiles = event => [...(event.dataTransfer?.types ?? [])].includes('Files');

function Artwork({ appearance }) {
  const ref = useRef(null);
  useLayoutEffect(() => { if (ref.current) fillAppearance(ref.current, appearance); }, [appearance]);
  return <span ref={ref} className="wsp-icon" aria-hidden="true" />;
}
function Preview({ appearance }) {
  return appearance ? <Artwork appearance={appearance} />
    : <span className="wsp-icon wsp-native-folder" aria-hidden="true"><IconFolderCloseRegular size={16} /></span>;
}

function KindGlyph({ kind }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {kind === 'icon' ? <><path d="m7 3 4 7H3Z" /><rect x="3" y="14" width="7" height="7" rx="1" /><circle cx="17" cy="17" r="4" /></>
      : kind === 'emoji' ? <><circle cx="12" cy="12" r="9" /><path d="M8 14a4.5 4.5 0 0 0 8 0" /><circle cx="9" cy="9" r=".5" /><circle cx="15" cy="9" r=".5" /></>
        : <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 4-6 5 7" /></>}
  </svg>;
}

export function AppearanceDialog({ target, prefs, ui, workspaces, t, lang, folder }) {
  const list = useStore(folder ? folder.store : workspaces.list);
  const item = folder ? list.folders.find(row => row.id === target.row.id)
    : list.items.find(row => row.workspaceId === target.id);
  const title = folder ? item?.name : item?.title;
  const saved = useRef(folder ? target.row.appearance : prefs.appearance(target.id)).current;
  const defaultIcon = folder?.defaultAppearance ?? DEFAULT_ICON;
  const initial = saved ?? defaultIcon;
  const [restoring, setRestoring] = useState(!saved);
  const [kind, setKind] = useState(initial.kind);
  const [drafts, setDrafts] = useState(() => ({
    icon: defaultIcon, emoji: { kind: 'emoji', emoji: '💻' }, image: { kind: 'image', data: '' }, [initial.kind]: initial,
  }));
  const appearance = drafts[kind];
  const [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const editor = useRef(null), saveButton = useRef(null);
  const [iconQuery, setIconQuery] = useState(''), [emojiQuery, setEmojiQuery] = useState('');
  const [weight, setWeight] = useState(() => iconById(drafts.icon.icon).weight);
  const lastIconCategory = useRef(null), pickedEmoji = useRef(initial.kind === 'emoji');
  const selectedColor = drafts.icon.color.toLowerCase();
  const language = String(lang ?? t('language'));
  const menu = useCatalogMenu(kind, language, target, Boolean(item));
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const colorTrigger = useRef(null), colorDialog = useRef(null), colorBaseline = useRef(null);
  const [dragging, setDragging] = useState(false);
  const uploadGeneration = useRef(0), dragDepth = useRef(0), uploadInput = useRef(null), compositionObserver = useRef(null);
  function openColorPicker() {
    menu.close(); colorBaseline.current = { icon: { ...drafts.icon }, restoring }; setColorPickerOpen(true);
  }
  function closeColorPicker(rollback = false) {
    if (rollback && colorBaseline.current) {
      const baseline = colorBaseline.current;
      setDrafts(previous => ({ ...previous, icon: baseline.icon })); setRestoring(baseline.restoring);
    }
    colorBaseline.current = null; setColorPickerOpen(false);
  }
  const close = () => {
    closeColorPicker(); menu.close(); uploadGeneration.current++;
    if (folder) folder.onClose();
    else ui.set({ target: null });
  };
  const setAppearance = useCallback(next => {
    if (next.kind === 'emoji') pickedEmoji.current = true;
    setRestoring(false); setKind(next.kind);
    setDrafts(previous => ({ ...previous, [next.kind]: { ...previous[next.kind], ...next } }));
  }, []);
  function selectKind(next) {
    closeColorPicker(); menu.close();
    if (next === kind) return;
    uploadGeneration.current++; setLoading(false); setError(''); setDragging(false); dragDepth.current = 0; setRestoring(false); setKind(next);
  }
  function restoreDefault() {
    closeColorPicker(); menu.close();
    uploadGeneration.current++; setLoading(false); setError(''); setDragging(false); dragDepth.current = 0;
    setRestoring(true);
  }
  useLayoutEffect(() => {
    const observer = observeComposition(document);
    compositionObserver.current = observer;
    return () => { observer.dispose(); compositionObserver.current = null; };
  }, []);
  useEffect(() => {
    // Drops outside the designated Image area are ignored, never navigated to or uploaded.
    const ignoreOutsideDrop = event => { if (hasFiles(event) || Array.from(event.dataTransfer?.types ?? []).includes('text/uri-list')) { event.preventDefault(); if (event.type === 'dragover') event.dataTransfer.dropEffect = 'none'; } };
    document.addEventListener('dragover', ignoreOutsideDrop, true);
    document.addEventListener('drop', ignoreOutsideDrop, true);
    return () => {
      uploadGeneration.current++;
      document.removeEventListener('dragover', ignoreOutsideDrop, true);
      document.removeEventListener('drop', ignoreOutsideDrop, true);
      // Native Modal restores focus; only supply a fallback if its captured anchor disappeared.
      queueMicrotask(() => { if (document.activeElement === document.body && target.anchor?.isConnected) target.anchor.focus(); });
    };
  }, []);
  useEffect(() => { if ((folder || list.phase === 'ready') && !item) close(); }, [item, list.phase]);
  useEffect(() => { closeColorPicker(); }, [language]);
  let valid = true;
  if (!restoring) try { validateAppearance(appearance, ICON_IDS); } catch { valid = false; }
  const canSave = !loading && !saving && valid && !folder?.changed;
  async function save() {
    if (!canSave) return;
    closeColorPicker(); menu.close(); setSaving(true);
    try {
      if (folder) {
        await folder.store.setAppearance(item.id, restoring ? null : appearance, folder.opened);
        if (editor.current) close();
        return;
      }
      await withSettingsLock(() => {
        if (!editor.current || ui.getSnapshot().target !== target) return;
        if (restoring) prefs.resetWorkspace(target.id);
        else prefs.save(target.id, appearance);
      });
      if (editor.current && ui.getSnapshot().target === target) close();
    } catch (reason) { setSaving(false); setError(storageErrorKey(reason)); }
  }
  async function upload(files) {
    if (!files?.length) return;
    const generation = ++uploadGeneration.current; setRestoring(false); setDragging(false); dragDepth.current = 0;
    if (files.length !== 1) { setLoading(false); setError('imageOneFile'); return; }
    setLoading(true); setError('');
    try {
      const data = await imageData(files[0]);
      if (generation === uploadGeneration.current) setAppearance({ kind: 'image', data });
    } catch (reason) {
      if (generation === uploadGeneration.current) setError(['imageType', 'imageSize', 'imageFileSize'].includes(reason.message) ? reason.message : 'imageDecode');
    }
    finally { if (generation === uploadGeneration.current) setLoading(false); }
  }
  return <Modal open title={folder ? t('navEditIcon') : t('changeAppearance')} closeLabel={t('close')} onClose={folder && saving ? () => {} : close}
    className="wsp-appearance-dialog" contentClassName="wsp-appearance-content"
    onKeyDownCapture={event => {
      const composing = compositionObserver.current?.guards(event.nativeEvent);
      const inColorPicker = colorDialog.current?.contains(event.target);
      if (composing) {
        // Own form commands yield to IME; editable text keeps its browser commit.
        if (inColorPicker) {
          event.stopPropagation();
          if (event.target.tagName !== 'INPUT' || event.target.type !== 'text') event.preventDefault();
        }
        // The closing key can reach a button after focus moves out of search.
        if ((event.key === 'Enter' || event.key === ' ') && event.target.tagName === 'BUTTON') event.preventDefault();
        return;
      }
      // The portaled color form owns its HEX input and keyboard commands.
      if (inColorPicker) return;
      // The composition guard is consumptive: this owner must consult it once.
      if (!menu.open && event.key === 'ArrowDown' && event.target.dataset.wspCatalogMenu) {
        event.preventDefault(); event.stopPropagation(); menu.show(event.target);
      }
    }}
    footer={<>
      <Button className="wsp-reset-action" variant="ghost" disabled={saving} onClick={restoreDefault}>{t('reset')}</Button>
      <Button variant="outline" disabled={Boolean(folder && saving)} onClick={close}>{t('cancel')}</Button>
      <Button ref={saveButton} variant="primary" disabled={!canSave} onClick={save}
        onKeyDown={event => { if (event.key === 'Enter' && event.repeat) event.preventDefault(); }}>{loading ? t('loading') : t('save')}</Button>
    </>}>
    <div className="wsp-appearance-body" ref={editor} inert={saving}>
      <div className="wsp-appearance-context">
        <div className="wsp-preview-section">
          <span id="wsp-preview-label" className="wsp-field-label">{folder ? t('navFolderPreview') : t('previewLabel')}</span>
          <div className="wsp-list-preview" role="group" aria-labelledby="wsp-preview-label">
            <Preview appearance={restoring ? folder?.defaultAppearance : appearance} />
            <span title={folder ? undefined : title}>{title}</span>
          </div>
        </div>
        <hr className="wsp-preview-divider" />
        <div className="wsp-kind-section">
          <span id="wsp-kind-label" className="wsp-field-label">{t('selectIconType')}</span>
          <div className="wsp-kind-tabs" role="group" aria-labelledby="wsp-kind-label">
            {['icon', 'emoji', 'image'].map(value => <Button key={value} className="wsp-kind-choice" size="sm" aria-pressed={kind === value} onClick={() => selectKind(value)}><KindGlyph kind={value} /><span>{t(value)}</span></Button>)}
          </div>
        </div>
      </div>
      {/* A new mode must not inherit the previous panel's scroll offset in short windows. */}
      <div key={kind} className="wsp-appearance-editor" onScrollCapture={event => {
        // A portaled menu scroll is not an editor scroll; its native viewport stays usable.
        if (menu.open && event.currentTarget.contains(event.target)) menu.close(true);
      }}>
        {kind !== 'image' && <div className="wsp-mode-panel">
          {kind === 'icon' && <div className="wsp-color-section">
            <span className="wsp-field-label">{t('selectIconColor')}</span>
            <div className="wsp-appearance-palette" role="group" aria-label={t('selectIconColor')}>
              {PALETTE.map(color => <Button key={color} className="wsp-color-swatch" title={color} aria-label={color}
                aria-pressed={color === selectedColor} style={{ '--wsp-art-color': color }} onClick={() => setAppearance({ kind: 'icon', color })} />)}
              <Button ref={colorTrigger} className="wsp-custom-color" aria-label={t('customColor')} title={t('customColor')} aria-haspopup="dialog" aria-expanded={colorPickerOpen}
                aria-pressed={!PALETTE.includes(selectedColor)}
                onClick={() => colorPickerOpen ? closeColorPicker() : openColorPicker()} />
              {colorPickerOpen && <ColorPicker anchorRef={colorTrigger} dialogRef={colorDialog} color={drafts.icon.color} t={t}
                onChange={color => setAppearance({ kind: 'icon', color })} onApply={() => closeColorPicker()} onCancel={() => closeColorPicker(true)} onDismiss={() => closeColorPicker()} />}
            </div>
          </div>}
          <AppearanceCatalog appearance={appearance} restoring={restoring} onSelect={setAppearance} saveButton={saveButton} menu={menu} t={t}
            autoReveal={kind === 'icon' || pickedEmoji.current} lastIconCategory={lastIconCategory} weight={weight} setWeight={setWeight}
            query={kind === 'icon' ? iconQuery : emojiQuery} setQuery={kind === 'icon' ? setIconQuery : setEmojiQuery} />
        </div>}
        {kind === 'image' && <div className="wsp-mode-panel">
          <span className="wsp-field-label">{t('uploadImage')}</span>
          <div className={'wsp-image-dropzone' + (dragging ? ' wsp-is-dragging' : '')} aria-label={t('imageDropArea')}
            onDragEnter={event => { if (hasFiles(event)) { event.preventDefault(); dragDepth.current++; setDragging(true); } }}
            onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = hasFiles(event) ? 'copy' : 'none'; }}
            onDragLeave={event => { if (hasFiles(event)) { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); } }}
            onDrop={event => { event.preventDefault(); event.stopPropagation(); setDragging(false); dragDepth.current = 0;
              if (event.dataTransfer.files.length) upload(event.dataTransfer.files); else { uploadGeneration.current++; setLoading(false); setError('imageDropFiles'); }
            }}>
            <span className="wsp-drop-title">{t('dropImage')}</span>
            <div className="wsp-help wsp-image-hint">
              <span>{t('imageFormats')}</span>
              <span>{t('imageLocalCopy')}</span>
            </div>
            <Button variant="outline" data-modal-autofocus onClick={() => uploadInput.current?.click()}>{t('chooseImageFile')}</Button>
            <input ref={uploadInput} id="wsp-upload" className="wsp-hidden-file" tabIndex={-1} type="file" accept={IMAGE_ACCEPT} aria-label={t('upload')}
              onChange={event => { upload(event.target.files); event.target.value = ''; }} />
          </div>
        </div>}
        {(folder?.changed || error) && <div role="alert" className="wsp-error">{t(folder?.changed ? 'navFolderChanged' : error)}</div>}
      </div>
    </div>
  </Modal>;
}
