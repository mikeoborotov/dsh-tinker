import { expect } from '@playwright/test';

// Measure the mounted shell, not just the plugin's requested CSS dimensions.
export async function checkWorkspaceGeometry(page) {
  const editor = page.locator('.wsp-appearance-editor');
  await expect(editor.locator('.wsp-choice-grid button').first()).toBeVisible();
  const metrics = await editor.evaluate(async panel => {
    const dialog = panel.closest('[role="dialog"]');
    const grid = panel.querySelector('.wsp-choice-grid');
    await document.fonts.ready;
    const buttons = [...grid.querySelectorAll('button')];
    const boxes = buttons.map(button => button.getBoundingClientRect());
    const invalid = [];
    buttons.forEach((button, i) => {
      const box = boxes[i], icon = button.querySelector('svg')?.getBoundingClientRect();
      if (!icon?.width || !icon.height || icon.left < box.left - 1 || icon.right > box.right + 1 ||
          icon.top < box.top - 1 || icon.bottom > box.bottom + 1 ||
          boxes.slice(0, i).some(other => box.left < other.right && other.left < box.right &&
            box.top < other.bottom && other.top < box.bottom)) invalid.push(i);
    });
    return {
      desktop: matchMedia('(min-width: 840px)').matches,
      dialog: dialog.offsetWidth, editor: panel.clientWidth, search: panel.querySelector('#wsp-icon-search').offsetWidth,
      columns: boxes.filter(box => Math.abs(box.top - boxes[0].top) < 1).length,
      expectedColumns: matchMedia('(max-width: 640px)').matches ? 6 : 8,
      overflow: Math.max(...[panel, grid].map(node => node.scrollWidth - node.clientWidth)), invalid,
    };
  });
  if (metrics.desktop) {
    expect(metrics.dialog, 'Workspace appearance width').toBe(760);
    expect(metrics.editor).toBeGreaterThan(400);
  }
  expect(metrics.search).toBeGreaterThanOrEqual(metrics.editor - 10);
  expect(metrics.columns).toBe(metrics.expectedColumns);
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  expect(metrics.invalid, 'Overlapping buttons or icons outside their buttons').toEqual([]);
}
