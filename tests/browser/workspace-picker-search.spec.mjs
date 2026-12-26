import { test, expect } from '@playwright/test';
import { build } from 'esbuild';

let fixture;
test.beforeAll(async () => {
  fixture = (await build({ entryPoints: ['tests/workspace-picker-fixture.js'], bundle: true, format: 'iife', platform: 'browser', write: false })).outputFiles[0].text;
});

const red = { workspaceId: 'a', title: 'Red', path: '/folder1/Red', sessionIds: ['s1'] };
const blue = { workspaceId: 'b', title: 'Blue', path: '/folder2/Blue', sessionIds: [] };
const duplicates = [{ ...red, suffix: 'folder1/Red' }, { ...blue, title: 'Red', path: '/folder2/Red', suffix: 'folder2/Red' }];
const icons = page => page.locator('#pick-menu .wsp-workspace-picker-icon');
const chipIcon = page => page.locator('#chip .wsp-workspace-picker-icon');

async function open(page, items, searchable = true) {
  await page.route('http://fixture.test/**', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>svg,.native-icon{width:16px;height:16px}button,.native-icon{display:inline-flex;align-items:center;gap:6px}</style>
    <div data-conversation-content data-conversation-session="s1"><div>
      <button id="chip" aria-haspopup="menu" aria-expanded="false"><svg/><span id="chip-label">Red</span><svg/></button>
      <div data-slot="conversation.hero.workspace"></div>
    </div></div>` }));
  await page.goto('http://fixture.test/');
  await page.addScriptTag({ content: fixture });
  await page.evaluate(({ items, searchable }) => {
    const { prefs, list } = window.fixture;
    list.set({ phase: 'ready', items: items.map(({ suffix, ...workspace }) => workspace) });
    prefs.save('a', { kind: 'emoji', emoji: '🍎' });
    prefs.save('b', { kind: 'emoji', emoji: '🐳' });
    prefs.save('c', { kind: 'emoji', emoji: '🌲' });
    window.fixture.mount();
    const chip = document.querySelector('#chip');
    chip.addEventListener('click', () => {
      const menu = document.querySelector('#pick-menu');
      const viewport = menu.querySelector('[role="presentation"]');
      const rows = [...viewport.children];
      // WorkspacePickFlow computes suffixes before filtering. The tooltip is the full path.
      rows.forEach((row, i) => {
        const { workspaceId, suffix, path } = items[i];
        row.querySelector('button').addEventListener('click', () => { window.picked = workspaceId; });
        // Only the selected row has a trailing SVG, distinct from its leading folder.
        if (i !== 0) row.querySelector('.check').remove();
        if (!suffix) return;
        const label = row.querySelector('.native-label'), title = label.textContent;
        label.innerHTML = '<span><span></span> <span></span></span>';
        const group = label.firstChild;
        group.title = path;
        group.firstChild.textContent = title;
        group.lastChild.textContent = suffix;
      });
      if (!searchable) {
        menu.style.cssText = 'position:fixed;left:8px;top:44px';
        return;
      }
      // Since 0.2.3-alpha.1 the portaled card owns the search field and a nested menu.
      const popup = document.createElement('div');
      popup.setAttribute('data-menu-popup', '');
      chip.style.setProperty('anchor-name', '--dsh-menu-trigger-x');
      popup.style.setProperty('position-anchor', '--dsh-menu-trigger-x');
      popup.innerHTML = '<div data-search-field><input type="text" role="searchbox"></div>';
      popup.prepend(menu.firstElementChild);
      menu.replaceWith(popup);
      popup.append(menu);
      window.renderResults = (query, indices) => {
        popup.querySelector('input').value = query;
        viewport.replaceChildren(...indices.map(i => rows[i]));
      };
      window.rows = rows;
    });
  }, { items, searchable });
  await page.locator('#chip').click();
}

// A retained keyed button still carries its pre-filter icon until the adapter's next frame.
async function settle(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function results(page, query, ...indices) {
  await page.evaluate(args => window.renderResults(...args), [query, indices]);
  await settle(page);
}

async function showSessionMark(page) {
  await page.locator('#chip').evaluate(chip => {
    chip.setAttribute('aria-label', 'Choose workspace');
    chip.setAttribute('aria-labelledby', 'chip-mark chip');
    // React inserts the new mark before its existing folder, not before Tinker's sibling.
    chip.querySelector(':scope > svg').insertAdjacentHTML('beforebegin', '<span id="chip-mark"><svg/>Red</span>');
  });
  await settle(page);
}

test('a 0.4 workspace mark is not the chip label or the folder', async ({ page }) => {
  await open(page, duplicates);
  await expect(chipIcon(page)).toHaveText('🍎');
  await showSessionMark(page);
  await expect(chipIcon(page)).toHaveText('🍎');
  await expect(page.locator('#chip-mark svg')).toBeVisible();
  await expect(page.locator('#chip-mark + .wsp-workspace-picker-icon')).toBeVisible();
  await expect(page.locator('#chip > svg').first()).toBeHidden();
  await expect(page.locator('#chip > svg').last()).toBeVisible();
  await page.locator('#chip-mark').evaluate(mark => { mark.lastChild.data = 'Remote'; });
  await settle(page);
  await expect(chipIcon(page)).toHaveText('🍎');
  await expect(page.locator('#chip')).toHaveAccessibleName('Remote Choose workspace');
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await results(page, 'folder2', 1);
  await expect(icons(page)).toHaveText(['🐳']);
  await expect(chipIcon(page)).toHaveText('🍎');
  await page.evaluate(() => window.fixture.confirm('b', 's2'));
  await expect(chipIcon(page)).toHaveText('🐳');
  await page.locator('#chip').evaluate(chip => chip.removeAttribute('aria-labelledby'));
  await expect(chipIcon(page)).toHaveCount(0);
  await expect(page.locator('#chip > svg').first()).toBeVisible();
});

for (const activation of ['click', 'Enter']) {
  test(`identical names and main folders leave a pending pick undecorated (${activation})`, async ({ page }) => {
    const shared = { ...red, suffix: red.path };
    await open(page, [shared, { ...shared, workspaceId: 'b', sessionIds: [] }]);
    await settle(page);
    await expect(icons(page)).toHaveCount(0);
    await expect(chipIcon(page)).toHaveText('🍎');
    const row = page.getByRole('menuitem').nth(1);
    if (activation === 'Enter') await row.press('Enter');
    else await row.click();
    expect(await page.evaluate(() => window.picked)).toBe('b');
    await settle(page);
    await expect(chipIcon(page)).toHaveCount(0);
    await page.evaluate(() => window.fixture.confirm('b', 's2'));
    await expect(chipIcon(page)).toHaveText('🐳');
  });
}

test('a restored session mark confirms the original workspace after a rejected ambiguous pick', async ({ page }) => {
  const shared = { ...red, suffix: red.path };
  await open(page, [shared, { ...shared, workspaceId: 'b', sessionIds: [] }]);
  await showSessionMark(page);
  await page.getByRole('menuitem').nth(1).evaluate(row => {
    row.click();
    document.querySelector('#chip-mark').remove();
    document.querySelector('#chip').removeAttribute('aria-labelledby');
  });
  await settle(page);
  await expect(chipIcon(page)).toHaveCount(0);
  await showSessionMark(page);
  await expect(chipIcon(page)).toHaveText('🍎');
});

test('choosing the checked row among identical workspaces keeps its confirmed icon', async ({ page }) => {
  const shared = { ...red, suffix: red.path };
  await open(page, [shared, { ...shared, workspaceId: 'b', sessionIds: [] }]);
  await page.getByRole('menuitem').first().press('Enter');
  await settle(page);
  await expect(chipIcon(page)).toHaveText('🍎');
});

test('filtering two workspaces down to the second keeps its icon, native selection and footer', async ({ page }) => {
  await open(page, [red, blue]);
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await expect(page.getByRole('menuitem', { name: 'Red' }).locator(':scope > svg.check')).toBeVisible();
  await results(page, 'blue', 1);
  await expect(icons(page)).toHaveText(['🐳']);
  await expect(page.getByRole('menuitem', { name: 'Add workspace' }).locator('svg')).toBeVisible();
  await page.getByRole('menuitem', { name: 'Blue' }).click();
  expect(await page.evaluate(() => window.picked)).toBe('b');
  await expect(chipIcon(page)).toHaveCount(0);
  await page.evaluate(() => window.fixture.confirm('b', 's2'));
  await expect(chipIcon(page)).toHaveText('🐳');
});

test('ranked, empty, cleared and remounted results use IDs, not previous positions', async ({ page }) => {
  await open(page, [{ ...red, path: '/Blue/Red' }, blue]);
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await results(page, 'blue', 1, 0);
  await expect(icons(page)).toHaveText(['🐳', '🍎']);
  await results(page, 'unknown');
  await expect(icons(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.rows.every(row => !row.querySelector('[data-wsp-owned]') && !row.querySelector('.folder').style.display))).toBe(true);
  await results(page, '', 0, 1);
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await results(page, 'folder2', 1);
  await page.locator('.native-icon').evaluate(el => { el.innerHTML = '<svg class="folder" style="display:block"/>'; });
  await expect(icons(page)).toHaveText(['🐳']);
  await page.evaluate(() => window.fixture.dispose());
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('.native-icon .folder')).toHaveCSS('display', 'block');
});

for (const searchable of [false, true]) {
  test(`full paths distinguish duplicate names from a literal suffixed title (${searchable ? 'search' : 'legacy'})`, async ({ page }) => {
    const collision = { workspaceId: 'c', title: 'Red folder2/Red', path: '/elsewhere', sessionIds: [] };
    await open(page, [...duplicates, collision], searchable);
    await expect(icons(page)).toHaveText(['🍎', '🐳', '🌲']);
    if (!searchable) return;
    await results(page, 'folder2', 2, 1);
    await expect(icons(page)).toHaveText(['🌲', '🐳']);
    await results(page, '/folder2', 1);
    await expect(icons(page)).toHaveText(['🐳']);
    await page.locator('#pick-menu .native-label').click();
    expect(await page.evaluate(() => window.picked)).toBe('b');
    await settle(page);
    await expect(chipIcon(page)).toHaveCount(0);
    await page.evaluate(() => window.fixture.confirm('b', 's2'));
    await expect(chipIcon(page)).toHaveText('🐳');
  });
}

test('Windows paths keep the shortest native suffix and selected check under filtering', async ({ page }) => {
  await open(page, [
    { ...red, path: 'C:\\work\\one\\Red', suffix: 'one\\Red' },
    { ...blue, title: 'Red', path: 'D:\\work\\two\\Red', suffix: 'two\\Red' },
    { ...blue, workspaceId: 'c', title: 'Red', path: 'C:\\work\\leaf', suffix: 'leaf' },
  ]);
  await expect(icons(page)).toHaveText(['🍎', '🐳', '🌲']);
  await results(page, 'one', 0);
  await expect(icons(page)).toHaveText(['🍎']);
  await expect(page.locator('#pick-menu button > svg.check')).toBeVisible();
  await results(page, 'leaf', 2);
  await expect(icons(page)).toHaveText(['🌲']);
  await expect(page.locator('#pick-menu button > svg.check')).toHaveCount(0);
});

test('missing or inconsistent duplicate identity restores native folders instead of guessing', async ({ page }) => {
  await open(page, duplicates);
  await results(page, 'folder2', 1);
  await expect(icons(page)).toHaveText(['🐳']);
  const detail = page.locator('.native-label > span');
  await detail.evaluate(el => { el.title = '/folder1/Red'; });
  await expect(icons(page)).toHaveCount(0);
  await detail.evaluate(el => { el.title = '/folder2/Red'; });
  await expect(icons(page)).toHaveText(['🐳']);
  await page.locator('.native-label').evaluate(el => { el.textContent = 'Red'; });
  await expect(icons(page)).toHaveCount(0);
  await expect(page.locator('.native-icon .folder')).toBeVisible();
  await results(page, '', 0, 1);
  await page.locator('.native-label').first().evaluate(el => { el.textContent = 'Red'; });
  await settle(page);
  await expect(icons(page)).toHaveCount(0);
});

test('same-name results index paths once per scan and reject a repeated full path', async ({ page }) => {
  const peers = Array.from({ length: 30 }, (_, i) => ({
    ...red, workspaceId: `peer-${i}`, sessionIds: [], path: `/more/${i}/Red`, suffix: `${i}/Red`,
  }));
  await open(page, [...duplicates, ...peers]);
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await page.evaluate(() => {
    window.reads = 0;
    window.fixture.list.set(({ items }) => ({ phase: 'ready', items: items.map(({ path, ...item }) => ({
      ...item, get path() { window.reads++; return path; },
    })) }));
  });
  await settle(page);
  const reads = await page.evaluate(() => window.reads);
  expect(reads).toBeGreaterThan(0);
  expect(reads).toBeLessThanOrEqual((peers.length + 2) * 2);
  await results(page, 'folder2', 1);
  await expect(icons(page)).toHaveText(['🐳']);
  await page.evaluate(() => window.fixture.list.set(({ items }) => ({
    phase: 'ready', items: [...items, { ...items[1], workspaceId: 'ambiguous' }],
  })));
  await expect(icons(page)).toHaveCount(0);
  await expect(page.locator('.native-icon .folder')).toBeVisible();
});

test('a reordered old picker with identical captions waits for a consistent snapshot', async ({ page }) => {
  await open(page, [red, { ...blue, title: 'Red' }], false);
  await expect(icons(page)).toHaveText(['🍎', '🐳']);
  await page.locator('#pick-menu > [role="presentation"]').first().evaluate(view => view.prepend(view.lastElementChild));
  await settle(page);
  await expect(icons(page)).toHaveCount(0);
  await page.evaluate(() => window.fixture.list.set(({ items }) => ({ phase: 'ready', items: [...items].reverse() })));
  await expect(icons(page)).toHaveText(['🐳', '🍎']);
});

test('a search popup linked to another trigger cannot take over a picker', async ({ page }) => {
  await open(page, [red, blue]);
  await expect(icons(page)).toHaveCount(2);
  await page.evaluate(() => {
    const other = document.querySelector('[data-menu-popup]');
    other.style.setProperty('position-anchor', '--another-trigger');
    window.renderResults('blue', [1]);
  });
  await settle(page);
  await expect(icons(page)).toHaveCount(0);
});
