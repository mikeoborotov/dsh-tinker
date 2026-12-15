import { expect } from '@playwright/test';

// Measure before any locator screenshot can scroll the control into view.
// A visible border box does not guarantee that the outer focus ring fits.
export async function outlineMetrics(element) {
  return element.evaluate(node => {
    const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
    const width = parseFloat(style.outlineWidth) || 0, offset = parseFloat(style.outlineOffset) || 0;
    const visible = width > 0 && !['none', 'hidden'].includes(style.outlineStyle) && style.outlineColor !== 'rgba(0, 0, 0, 0)';
    const extension = visible ? Math.max(0, width + offset) : 0;
    const paint = { left: rect.left - extension, top: rect.top - extension, right: rect.right + extension, bottom: rect.bottom + extension };
    const ancestors = [];
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const css = getComputedStyle(parent), box = parent.getBoundingClientRect();
      const clipX = /^(hidden|clip|scroll|auto)$/.test(css.overflowX), clipY = /^(hidden|clip|scroll|auto)$/.test(css.overflowY);
      const paintContainment = /\b(paint|strict|content)\b/.test(css.contain);
      if (!clipX && !clipY && !paintContainment) continue;
      const clip = { left: box.left + parent.clientLeft, top: box.top + parent.clientTop,
        right: box.left + parent.clientLeft + parent.clientWidth, bottom: box.top + parent.clientTop + parent.clientHeight };
      const loss = { left: clipX || paintContainment ? Math.max(0, clip.left - paint.left) : 0,
        right: clipX || paintContainment ? Math.max(0, paint.right - clip.right) : 0,
        top: clipY || paintContainment ? Math.max(0, clip.top - paint.top) : 0,
        bottom: clipY || paintContainment ? Math.max(0, paint.bottom - clip.bottom) : 0 };
      ancestors.push({ label: parent.tagName + (parent.id ? '#' + parent.id : '') + '.' + String(parent.className).replace(/\s+/g, '.'),
        overflowX: css.overflowX, overflowY: css.overflowY, contain: css.contain, clip, loss });
    }
    return { value: node.getAttribute('aria-label'), tag: node.tagName, focusVisible: node.matches(':focus-visible'),
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      outline: { visible, width, offset, style: style.outlineStyle, color: style.outlineColor }, paint, ancestors,
      viewportGap: Math.min(paint.left, paint.top, innerWidth - paint.right, innerHeight - paint.bottom),
      clipped: ancestors.filter(item => Object.values(item.loss).some(value => value > .5)) };
  });
}

export async function checkFocusRing(control, label, minOffset = 0) {
  await expect(control, label).toBeFocused();
  const { focusVisible, outline, clipped, viewportGap } = await outlineMetrics(control);
  expect(focusVisible && outline.visible, label).toBe(true);
  expect(outline.width, label).toBeGreaterThanOrEqual(2);
  expect(outline.offset, label).toBeGreaterThanOrEqual(minOffset);
  expect.soft(viewportGap, label).toBeGreaterThanOrEqual(-.5);
  expect.soft(clipped, label).toEqual([]);
}
