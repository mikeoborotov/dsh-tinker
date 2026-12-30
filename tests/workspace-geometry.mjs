import { expect } from '@playwright/test';

// Measure the mounted shell, including its native insets and real scrollbar widths.
export async function checkWorkspaceGeometry(page, mode = 'filled') {
  const editor = page.locator('.wsp-appearance-editor');
  const flow = editor.locator('.wsp-flow[role="region"]');
  await expect(flow.locator('section[data-category]')).toHaveCount(mode === 'emoji' ? 9 : 18);
  await expect(flow.locator('button.wsp-choice').first()).toBeVisible();
  const issues = await editor.evaluate(async (panel, mode) => {
    await document.fonts.ready;
    const dialog = panel.closest('[role="dialog"]');
    const layer = dialog.parentElement, insets = getComputedStyle(layer);
    const flow = panel.querySelector('.wsp-flow');
    const area = flow.getBoundingClientRect();
    const search = panel.querySelector(mode === 'emoji' ? '#wsp-emoji-search' : '#wsp-icon-search').getBoundingClientRect();
    const tools = panel.querySelector('.wsp-flow-tools');
    const jump = tools.querySelector('.wsp-jump').getBoundingClientRect();
    const invalid = [];
    const check = (label, actual, expected) => {
      if (!(Math.abs(actual - expected) <= 1)) invalid.push({ label, actual, expected });
    };
    check('dialog width', dialog.offsetWidth, Math.min(920, layer.clientWidth - parseFloat(insets.paddingLeft) - parseFloat(insets.paddingRight)));
    check('dialog height', dialog.offsetHeight, Math.min(740, layer.clientHeight - parseFloat(insets.paddingTop) - parseFloat(insets.paddingBottom)));
    if (dialog.offsetWidth === 920 && area.width < 600) invalid.push(`Narrow desktop catalog: ${area.width}`);
    check('catalog width', area.width, panel.clientWidth - 8);
    check('search left', search.left, area.left);
    if (mode === 'emoji') check('search right', search.right, area.right);
    else {
      const style = panel.querySelector('.wsp-style-trigger').getBoundingClientRect();
      check('style right', style.right, area.right);
      check('style width', style.width, innerWidth <= 420 ? 126 : innerWidth <= 760 ? 144 : 174);
      check('filter gap', style.left - search.right, innerWidth <= 760 ? 8 : 12);
      check('filter top', style.top, search.top);
      check('filter height', style.height, search.height);
    }
    if (search.width <= 0 || search.bottom > jump.top || jump.bottom > area.top || area.height < 132 || flow.scrollHeight <= flow.clientHeight) {
      invalid.push('Expected filters, navigation and one scrollable catalog in order');
    }
    if (tools.firstElementChild.getBoundingClientRect().right > jump.left) invalid.push('Navigation overlaps the results label');
    for (const node of [panel, flow]) {
      if (node.scrollWidth > node.clientWidth + 1) invalid.push(`Horizontal overflow: ${node.className}`);
    }

    let bottom = -Infinity;
    for (const section of flow.querySelectorAll('section[data-category]')) {
      const category = section.dataset.category, heading = section.querySelector('h3');
      const title = heading.getBoundingClientRect(), glyph = heading.querySelector('svg').getBoundingClientRect();
      const count = heading.lastElementChild.getBoundingClientRect();
      const lines = ['::before', '::after'].map(pseudo => getComputedStyle(heading, pseudo));
      if (getComputedStyle(heading).position !== 'sticky' || title.top < bottom || !glyph.width || !count.width ||
          lines.some(line => line.content === 'none' || line.height !== '1px' || line.flexGrow !== '1')) {
        invalid.push(`Missing, overlapping or unpinned heading: ${category}`);
      }
      check(`${category} heading center`, (glyph.left + count.right) / 2, (title.left + title.right) / 2);
      const grid = section.querySelector('.wsp-choice-grid'), bounds = grid.getBoundingClientRect();
      const buttons = grid.querySelectorAll('button.wsp-choice');
      const usable = grid.clientWidth - 4; // Two pixels of focus clearance on each side.
      const columns = innerWidth <= 420 ? 6 : 2 * Math.floor((usable + 6) / (2 * (44 + 6)));
      if (!buttons.length || columns < 2 || grid.scrollWidth > grid.clientWidth + 1 || grid.scrollHeight > grid.clientHeight + 1 ||
          (mode === 'all' && buttons.length % 2)) invalid.push(`Clipped or incomplete grid: ${category}`);

      // Row-major order lets us check every cell against the previous right edge and
      // the entire previous row's bottom edge without comparing all pairs of buttons.
      bottom = title.bottom;
      let rowTop, right;
      for (let i = 0; i < buttons.length; i++) {
        const button = buttons[i], box = button.getBoundingClientRect();
        if (i % columns === 0) {
          if (box.top < bottom || Math.abs(box.left - bounds.left - 2) > 1) invalid.push(`${category} row start ${i}`);
          rowTop = box.top;
          right = bounds.left;
        }
        if (box.top !== rowTop || box.left < right || !box.width || !box.height || box.right > bounds.right || box.bottom > bounds.bottom ||
            ((i + 1) % columns === 0 && Math.abs(box.right - bounds.right + 2) > 1)) invalid.push(`${category} cell ${i}`);
        right = box.right;
        bottom = Math.max(bottom, box.bottom);
        if (mode === 'emoji') continue;
        const icon = button.querySelector('svg')?.getBoundingClientRect();
        if (!icon?.width || !icon.height || icon.left < box.left - 1 || icon.right > box.right + 1 ||
            icon.top < box.top - 1 || icon.bottom > box.bottom + 1) invalid.push(`${category} clipped icon ${i}`);
        const outline = mode === 'all' && i % 2 === 1;
        if (!button.dataset.id || button.dataset.id.startsWith('ph:regular:') !== outline) invalid.push(`${category} wrong style ${i}`);
        if (outline) {
          const filled = buttons[i - 1];
          if (!filled.title.endsWith(' (filled)') || button.title !== filled.title.replace(/ \(filled\)$/, ' (outline)') ||
              filled.dataset.id === button.dataset.id) invalid.push(`${category} mismatched pair ${i - 1}/${i}`);
        }
      }
    }
    return invalid.slice(0, 10);
  }, mode);
  expect(issues, `${mode} workspace layout at ${page.viewportSize().width}px`).toEqual([]);
}

// Exercise the real Tab sequence: never focus the destination on behalf of the editor.
export async function checkLastCategoryJump(page, kind) {
  const emoji = kind === 'emoji', label = emoji ? 'Flags' : 'Arrows';
  const flow = page.locator('.wsp-flow[role="region"]');
  const sections = flow.locator('section[data-category]');
  const menu = page.locator(`.wsp-${kind}-category-menu`);
  await page.locator('.wsp-flow-tools').getByRole('button', { name: 'Jump to category', exact: true }).press('ArrowDown');
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: label, exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menu).toHaveCount(0);
  await expect(sections).toHaveCount(emoji ? 9 : 18);
  const section = sections.last(), heading = section.locator('h3');
  await expect(section).toHaveAttribute('data-category', emoji ? 'flags' : 'ARROWS');
  await expect(heading).toHaveAccessibleName(label);
  await expect(heading).toHaveAttribute('tabindex', '-1');
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  expect(Math.abs((await heading.boundingBox()).y - (await flow.boundingBox()).y)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Tab');
  const first = section.locator('button.wsp-choice').first();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport({ ratio: 1 });
  if (emoji) await expect(first).toHaveAttribute('data-emoji-shown');
  const title = await heading.boundingBox();
  expect((await first.boundingBox()).y).toBeGreaterThanOrEqual(title.y + title.height);
  return first;
}
