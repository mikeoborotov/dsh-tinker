import { fillAppearance } from './icons.js';

const OWNED = 'data-wsp-owned';
const AMBIGUOUS = Symbol('shared workspace title and path');
// RC.2 renders a stable slot outlet beside the hero chip; its menu is portaled.
const SLOT = '[data-slot="conversation.hero.workspace"]';
export function createWorkspacePickerAdapter({ document: doc, preferences, workspaces, defaultName = () => 'Default workspace' }) {
  const displayTitle = workspace => workspace.title === 'default-workspace' ? defaultName() : workspace.title;
  const win = doc.defaultView, records = new Map(), pending = new Map(), expanded = new Map();
  // Menu rows are keyed by workspaceId. A retained button cannot become a different Workspace.
  const rowIds = new WeakMap();
  let knownMenus = new Set(doc.querySelectorAll('[role="menu"]'));
  let disposed = false, frame = 0, opening = null;
  function schedule() { if (!disposed && !frame) frame = win.requestAnimationFrame(() => { frame = 0; scan(); }); }
  function restore(target) {
    const record = records.get(target); if (!record) return;
    record.icon.remove(); if (record.original.style.display === 'none') record.original.style.display = record.display;
    records.delete(target);
  }
  function decorate(target, original, id, menu = false) {
    const appearance = id && preferences.getSnapshot().features.workspaces && preferences.appearance(id);
    let record = records.get(target);
    if (record && (record.original !== original || record.icon.parentElement !== target)) { restore(target); record = null; }
    if (!appearance || !original) { restore(target); return; }
    if (!record) {
      const icon = doc.createElement('span'); icon.className = 'wsp-icon wsp-workspace-picker-icon' + (menu ? ' wsp-workspace-picker-menu-icon' : '');
      icon.setAttribute(OWNED, ''); icon.setAttribute('aria-hidden','true');
      record = { original, display: original.style.display, icon, signature: '' }; records.set(target,record);
    }
    // React can insert a session mark immediately before its folder after the first render.
    if (record.icon.nextElementSibling !== original) original.before(record.icon);
    original.style.display = 'none';
    const signature = JSON.stringify(appearance);
    if (record.signature !== signature) { fillAppearance(record.icon,appearance); record.signature = signature; }
  }
  function owners() {
    return [...doc.querySelectorAll(SLOT)].map(slot => {
      const root = slot.closest('[data-conversation-content]');
      const buttons = slot.parentElement?.querySelectorAll(':scope > button[aria-haspopup="menu"][aria-expanded]');
      if (!root || buttons?.length !== 1) return null;
      const trigger = buttons[0], icon = records.get(trigger)?.icon;
      const parts = [...trigger.children].filter(child => child !== icon);
      // Since 0.4 a session mark can precede the folder. Its text is not the workspace title.
      if (trigger.hasAttribute('aria-labelledby')) {
        const mark = parts.shift();
        if (!trigger.id || !mark?.matches('span') || mark.id !== `${trigger.id}-mark`
          || trigger.getAttribute('aria-labelledby') !== `${mark.id} ${trigger.id}`) return null;
      }
      const [original, label, chevron] = parts;
      if (parts.length !== 3 || !original.matches('svg') || !label.matches('span') || label.children.length || !chevron.matches('svg')) return null;
      return { root, trigger, original, label };
    }).filter(Boolean);
  }
  function resolveLabel(label, byTitle, orderedItem) {
    if (!label.children.length) {
      // Older pickers have no search and render the complete snapshot, including plain duplicates.
      if (orderedItem) return label.textContent === displayTitle(orderedItem) ? orderedItem : null;
      return byTitle.get(label.textContent)?.unique ?? null;
    }
    // Same-name rows carry a full path in the tooltip. Never parse a concatenated caption:
    // the title of another workspace may literally include that space and path suffix.
    const detail = label.firstElementChild;
    if (label.childNodes.length !== 1 || !detail.matches('span[title]') || detail.children.length !== 2) return null;
    const [title, suffix] = detail.children, path = detail.title, tail = suffix.textContent;
    if (!title.matches('span') || !suffix.matches('span') || title.children.length || suffix.children.length
      || detail.textContent !== title.textContent + ' ' + tail || !tail || !path.endsWith(tail)
      || (path !== tail && !/[\\/]/.test(path[path.length - tail.length - 1]))) return null;
    return byTitle.get(title.textContent)?.paths?.get(path) ?? null;
  }
  function menuRows(menu, items, trigger) {
    const viewport = menu.querySelector(':scope > div[role="presentation"]');
    if (!viewport) return null;
    // Since 0.2.3-alpha.1 the search field and the results menu share an anchored portal.
    const popup = menu.parentElement?.matches('[data-menu-popup]') ? menu.parentElement : null;
    const anchor = (popup ?? menu).style.getPropertyValue('position-anchor');
    if (anchor !== trigger.style.getPropertyValue('anchor-name')) return null;
    if (popup && (!anchor || !popup.querySelector(':scope > [data-search-field] > input[role="searchbox"]'))) return null;
    const buttons = [...viewport.querySelectorAll('button[role="menuitem"]')].filter(b => b.closest('[role="menu"]') === menu);
    if (!buttons.length || buttons.length > items.length || (!popup && buttons.length !== items.length)) return null;
    const byTitle = new Map(), seen = new Set(), rows = [];
    for (const item of items) {
      const title = displayTitle(item);
      const group = byTitle.get(title);
      if (!group) { byTitle.set(title, { unique: item }); continue; }
      // Only duplicate titles need a path index. Repeated paths stay ambiguous.
      if (group.unique) {
        group.paths = new Map([[group.unique.path, group.unique]]);
        group.unique = null;
      }
      const path = item.path;
      group.paths.set(path, group.paths.has(path) ? AMBIGUOUS : item);
    }
    for (const [index, button] of buttons.entries()) {
      const [icon, label, check] = button.children;
      const original = icon?.querySelector(':scope > svg');
      if (!original || icon.tagName !== 'SPAN' || label?.tagName !== 'SPAN' || button.hasAttribute('aria-haspopup')
        || button.children.length > 3 || (check && !check.matches('svg'))) return null;
      const item = resolveLabel(label, byTitle, popup ? null : items[index]);
      if (popup && item === AMBIGUOUS) {
        // A pick can still change the session, even though neither row identifies a workspace.
        rows.push({ button, id: null, selected: !!check });
        continue;
      }
      const id = item?.workspaceId;
      if (!id || seen.has(id) || (!popup && item !== items[index]) || (rowIds.has(button) && rowIds.get(button) !== id)) return null;
      seen.add(id);
      rows.push({button, icon, original, id});
    }
    return rows;
  }
  function openRows(items) {
    if (!opening || opening.owner.trigger.getAttribute('aria-expanded') !== 'true') return null;
    let found = null;
    for (const menu of doc.querySelectorAll('[role="menu"]')) {
      if (opening.existing.has(menu) || menu.getBoundingClientRect().height <= 0) continue;
      const rows = menuRows(menu, items, opening.owner.trigger);
      if (!rows) continue;
      if (found) return null;
      found = rows;
    }
    return found;
  }
  function scan() {
    const snapshot = workspaces.list.getSnapshot();
    const items = snapshot?.phase === 'ready' ? snapshot.items : [], live = new Set();
    const currentOwners = owners();
    // The inert prompt can request this picker without clicking the chip.
    // Track the native closed->open signal, using the menu baseline from before that transition.
    const newlyOpened = currentOwners.filter(o => expanded.get(o.trigger) === false && o.trigger.getAttribute('aria-expanded') === 'true');
    if (!opening && newlyOpened.length === 1) opening = {owner:newlyOpened[0],existing:knownMenus};
    for (const owner of currentOwners) {
      expanded.set(owner.trigger,owner.trigger.getAttribute('aria-expanded') === 'true');
      const {root,trigger,original,label} = owner, sessionId = root.getAttribute('data-conversation-session');
      const matches = sessionId ? items.filter(w => w.sessionIds?.includes(sessionId)) : [];
      const workspace = matches.length === 1 ? matches[0] : null;
      const transition = pending.get(root);
      // The validated session mark is absent while a pick is pending. It can return on rejection.
      if (transition && (workspace?.workspaceId === transition.id || sessionId !== transition.sessionId
        || trigger.hasAttribute('aria-labelledby'))) pending.delete(root);
      // During owner-private pending selection show the native folder until the list confirms identity.
      const id = !pending.has(root) && workspace && label.textContent === displayTitle(workspace) ? workspace.workspaceId : null;
      decorate(trigger,original,id);live.add(trigger);
    }
    for (const root of pending.keys()) if (!root.isConnected) pending.delete(root);
    if (opening && (!currentOwners.some(o => o.trigger === opening.owner.trigger) || !expanded.get(opening.owner.trigger))) opening = null;
    const rows = openRows(items);
    if (rows?.every(row => row.id)) {
      for (const row of rows) {
        rowIds.set(row.button, row.id);
        decorate(row.icon,row.original,row.id,true);live.add(row.icon);
      }
    }
    for (const target of records.keys()) if (!live.has(target) || !target.isConnected) restore(target);
    for (const trigger of expanded.keys()) if (!trigger.isConnected) expanded.delete(trigger);
    knownMenus = new Set(doc.querySelectorAll('[role="menu"]'));
  }
  function onClick(event) {
    const button = event.target instanceof win.Element ? event.target.closest('button') : null;
    if (!button) return;
    const owner = owners().find(o => o.trigger === button);
    if (owner) {
      // Reopening is not evidence that an owner-private pending selection has settled.
      opening = {owner,existing:new Set(doc.querySelectorAll('[role="menu"]'))};schedule();return;
    }
    // Revalidate the current results at the click boundary, not a saved positional index.
    if (opening && button.matches('[role="menuitem"]')) {
      const snapshot = workspaces.list.getSnapshot();
      const rows = snapshot?.phase === 'ready' ? openRows(snapshot.items) : null;
      const row = rows?.find(r => r.button === button);
      if (row && !row.selected && !button.disabled) {
        const {root,trigger} = opening.owner;
        pending.set(root,{id:row.id,sessionId:root.getAttribute('data-conversation-session')});restore(trigger);
        opening = null;schedule();
      }
    }
  }
  const observer = new win.MutationObserver(changes => {
    if (changes.some(r => {
      const element = r.target instanceof win.Element ? r.target : r.target.parentElement;
      if (element?.closest('[' + OWNED + ']')) return false;
      return r.type !== 'childList' || [...r.addedNodes,...r.removedNodes].some(n => !(n instanceof win.Element && n.hasAttribute(OWNED)));
    })) schedule();
  });
  observer.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-expanded','aria-labelledby','id','data-conversation-session','data-slot','title','role']});
  const unsub = [preferences.subscribe(schedule),workspaces.list.subscribe(schedule)];
  doc.addEventListener('click',onClick,true);scan();
  return {dispose() {disposed=true;observer.disconnect();win.cancelAnimationFrame(frame);unsub.forEach(fn=>fn());doc.removeEventListener('click',onClick,true);for(const target of records.keys())restore(target);pending.clear();expanded.clear();knownMenus.clear();opening=null;}};
}
