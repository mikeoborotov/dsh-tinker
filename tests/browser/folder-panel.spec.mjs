import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';
import catalog from '../../src/workspace-icons.json' with { type: 'json' };

let bundle;
test.beforeAll(async () => { bundle = await buildFixture('tests/folder-panel-fixture.jsx'); });
const row = (page, name) => page.getByRole('treeitem', { name, exact: true });
const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const calls = page => page.evaluate(() => window.fixture.calls);

async function mount(page, dark = false) {
  await page.route('https://folders.test/', route => route.fulfill({ contentType: 'text/html', body:
    `<!doctype html><body ${dark ? 'data-ds-dark-theme' : ''}><div id="panel" style="width:264px;height:640px;container-type:size"></div></body>` }));
  await page.goto('https://folders.test/');
  await page.addStyleTag({ content: bundle.css });
  await page.addScriptTag({ content: bundle.js });
  await page.evaluate(() => window.fixture.mount());
  await expect(row(page, 'Team')).toBeVisible();
}
async function expand(page) {
  for (const name of ['Team', 'Lab', 'QA']) await row(page, name).click();
}

test('folded ancestors count each chat once and show independent flag and live status in order', async ({ page }) => {
  await mount(page);
  for (const [name, total] of [['Team', 5], ['Lab', 5], ['QA', 4]]) {
    const branch = row(page, name), marks = branch.locator('.wsp-nav-counts > span');
    await expect(branch.locator('.wsp-nav-total')).toHaveText(String(total));
    await expect(marks).toHaveClass(['wsp-nav-running', 'wsp-nav-flagged', 'wsp-nav-done', 'wsp-nav-waiting', 'wsp-nav-error']);
    await expect(marks).toHaveText(['', '1', '1', '1', '1']);
    await expect(marks.first().locator('svg')).toBeVisible();
    const gapTo = async target => {
      const last = await marks.last().boundingBox();
      return (await target.boundingBox()).x - (last.x + last.width);
    };
    expect(await gapTo(branch.locator('.wsp-nav-tail .wsp-nav-glyph'))).toBeGreaterThanOrEqual(8);
    await branch.hover();
    expect(await gapTo(branch.getByRole('button').first())).toBeGreaterThanOrEqual(4);
    await branch.click();
    await expect(marks).toHaveCount(0);
    await page.mouse.move(400, 0);
  }
  await button(page, 'Collapse all').click();
  await page.evaluate(() => window.fixture.statuses.set(previous => new Map(previous).set('run', { completionUnread: true })));
  const team = row(page, 'Team');
  await expect(team.locator('.wsp-nav-running')).toHaveCount(0);
  await expect(team.locator('.wsp-nav-done')).toHaveText('2');
  await expect(team.locator('.wsp-nav-flagged')).toHaveText('1');
});

test('Phosphor toolbar, actions and menu dots use the bundled workspace artwork', async ({ page }) => {
  await mount(page);
  const paths = locator => locator.locator('svg').evaluate(svg => [...svg.querySelectorAll('path')].map(n => n.getAttribute('d')));
  const { icons } = catalog;
  const artwork = [icons.cube.fill, icons['tree-view'].fill, icons.list.regular, icons['arrows-down-up'].regular,
    icons.clock.regular, icons['chat-circle'].regular, icons['chats-circle'].regular, icons.archive.regular];
  const choices = page.locator('.wsp-nav-keys button');
  await expect(choices).toHaveCount(artwork.length);
  for (const [i, expected] of artwork.entries()) expect(await paths(choices.nth(i))).toEqual(expected);
  await page.evaluate(() => window.fixture.hooks.directoryFlow.set(true));
  const heading = page.locator('.wsp-nav-heading button');
  await expect(heading).toHaveCount(3);
  for (const [i, name] of ['arrows-in-simple', 'folder-simple', 'cube'].entries()) {
    const control = heading.nth(i);
    expect(await paths(control)).toEqual(icons[name].regular);
    expect(await control.boundingBox()).toMatchObject({ width: 28, height: 28 });
    expect(await control.locator('svg').boundingBox()).toMatchObject({ width: 18, height: 18 });
  }
  await expand(page);
  for (const name of ['Lab', 'QA']) {
    const branch = row(page, name);
    await branch.hover();
    expect(await paths(button(branch, 'New session'))).toEqual(icons['chat-circle'].regular);
  }
  const notes = row(page, 'Notes');
  await notes.hover();
  expect(await paths(button(notes, 'Archive'))).toEqual(catalog.icons['box-arrow-down'].regular);
  expect(await paths(button(notes, 'Flag'))).toEqual(catalog.icons.flag.regular);
  await button(notes, 'Flag').click();
  expect(await paths(button(notes, 'Remove flag'))).toEqual(catalog.icons.flag.fill);
  const more = notes.locator('.wsp-nav-more');
  await expect(button(more, 'Menu').locator('svg')).toBeHidden();
  expect(await paths(more.locator('.wsp-nav-glyph'))).toEqual(catalog.icons['dots-three'].regular);
  await page.mouse.move(450, 0);
  expect(await paths(notes.locator('.wsp-nav-flagged'))).toEqual(catalog.icons.flag.fill);
});

for (const dark of [true, false]) test(`muted branch icons and archived titles in ${dark ? 'dark' : 'light'} mode`, async ({ page }) => {
  await mount(page, dark);
  const muted = 'rgb(151, 157, 166)';
  const quiet = dark ? 'rgb(173, 178, 184)' : 'rgb(129, 133, 140)';
  const primary = dark ? 'rgb(249, 250, 251)' : 'rgb(15, 17, 21)';
  await button(page, 'All conversations').click();
  for (const name of ['Team', 'Lab', 'QA']) {
    const branch = row(page, name), icon = branch.locator('.wsp-nav-tail .wsp-nav-glyph svg');
    await expect(icon).toBeVisible();
    await expect(icon).toHaveCSS('fill', muted);
    await expect(branch.locator('.wsp-nav-total')).toHaveCSS('color', quiet);
    await branch.click();
    await expect(icon).toBeHidden();
    await page.mouse.move(400, 0);
    await expect(branch).toHaveAttribute('aria-expanded', 'true');
    await expect(icon).toBeVisible();
    await expect(icon).toHaveCSS('fill', muted);
  }
  const history = row(page, 'History'), title = history.locator('.wsp-nav-title');
  await expect(row(page, 'Notes').locator('.wsp-nav-title')).toHaveCSS('color', primary);
  await expect(history.locator('.wsp-nav-tail .wsp-nav-glyph svg')).toHaveCSS('fill', quiet);
  await expect(history.locator('.wsp-nav-age')).toHaveCSS('color', quiet);
  await expect(title).toHaveCSS('color', dark ? muted : 'rgb(97, 102, 107)');
  await history.hover();
  await expect(title).toHaveCSS('color', dark ? muted : 'rgb(97, 102, 107)');
  await page.evaluate(() => window.fixture.sessions.set(s => ({ ...s, byId: { ...s.byId,
    old: { ...s.byId.old, retainedBy: { mainView: 1 } },
  } })));
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect(title).toHaveCSS('color', primary);
});

for (const dark of [true, false]) test(`zero totals hide without moving role icons in ${dark ? 'dark' : 'light'} mode`, async ({ page }) => {
  await mount(page, dark);
  await expand(page);
  await page.mouse.move(400, 0);
  const normal = dark ? 'rgb(173, 178, 184)' : 'rgb(129, 133, 140)';
  const roleIcon = branch => branch.locator('.wsp-nav-role svg');
  const roleX = (await roleIcon(row(page, 'Team')).boundingBox()).x;
  for (const ids of [[], ['done'], []]) {
    await page.evaluate(ids => window.fixture.sessions.set(s => ({ ...s, ids })), ids);
    for (const name of ['Team', 'Lab', 'QA']) {
      const branch = row(page, name), total = branch.locator('.wsp-nav-total');
      await expect(branch).toHaveAttribute('aria-description', `Total sessions: ${ids.length}`);
      if (ids.length) {
        await expect(total).toBeVisible();
        await expect(total).toHaveText('1');
        await expect(total).toHaveCSS('color', normal);
      } else await expect(total).toBeHidden();
      await expect(roleIcon(branch)).toBeVisible();
      expect((await roleIcon(branch).boundingBox()).x).toBe(roleX);
    }
  }
});

test('flags survive opening, status and archive changes until explicitly removed', async ({ page }) => {
  await mount(page);
  await expand(page);
  const notes = row(page, 'Notes');
  await notes.hover();
  await button(notes, 'Flag').click();
  expect(await calls(page)).toEqual([]);
  await notes.locator('.wsp-nav-title').click();
  expect(await calls(page)).toEqual([['open', 'done']]);
  await page.evaluate(() => {
    const { sessions, statuses, workspaces } = window.fixture;
    sessions.set(s => ({ ...s, byId: { ...s.byId, done: { ...s.byId.done, retainedBy: { mainView: 1 } } } }));
    statuses.set(s => new Map(s).set('done', { running: true }));
    workspaces.set(s => ({ ...s, archivedSessionIds: ['old', 'done'] }));
  });
  await expect(notes).toHaveCount(0);
  await button(page, 'Archived only').click();
  await expect(notes.locator('.wsp-nav-tail .wsp-nav-flagged')).toBeVisible();
  const archive = notes.locator('.wsp-nav-tail .wsp-nav-glyph svg');
  await expect(archive).toHaveCSS('width', '18px');
  await expect(archive).toHaveCSS('fill', await notes.locator('.wsp-nav-age').evaluate(el => getComputedStyle(el).color));
  await expect(notes.locator('.wsp-nav-status > span')).toHaveCount(0);
  await notes.click();
  expect(await calls(page)).toEqual([['open', 'done'], ['archived']]);
  await button(notes, 'Remove flag').click();
  await button(page, 'All conversations').click();
  await expect(notes.locator('.wsp-nav-flagged')).toHaveCount(0);
  await expect(row(page, 'History').locator('.wsp-nav-flagged')).toBeVisible();
});

test('search filters streamed hits and reveals the selected chat; local results survive a search failure', async ({ page }) => {
  await mount(page);
  const input = page.getByRole('textbox');
  await input.fill('needle');
  await expect(page.getByText('Found needle')).toBeVisible();
  await expect(page.getByRole('treeitem')).toHaveCount(1);
  await button(page, 'All conversations').click();
  await expect(page.getByText('Archived needle')).toBeVisible();
  await expect(page.getByRole('treeitem')).toHaveCount(2);
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await expect(row(page, 'Notes')).toHaveAttribute('aria-level', '4');
  expect(await calls(page)).toEqual([['search', 'needle', 'exclude'], ['search', 'needle', 'include'], ['open', 'done']]);
  await page.evaluate(() => { window.fixture.failures.search = true; });
  await input.fill('Lint');
  await expect(page.getByRole('alert')).toHaveText('Could not search messages.');
  await expect(row(page, 'Lint')).toBeVisible();
  await input.fill('not-in-local-metadata');
  await expect(page.getByRole('alert')).toHaveText('Could not search messages.');
  await expect(page.getByText('search.noMatches')).toHaveCount(0);
  await input.press('Escape');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(row(page, 'History')).toBeVisible();
});

test('flat search displays and matches the full virtual path and the shortcut selects the old query', async ({ page }) => {
  await mount(page);
  await button(page, 'In one list').click();
  const search = page.getByRole('textbox');
  await search.fill('QA');
  await expect(row(page, 'Build').locator('.wsp-nav-subtitle')).toHaveText('Team / Lab / QA');
  await expect(row(page, 'Build').locator('.wsp-nav-subtitle mark')).toHaveText('QA');
  await expect(row(page, 'Ideas')).toHaveCount(0);
  await button(page, 'Manual').focus();
  await page.evaluate(() => window.fixture.hooks.workspaceShortcuts.set({ searchRequest: 1 }));
  await expect(search).toBeFocused();
  await search.press('b');
  await expect(search).toHaveValue('b');
});

test('a search survives a native delete confirmation but not disabling the panel', async ({ page }) => {
  await mount(page);
  const input = page.getByRole('textbox');
  await input.fill('Notes');
  for (const handoff of [true, false]) {
    await page.evaluate(active => {
      const { hooks, render } = window.fixture;
      hooks.workspaceActionRequest.set(active ? { action: 'delete' } : null);
      render(null);
    }, handoff);
    await expect(input).toHaveCount(0);
    await page.evaluate(() => {
      window.fixture.hooks.workspaceActionRequest.set(null);
      window.fixture.render();
    });
    await expect(input).toHaveValue(handoff ? 'Notes' : '');
  }
});

test('closing a different panel does not reopen a manually folded current branch', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => window.fixture.sessions.set(s => ({ ...s, byId: { ...s.byId,
    run: { ...s.byId.run, retainedBy: { mainView: 1 } } } })));
  await expect(row(page, 'Build')).toHaveAttribute('aria-selected', 'true');
  const qa = row(page, 'QA');
  await qa.click();
  await page.mouse.move(400, 0);
  await expect(qa).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => window.fixture.panelInfo.set({ activePanelId: 'settings' }));
  await expect(row(page, 'Team')).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => window.fixture.panelInfo.set({ activePanelId: null }));
  await expect(qa.locator('.wsp-nav-total')).toBeVisible();
  await expect(qa).toHaveAttribute('aria-expanded', 'false');
  await expect(row(page, 'Build')).toHaveCount(0);
  await page.evaluate(() => window.fixture.sessions.set(s => ({ ...s, byId: { ...s.byId,
    run: { ...s.byId.run, retainedBy: {} }, done: { ...s.byId.done, retainedBy: { mainView: 1 } } } })));
  await expect(row(page, 'Notes')).toHaveAttribute('aria-selected', 'true');
});

test('cube and shortcut go directly to the directory dialog; cancel, retry and confirm once', async ({ page }) => {
  await mount(page);
  const cube = button(page, 'Add workspace');
  const dialog = page.getByRole('dialog', { name: 'Select folder' });
  const busy = () => page.evaluate(() => window.fixture.hooks.workspaceShortcuts.getSnapshot().directoryBusy);
  await expect(cube).toHaveCount(0);
  await page.evaluate(() => window.fixture.hooks.directoryFlow.set(true));
  await cube.click();
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await busy()).toBe(true);
  await button(dialog, 'Cancel').click();
  await expect(dialog).toHaveCount(0);
  expect(await busy()).toBe(false);
  expect(await calls(page)).toEqual([]);
  await page.evaluate(() => window.fixture.hooks.workspaceShortcuts.set(s => ({ ...s, addRequested: true })));
  await button(dialog, 'Fail').click();
  await expect(page.getByRole('alert')).toHaveText('Chooser failed');
  await button(page, 'folderError.retry').click();
  await page.evaluate(() => { window.fixture.failures.create = true; });
  await button(dialog, 'Open').click();
  await expect(page.getByRole('alert')).toHaveText('Rejected');
  await button(page, 'folderError.retry').click();
  await page.evaluate(() => Object.assign(window.fixture.failures, { create: false, wait: true }));
  await button(dialog, 'Open').click();
  await expect(button(dialog, 'Open')).toBeDisabled();
  await button(dialog, 'Existing').click();
  await button(dialog, 'Cancel').click();
  await expect(dialog).toBeVisible();
  await page.evaluate(() => window.fixture.failures.resume());
  await expect(dialog).toHaveCount(0);
  expect(await busy()).toBe(false);
  expect(await calls(page)).toEqual([['create', '/new'], ['create', '/new'], ['new', 'added']]);
});

test('only explicit consent repeats a withheld directory request, once and for the selected path', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => { window.fixture.failures.installation = true; window.fixture.hooks.directoryFlow.set(true); });
  const cube = button(page, 'Add workspace');
  const dialog = page.getByRole('dialog', { name: 'Select folder' });
  const warning = page.getByRole('dialog', { name: 'installationDirectory.title' });
  const proceed = button(warning, 'installationDirectory.proceed');
  const busy = () => page.evaluate(() => window.fixture.hooks.workspaceShortcuts.getSnapshot().directoryBusy);
  await cube.click();
  await button(dialog, 'Open').click();
  await expect(warning).toContainText('installationDirectory.body');
  await expect(proceed).not.toBeFocused();
  expect(await busy()).toBe(true);
  await page.keyboard.press('Escape');
  await expect(warning).toHaveCount(0);
  expect(await busy()).toBe(false);
  expect(await calls(page)).toEqual([['create', '/new']]);
  await cube.click();
  await button(dialog, 'Open').click();
  await button(warning, 'folderError.retry').click();
  await button(dialog, 'Existing').click();
  await page.evaluate(() => { window.fixture.failures.wait = true; });
  await proceed.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await busy()).toBe(true);
  await page.evaluate(() => window.fixture.failures.resume());
  await expect.poll(busy).toBe(false);
  expect(await calls(page)).toEqual([
    ['create', '/new'], ['create', '/new'], ['create', '/lab'], ['create', '/lab', true], ['new', 'lab'],
  ]);
  await cube.click();
  await button(dialog, 'Existing').click();
  await expect(warning).toBeVisible();
  await page.evaluate(() => window.fixture.hooks.directoryFlow.set(false));
  await expect(button(warning, 'folderError.retry')).toBeDisabled();
  await expect(proceed).toBeEnabled();
  await button(warning, 'close').click();
  await expect(warning).toHaveCount(0);
  expect((await calls(page)).slice(5)).toEqual([['create', '/lab']]);
});

test('a refused confirmation still reports the error when the chooser has unloaded', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => { window.fixture.failures.installation = true; window.fixture.hooks.directoryFlow.set(true); });
  await button(page, 'Add workspace').click();
  await button(page, 'Open').click();
  const proceed = button(page, 'installationDirectory.proceed');
  await expect(proceed).toBeVisible();
  await page.evaluate(() => { window.fixture.failures.create = true; window.fixture.hooks.directoryFlow.set(false); });
  await proceed.click();
  await expect(page.getByRole('alert')).toHaveText('Rejected');
  await expect(button(page, 'folderError.retry')).toBeDisabled();
  await button(page, 'cancel').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await calls(page)).toEqual([['create', '/new'], ['create', '/new', true]]);
});

test('directory dialog releases the shortcut on provider loss and ignores a late completion', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => { window.fixture.failures.wait = true; window.fixture.hooks.directoryFlow.set(true); });
  await button(page, 'Add workspace').click();
  await button(page, 'Open').click();
  await page.evaluate(() => window.fixture.hooks.directoryFlow.set(false));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => { window.fixture.failures.resume(); window.fixture.hooks.directoryFlow.set(true); });
  await expect(button(page, 'Add workspace')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await calls(page)).toEqual([['create', '/new']]);
  await button(page, 'Add workspace').click();
  await expect(button(page, 'Open')).toBeEnabled();
});

test('new chat binds only the returned draft and a rejected request leaves it in place', async ({ page }) => {
  await mount(page);
  await row(page, 'Team').click();
  await row(page, 'Lab').click();
  await row(page, 'QA').click();
  await row(page, 'QA').click();
  await button(page, 'Archived only').click();
  await expect(row(page, 'QA')).toHaveAttribute('aria-expanded', 'false');
  await row(page, 'QA').hover();
  await button(row(page, 'QA'), 'New session').click();
  await expect.poll(() => page.evaluate(() => {
    const state = window.fixture.folders.getSnapshot();
    return state.folders.find(f => f.id === state.bindings['session:draft'])?.name;
  })).toBe('QA');
  await expect(button(page, 'Hide archived')).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, 'QA')).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => { window.fixture.failures.new = true; });
  await row(page, 'Lab').hover();
  await button(row(page, 'Lab'), 'New session').click();
  await expect(page.getByText('Could not open a new session.')).toBeVisible();
  expect(await calls(page)).toEqual([['new', 'lab'], ['new', 'lab']]);
  await page.evaluate(() => {
    const { sessions } = window.fixture;
    sessions.set(s => ({ ...s, ids: [...s.ids, 'draft'], byId: { ...s.byId, draft: { id: 'draft', blank: true, retainedBy: { mainView: 1 } } } }));
  });
  await expect(row(page, 'group.ungrouped')).toBeVisible();
  await page.evaluate(() => window.fixture.workspaces.set(s => ({ ...s,
    items: s.items.map(item => ({ ...item, sessionIds: [...item.sessionIds, 'draft'] })) })));
  await expect(row(page, 'New chat')).toHaveAttribute('aria-level', '4');
  await row(page, 'QA').click();
  await expect(row(page, 'New chat')).toHaveCount(0);
  await page.evaluate(() => { window.fixture.failures.new = false; window.fixture.hooks.directoryFlow.set(true); });
  await button(page, 'Add workspace').click();
  await button(page, 'Existing').click();
  await expect(row(page, 'New chat')).toHaveAttribute('aria-level', '4');
  expect((await calls(page)).slice(-2)).toEqual([['create', '/lab'], ['new', 'lab']]);
});

test('drag into a folder, reorder and restore manual order after switching views', async ({ page }) => {
  await mount(page);
  await expand(page);
  const ideas = row(page, 'Ideas');
  await ideas.dragTo(row(page, 'QA'));
  await expect(ideas).toHaveAttribute('aria-level', '4');
  await ideas.dragTo(row(page, 'Build'), { targetPosition: { x: 50, y: 5 } });
  const chats = page.locator('[data-kind=session] .wsp-nav-title');
  await expect(chats.first()).toHaveText('Ideas');
  expect(await calls(page)).toEqual([['order', 'lab', ['loose', 'run', 'done', 'wait', 'error', 'old']]]);
  await button(page, 'Last updated').click();
  await expect(chats.first()).toHaveText('Build');
  await button(page, 'In one list').click();
  await expect(ideas).toHaveAttribute('aria-level', '1');
  await button(page, 'Workspace').click();
  await button(page, 'Manual').click();
  await expect(chats.first()).toHaveText('Ideas');
  await button(page, 'Workspace Tree').click();
  await expect(ideas).toHaveAttribute('aria-level', '4');
  await expect(chats).toHaveText(['Ideas', 'Build', 'Notes', 'Review', 'Lint']);
  await page.evaluate(() => window.fixture.workspaceView.set({ orderBy: 'manual',
    sessionOrderByAccount: { lab: ['error', 'run', 'done', 'wait', 'old', 'loose'] } }));
  await expect(chats).toHaveText(['Lint', 'Build', 'Notes', 'Review', 'Ideas']);
  expect(await page.evaluate(() => Object.hasOwn(window.fixture.folders.getSnapshot(), 'orders'))).toBe(false);
});

test('drag from Last updated changes only the visible folder in the native manual layout', async ({ page }) => {
  await mount(page);
  await expand(page);
  await page.evaluate(() => window.fixture.workspaceView.set({ orderBy: 'manual',
    sessionOrderByAccount: { lab: ['loose', 'wait', 'old', 'run', 'error', 'done'] } }));
  await button(page, 'Last updated').click();
  const chats = page.locator('[data-kind=session] .wsp-nav-title');
  await expect(chats).toHaveText(['Build', 'Notes', 'Review', 'Lint', 'Ideas']);
  await row(page, 'Notes').dragTo(row(page, 'Build'), { targetPosition: { x: 50, y: 5 } });
  await expect(button(page, 'Manual')).toHaveAttribute('aria-pressed', 'true');
  await expect(chats).toHaveText(['Notes', 'Build', 'Review', 'Lint', 'Ideas']);
  expect(await calls(page)).toEqual([['order', 'lab', ['loose', 'done', 'old', 'run', 'wait', 'error']]]);
});

test('flat drag keeps a pending deletion in the saved order if the host later refuses it', async ({ page }) => {
  await mount(page);
  await button(page, 'In one list').click();
  await button(page, 'Last updated').click();
  const chats = page.locator('[data-kind=session] .wsp-nav-title');
  const deleting = ids => page.evaluate(deletingSessionIds => {
    window.fixture.workspaces.set(state => ({ ...state, deletingSessionIds }));
  }, ids);
  await expect(chats).toHaveText(['Build', 'Notes', 'Review', 'Lint', 'Ideas']);
  await deleting(['done']);
  await expect(chats).toHaveText(['Build', 'Review', 'Lint', 'Ideas']);
  await row(page, 'Review').dragTo(row(page, 'Build'), { targetPosition: { x: 50, y: 5 } });
  await expect(chats).toHaveText(['Review', 'Build', 'Lint', 'Ideas']);
  expect(await calls(page)).toEqual([['order', '__flat_session_order__', ['wait', 'run', 'done', 'error', 'old', 'loose']]]);
  await deleting([]);
  await expect(chats).toHaveText(['Review', 'Build', 'Notes', 'Lint', 'Ideas']);
});

test('session reference drops use the native type without reordering or exposing plain text', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => {
    window.fixture.failures.reorder = 'wait';
    const target = document.createElement('div');
    target.id = 'composer';
    target.style.cssText = 'position:fixed;left:300px;top:80px;width:180px;height:120px';
    target.ondragover = event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; };
    target.ondrop = event => {
      event.preventDefault();
      const { dataTransfer: data } = event;
      target.textContent = [data.getData('application/x-dsh-session'), data.effectAllowed, data.getData('text/plain')].join(':');
    };
    document.body.append(target);
  });
  await expand(page);
  await button(page, 'All conversations').click();
  await expect(row(page, 'History')).toHaveAttribute('draggable', 'false');
  const target = page.locator('#composer');
  await row(page, 'Build').dragTo(target);
  await expect(target).toHaveText('run:copyMove:');
  await row(page, 'Review').dragTo(target);
  await expect(target).toHaveText('wait:copy:');
  await row(page, 'Review').dragTo(row(page, 'Build'), { targetPosition: { x: 40, y: 6 } });
  await expect(row(page, 'Review')).toHaveAttribute('aria-level', '4');
  expect(await calls(page)).toEqual([]);
});

test('failed write does not change the view and retry works', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => { window.fixture.failures.write = true; });
  await button(page, 'In one list').click();
  await expect(page.getByText('Could not save view settings.')).toBeVisible();
  await expect(button(page, 'Workspace Tree')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => { window.fixture.failures.write = false; });
  await button(page, 'In one list').click();
  await expect(row(page, 'Team')).toHaveCount(0);
  await expect(page.getByRole('treeitem')).toHaveCount(5);
});

test('264px in Russian: aligned levels, flags, default icons and keyboard-only tools', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => window.fixture.render('ru'));
  await expect(page.getByRole('textbox', { name: 'Поиск по сессиям' })).toBeVisible();
  const captions = page.locator('.wsp-nav-quick>div>span');
  await expect(captions).toHaveText(['Вид', 'Порядок', 'Архив']);
  expect(await captions.evaluateAll(labels => labels.every(el => el.scrollWidth <= el.clientWidth))).toBe(true);
  await expand(page);
  await page.mouse.move(410, 15);
  await page.evaluate(() => window.fixture.reminders.markUnread('wait'));
  const art = name => row(page, name).locator(':scope > .wsp-icon');
  const center = async el => { const box = await el.boundingBox(); return box.x + box.width / 2; };
  await expect(art('Team')).toHaveCSS('color', 'rgb(233, 181, 91)');
  await expect(art('QA')).toHaveCSS('color', 'rgb(119, 128, 140)');
  expect(await center(art('QA')) - await center(art('Team'))).toBe(32);
  expect(await center(row(page, 'Build').locator('.wsp-nav-status'))).toBe(await center(art('QA')));
  const qa = row(page, 'QA');
  await expect(qa.locator('.wsp-nav-total')).toBeVisible();
  const roleX = await center(qa.locator('.wsp-nav-tail .wsp-nav-glyph'));
  for (const chat of ['Build', 'Review']) {
    await expect(row(page, chat).locator('.wsp-nav-flagged')).toBeVisible();
    expect(await center(row(page, chat).locator('.wsp-nav-flagged'))).toBe(roleX);
  }
  await qa.press('ArrowDown');
  await expect(row(page, 'Build').locator('.wsp-nav-tools')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Tab');
  await expect(button(row(page, 'Build'), 'Archive')).toBeFocused();
});

test('quick actions line up with the role column without moving the menu or overlapping targets', async ({ page }) => {
  await mount(page, true);
  await expand(page);
  const sessionIcons = [18, 16, 18, 18];
  for (const width of [402, 264]) {
    await page.locator('#panel').evaluate((el, width) => { el.style.width = `${width}px`; }, width);
    await page.mouse.move(450, 0);
    const role = await row(page, 'Lab').locator('.wsp-nav-tail .wsp-nav-glyph').boundingBox();
    const folder = await row(page, 'QA').locator('.wsp-nav-tail .wsp-nav-glyph').boundingBox();
    const column = role.x + role.width / 2;
    expect(folder.x + folder.width / 2).toBe(column);
    for (const [name, icons] of [['Lab', [18]], ['QA', [18]], ['Ideas', sessionIcons], ['Review', sessionIcons]]) {
      const item = row(page, name);
      await item.hover({ position: { x: 8, y: 16 } });
      await expect(item.getByRole('button')).toHaveCount(icons.length + 1);
      const boxes = await item.getByRole('button').evaluateAll(nodes => nodes.map(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const hit = (dx, dy) => button.contains(document.elementFromPoint(x + dx, y + dy));
        return { x, y, width, height, icon: button.querySelector('svg')?.getBoundingClientRect().width,
          clickable: hit(1, 12) && hit(23, 12) && hit(12, 1) && hit(12, 23) };
      }));
      const bounds = await item.boundingBox();
      expect(boxes[0].x, `${width}px ${name} row center must still open the row`).toBeGreaterThan(bounds.x + bounds.width / 2);
      expect(boxes.at(-1).x + 12).toBe(bounds.x + bounds.width - (width === 264 ? 12 : 14));
      const dots = await item.locator('.wsp-nav-more .wsp-nav-glyph').boundingBox();
      expect(dots.x + dots.width / 2).toBe(boxes.at(-1).x + 12);
      expect(dots.y + dots.height / 2).toBe(boxes.at(-1).y + 12);
      expect(boxes.at(-2).x + 12, `${width}px ${name} quick action`).toBe(column);
      expect(boxes.at(-1).x - boxes.at(-2).x).toBeGreaterThanOrEqual(24);
      for (const [i, box] of boxes.entries()) {
        expect(box, `${width}px ${name} action ${i}`).toMatchObject({ width: 24, height: 24, y: boxes[0].y, clickable: true });
        if (i < icons.length) expect(box.icon).toBe(icons[i]);
        if (i && i < icons.length) expect(box.x - boxes[i - 1].x).toBe(width === 264 ? 24 : 28);
      }
    }
  }
});

for (const theme of ['light', 'dark']) test(`264px ${theme}: hovering does not shift or cover names or clip tools`, async ({ page }) => {
  await mount(page, theme === 'dark');
  await expect(page.locator('.wsp-nav')).toHaveCSS('width', '264px');
  const selected = page.locator('.wsp-nav-keys button[aria-pressed=true]');
  const surface = await page.locator('.wsp-nav').evaluate(el => getComputedStyle(el).getPropertyValue('--dsw-alias-bg-layer-3').trim());
  expect(await selected.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).backgroundColor))).toEqual([surface, surface, surface]);
  const colors = await row(page, 'Team').locator('.wsp-nav-counts > span').evaluateAll(marks => {
    const theme = getComputedStyle(document.body);
    return {
      actual: marks.slice(1).map(mark => getComputedStyle(mark).color),
      expected: ['business-primary', 'success-primary', 'warn-label', 'error-primary']
        .map(token => theme.getPropertyValue('--dsw-alias-state-' + token).trim()),
    };
  });
  expect(colors.actual).toEqual(colors.expected);
  for (const name of ['Team', 'Lab', 'QA', 'Build', 'Review']) {
    await page.mouse.move(400, 0);
    const item = row(page, name), title = item.locator('.wsp-nav-title');
    await expect(title).toBeVisible();
    const before = await title.boundingBox();
    await item.hover();
    await expect(button(item, 'Menu')).toBeVisible();
    if (name === 'Build' || name === 'Review') await expect(item.getByRole('button')).toHaveCount(5);
    const after = await title.boundingBox();
    expect.soft(after.x, name).toBe(before.x);
    expect.soft(after.y, name).toBe(before.y);
    expect.soft(await item.evaluate(el => {
      const title = el.querySelector('.wsp-nav-title');
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('button, .wsp-nav-title, .wsp-nav-counts')].filter(node => {
        const box = node.getBoundingClientRect();
        return !box.width || box.left < bounds.left || box.right > bounds.right || node.scrollWidth > node.clientWidth + 1 ||
          (node.matches('button') && box.left < title.getBoundingClientRect().right);
      }).map(node => node.getAttribute('aria-label') ?? node.textContent);
    }), name).toEqual([]);
    if (['Team', 'Lab', 'QA'].includes(name)) await item.press('ArrowRight');
  }
});
