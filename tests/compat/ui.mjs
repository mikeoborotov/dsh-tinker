import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { errors, test, expect } from '@playwright/test';
import { checkLastCategoryJump, checkWorkspaceGeometry } from '../workspace-geometry.mjs';

const workspaces = [
  { name: 'test', hex: '#2468ab', rgb: 'rgb(36, 104, 171)', query: 'самолет 着陸', icon: 'ph:regular:airplane-landing' },
  { name: 'alpha', hex: '#bf2710', rgb: 'rgb(191, 39, 16)', query: 'airplane takeoff', icon: 'ph:fill:airplane-takeoff' },
];
const settingsKey = 'dsh-workspace-plus:v1';
// In addition to the changes made through the UI, these three fixtures test
// retention, not user interaction with an account, a chat or a legacy import.
const fixtures = {
  'dsh-workspace-plus:unread:v1': { version: 1, unread: { 'synthetic-unopened': true } },
  'dsh-tinker:profile-appearance:v1': { version: 1, enabled: true, name: 'QA Tinker', image: null },
  'dsh-workspace-plus:v1:legacy-backup': { version: 1, profiles: {}, bindings: {} },
};
const storageKeys = [settingsKey, ...Object.keys(fixtures)];
const button = (root, name) => root.getByRole('button', { name, exact: true });
const logo = 'Hide DeepSeek Harness logo';

async function openHost(page, { baseURL, target = baseURL }) {
  if (new URL(target).origin !== baseURL) throw new Error('Unexpected DSH bootstrap origin');
  await page.goto(target, { waitUntil: 'domcontentloaded' });
}

async function checkBoot(page, version) {
  const boot = await page.evaluate(() => ({
    version: window.__DSH_BOOT__?.release?.version,
    plugins: window.__DSH_BOOT__?.entries?.map(entry => entry.id).filter(id => id.includes('dsh-tinker')),
  }));
  expect(boot.plugins).toEqual(['dsh-tinker']);
  // The first five releases predate Web release metadata. install.mjs checks
  // the actual CLI package for every distribution, including those five.
  const legacyBoot = /^0\.2\.(0-rc\.[12]|1-alpha\.[123])$/.test(version);
  expect(boot.version).toBe(legacyBoot ? undefined : version);
  await checkLogo(page, true);
  await expect(button(page, 'New session')).toBeVisible();
  await expect(button(page, 'Plugins')).toBeVisible();
}

async function checkLogo(page, hidden) {
  const mark = page.locator('[data-slot="sidebar.brand.mark"] svg').first();
  await expect(mark).toBeAttached();
  await expect(page.locator('[data-wsp-brand-hidden]')).toHaveCount(hidden ? 1 : 0);
  await expect(mark).toBeVisible({ visible: !hidden });
}

async function openSettings(page) {
  const account = button(page, 'Account menu');
  await expect(account.or(button(page, 'Settings')).first()).toBeVisible();
  if (await account.isVisible()) {
    await account.click();
    const settings = page.getByRole('menuitem', { name: /^Settings/ });
    await expect(settings).toBeVisible();
    await expect(page.locator('[data-wsp-profile-menu]')).toHaveCount(0);
    await settings.click();
  } else {
    await button(page, 'Settings').click();
  }
  await page.getByRole('button', { name: /^Tinker\b/ }).click();
  const panel = page.locator('.wsp-panel');
  await expect(panel.getByRole('heading', { name: 'Tinker' })).toBeVisible();
  return panel;
}

async function openBackup(panel) {
  const backup = panel.getByRole('tab', { name: 'Backup' });
  await backup.click();
  const contents = panel.getByRole('tabpanel', { name: 'Backup' });
  await expect(contents).toBeVisible();
  await expect(contents.getByRole('heading')).toHaveText(['Create a backup', 'Restore from a backup']);
  await expect(contents.getByRole('button')).toHaveText(['Download file', 'Choose file…']);
  return backup;
}

const navigation = 'Folders for workspaces and chats';
async function checkSettings(page, version) {
  const panel = await openSettings(page);
  const backup = await openBackup(panel);
  const [download] = await Promise.all([page.waitForEvent('download'), button(panel, 'Download file').click()]);
  expect(download.suggestedFilename()).toMatch(/^tinker-backup-.*\.json$/);
  await panel.getByRole('tab', { name: 'Features' }).click();
  const features = panel.getByRole('tabpanel', { name: 'Features' });
  const names = ['Workspace appearance', 'Profile appearance', logo, 'In the model picker', 'Beside chats', 'Chat flags'];
  const nav = features.getByRole('switch', { name: navigation, exact: true });
  const hasNavigation = version.startsWith('0.4.') || await nav.isVisible();
  if (hasNavigation) {
    await expect(nav).toBeEnabled();
    await expect(nav).toHaveAttribute('aria-checked', 'false');
  }
  await expect(features.getByRole('switch')).toHaveCount(names.length + Number(hasNavigation));
  for (const name of names) {
    const control = features.getByRole('switch', { name, exact: true });
    await expect(control).toBeEnabled();
    await expect(control).toHaveAttribute('aria-checked', 'true');
  }
  const toggle = features.getByRole('switch', { name: logo });
  await toggle.click();
  await checkLogo(page, false);
  await backup.click();
  const input = panel.locator('input[type=file]');
  const original = await storageSnapshot(page);
  const review = page.getByRole('dialog', { name: 'Restore Tinker settings?', exact: true });
  await input.setInputFiles(await download.path());
  await expect(review.getByRole('table')).toContainText(logo);
  await button(review, 'Cancel').click();
  expect(await storageSnapshot(page)).toEqual(original);
  await input.setInputFiles(await download.path());
  await button(review, 'Restore settings').click();
  const done = page.getByRole('dialog', { name: 'Tinker settings restored', exact: true });
  await expect(done.getByRole('button')).toHaveCount(1);
  await button(done, 'Close').click();
  await checkLogo(page, true);
  await panel.getByRole('tab', { name: 'Features' }).click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await checkLogo(page, false);
  await toggle.click();
  await checkLogo(page, true);
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  return hasNavigation;
}

async function checkFolders(page) {
  const nav = page.locator('.wsp-nav');
  async function setEnabled(enabled) {
    const panel = await openSettings(page);
    await panel.getByRole('tab', { name: 'Features' }).click();
    const control = panel.getByRole('switch', { name: navigation, exact: true });
    await expect(control).toHaveAttribute('aria-checked', String(!enabled));
    await control.click();
    await expect(control).toHaveAttribute('aria-checked', String(enabled));
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(nav).toHaveCount(Number(enabled));
  }
  await setEnabled(true);
  for (const { name, rgb } of workspaces) {
    const icon = workspaceRow(nav, name).locator('.wsp-icon');
    await expect(icon.locator('svg')).toBeVisible();
    await expect(icon).toHaveCSS('color', rgb);
  }
  await button(nav, 'New workspace folder').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('QA projects');
  await button(dialog, 'Create').click();
  await expect(dialog).toBeHidden();
  const folder = workspaceRow(nav, 'QA projects');
  await expect(folder).toBeVisible();
  const initial = await folder.getAttribute('aria-expanded');
  expect(initial).toMatch(/^(true|false)$/);
  for (const state of [String(initial !== 'true'), initial]) {
    await folder.locator('.wsp-nav-title').click();
    await expect(folder).toHaveAttribute('aria-expanded', state);
  }
  await setEnabled(false);
  for (const { name, rgb } of workspaces) {
    await expect(workspaceRow(page, name).locator('.wsp-workspace-icon')).toHaveCSS('color', rgb);
  }
}

const measureControl = control => control.evaluate(node => {
  const { left, right, top, height } = node.getBoundingClientRect();
  const { borderRadius, fontFamily, fontSize, fontWeight, lineHeight } = getComputedStyle(node);
  return { left, right, top, style: { height, borderRadius, fontFamily, fontSize, fontWeight, lineHeight } };
});

async function checkPluginActions(header) {
  const toggle = header.getByRole('switch');
  const github = button(header, 'GitHub');
  const menu = header.locator('button[aria-haspopup="menu"]');
  await expect(toggle).toHaveText('Disable');
  await expect(github).toBeInViewport();
  await expect(github).not.toHaveAttribute('title');
  await expect(github.locator('svg')).toBeVisible();
  const disable = await measureControl(toggle);
  const link = await measureControl(github);
  const more = await measureControl(menu);
  expect(link.style).toEqual(disable.style);
  expect([disable.top, more.top]).toEqual([link.top, link.top]);
  expect(disable.right).toBeLessThanOrEqual(link.left);
  expect(link.right).toBeLessThanOrEqual(more.left);
  await toggle.press('Tab');
  await expect(github).toBeFocused();
  await github.press('Tab');
  await expect(menu).toBeFocused();
  return link.style;
}

async function checkPluginSettings(page, hasNavigation) {
  const featureCards = hasNavigation ? 4 : 3;
  async function openPlugin() {
    await button(page, 'Plugins').click();
    await button(page.locator('[data-plugin-package="dsh-tinker"]'), 'Tinker').click();
  }
  // With the logo visible, the brand is also a New session button.
  const leave = button(page.locator('[data-slot="sidebar.session.action"]'), 'New session');
  const detail = page.locator('[data-plugin-detail="dsh-tinker"]');
  const settings = detail.getByRole('tabpanel', { name: 'Settings' });
  const panel = settings.locator('[data-plugin-config] .wsp-panel');
  const rows = settings.locator('[data-plugin-rows]');
  const toggle = root => root.getByRole('switch', { name: logo });
  const cards = root => root.locator('.wsp-settings-card:visible');
  const transparent = 'rgba(0, 0, 0, 0)';
  async function checkLayout(count) {
    await expect(rows.getByRole('heading', { name: 'Components' })).toBeVisible();
    await expect(button(detail, 'GitHub')).toHaveCount(1);
    await expect(panel.getByRole('heading', { name: 'Tinker', exact: true })).toHaveCount(0);
    await expect(cards(panel)).toHaveCount(count);
    const column = await rows.boundingBox();
    // A narrow column would also pass with the general settings width limit.
    expect(column.width).toBeGreaterThan(560);
    const bounds = await panel.boundingBox();
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(column.y);
    function checkEdges({ x, width }) {
      expect(Math.abs(x - column.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(x + width - (column.x + column.width))).toBeLessThanOrEqual(1);
    }
    checkEdges(bounds);
    checkEdges(await panel.getByRole('tablist').boundingBox());
    for (const card of await cards(panel).all()) {
      checkEdges(await card.boundingBox());
      await expect(card).toHaveCSS('background-color', transparent);
    }
  }
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1680, height: 1160 });
  await openPlugin();
  await expect(panel.getByRole('tab')).toHaveText(['Features', 'Backup']);
  await expect(panel.getByRole('switch')).toHaveCount(hasNavigation ? 7 : 6);
  if (hasNavigation) await expect(panel.getByRole('switch', { name: navigation, exact: true })).toHaveAttribute('aria-checked', 'false');
  await checkLayout(featureCards);
  await test.info().attach('Tinker plugin settings', {
    body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png',
  });
  const header = detail.locator('[data-has-preview]');
  const githubStyle = await checkPluginActions(header);
  const darkColor = await button(header, 'GitHub').evaluate(node => getComputedStyle(node).color);
  await openBackup(panel);
  await checkLayout(2);
  await panel.getByRole('tab', { name: 'Features' }).click();
  await toggle(panel).click();
  await checkLogo(page, false);
  await button(rows, 'Configure Tinker').click();
  const component = page.locator('[data-plugin-row-detail] .wsp-panel');
  await expect(component.getByRole('heading', { name: 'Tinker', exact: true })).toBeVisible();
  await expect(toggle(component)).toHaveAttribute('aria-checked', 'false');
  await expect(button(page.locator('[data-plugin-row-detail]'), 'GitHub')).toHaveCount(0);
  await openBackup(component);
  await leave.click();
  const general = await openSettings(page);
  await expect(toggle(general)).toHaveAttribute('aria-checked', 'false');
  await expect(general).toHaveCSS('max-width', '560px');
  const github = button(general, 'GitHub');
  await expect(github).toBeInViewport();
  await expect(github.locator('svg')).toBeVisible();
  await expect(github).not.toHaveAttribute('title');
  const title = await measureControl(general.getByRole('heading', { name: 'Tinker', exact: true }));
  const link = await measureControl(github);
  expect(link.style).toEqual(githubStyle);
  expect(link.left).toBeGreaterThan(title.right);
  expect(Math.abs(link.top + link.style.height / 2 - title.top - title.style.height / 2)).toBeLessThanOrEqual(1);
  await test.info().attach('Tinker general settings', {
    body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png',
  });
  await expect(cards(general)).toHaveCount(featureCards);
  for (const card of await cards(general).all()) await expect(card).not.toHaveCSS('background-color', transparent);
  await toggle(general).click();
  await checkLogo(page, true);
  await page.keyboard.press('Escape');
  await expect(general).toBeHidden();
  await page.emulateMedia({ colorScheme: 'light' });
  await openPlugin();
  await expect(toggle(panel)).toHaveAttribute('aria-checked', 'true');
  await expect(button(header, 'GitHub')).not.toHaveCSS('color', darkColor);
  await checkLayout(featureCards);
  await test.info().attach('Tinker plugin settings (light)', {
    body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png',
  });
  await checkPluginActions(header);
  await openBackup(panel);
  await checkLayout(2);
  // Toggle the bundle, not its component. HMR must remove and restore each contribution once.
  const saved = await storageSnapshot(page);
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  const bundle = header.getByRole('switch');
  await bundle.click();
  await expect(bundle).toHaveAttribute('aria-checked', 'false');
  await expect(button(header, 'GitHub')).toHaveCount(0);
  await expect(detail.locator('.wsp-panel')).toHaveCount(0);
  await checkLogo(page, false);
  await bundle.click();
  await expect(bundle).toHaveAttribute('aria-checked', 'true');
  await expect(button(header, 'GitHub')).toHaveCount(1);
  await expect(panel).toHaveCount(1);
  await expect(panel.getByRole('tab')).toHaveText(['Features', 'Backup']);
  await checkLogo(page, true);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  expect(await storageSnapshot(page)).toEqual(saved);
  await leave.click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize(viewport);
}

// Exercise the real Host without an OS file picker.
async function workspaceRequest(page, method, request) {
  return page.evaluate(async ({ method, request }) => {
    const response = await fetch(`/api/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: crypto.randomUUID(), method,
        payload: { args: { request } } }),
    });
    if (!response.ok) throw new Error(`${method} returned HTTP ${response.status}`);
    return (await response.json()).result?.value;
  }, { method, request });
}

const workspaceRow = (page, name) => page.getByRole('treeitem').filter({ hasText: name });

async function customize(page, { version, workspace }, { name, hex, rgb, query, icon }) {
  const path = join(workspace, name);
  await mkdir(path);
  const { workspaceId: id, defaultEnvironmentId } = (await workspaceRequest(page, 'workspace/create', { path })).workspace;
  expect(id, 'Host created a workspace').toEqual(expect.any(String));
  expect(id).not.toBe('');
  const editableFolders = version.startsWith('0.4.');
  const row = workspaceRow(page, name);
  await expect(row).toHaveAttribute('data-row-key', `workspace:${id}`);
  await row.hover();
  // The first button is the native workspace menu trigger, before the new-session action.
  await row.locator('button').first().click();
  const items = page.getByRole('menuitem');
  const appearance = page.getByRole('menuitem', { name: 'Appearance', exact: true });
  await expect(appearance).toHaveAttribute('data-wsp-menu', id);
  await expect(items.first()).toHaveText(editableFolders ? 'Edit workspace…' : 'Rename');
  await expect(items.nth(1)).toHaveText('Appearance');
  await expect(items.last()).toHaveText('Delete workspace');
  const archive = version === '0.2.3-alpha.4' || version.startsWith('0.3.') || editableFolders;
  await expect(page.getByRole('menuitem', { name: 'Archive all sessions' })).toHaveCount(archive ? 1 : 0);
  await appearance.click();
  await test.step('Check workspace dialog, search and icon geometry', async () => {
    await checkWorkspaceGeometry(page);
    if (name === workspaces[0].name) {
      await test.info().attach('Workspace appearance', {
        body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png',
      });
      const modes = page.locator('.wsp-kind-tabs');
      const saved = await storageSnapshot(page);
      for (const [kind, key] of [['icon', 'Enter'], ['emoji', 'Space']]) {
        if (kind === 'emoji') await button(modes, 'Emoji').click();
        const choice = await checkLastCategoryJump(page, kind);
        await page.keyboard.press(key);
        await expect(choice).toHaveAttribute('aria-pressed', 'true');
        await expect(button(page, 'Save')).toBeFocused();
        expect(await storageSnapshot(page)).toEqual(saved);
      }
      await button(modes, 'Icon').click();
      await expect(page.locator('#wsp-icon-search')).toBeVisible();
    }
  });
  await page.locator('#wsp-icon-search').fill(query);
  const style = page.locator('.wsp-style-trigger');
  await expect(style).toHaveText('Filled');
  if (icon.startsWith('ph:regular:')) {
    await style.click();
    await page.locator('.wsp-style-menu').getByText('Outline', { exact: true }).click();
  }
  await expect(page.locator('.wsp-choice')).toHaveCount(2);
  const objectsChoice = page.locator('[data-category="OBJECTS"] .wsp-choice');
  const mapChoice = page.locator('[data-category="MAP"] .wsp-choice');
  for (const choice of [objectsChoice, mapChoice]) {
    await expect(choice).toHaveCount(1);
    await expect(choice).toHaveAttribute('data-id', icon);
  }
  await mapChoice.click();
  await expect(button(page, 'Save')).not.toBeFocused();
  await button(page, 'Custom color').click();
  const picker = page.getByRole('dialog', { name: 'Custom color' });
  await picker.getByRole('textbox', { name: 'HEX' }).fill(hex);
  await button(picker, 'Apply').click();
  await button(page, 'Save').click();
  await button(page, 'Choose workspace').hover(); // Leave the row so the folder replaces its hover chevron.
  await expect(row.locator('.wsp-workspace-icon')).toHaveCSS('color', rgb);
  expect(await page.evaluate(({ key, id }) => JSON.parse(localStorage.getItem(key))?.appearances[id],
    { key: settingsKey, id })).toEqual({ kind: 'icon', icon, color: hex });
  if (editableFolders && name === workspaces[0].name) {
    await test.step('Add a second folder and open the native editor without losing the saved icon', async () => {
      const extra = join(workspace, 'code');
      await mkdir(extra);
      const resources = [path, extra].map(path => ({ kind: 'dir', path }));
      const { environment } = await workspaceRequest(page, 'workspace/updateEnvironment', {
        environmentId: defaultEnvironmentId, resources,
      });
      expect(environment.resources).toEqual(resources);
      await row.hover();
      await row.locator('button').first().click();
      await expect(appearance).toHaveAttribute('data-wsp-menu', id);
      await page.getByRole('menuitem', { name: 'Edit workspace…', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Edit workspace' });
      const folders = dialog.getByRole('list', { name: 'Folders' });
      await expect(folders.getByRole('listitem')).toHaveCount(2);
      await expect(folders.getByText('code', { exact: true })).toBeVisible();
      await button(dialog, 'Cancel').click();
      await expect(dialog).toBeHidden();
      await button(page, 'Choose workspace').hover();
      await expect(row.locator('.wsp-workspace-icon')).toHaveCSS('color', rgb);
    });
  }
}

async function checkPicker(page, searchable) {
  await button(page, 'Choose workspace').click();
  const icons = page.locator('.wsp-workspace-picker-menu-icon');
  const icon = name => page.getByRole('menuitem').filter({ hasText: name }).locator('.wsp-workspace-picker-menu-icon');
  async function checkBoth() {
    await expect(icons).toHaveCount(2);
    for (const { name, rgb } of workspaces) await expect(icon(name)).toHaveCSS('color', rgb);
  }
  await checkBoth();
  const search = page.getByRole('searchbox');
  if (searchable) {
    await search.fill('tes');
    await expect(icons).toHaveCount(1);
    await expect(icon('test')).toHaveCSS('color', workspaces[0].rgb);
    await search.clear();
    await checkBoth();
  } else {
    await expect(search).toHaveCount(0);
  }
}

async function pickAndCheckComposer(page) {
  await page.getByRole('menuitem').filter({ hasText: workspaces[0].name }).click();
  const chip = button(page, 'Choose workspace');
  await expect(chip.locator('.wsp-workspace-picker-icon')).toHaveCSS('color', workspaces[0].rgb);
  const model = page.locator('[data-slot="conversation.input.model"] button[aria-haspopup="menu"][aria-busy]');
  await expect(model.locator('.wsp-composer-icon:visible')).toHaveCount(1);
  await expect(model.locator(':scope > svg[data-icon="dsw-icon-chevron-down-outline-regular"]')).toBeVisible();
  await model.click();
  await expect(page.locator('[data-model-menu]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(model).toHaveAttribute('aria-expanded', 'false');
}

async function storageSnapshot(page) {
  return page.evaluate(async keys => {
    const values = keys.map(key => localStorage.getItem(key));
    const bytes = new TextEncoder().encode(JSON.stringify(values));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return { count: values.filter(Boolean).length, digest: Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') };
  }, storageKeys);
}

async function checkRetained(page, version, snapshot) {
  await checkBoot(page, version);
  await expect(page.locator('.wsp-workspace-icon')).toHaveCount(2);
  for (const { name, rgb } of workspaces) {
    const icon = workspaceRow(page, name).locator('.wsp-workspace-icon');
    await expect(icon).toBeVisible();
    await expect(icon).toHaveCSS('color', rgb);
  }
  expect(await storageSnapshot(page)).toEqual(snapshot);
}

const preview = page => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /Preview Notice/i }) });

async function acknowledge(page) {
  const notice = preview(page);
  await button(notice, 'Continue').click({ timeout: 15000 });
  await expect(notice).toBeHidden();
}

export async function acknowledgeOnPrevious(page, options) {
  await openHost(page, options);
  const boot = await page.evaluate(() => ({
    version: window.__DSH_BOOT__.release.version,
    tinker: window.__DSH_BOOT__.entries.filter(entry => entry.id.includes('dsh-tinker')).length,
  }));
  expect(boot).toEqual({ version: options.version, tinker: 0 });
  await acknowledge(page);
}

export async function exercise(page, options) {
  const setup = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /Get started/i }) });
  await test.step(options.upgradeFrom ? 'Verify Tinker on the upgraded profile' : 'Open the clean DSH profile and verify the installed Tinker entry', async () => {
    await openHost(page, options);
    if (!options.upgradeFrom) await acknowledge(page);
    // This optional overlay can arrive asynchronously, including on a later navigation.
    await page.addLocatorHandler(setup, async dialog => {
      await dialog.getByRole('button', { name: /^(Close|Configure later)$/ }).first().click();
    });
    await checkBoot(page, options.version);
    await expect(preview(page)).toBeHidden();
    expect((await storageSnapshot(page)).count).toBe(0);
  });
  const hasNavigation = await test.step('Check feature switches, backup, cancel, restore and logo updates', () => checkSettings(page, options.version));
  if (options.version.startsWith('0.4.')) {
    await test.step('Check GitHub and shared Tinker settings in Plugins, Components and Settings', () => checkPluginSettings(page, hasNavigation));
  }
  for (const workspace of workspaces) {
    await test.step(`Create ${workspace.name} and save ${workspace.hex} through Appearance`,
      () => customize(page, options, workspace));
  }
  const searchable = !/^0\.2\.[012]-/.test(options.version);
  await test.step(searchable ? 'Check both workspace icons before, during and after search'
    : 'Check both workspace icons in the picker without search', () => checkPicker(page, searchable));
  // Use the already open picker. A late Get started dialog can dismiss a new popup on restart.
  if (options.version.startsWith('0.2.')) await page.keyboard.press('Escape');
  else await test.step('Pick a workspace and check the composer without sending a turn', () => pickAndCheckComposer(page));
  await expect(page.locator('.wsp-workspace-picker-menu-icon')).toHaveCount(0);
  const snapshot = await test.step('Seed three retention fixtures alongside the saved workspace settings', async () => {
    await page.evaluate(records => {
      for (const [key, value] of Object.entries(records)) localStorage.setItem(key, JSON.stringify(value));
    }, fixtures);
    const saved = await storageSnapshot(page);
    expect(saved.count).toBe(4);
    return saved;
  });
  await test.step('Verify both icons and all four records after page reload', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    // Let optional onboarding appear before opening Settings. Dismissing it
    // during navigation can also close the account menu or Settings itself.
    // On 0.4.x Web, Get started can appear more than three seconds after reload.
    try { await setup.waitFor({ state: 'visible', timeout: hasNavigation ? 10_000 : 3000 }); }
    catch (error) { if (!(error instanceof errors.TimeoutError)) throw error; }
    await checkRetained(page, options.version, snapshot);
  });
  await test.step('A pre-upgrade record adds no backup actions and stays unchanged', async () => {
    const panel = await openSettings(page);
    await openBackup(panel);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    expect(await storageSnapshot(page)).toEqual(snapshot);
  });
  if (hasNavigation) {
    await test.step('Enable Folders, check both icons, create and toggle a folder, restore the native tree', () => checkFolders(page));
  } else {
    await test.step('Keep the native tree without a Folders switch', async () => {
      await expect(page.locator('.wsp-nav')).toHaveCount(0);
      await expect(page.locator('.wsp-workspace-icon')).toHaveCount(2);
    });
  }
  return snapshot;
}

export async function verifyRestart(page, options, snapshot) {
  await test.step('Verify both icons and all four records after Host restart', async () => {
    await openHost(page, options);
    await checkRetained(page, options.version, snapshot);
  });
}
