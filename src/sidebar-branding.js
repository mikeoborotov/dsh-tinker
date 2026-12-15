export const BRANDING_CSS = `
[data-wsp-brand-hidden]{display:none!important}
[data-wsp-brand-row]{height:0!important;min-height:0!important;padding:0!important;margin:0!important;flex-basis:0!important;overflow:visible!important}
html:not([data-windows-titlebar]) [data-wsp-brand-root]:has([data-wsp-brand-toggle]){position:relative}
html:not([data-windows-titlebar]) [data-wsp-brand-toggle]{position:absolute!important;right:12px;top:9px}
html:not([data-windows-titlebar]) [data-wsp-brand-root]:has([data-wsp-brand-toggle])>[data-wsp-brand-new]{margin-right:36px}
`;

// Since 0.2.2-rc.3 the sibling is a flex row. Follow only the session
// outlet and transparent forwarding layers, never an arbitrary nested action.
function sessionButton(sibling) {
  if (sibling?.tagName === 'BUTTON') return sibling;
  if (sibling?.tagName !== 'DIV' || sibling.children.length !== 1) return null;
  let slot = sibling.firstElementChild;
  if (!slot.matches('div[data-slot="sidebar.session.action"]')) return null;
  while (slot.style.display === 'contents' && slot.children.length === 1) {
    const child = slot.firstElementChild;
    if (child.tagName === 'BUTTON') return child;
    if (!child.matches('div[data-slot-children="sidebar.session.action"]')) return null;
    slot = child;
  }
  return null;
}

/** Identify the expanded brand row without guessing hashed classes or translated labels. */
export function attachSidebarBranding(marker) {
  const anchor = marker.closest('[data-slot="sidebar.brand.name"]');
  if (!anchor || anchor.tagName !== 'DIV' || anchor.style.display !== 'contents') return () => {};
  const name = anchor.parentElement, identity = name?.parentElement, brand = identity?.parentElement;
  const row = brand?.parentElement, root = row?.parentElement, sessionRow = row?.nextElementSibling;
  const newSession = sessionButton(sessionRow);
  if (name?.tagName !== 'SPAN' || identity?.tagName !== 'SPAN'
    || !['SPAN', 'BUTTON'].includes(brand?.tagName) || row?.tagName !== 'DIV'
    || !row.hasAttribute('data-window-drag') || root?.tagName !== 'DIV'
    || !newSession?.getAttribute('aria-label')?.trim() || newSession.disabled || newSession.hidden
    || newSession.type !== 'button' || !newSession.querySelector('svg')
    || identity.children.length !== 2 || identity.lastElementChild !== name
    || !identity.firstElementChild.querySelector('[data-slot="sidebar.brand.mark"] svg')
    || brand.children.length !== 1 || row.firstElementChild !== brand
    || (brand.tagName === 'BUTTON' && brand.getAttribute('aria-label') !== newSession.getAttribute('aria-label'))
    || (row.children.length !== 1 && row.children.length !== 2)
    || (row.children.length === 2 && !row.lastElementChild.matches('button[aria-label]:has(svg)'))) return () => {};
  const changes = [];
  function tag(element, attr) {
    const before = element.getAttribute(attr);
    element.setAttribute(attr, '');
    changes.push(() => {
      if (element.getAttribute(attr) !== '') return;
      if (before === null) element.removeAttribute(attr); else element.setAttribute(attr, before);
    });
  }
  tag(brand, 'data-wsp-brand-hidden'); tag(row, 'data-wsp-brand-row'); tag(root, 'data-wsp-brand-root');
  tag(sessionRow, 'data-wsp-brand-new');
  if (row.children.length === 2) tag(row.lastElementChild, 'data-wsp-brand-toggle');
  return () => { while (changes.length) changes.pop()(); };
}
