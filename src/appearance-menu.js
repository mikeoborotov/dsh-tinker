import { APPEARANCE_BRUSH_SVG } from './appearance-icon.js';

const ENGLISH_LABELS = { rename: 'Rename', remove: 'Delete workspace', reveal: ['Show in folder', 'Show in Finder'], archive: 'Archive all sessions' };
const MENU_PLUGIN = '@deepseek-ai/dsh-client-ui-context-menu';
const WORKSPACE_PLUGIN = '@deepseek-ai/dsh-client-ui-workspace';
const REVEAL_PLUGIN = '@deepseek-ai/dsh-client-ui-open-in-app';

function optionalCaption(locale, namespace, key) {
  // Older hosts may lack the action or its entire namespace. A raw key is not a caption.
  try {
    const caption = locale.bind(namespace)(key);
    return caption === key ? undefined : caption;
  } catch { return undefined; }
}

export function nativeWorkspaceMenuLabels(locale) {
  const native = locale.bind('workspace');
  // 0.4 replaces the Rename row with Edit workspace but keeps the old translation and icon key.
  const projectEdit = optionalCaption(locale, 'workspace', 'project.edit');
  const rename = projectEdit ?? native('rename'), remove = native('delete.workspace');
  // Unresolved namespace keys are not captions; retain only the strict known English pattern.
  if (rename === 'rename' || remove === 'delete.workspace') return undefined;
  const reveal = ['menu.reveal', 'menu.finder'].map(key => optionalCaption(locale, 'open-in-app', key)).filter(Boolean);
  const archive = optionalCaption(locale, 'workspace', 'menu.archiveAllSessions');
  return { rename, remove, reveal, archive, requiresTaggedOutlet: Boolean(projectEdit) };
}

function knownOutlet(outlet, slot, plugin) {
  return outlet.dataset.slot === slot && outlet.style.display === 'contents' && outlet.style.length === 1
    && outlet.getAttribute('data-plugin') === plugin && outlet.attributes.length === (plugin ? 3 : 2);
}

function knownMenuIcon(icon, plugin) {
  if (icon?.tagName !== 'SPAN' || icon.children.length !== 1) return false;
  let glyph = icon.firstElementChild;
  if (glyph.tagName === 'SPAN') {
    // RC.1 contextMenu.icon is inline:true: exactly one display:contents SPAN outlet.
    const outlet = glyph;
    if (!knownOutlet(outlet, 'contextMenu.icon', plugin) || outlet.children.length !== 1) return false;
    glyph = outlet.firstElementChild;
    if ([...outlet.childNodes].some(node => node !== glyph && (node.nodeType !== 3 || node.textContent.trim()))) return false;
  } else if (plugin) return false;
  const unsafe = 'a, button, input, select, textarea, foreignObject, script, iframe, [contenteditable], [tabindex], [data-slot-error]';
  return glyph.tagName.toLowerCase() === 'svg' && glyph.namespaceURI === 'http://www.w3.org/2000/svg'
    && !glyph.matches(unsafe) && !glyph.querySelector(unsafe);
}

// Reveal and Finder are alternatives, not two independent commands. Disabled actions
// still count; the native Menu owns keyboard navigation and skips disabled buttons.
function actionFor(caption, labels) {
  if (caption === labels.rename) return 'rename';
  if (caption === labels.remove) return 'remove';
  if (labels.reveal?.includes(caption)) return 'reveal';
  if (caption && caption === labels.archive) return 'archive';
}

export function workspaceMenuParts(menu, labels = ENGLISH_LABELS, ownedButton) {
  if (!labels?.rename || !labels?.remove || labels.rename === labels.remove) return null;
  const owned = [...menu.querySelectorAll('[data-wsp-menu]')];
  if (menu.getAttribute('role') !== 'menu' || menu.querySelector('[role="menu"]')
    || (ownedButton ? owned.length !== 1 || owned[0] !== ownedButton : owned.length !== 0)) return null;
  const viewports = [...menu.children].filter(el => el.tagName === 'DIV' && el.getAttribute('role') === 'presentation');
  if (viewports.length !== 1) return null;
  const viewport = viewports[0];
  // MenuSurface's empty, non-interactive material is the only other known child.
  if ([...menu.children].some(el => el !== viewport && !(el.tagName === 'DIV' && el.getAttribute('aria-hidden') === 'true' && !el.children.length))) return null;
  const entries = {};
  // Since 0.2.3-alpha.3 every outlet names its supplying package, including the empty
  // keyed content outlet. Reject mixed shapes instead of trusting a matching caption.
  const taggedOutlet = viewport.lastElementChild?.matches('[data-slot="contextMenu.content"][data-plugin]');
  for (const wrapper of viewport.children) {
    if (ownedButton && wrapper === ownedButton.parentElement && wrapper.hasAttribute('data-wsp-menu-wrapper') && wrapper.hasAttribute('data-wsp-owned') && wrapper.children.length === 1) continue;
    if (wrapper.tagName !== 'DIV') return null;
    if (wrapper.hasAttribute('data-slot')) {
      // MenuOverlay always renders its keyed content outlet, even without a contribution.
      // Only its single empty terminal anchor is known; populated/foreign outlets fail closed.
      if (wrapper !== viewport.lastChild || wrapper.childNodes.length !== 0
        || !knownOutlet(wrapper, 'contextMenu.content', taggedOutlet ? MENU_PLUGIN : null)) return null;
      continue;
    }
    if (wrapper.getAttribute('role') === 'separator' && !wrapper.children.length) continue;
    const children = [...wrapper.children];
    const button = children.at(-1);
    if (!button || button.tagName !== 'BUTTON' || button.getAttribute('role') !== 'menuitem' || button.hasAttribute('aria-haspopup') || button.hasAttribute('data-wsp-owned')) return null;
    if (children.length !== 1 && !(children.length === 2 && children[0].getAttribute('role') === 'separator' && !children[0].children.length)) return null;
    const [icon, text, shortcut] = button.children;
    if (button.children.length < 2 || button.children.length > 3 || text.tagName !== 'SPAN' || text.children.length) return null;
    if (shortcut && (shortcut.tagName !== 'SPAN' || shortcut.getAttribute('aria-hidden') !== 'true' || shortcut.querySelector('button, a, input'))) return null;
    const caption = text.textContent.trim(), action = actionFor(caption, labels);
    const plugin = action === 'reveal' ? REVEAL_PLUGIN : WORKSPACE_PLUGIN;
    if (!action || entries[action] || !knownMenuIcon(icon, taggedOutlet ? plugin : null)) return null;
    entries[action] = { button, wrapper, icon, text, caption };
  }
  const { rename, remove, archive } = entries;
  // Neither Archive all sessions nor Edit workspace shipped in the untagged legacy menu.
  if (!rename || !remove || ((archive || labels.requiresTaggedOutlet) && !taggedOutlet)) return null;
  let insertionAnchor = remove.wrapper;
  let preceding = insertionAnchor.previousElementSibling;
  // Revalidation may find our old row between the native separator and Delete.
  if (ownedButton && preceding === ownedButton.parentElement) preceding = preceding.previousElementSibling;
  if (preceding?.getAttribute('role') === 'separator') insertionAnchor = preceding;
  // Prefer immediately after Rename or Edit workspace; keep the legacy anchor if terminal.
  let following = rename.wrapper.nextElementSibling;
  if (ownedButton && following === ownedButton.parentElement) following = following.nextElementSibling;
  if (following) insertionAnchor = following;
  return { rename, remove, insertionAnchor };
}

export function insertAppearanceItem(menu, id, label, onClick, labels) {
  const parts = workspaceMenuParts(menu, labels);
  if (!parts) return null;
  const doc = menu.ownerDocument;
  const { button: rename, icon: iconTemplate, text: labelTemplate } = parts.rename;
  const wrapper = doc.createElement('div'); wrapper.className = rename.parentElement.className;
  wrapper.setAttribute('data-wsp-owned', ''); wrapper.dataset.wspMenuWrapper = id;
  const button = doc.createElement('button');
  button.type = 'button'; button.setAttribute('role', 'menuitem'); button.setAttribute('data-wsp-owned', ''); button.dataset.wspMenu = id;
  button.className = rename.className;
  const icon = doc.createElement('span'); icon.className = iconTemplate.className; icon.setAttribute('aria-hidden','true'); icon.innerHTML = APPEARANCE_BRUSH_SVG;
  const text = doc.createElement('span'); text.className = labelTemplate.className; text.textContent = label;
  button.append(icon, text); button.addEventListener('click', onClick); wrapper.append(button);
  parts.insertionAnchor.before(wrapper);
  return button;
}
