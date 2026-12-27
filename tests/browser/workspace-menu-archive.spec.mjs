import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';

let fixture;
test.beforeAll(async () => { fixture = await buildFixture('tests/workspace-menu-archive-fixture.jsx'); });

async function open(page, options) {
  await page.route('**/*', route => route.abort());
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ content: fixture.css });
  await page.addScriptTag({ content: fixture.js });
  await page.evaluate(options => window.mountArchiveMenu(options), options);
  await page.locator('#trigger').click();
  await expect(page.getByRole('menu')).toBeVisible();
  // The host committed its entries; the adapter's first animation frame has not run yet.
  await page.evaluate(() => {
    const viewport = document.querySelector('[role="menu"] > [role="presentation"]');
    const children = [...viewport.children];
    window.nativeUnchanged = () => viewport.isConnected && children.length === viewport.children.length && children.every((node, i) => viewport.children[i] === node);
  });
}

test('0.2.0-rc.2 ProjectRowItem: plain trigger and direct icons, no outlet or separator', async ({ page }) => {
  await open(page, { format: 'minimum', archive: 'absent', reveal: false });
  await page.clock.runFor(64);
  expect(await page.getByRole('menuitem').allTextContents()).toEqual(['Rename', 'Appearance', 'Delete workspace']);
  await page.getByRole('menuitem', { name: 'Appearance' }).click();
  expect(await page.evaluate(() => window.archiveMenu.events)).toEqual([['w2', 'trigger']]);
});

for (const format of ['legacy', 'current']) test(`no Archive action, ${format} outlet`, async ({ page }) => {
  await open(page, { format, archive: 'absent' });
  await page.clock.runFor(64);
  expect(await page.getByRole('menuitem').allTextContents()).toEqual(['Rename', 'Appearance', 'Show in folder', 'Delete workspace']);
});

test('0.4.0-alpha.1 and alpha.2: insert Appearance immediately after Edit workspace', async ({ page }, testInfo) => {
  await open(page, { edit: true });
  await page.clock.runFor(64);
  expect(await page.getByRole('menuitem').allTextContents()).toEqual([
    'Edit workspace…', 'Appearance', 'Show in folder', 'Archive all sessions', 'Delete workspace',
  ]);
  await page.getByRole('menu').screenshot({ path: testInfo.outputPath('workspace-edit.png') });
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-wsp-menu="w2"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(150);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.locator('#trigger')).toBeFocused();
  expect(await page.evaluate(() => window.archiveMenu.events)).toEqual([['w2', 'trigger']]);
});

test('localized Edit workspace without optional actions survives Appearance disposal', async ({ page }) => {
  await open(page, { edit: true, lang: 'ru', reveal: false, archive: 'absent' });
  await page.clock.runFor(64);
  expect(await page.getByRole('menuitem').allTextContents()).toEqual([
    'Изменить рабочее пространство…', 'Изменить значок', 'Удалить рабочее пространство',
  ]);
  await page.evaluate(() => window.archiveMenu.dispose());
  expect(await page.evaluate(() => window.nativeUnchanged())).toBe(true);
  await page.getByRole('menuitem', { name: 'Изменить рабочее пространство…' }).click();
  expect(await page.evaluate(() => window.archiveMenu.events)).toEqual(['edit']);
});

for (const change of ['untagged', 'foreign-icon', 'rename-and-edit', 'stale-rename', 'raw-key', 'missing-edit']) {
  test('Edit workspace rejects ' + change, async ({ page }) => {
    await open(page, { edit: true, format: change === 'untagged' ? 'legacy' : 'current', archive: 'absent' });
    await page.evaluate(change => {
      const [edit, reveal] = document.querySelectorAll('[role="menuitem"]');
      if (change === 'foreign-icon') edit.querySelector('[data-slot]').dataset.plugin = 'another-plugin';
      if (change === 'rename-and-edit') {
        const rename = edit.parentElement.cloneNode(true);
        rename.querySelector('button').lastElementChild.textContent = 'Rename';
        reveal.parentElement.replaceWith(rename);
      }
      if (change === 'stale-rename') edit.lastElementChild.textContent = 'Rename';
      if (change === 'raw-key') edit.lastElementChild.textContent = 'project.edit';
      if (change === 'missing-edit') edit.parentElement.remove();
    }, change);
    await page.clock.runFor(1100);
    await expect(page.locator('[data-wsp-menu]')).toHaveCount(0);
  });
}

for (const reveal of [true, false]) for (const disabled of [true, false]) {
  test(`Archive all sessions: reveal=${reveal}, disabled=${disabled}`, async ({ page }, testInfo) => {
    await open(page, { reveal: reveal && 'menu.reveal', archive: disabled ? 'disabled' : 'enabled' });
    await page.clock.runFor(64);
    expect(await page.getByRole('menuitem').allTextContents()).toEqual([
      'Rename', 'Appearance', ...(reveal ? ['Show in folder'] : []), 'Archive all sessions', 'Delete workspace',
    ]);
    const archive = page.getByRole('menuitem', { name: 'Archive all sessions' });
    expect(await archive.isDisabled()).toBe(disabled);
    if (reveal && disabled) await page.getByRole('menu').screenshot({ path: testInfo.outputPath('workspace-archive.png') });
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('[data-wsp-menu="w2"]')).toBeFocused();
    if (reveal) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(disabled ? page.getByRole('menuitem', { name: 'Delete workspace' }) : archive).toBeFocused();
    if (disabled) {
      await page.keyboard.press('ArrowUp');
      if (reveal) await page.keyboard.press('ArrowUp');
    }
    await page.keyboard.press('Enter');
    await page.clock.runFor(150);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page.locator('#trigger')).toBeFocused();
    expect(await page.evaluate(() => window.archiveMenu.events)).toEqual(disabled ? [['w2', 'trigger']] : ['menu.archiveAllSessions']);
  });
}

test('localized Archive and Finder keep native nodes and callbacks on disposal', async ({ page }) => {
  await open(page, { lang: 'ru', reveal: 'menu.finder' });
  await page.clock.runFor(64);
  expect(await page.getByRole('menuitem').allTextContents()).toEqual([
    'Переименовать', 'Изменить значок', 'Показать в Finder', 'Архивировать все сеансы', 'Удалить рабочую область',
  ]);
  await page.evaluate(() => window.archiveMenu.dispose());
  await expect(page.locator('[data-wsp-menu], [data-wsp-menu-wrapper]')).toHaveCount(0);
  expect(await page.evaluate(() => window.nativeUnchanged())).toBe(true);
  await page.getByRole('menuitem', { name: 'Архивировать все сеансы' }).click();
  expect(await page.evaluate(() => window.archiveMenu.events)).toEqual(['menu.archiveAllSessions']);
});

test('Archive lookalike in an untagged older menu is not a native contribution', async ({ page }) => {
  await open(page, { format: 'legacy', reveal: false });
  await page.clock.runFor(1100);
  await expect(page.locator('[data-wsp-menu]')).toHaveCount(0);
});

for (const change of ['foreign-owner', 'empty-owner', 'extra-attribute', 'foreign-icon', 'untagged-icon', 'direct-icon',
  'duplicate-archive', 'second-reveal', 'unknown-caption', 'unresolved-key']) {
  test('unowned Workspace menu: ' + change, async ({ page }) => {
    await open(page, change === 'unresolved-key' ? { archive: 'unresolved' } : {});
    await page.evaluate(change => {
      const outlet = document.querySelector('[data-slot="contextMenu.content"]');
      const [, reveal, archive] = document.querySelectorAll('[role="menuitem"]');
      if (change === 'foreign-owner') outlet.dataset.plugin = '@deepseek-ai/dsh-client-ui-workspace';
      if (change === 'empty-owner') outlet.dataset.plugin = '';
      if (change === 'extra-attribute') outlet.setAttribute('tabindex', '0');
      if (change === 'foreign-icon') archive.querySelector('[data-slot]').dataset.plugin = 'another-plugin';
      if (change === 'untagged-icon') archive.querySelector('[data-slot]').removeAttribute('data-plugin');
      if (change === 'direct-icon') archive.querySelector('[data-slot]').replaceWith(archive.querySelector('svg'));
      if (change === 'duplicate-archive') reveal.parentElement.replaceWith(archive.parentElement.cloneNode(true));
      if (change === 'second-reveal') {
        const second = reveal.parentElement.cloneNode(true);
        second.querySelector('button').lastElementChild.textContent = 'Show in Finder';
        archive.parentElement.replaceWith(second);
      }
      if (change === 'unknown-caption') archive.lastElementChild.textContent = 'Archive one session';
      if (change === 'unresolved-key') archive.lastElementChild.textContent = 'menu.archiveAllSessions';
    }, change);
    await page.clock.runFor(1100);
    await expect(page.locator('[data-wsp-menu]')).toHaveCount(0);
  });
}

test('late foreign content prevents activation before the next scan and removes only Appearance', async ({ page }) => {
  await open(page);
  await page.clock.runFor(64);
  await expect(page.locator('[data-wsp-menu]')).toHaveCount(1);
  await page.evaluate(() => {
    document.querySelector('[data-slot="contextMenu.content"]').textContent = 'Foreign row';
    document.querySelector('[data-wsp-menu]').click();
  });
  await page.clock.runFor(64);
  expect(await page.evaluate(() => window.archiveMenu.events)).toEqual([]);
  expect(await page.evaluate(() => window.nativeUnchanged())).toBe(true);
  await expect(page.locator('[data-slot="contextMenu.content"]')).toHaveText('Foreign row');
});
