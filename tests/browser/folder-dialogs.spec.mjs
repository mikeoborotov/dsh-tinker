import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';

let fixture;
test.beforeAll(async () => { fixture = await buildFixture('tests/folder-dialogs-fixture.jsx'); });
test.beforeEach(async ({ page }) => {
  await page.route('https://fixture.test/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' }));
  await page.goto('https://fixture.test/');
  await page.addStyleTag({ content: fixture.css });
  await page.addScriptTag({ content: fixture.js });
  await page.evaluate(() => window.fixture.seed());
});
const open = (page, action, key) => page.evaluate(([action, key]) => window.fixture.open(action, key), [action, key]);
const state = page => page.evaluate(() => window.fixture.folders.getSnapshot());
const button = (page, name) => page.getByRole('button', { name, exact: true });
const closed = page => expect(page.getByRole('dialog')).toHaveCount(0);

for (const action of ['rename', 'icon', 'move', 'dissolve']) {
  test(`${action} keeps the edit made elsewhere even after local refresh`, async ({ page }) => {
    await open(page, action, action === 'move' ? 'session' : 'parent');
    await expect(page.getByRole('dialog')).toBeVisible();
    if (action === 'rename') await page.getByRole('textbox').fill('Local');
    if (action === 'icon') await page.locator('.wsp-appearance-palette .wsp-color-swatch').first().click();
    await page.evaluate(action => window.fixture.concurrent(action), action);
    const remote = await state(page);
    const submit = button(page, action === 'move' ? 'Move' : action === 'dissolve' ? 'Dissolve' : 'Save');
    await expect(submit).toBeDisabled();
    expect(await state(page)).toEqual(remote);
    await expect(page.getByRole('alert')).toHaveText('The folder layout has changed. Try again.');
  });
}

test('Create and move rejects a renamed ancestor of the selected destination', async ({ page }) => {
  await open(page, 'move', 'session');
  await page.getByText('Child', { exact: true }).click();
  await button(page, 'New folder').click();
  await page.getByRole('textbox').fill('Review');
  await page.evaluate(() => window.fixture.concurrent('rename'));
  await expect(button(page, 'Create and move')).toBeDisabled();
  await expect(page.getByRole('alert')).toHaveText('The folder layout has changed. Try again.');
  expect((await state(page)).folders).toHaveLength(4);
});

test('Move to limits the tree to the current workspace and commits the draft with the move', async ({ page }) => {
  await open(page, 'move', 'session');
  await expect(page.getByRole('dialog', { name: 'Move to session folder' })).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(3);
  await expect(page.getByRole('radio', { name: 'No folder' })).toBeChecked();
  await expect(button(page, 'Move')).toBeDisabled();
  await page.getByText('Child', { exact: true }).click();
  await button(page, 'Toggle Parent').click();
  await expect(page.getByText('Child', { exact: true })).toBeHidden();
  await button(page, 'New folder').click();
  const field = page.getByRole('textbox', { name: 'Folder name' });
  await expect(field).toBeFocused();
  await field.fill('Later');
  await button(page, 'Cancel new folder').click();
  await expect(field).toHaveCount(0);
  await button(page, 'New folder').click();
  await field.fill('  Notes  ');
  await page.evaluate(() => window.fixture.concurrent('expand'));
  const before = await state(page);
  expect(before.folders).toHaveLength(4);
  await button(page, 'Create and move').click();
  await closed(page);
  const after = await state(page);
  expect(after.expanded).toEqual(before.expanded);
  const added = after.folders.find(row => row.name === 'Notes');
  expect(added).toMatchObject({ workspaceId: 'w', parentId: before.folders.find(row => row.name === 'Child').id });
  expect(after.bindings['session:s']).toBe(added.id);
});

test('Folders exclude descendants, workspaces see only workspace folders, missing rows close the modal', async ({ page }) => {
  await open(page, 'move', 'parent');
  await expect(page.getByRole('radio')).toHaveCount(1);
  await expect(page.getByRole('radio', { name: 'Top level' })).toBeChecked();
  await page.keyboard.press('Escape');
  await open(page, 'move', 'workspace');
  await expect(page.getByRole('radio')).toHaveCount(2);
  await page.getByText('Projects').click();
  await button(page, 'Move').click();
  await closed(page);
  const before = await state(page);
  expect(before.bindings['workspace:w']).toBe(before.folders.find(row => row.name === 'Projects').id);
  await open(page, 'move', 'session');
  await button(page, 'New folder').click();
  await page.evaluate(() => window.fixture.removeSession());
  await closed(page);
  expect(await state(page)).toEqual(before);
  await open(page, 'icon', 'child');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(() => window.fixture.removeChild());
  await closed(page);
});

test('A deleted destination never falls back to the root and IME Enter does not create a folder', async ({ page }) => {
  await open(page, 'move', 'session');
  await page.getByText('Child', { exact: true }).click();
  await button(page, 'New folder').click();
  await page.getByRole('textbox').fill('Review');
  await page.evaluate(() => window.fixture.removeChild());
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(button(page, 'Create and move')).toBeDisabled();
  await page.keyboard.press('Escape');
  await open(page, 'create', 'workspace');
  const field = page.getByRole('textbox');
  await expect(field).toBeFocused();
  await field.fill('Review');
  await field.dispatchEvent('compositionstart');
  await field.press('Enter');
  await field.dispatchEvent('compositionend');
  await expect(field).toBeVisible();
  await button(page, 'Cancel').click();
  expect((await state(page)).folders.some(row => row.name === 'Review')).toBe(false);
});

test('Create, rename and dissolve preserve the contents and reject sibling duplicates', async ({ page }) => {
  await open(page, 'create', 'parent');
  const input = page.getByRole('textbox', { name: 'Name' });
  await input.fill('child');
  await input.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await input.fill('Second');
  await input.press('Enter');
  await closed(page);
  await open(page, 'rename', 'parent');
  await expect(input).toHaveValue('Parent');
  await input.fill('Planning');
  await button(page, 'Save').click();
  await closed(page);
  await open(page, 'dissolve', 'parent');
  await expect(page.getByText(/Only the folder Planning/)).toBeVisible();
  await button(page, 'Dissolve').click();
  await closed(page);
  const remaining = (await state(page)).folders.filter(folder => folder.workspaceId === 'w');
  expect(remaining.map(folder => [folder.name, folder.parentId])).toEqual([['Child', null], ['Second', null]]);
});

test('Move and reset preview use the same virtual folder artwork', async ({ page }, testInfo) => {
  for (const [source, key, name, color] of [['workspace', 'projects', 'Projects', 'rgb(233, 181, 91)'], ['session', 'parent', 'Parent', 'rgb(119, 128, 140)']]) {
    await open(page, 'move', source);
    const artwork = page.locator('label').filter({ hasText: name }).locator('.wsp-icon');
    await expect(artwork).toHaveCSS('color', color);
    const svg = await artwork.innerHTML();
    await page.getByRole('dialog').screenshot({ animations: 'disabled', path: testInfo.outputPath(`${source}-move.png`) });
    if (source === 'session') {
      await button(page, 'Toggle Parent').click();
      expect(await artwork.innerHTML()).toEqual(svg);
    }
    await button(page, 'Cancel').click();
    await open(page, 'icon', key);
    const preview = page.locator('.wsp-list-preview .wsp-icon');
    await expect(preview).toHaveCSS('color', color);
    expect(await preview.innerHTML()).toEqual(svg);
    await page.locator('.wsp-appearance-palette .wsp-color-swatch').first().click();
    expect(await preview.innerHTML()).toEqual(svg);
    await page.locator('.wsp-reset-action').click();
    await expect(preview).toHaveCSS('color', color);
    await page.locator('.wsp-list-preview').screenshot({ path: testInfo.outputPath(`${source}-preview.png`) });
    await button(page, 'Cancel').click();
  }
});

test('The real icon editor saves and resets a folder without any workspace preference service', async ({ page }) => {
  await open(page, 'icon', 'parent');
  await expect(page.getByRole('dialog', { name: 'Edit icon' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Preview in Folders' })).toBeVisible();
  await expect(page.locator('.wsp-list-preview')).toHaveText('Parent');
  await page.locator('.wsp-appearance-palette .wsp-color-swatch').first().click();
  await button(page, 'Save').click();
  await closed(page);
  const parent = async () => (await state(page)).folders.find(row => row.name === 'Parent');
  expect((await parent()).appearance.kind).toBe('icon');
  await open(page, 'icon', 'parent');
  await page.locator('.wsp-reset-action').click();
  await button(page, 'Save').click();
  await closed(page);
  expect((await parent()).appearance).toBeUndefined();
});
