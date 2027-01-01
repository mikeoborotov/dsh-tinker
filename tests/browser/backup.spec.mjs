import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import manifest from '../../package.json' with { type: 'json' };
import { buildFixture } from '../build-fixture.mjs';
import { iconSVG } from '../../src/icons.js';
import catalog from '../../src/workspace-icons.json' with { type: 'json' };
import { STORAGE_KEY, LEGACY_BACKUP_KEY } from '../../src/store.js';
import { PROFILE_STORAGE_KEY } from '../../src/profile-store.js';
import { UNREAD_STORAGE_KEY } from '../../src/unread.js';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAMAAABhq6zVAAAAD1BMVEX/2I3/d03/+91pOIkzKWyAsBDFAAAANklEQVR42m3KQRIAIAgCQBH+/+YyyekQB4cdjPgk8+0WHgCYN6CFAb2Tu9cp0jnQFaWQ5NqYLCXQAOKnD/olAAAAAElFTkSuQmCC';
const defaults = {
  settings: { version: 2, features: { workspaces: true, composer: true, sessions: true, unread: true, branding: true }, appearances: {} },
  profile: { version: 1, enabled: true, name: null, image: null },
  flags: { version: 1, unread: {} },
};
const before = {
  settings: { version: 2, features: { ...defaults.settings.features, composer: false }, appearances: {
    w1: { kind: 'emoji', emoji: '📚' }, w2: { kind: 'emoji', emoji: '🌊' },
  } },
  profile: { version: 1, enabled: false, name: 'Local Mira', image: null },
  flags: { version: 1, unread: { s1: true } },
};
const file = {
  format: 'dsh-tinker-backup', formatVersion: 1, tinkerVersion: '0.4.1', exportedAt: '2026-12-24T15:30:00Z',
  settings: { version: 2, features: { ...defaults.settings.features, sessions: false, branding: false }, appearances: {
    w1: { kind: 'image', data: png }, w3: { kind: 'icon', icon: 'code', color: '#8b5cf6' },
  } },
  profile: { version: 1, enabled: true, name: 'Ира', image: png },
  flags: { version: 1, unread: { s2: true } },
};
const untouched = { [LEGACY_BACKUP_KEY]: 'old recovery bytes\r\n', 'other-plugin': 'unrelated preference' };
const stored = data => ({
  [STORAGE_KEY]: JSON.stringify(data.settings), [PROFILE_STORAGE_KEY]: JSON.stringify(data.profile),
  [UNREAD_STORAGE_KEY]: JSON.stringify(data.flags),
});
const seed = { ...stored(before), ...untouched };
const records = page => page.evaluate(() => ({ ...localStorage }));
const writes = page => page.evaluate(() => window.storageWrites);
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const dialog = page => page.getByRole('dialog');
const row = (page, name) => dialog(page).getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
const filename = 'renamed-2000-01-01-v1.json';
const html = `<!doctype html><html><body>
  <div data-row-key="workspace:w1" role="treeitem"><span><svg width="16" height="16"></svg></span><span></span><span>Infra</span><span></span></div>
  <div id="settings" style="max-width:620px;padding:12px"></div><div id="overlay"></div><div id="marker"></div><div id="reference"></div>
</body></html>`;
let fixture;
const errors = new WeakMap();
test.use({ timezoneId: 'Europe/Moscow' });
test.beforeAll(async () => { fixture = await buildFixture('tests/settings-fixture.jsx'); });
test.beforeEach(({ page }) => {
  const list = []; errors.set(page, list); page.on('pageerror', reason => list.push(reason.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

async function mount(page, initial = seed, language = 'en') {
  await page.route('https://backup.test/**', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('https://backup.test/');
  await page.addStyleTag({ content: fixture.css });
  await page.evaluate(({ initial, language }) => {
    if (language !== 'zh') document.body.setAttribute('data-ds-dark-theme', '');
    for (const [key, value] of Object.entries(initial)) localStorage.setItem(key, value);
    window.storageWrites = [];
    for (const method of ['setItem', 'removeItem', 'clear']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function(...args) {
        if (this === localStorage) window.storageWrites.push([method, args[0]]);
        return original.apply(this, args);
      };
    }
  }, { initial, language });
  await page.addScriptTag({ content: fixture.js });
  await page.evaluate(language => {
    window.fixture.setWorkspaces([
      { workspaceId: 'w1', title: 'Infra', sessionIds: ['s1', 's2'] },
      { workspaceId: 'w2', title: 'Ocean', sessionIds: [] },
      { workspaceId: 'w3', title: 'Atlas', sessionIds: [] },
    ]);
    window.fixture.setSessions({
      s1: { id: 's1', title: 'Sprint 14', displayTitle: 'Sprint 14', blank: false },
      s2: { id: 's2', title: 'API <v2>', displayTitle: 'API <v2>', blank: false },
    });
    window.settingsFixture.mount(language);
  }, language);
  await page.getByRole('tab', { name: { en: 'Backup', ru: 'Резервная копия', zh: '备份' }[language], exact: true }).click();
}

async function choose(page, data = file, label = 'Choose file…', name = filename) {
  const ready = page.waitForEvent('filechooser');
  await button(page, label).click();
  const picker = await ready;
  expect(picker.isMultiple()).toBe(false);
  const buffer = Buffer.from(typeof data === 'string' ? data : JSON.stringify(data));
  await picker.setFiles({ name, mimeType: 'application/json', buffer });
  await expect(page.locator('.wsp-backup input[type=file]')).toHaveValue('');
}

async function result(page, title, close = 'Close') {
  const modal = page.getByRole('dialog', { name: title, exact: true });
  await expect(modal).toHaveAttribute('aria-modal', 'true');
  await expect(modal.getByRole('heading')).toHaveText(title);
  await expect(modal.locator('.wsp-backup-source, table')).toHaveCount(0);
  await expect(modal).not.toContainText(/\.json|0\.4\.1|2026/);
  await expect(modal.getByRole('button')).toHaveText([close]);
  await expect(button(modal, close)).toBeFocused();
  return modal;
}

async function download(page) {
  const ready = page.waitForEvent('download');
  await button(page, 'Download file').click();
  const artifact = await ready;
  expect(artifact.suggestedFilename()).toBe('tinker-backup-2027-01-01_01-04-05.json');
  return readFile(await artifact.path(), 'utf8');
}

test('one UTF-8 download includes defaults, disabled features and PNGs, not host data or recovery bytes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T22:04:05.000Z'));
  const data = {
    settings: { ...file.settings, features: { ...file.settings.features, workspaces: false, unread: false } },
    profile: { ...file.profile, enabled: false }, flags: file.flags,
  };
  const initial = { ...stored(data), ...untouched };
  await mount(page, initial);
  await expect(page.locator('.wsp-backup').getByRole('button')).toHaveText(['Download file', 'Choose file…']);
  await expect(page.locator('.wsp-settings-recovery, .wsp-settings-unread-recovery')).toHaveCount(0);
  const metadata = { format: 'dsh-tinker-backup', formatVersion: 1, tinkerVersion: manifest.version, exportedAt: '2026-12-31T22:04:05.000Z' };
  const exported = await download(page);
  expect(JSON.parse(exported)).toEqual({ ...metadata, ...data });
  expect(await records(page)).toEqual(initial);
  expect(await writes(page)).toEqual([]);
  await choose(page, { ...metadata, ...defaults });
  await button(dialog(page), 'Restore settings').click();
  await button(await result(page, 'Tinker settings restored'), 'Close').click();
  expect(JSON.parse(await download(page))).toEqual({ ...metadata, ...defaults });
  await choose(page, exported);
  await button(dialog(page), 'Restore settings').click();
  await button(await result(page, 'Tinker settings restored'), 'Close').click();
  expect(JSON.parse(await download(page))).toEqual({ ...metadata, ...data });
});

test('review compares named catalog entries, resets and real images without touching storage until confirmation', async ({ page }, testInfo) => {
  await mount(page);
  await expect(page.locator('.wsp-workspace-icon')).toHaveText('📚');
  await expect(page.locator('.wsp-backup')).not.toContainText(/Local Mira|Sprint 14|Infra/);
  await expect(page.locator('.wsp-backup input[type=file]')).toHaveAttribute('accept', /\.json/);
  await choose(page);
  const review = page.getByRole('dialog', { name: 'Restore Tinker settings?', exact: true });
  await expect(review).toHaveAttribute('aria-modal', 'true');
  await expect(review.getByRole('heading')).toBeFocused();
  const source = review.locator('.wsp-backup-source');
  for (const text of ['Backup from December 24, 2026 at 6:30 PM', filename, 'Tinker 0.4.1']) {
    await expect(source.getByText(text, { exact: true })).toBeVisible();
  }
  const table = review.getByRole('table');
  for (const name of ['What will change', 'Now', 'After restore']) {
    await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
  }
  await expect(table.locator('th[scope=rowgroup]')).toHaveText(['Plugin settings', 'Workspace icons', 'Profile', 'Chat flags']);
  expect(await table.locator('th[scope=rowgroup] .wsp-backup-symbol').evaluateAll(icons =>
    icons.map(icon => Array.from(icon.querySelectorAll('path'), path => path.getAttribute('d')))
  )).toEqual(['sliders-horizontal', 'folder-simple', 'user', 'flag'].map(name => catalog.icons[name].regular));
  for (const [label, current, next] of [
    ['Profile appearance', 'Off', 'On'], ['Hide DeepSeek Harness logo', 'On', 'Off'],
    ['Model logos in the picker', 'Off', 'On'], ['Model logos beside chats', 'On', 'Off'],
    ['Ocean', '🌊', 'Default'], ['Display name', 'Local Mira', 'Ира'],
    ['Sprint 14', 'Flagged', 'No flag'], ['API <v2>', 'No flag', 'Flagged'],
  ]) await expect(row(page, label).getByRole('cell')).toHaveText([current, next]);
  await expect(row(page, 'Infra').getByRole('cell').first()).toHaveText('📚');
  await expect(row(page, 'Infra').getByRole('img', { name: 'Custom image' })).toHaveAttribute('src', png);
  await expect(row(page, 'Atlas').getByRole('img', { name: 'Code brackets (filled) #8b5cf6', exact: true }).locator('svg')).toBeVisible();
  await expect(row(page, 'Profile picture').getByRole('cell').first()).toHaveText('Account picture');
  await expect(row(page, 'Profile picture').getByRole('img', { name: 'Custom picture' })).toHaveAttribute('src', png);
  await expect(review.locator('footer').getByRole('button')).toHaveText(['Cancel', 'Restore settings']);
  await expect(review).toContainText('Settings from the backup will replace your current settings. Folders and their settings aren’t included. Messages and files won’t change.');
  await expect(button(review, 'Download file')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('backup-review.png'), animations: 'disabled' });
  await button(review, 'Cancel').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, 'Choose file…')).toBeFocused();
  expect(await records(page)).toEqual(seed);
  expect(await writes(page)).toEqual([]);

  await choose(page);
  await button(review, 'Restore settings').click();
  const done = await result(page, 'Tinker settings restored');
  await expect(done).toContainText('Your chats and files haven’t changed.');
  await expect(done.locator('.wsp-backup-ok svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('backup-restored.png'), animations: 'disabled' });
  await page.keyboard.press('Tab');
  await expect(button(done, 'Close')).toBeFocused();
  await page.mouse.click(4, 4);
  await expect(done).toBeVisible();
  await button(done, 'Close').click();
  await expect(button(page, 'Choose file…')).toBeFocused();
  await expect(page.locator('.wsp-workspace-icon img')).toHaveAttribute('src', png);
  const after = await records(page);
  for (const [key, value] of Object.entries(stored(file))) expect(JSON.parse(after[key])).toEqual(JSON.parse(value));
  expect(after).toMatchObject(untouched);
  const writesAfterRestore = await writes(page);
  await page.getByRole('tab', { name: 'Features' }).click();
  for (const [name, checked] of [['Profile appearance', true], ['Hide DeepSeek Harness logo', false], ['In the model picker', true], ['Beside chats', false]]) {
    await expect(page.getByRole('switch', { name, exact: true })).toHaveAttribute('aria-checked', String(checked));
  }
  await page.getByRole('tab', { name: 'Backup' }).click();
  await choose(page);
  const same = await result(page, 'Your settings already match');
  await expect(same).toContainText('There’s nothing to restore.');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Choose file…')).toBeFocused();
  expect(await writes(page)).toEqual(writesAfterRestore);
  expect(await records(page)).toEqual(after);
});

test('a 0.5.1 backup previews the current artwork, style and color on both sides before restoring', async ({ page }) => {
  const icon = (icon, color) => ({ kind: 'icon', icon, color });
  const current = {
    studio: icon('ph:regular:video-camera', '#4176e6'), lab: icon('flask-conical', '#78c008'),
    dev: icon('ph:fill:planet', '#c898f0'), notes: { kind: 'emoji', emoji: '📚' }, w1: icon('code', '#8b5cf6'),
  };
  const incoming = {
    studio: icon('video', '#4176e6'), lab: icon('flask-conical', '#16a5a3'),
    dev: icon('rocket', '#e97924'), artwork: icon('palette', '#d946a3'), w1: current.w1,
  };
  const initial = stored({ ...defaults, settings: { ...defaults.settings, appearances: current }, profile: { ...defaults.profile, name: 'Alex' } });
  const backup = {
    ...file, tinkerVersion: '0.5.1',
    settings: { ...defaults.settings, features: { ...defaults.settings.features, branding: false }, appearances: incoming },
    profile: { ...defaults.profile, name: 'Alex Morgan' }, flags: { version: 1, unread: { roadmap: true } },
  };
  await mount(page, initial);
  await page.evaluate(() => {
    window.fixture.setWorkspaces([
      ['studio', 'Studio'], ['lab', 'Research'], ['dev', 'Development'], ['artwork', 'Design'], ['notes', 'Notes'], ['w1', 'Infra'],
    ].map(([workspaceId, title]) => ({ workspaceId, title, sessionIds: [] })));
    window.fixture.setSessions({ roadmap: { id: 'roadmap', title: 'Release plan', displayTitle: 'Release plan', blank: false } });
  });
  await choose(page, backup);
  const review = dialog(page);
  await expect(review.locator('.wsp-backup-source')).toContainText('Tinker 0.5.1');
  await expect(review.locator('th[scope=rowgroup]')).toHaveText(['Plugin settings', 'Workspace icons', 'Profile', 'Chat flags']);
  await expect(review.locator('tbody').nth(1).locator('th[scope=row]')).toHaveText(['Studio', 'Research', 'Development', 'Design', 'Notes']);
  await expect(row(page, 'Hide DeepSeek Harness logo').getByRole('cell')).toHaveText(['On', 'Off']);
  await expect(row(page, 'Display name').getByRole('cell')).toHaveText(['Alex', 'Alex Morgan']);
  await expect(row(page, 'Release plan').getByRole('cell')).toHaveText(['No flag', 'Flagged']);
  await expect(row(page, 'Notes').getByRole('cell')).toHaveText(['📚', 'Default']);
  await expect(row(page, 'Design').getByRole('cell').first()).toHaveText('Default');
  async function checkIcon(workspace, column, value, name) {
    const image = row(page, workspace).getByRole('cell').nth(column).getByRole('img');
    const label = `${name} ${value.color}`;
    await expect(image).toHaveAttribute('title', label);
    await expect(image).toHaveAttribute('aria-label', label);
    const rgb = value.color.slice(1).match(/../g).map(pair => parseInt(pair, 16));
    await expect(image).toHaveCSS('color', `rgb(${rgb.join(', ')})`);
    const svg = image.locator('svg');
    await expect(svg).toBeVisible();
    expect(await svg.evaluate((node, markup) => node.isEqualNode(
      new DOMParser().parseFromString(markup, 'text/html').body.firstElementChild,
    ), iconSVG(value.icon))).toBe(true);
  }
  await checkIcon('Studio', 0, current.studio, 'Video camera (outline)');
  await checkIcon('Studio', 1, incoming.studio, 'Video camera (filled)');
  await checkIcon('Research', 0, current.lab, 'Flask (filled)');
  await checkIcon('Research', 1, incoming.lab, 'Flask (filled)');
  await checkIcon('Development', 0, current.dev, 'Ringed planet (filled)');
  await checkIcon('Development', 1, incoming.dev, 'Rocket launch (filled)');
  await checkIcon('Design', 1, incoming.artwork, "Artist's palette (filled)");
  await page.evaluate(() => window.fixture.setLanguage('ru'));
  await checkIcon('Studio', 0, current.studio, 'Видеокамера (контур)');
  await checkIcon('Studio', 1, incoming.studio, 'Видеокамера (заливка)');
  expect(await writes(page)).toEqual([]);
  await button(review, 'Восстановить настройки').click();
  await result(page, 'Настройки Tinker восстановлены', 'Закрыть');
  expect(JSON.parse((await records(page))[STORAGE_KEY])).toEqual(backup.settings);
});

test('missing IDs are not matched by title; restoration retains the original IDs only', async ({ page }) => {
  await mount(page, {});
  const data = { ...file, settings: { ...defaults.settings, appearances: { Infra: { kind: 'emoji', emoji: '🌿' } } },
    profile: defaults.profile, flags: { version: 1, unread: { 'Sprint 14': true } } };
  await choose(page, data);
  await expect(dialog(page)).toContainText('Restoring settings won’t recreate missing workspaces or chats.');
  for (const [label, id] of [['Workspace not found', 'Infra'], ['Chat not found', 'Sprint 14']]) {
    const change = dialog(page).getByRole('row').filter({ hasText: label });
    await expect(change).toContainText('ID: ' + id);
    await expect(change.getByRole('cell').first()).toHaveText('Not here');
    await expect(change.getByRole('cell').last()).toContainText('When available');
  }
  await button(dialog(page), 'Restore settings').click();
  const done = await result(page, 'Tinker settings restored');
  await expect(done).toContainText('Icons and flags for missing workspaces and chats have been saved.');
  await button(done, 'Close').click();
  const after = await records(page);
  expect(JSON.parse(after[STORAGE_KEY]).appearances).toEqual(data.settings.appearances);
  expect(JSON.parse(after[UNREAD_STORAGE_KEY])).toEqual(data.flags);
  await expect(page.locator('.wsp-workspace-icon')).toHaveCount(0);
});

test('damaged, partial, legacy and future files only offer Close; choosing the same name again works', async ({ page }) => {
  await mount(page);
  for (const [invalid, title] of [
    ['{broken', 'Can’t read this backup'],
    [{ ...file, flags: undefined }, 'Can’t read this backup'],
    [{ ...file, profile: { ...file.profile, image: png.slice(0, -4) } }, 'Can’t read this backup'],
    [{ version: 1, profiles: {}, bindings: {} }, 'This backup is incomplete'],
    [before.settings, 'This backup is incomplete'],
    [before.profile, 'Can’t read this backup'],
    [before.flags, 'This backup is incomplete'],
    [{ ...file, formatVersion: 2 }, 'Unsupported backup version'],
  ]) {
    await choose(page, invalid);
    const message = await result(page, title);
    await button(message, 'Close').click();
    await expect(button(page, 'Choose file…')).toBeFocused();
  }
  await choose(page);
  await expect(dialog(page).getByRole('table')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Choose file…')).toBeFocused();
  expect(await records(page)).toEqual(seed);
  expect(await writes(page)).toEqual([]);
});

// Only the stricter backup checks detect a truncated PNG or duplicate JSON keys.
const truncated = png.slice(0, -4);
const duplicateFlags = '{"version":1,"unread":{"s2":true},"unread":{"s1":true}}';
const profileActions = ['Retry reading saved settings'];
const flagActions = ['Retry reading chat flags', 'Remove chat flags'];
for (const [section, key, raw, label, next, initialActions, actions = initialActions] of [
  ['settings', STORAGE_KEY, '{bad-settings', 'Model logos in the picker', 'On', ['Retry reading saved settings', 'Reset plugin settings']],
  ['profile', PROFILE_STORAGE_KEY, '{bad-profile', 'Display name', 'Ира', profileActions],
  ['flags', UNREAD_STORAGE_KEY, '{bad-flags', 'API <v2>', 'Flagged', flagActions],
  ['workspace PNG', STORAGE_KEY, JSON.stringify({ ...before.settings, appearances: { w1: { kind: 'image', data: truncated } } }), 'Model logos in the picker', 'On', []],
  ['profile PNG', PROFILE_STORAGE_KEY, JSON.stringify({ ...before.profile, image: truncated }), 'Display name', 'Ира', [], profileActions],
  ['duplicate unread', UNREAD_STORAGE_KEY, duplicateFlags, 'API <v2>', 'Flagged', [], flagActions],
]) test(`unreadable ${section} blocks export without a fallback download and can be replaced after confirmation`, async ({ page }) => {
  const initial = { ...seed, [key]: raw };
  const downloads = []; page.on('download', item => downloads.push(item.suggestedFilename()));
  await mount(page, initial);
  const buttons = page.locator('.wsp-backup').getByRole('button');
  const errorSections = page.locator('.wsp-settings-recovery, .wsp-settings-unread-recovery');
  async function expectActions(extra, sectionCount) {
    await expect(buttons).toHaveText(['Download file', 'Choose file…', ...extra]);
    await expect(errorSections).toHaveCount(sectionCount);
    if (sectionCount) {
      await expect(errorSections.getByRole('heading')).toHaveText(key === STORAGE_KEY ? 'Plugin settings' : key === PROFILE_STORAGE_KEY ? 'Profile appearance' : 'Chat flags');
      await expect(errorSections.getByRole('button')).toHaveText(extra);
      if (!initialActions.length) await expect(errorSections.getByRole('alert')).toHaveText({
        [STORAGE_KEY]: 'Check your workspace icons and feature settings. Replace any damaged images.',
        [PROFILE_STORAGE_KEY]: 'Check your display name and avatar. If the image is damaged, choose it again.',
        [UNREAD_STORAGE_KEY]: 'Chat flags could not be read.',
      }[key]);
    }
  }
  await expectActions(initialActions, initialActions.length ? 1 : 0);
  if (!initialActions.length) await expect(page.getByRole('alert')).toHaveCount(0);
  await button(page, 'Download file').click();
  const blocked = await result(page, 'Couldn’t create a backup');
  await expect(blocked.locator('p')).toHaveText('Not all current settings could be read. Try again.');
  await button(blocked, 'Close').click();
  await expect(button(page, 'Download file')).toBeFocused();
  await expectActions(actions, 1);
  await choose(page);
  const warning = dialog(page).getByRole('alert');
  await expect(warning.locator('strong')).toHaveText('Some current settings can’t be read.');
  await expect(warning.locator('p')).toHaveText('Restoring will replace the unreadable data too.');
  await expect(row(page, label).getByRole('cell')).toHaveText(['Unreadable', next]);
  await expect(dialog(page).locator('footer').getByRole('button')).toHaveText(['Cancel', 'Restore settings']);
  await button(dialog(page), 'Cancel').click();
  await expectActions(actions, 1);
  expect(await records(page)).toEqual(initial);
  expect(await writes(page)).toEqual([]);
  expect(downloads).toEqual([]);
  await choose(page);
  await button(dialog(page), 'Restore settings').click();
  await button(await result(page, 'Tinker settings restored'), 'Close').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectActions([], 0);
  const after = await records(page);
  for (const [name, value] of Object.entries(stored(file))) expect(JSON.parse(after[name])).toEqual(JSON.parse(value));
  expect(after).toMatchObject(untouched);
  expect(downloads).toEqual([]);
});

test('duplicate unread detected by review before export allows only confirmed flag removal, then full backup', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T22:04:05.000Z'));
  const initial = { ...seed, [UNREAD_STORAGE_KEY]: duplicateFlags };
  const downloads = []; page.on('download', item => downloads.push(item.suggestedFilename()));
  await mount(page, initial);
  const buttons = page.locator('.wsp-backup').getByRole('button');
  const base = ['Download file', 'Choose file…'];
  const flags = page.locator('.wsp-settings-unread-recovery');
  await expect(buttons).toHaveText(base);
  await expect(flags).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await choose(page);
  await expect(dialog(page).getByRole('alert')).toContainText('Restoring will replace the unreadable data too.');
  await expect(row(page, 'API <v2>').getByRole('cell')).toHaveText(['Unreadable', 'Flagged']);
  await button(dialog(page), 'Cancel').click();
  await expect(button(page, 'Choose file…')).toBeFocused();
  await expect(buttons).toHaveText([...base, ...flagActions]);
  await expect(flags.getByRole('button')).toHaveText(flagActions);
  expect(await records(page)).toEqual(initial);
  expect(await writes(page)).toEqual([]);
  for (const accept of [false, true]) {
    const confirmation = page.waitForEvent('dialog').then(async prompt => {
      const message = prompt.message();
      if (accept) await prompt.accept(); else await prompt.dismiss();
      return message;
    });
    await button(flags, 'Remove chat flags').click();
    expect(await confirmation).toBe('Remove only chat flags? Appearance and chats will not change.');
    if (!accept) {
      await expect(buttons).toHaveText([...base, ...flagActions]);
      expect(await records(page)).toEqual(initial);
      expect(await writes(page)).toEqual([]);
    }
  }
  await expect(flags).toHaveCount(0);
  await expect(buttons).toHaveText(base);
  const remaining = { ...initial }; delete remaining[UNREAD_STORAGE_KEY];
  expect(await records(page)).toEqual(remaining);
  expect(downloads).toEqual([]);
  expect(JSON.parse(await download(page))).toEqual({
    format: 'dsh-tinker-backup', formatVersion: 1, tinkerVersion: manifest.version, exportedAt: '2026-12-31T22:04:05.000Z',
    settings: before.settings, profile: before.profile, flags: defaults.flags,
  });
  expect(await writes(page)).toEqual([['removeItem', UNREAD_STORAGE_KEY]]);
  expect(await records(page)).toEqual(remaining);
  expect(downloads).toEqual(['tinker-backup-2027-01-01_01-04-05.json']);
});

test('a concurrent change from another window invalidates the preview without overwriting it', async ({ page, context }) => {
  await mount(page);
  await choose(page);
  await expect(row(page, 'Display name').getByRole('cell')).toHaveText(['Local Mira', 'Ира']);
  const other = await context.newPage();
  const changed = JSON.stringify({ ...before.profile, name: 'Changed elsewhere' });
  try {
    await other.route('https://backup.test/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await other.goto('https://backup.test/');
    await other.evaluate(([key, value]) => localStorage.setItem(key, value), [PROFILE_STORAGE_KEY, changed]);
  } finally { await other.close(); }
  await button(dialog(page), 'Restore settings').click();
  const stale = await result(page, 'Settings have changed');
  await expect(stale).toContainText('Choose the file again to compare it with your latest settings.');
  await button(stale, 'Close').click();
  await choose(page);
  await expect(row(page, 'Display name').getByRole('cell')).toHaveText(['Changed elsewhere', 'Ира']);
  await button(dialog(page), 'Cancel').click();
  expect(await records(page)).toEqual({ ...seed, [PROFILE_STORAGE_KEY]: changed });
  expect(await writes(page)).toEqual([]);
});

test('missing Web Locks blocks replacement before confirmation but still allows download', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await mount(page);
  await choose(page);
  const blocked = await result(page, 'Couldn’t restore Tinker settings');
  await expect(blocked).toContainText('Web Locks');
  await button(blocked, 'Close').click();
  const ready = page.waitForEvent('download');
  await button(page, 'Download file').click();
  expect(JSON.parse(await readFile(await (await ready).path(), 'utf8')).profile).toEqual(before.profile);
  expect(await writes(page)).toEqual([]);
});

test('disposing the plugin while restore is queued leaves all settings untouched', async ({ page }) => {
  await mount(page); await choose(page);
  await expect(dialog(page).getByRole('table')).toBeVisible();
  await page.evaluate(key => new Promise(ready => {
    void navigator.locks.request(key, () => new Promise(release => { window.releaseBackupLock = release; ready(); }));
  }), UNREAD_STORAGE_KEY);
  await button(dialog(page), 'Restore settings').click();
  await expect(button(dialog(page), 'Cancel')).toBeDisabled();
  await page.evaluate(async key => {
    window.fixture.dispose(); window.releaseBackupLock();
    await navigator.locks.request(key, () => {});
  }, UNREAD_STORAGE_KEY);
  expect(await records(page)).toEqual(seed);
  expect(await writes(page)).toEqual([]);
});

test('a quota error writing flags rolls back earlier writes and never publishes partial changes', async ({ page }) => {
  await mount(page);
  await choose(page);
  await page.evaluate(key => window.settingsFixture.failWrites(key, true), UNREAD_STORAGE_KEY);
  await button(dialog(page), 'Restore settings').click();
  const failed = await result(page, 'Couldn’t restore Tinker settings');
  await expect(failed).toContainText('Not enough local storage.');
  await button(failed, 'Close').click();
  expect(await writes(page)).toContainEqual(['setItem', STORAGE_KEY]);
  expect(await records(page)).toEqual(seed);
  await expect(page.locator('.wsp-workspace-icon')).toHaveText('📚');
  await page.getByRole('tab', { name: 'Features' }).click();
  await expect(page.getByRole('switch', { name: 'Profile appearance' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: 'In the model picker' })).toHaveAttribute('aria-checked', 'false');
});

test('Features waits for the same lock as restore before saving the profile and logo switches', async ({ page }) => {
  await mount(page);
  await page.getByRole('tab', { name: 'Features' }).click();
  const profile = page.getByRole('switch', { name: 'Profile appearance', exact: true });
  const logo = page.getByRole('switch', { name: 'Hide DeepSeek Harness logo', exact: true });
  await page.evaluate(key => new Promise(ready => {
    void navigator.locks.request(key, () => new Promise(release => {
      window.releaseBackupLock = release;
      ready();
    }));
  }), UNREAD_STORAGE_KEY);
  try {
    await profile.click();
    await logo.click();
    expect(await writes(page)).toEqual([]);
    expect(await records(page)).toEqual(seed);
  } finally { await page.evaluate(() => window.releaseBackupLock()); }
  await expect(profile).toHaveAttribute('aria-checked', 'true');
  await expect(logo).toHaveAttribute('aria-checked', 'false');
  const after = await records(page);
  expect(JSON.parse(after[PROFILE_STORAGE_KEY])).toEqual({ ...before.profile, enabled: true });
  expect(JSON.parse(after[STORAGE_KEY])).toEqual({ ...before.settings, features: { ...before.settings.features, branding: false } });
  expect(after[UNREAD_STORAGE_KEY]).toBe(seed[UNREAD_STORAGE_KEY]);
});

test('all eight languages: wide backup cards fit both file actions', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mount(page);
  const dictionaries = await page.evaluate(() => window.fixture.dictionaries);
  expect(Object.keys(dictionaries)).toHaveLength(8);
  const panel = page.locator('.wsp-backup'), buttons = panel.locator('.wsp-backup-card').getByRole('button');
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(el => el.clientWidth)).toBeGreaterThan(430);
  for (const [language, t] of Object.entries(dictionaries)) {
    await page.evaluate(code => window.fixture.setLanguage(code), language);
    await expect(buttons).toHaveText([t.backupDownload, t.backupChoose]);
    const sizes = await buttons.evaluateAll(items => items.map(el => ({
      label: el.textContent, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth,
      clientHeight: el.clientHeight, scrollHeight: el.scrollHeight,
    })));
    expect.soft(sizes.filter(el => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight), language).toEqual([]);
  }
});

test('all eight languages: narrow backup review stays open and readable when switching language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await mount(page);
  await choose(page, { ...file, tinkerVersion: '0.4.0',
    settings: { ...file.settings, features: { ...file.settings.features, unread: false } } });
  const review = dialog(page), list = review.getByRole('region');
  await expect(review).toBeVisible();
  const dictionaries = await page.evaluate(() => window.fixture.dictionaries);
  expect(Object.keys(dictionaries)).toHaveLength(8);
  for (const [language, t] of Object.entries(dictionaries)) await test.step(language, async () => {
    await page.evaluate(code => window.fixture.setLanguage(code), language);
    await expect(page.getByRole('tab')).toHaveText([t.featuresTab, t.recoveryTab]);
    await expect(page.locator('.wsp-backup-card button')).toHaveText([t.backupDownload, t.backupChoose]);
    await expect(review).toHaveAccessibleName(t.backupReview);
    await expect(review.locator('footer p')).toHaveText(t.backupReplace);
    await expect(row(page, t.unreadRecoveryTitle).getByRole('cell')).toHaveText([t.backupOn, t.backupOff]);
    await expect(review.locator('.wsp-backup-source')).toContainText('Tinker 0.4.0');
    await expect(list).toHaveAccessibleName(t.backupChanges);
    await expect(list.locator('thead')).toBeInViewport({ ratio: 1 });
    await expect(list.getByRole('columnheader')).toHaveText([t.backupChanges, t.backupNow, t.backupShortAfter], { useInnerText: true });
    await expect(list.locator('th[scope=rowgroup]')).toHaveText([t.backupSettings, t.backupIcons, t.backupProfile, t.unreadRecoveryTitle]);
    await expect(row(page, t.backupName).getByRole('cell')).toHaveText(['Local Mira', 'Ира']);
    for (const name of [t.cancel, t.backupApply]) await expect(button(review, name)).toBeInViewport({ ratio: 1 });
    const regions = page.locator('html, .wsp-settings-tabs, .wsp-backup-card, .wsp-backup-review, .wsp-backup-source, .wsp-backup-list, footer button');
    expect(await regions.evaluateAll(items => items.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))).toEqual([]);
  });
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  expect(await writes(page)).toEqual([]);
});

for (const [language, width, chooseLabel, title, region, now, after, cancel, apply, close, success] of [
  ['ru', 320, 'Выбрать файл…', 'Восстановить настройки Tinker?', 'Что изменится', 'Сейчас', 'Будет', 'Отмена', 'Восстановить настройки', 'Закрыть', 'Настройки Tinker восстановлены'],
  ['zh', 390, '选择文件…', '恢复 Tinker 设置？', '更改项', '当前', '恢复后', '取消', '恢复设置', '关闭', '已恢复 Tinker 设置'],
]) test(`narrow ${language} review keeps the table keyboard-scrollable and both footer actions visible`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: 600 });
  await mount(page, seed, language);
  await expect(button(page, chooseLabel)).toBeInViewport();
  await choose(page, file, chooseLabel);
  const review = page.getByRole('dialog', { name: title, exact: true });
  await expect(review).toBeInViewport({ ratio: 1 });
  const list = review.getByRole('region', { name: region, exact: true });
  await expect(list).toHaveAttribute('tabindex', '0');
  for (const name of [region, now, after]) await expect(list.getByRole('columnheader', { name, exact: true })).toBeVisible();
  for (const name of [cancel, apply]) await expect(button(review, name)).toBeInViewport({ ratio: 1 });
  for (const scope of [page.locator('html'), review, list]) {
    expect(await scope.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: testInfo.outputPath(`backup-narrow-${language}.png`), animations: 'disabled' });
  await page.keyboard.press('Shift+Tab'); await expect(button(review, apply)).toBeFocused();
  await page.keyboard.press('Tab'); await expect(button(review, close)).toBeFocused();
  await page.keyboard.press('Tab'); await expect(list).toBeFocused();
  await page.keyboard.press('End');
  await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect(button(review, apply)).toBeInViewport({ ratio: 1 });
  await button(review, apply).click();
  await button(await result(page, success, close), close).click();
  await expect(button(page, chooseLabel)).toBeFocused();
});

test('one switch change keeps unchanged groups; a long flag list expands inside its own group', async ({ page }) => {
  await mount(page, {});
  const one = { ...file, ...defaults, settings: { ...defaults.settings, features: { ...defaults.settings.features, branding: false } } };
  await choose(page, one);
  await expect(row(page, 'Hide DeepSeek Harness logo').getByRole('cell')).toHaveText(['On', 'Off']);
  await expect(dialog(page).getByText('No changes', { exact: true })).toHaveCount(3);
  await button(dialog(page), 'Cancel').click();
  const unread = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`missing-${i}`, true]));
  await choose(page, { ...one, flags: { version: 1, unread } });
  await expect(dialog(page).getByText('ID: missing-7', { exact: true })).toHaveCount(0);
  await button(dialog(page), 'Show more (2)').click();
  await expect(dialog(page).getByText('ID: missing-7', { exact: true })).toBeVisible();
  await button(dialog(page), 'Cancel').click();
  expect(await writes(page)).toEqual([]);
});

// Reuse the account and sidebar slot owners to verify mounted subscribers, not just stored bytes.
for (const host of ['profile', 'sidebar']) test(`restore updates the mounted ${host} without a reload`, async ({ page }) => {
  const shell = await buildFixture(`tests/${host}-fixture.jsx`);
  const body = host === 'profile' ? await readFile(new URL('../profile-fixture.html', import.meta.url), 'utf8')
    : '<!doctype html><html><body><div id="app" style="height:900px;width:300px"></div></body></html>';
  await page.route('https://backup.test/**', route => route.fulfill({ contentType: 'text/html', body }));
  await page.goto('https://backup.test/');
  await page.addStyleTag({ content: shell.css });
  await page.evaluate(initial => { for (const [key, value] of Object.entries(initial)) localStorage.setItem(key, value); }, stored(before));
  await page.addScriptTag({ content: shell.js });
  await page.evaluate(host => {
    if (host === 'profile') window.profileFixture.mount({ settingsOpen: true });
    else window.sidebarFixture.mount();
  }, host);
  const flag = id => page.locator(`[data-row-key="session:${id}"]`).getByRole('img', { name: 'Flagged' });
  if (host === 'profile') await expect(button(page, 'Account menu')).toContainText('Native Alice');
  else await expect(flag('s1')).toBeVisible();
  await page.getByRole('tab', { name: 'Backup' }).click();
  await choose(page);
  await button(dialog(page), 'Restore settings').click();
  await button(await result(page, 'Tinker settings restored'), 'Close').click();
  if (host === 'profile') {
    await expect(page.locator('[data-wsp-profile-name]')).toHaveText('Ира');
    await expect(page.locator('img[data-wsp-profile-avatar]')).toHaveAttribute('src', png);
  } else {
    await expect(flag('s1')).toHaveCount(0);
    await expect(flag('s2')).toBeVisible();
    expect(await page.evaluate(() => window.sidebarFixture.opens())).toBe(0);
  }
});
