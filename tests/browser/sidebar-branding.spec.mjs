import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';

let fixture;
test.beforeAll(async () => { fixture = await buildFixture('tests/sidebar-fixture.jsx'); });
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

const logo = '[data-window-drag]:has([data-slot="sidebar.brand.name"])';
const tags = '[data-wsp-brand-hidden],[data-wsp-brand-row],[data-wsp-brand-root],[data-wsp-brand-toggle],[data-wsp-brand-new]';

// Keep the pinned SidebarRoot, Tinker registration, switch and native handlers. With
// hiding off, reproduce the new session-action outlet around the existing button.
async function mount(page, platform = 'web', variant = 'direct') {
  await page.route('https://sidebar.test/**', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>#app{width:300px;height:900px}html[data-windows-titlebar]{--dsh-windows-titlebar-height:32px}body{padding-top:32px}
    .session-row{display:flex;flex:none;align-items:center;margin:0 4px 6px}
    .session-row button{flex:1 1 auto;min-width:0;margin:0}</style><div id="app"></div>` }));
  await page.goto('https://sidebar.test/');
  await page.evaluate(platform => {
    if (platform === 'windows') document.documentElement.dataset.windowsTitlebar = '';
    if (platform === 'darwin') document.documentElement.dataset.platform = platform;
  }, platform);
  await page.addStyleTag({ content: fixture.css });
  await page.addScriptTag({ content: fixture.js });
  await page.evaluate(() => window.sidebarFixture.mount());
  const setting = page.getByRole('switch', { name: 'Hide DeepSeek Harness logo', exact: true });
  await setting.click();
  await expect(page.locator('[data-native-official]')).toBeVisible();
  await page.locator(logo).evaluate((row, variant) => {
    const button = row.nextElementSibling;
    const wrapper = document.createElement('div');
    wrapper.className = 'session-row';
    const slot = document.createElement('div');
    slot.dataset.slot = 'sidebar.session.action';
    slot.style.display = 'contents';
    if (variant !== 'legacy outlet') slot.dataset.plugin = '@deepseek-ai/dsh-client-ui-sidebar';
    button.replaceWith(wrapper);
    wrapper.append(slot);
    if (variant === 'forwarded') {
      const children = document.createElement('div');
      children.dataset.slotChildren = slot.dataset.slot;
      children.style.display = 'contents';
      slot.append(children);
      children.append(button);
    } else slot.append(button);
    const plugins = document.createElement('button');
    plugins.textContent = 'Plugins';
    plugins.onclick = () => { plugins.dataset.open = 'true'; };
    wrapper.after(plugins);
  }, variant);
  return setting;
}

for (const [platform, variant] of [['web', 'direct'], ['web', 'legacy outlet'], ['windows', 'direct'], ['darwin', 'forwarded']]) {
  test(`session-action row: hide only the brand and restore it on disable (${platform}, ${variant})`, async ({ page }) => {
    const setting = await mount(page, platform, variant);
    const row = page.locator(logo), brand = row.locator('> :first-child');
    const fresh = page.locator('.session-row').getByRole('button', { name: 'New Session' });
    const toggle = page.getByRole('button', { name: 'Collapse sidebar' });
    const plugins = page.getByRole('button', { name: 'Plugins', exact: true });
    const before = await fresh.boundingBox();
    await setting.click();
    await expect(brand).toHaveCSS('display', 'none');
    await expect(row.locator('[data-slot="sidebar.brand.mark"] svg')).toBeHidden();
    await expect(row).toHaveCSS('height', '0px');
    const after = await fresh.boundingBox();
    expect(before.y - after.y).toBeGreaterThanOrEqual(40);
    if (platform === 'web') expect(after.x + after.width).toBeLessThan((await toggle.boundingBox()).x);
    await fresh.click();
    expect(await page.evaluate(() => window.sidebarFixture.starts())).toBe(1);
    await page.keyboard.press('Tab');
    await expect(plugins).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(plugins).toHaveAttribute('data-open', 'true');
    await toggle.click();
    await expect(page.locator(tags)).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(brand).toHaveCSS('display', 'none');
    await setting.click();
    await expect(page.locator(tags)).toHaveCount(0);
    await expect(page.locator('[data-native-official]')).toBeVisible();
    await expect(row.locator('[data-slot="sidebar.brand.mark"] svg')).toBeVisible();
    await setting.click();
    await expect(brand).toHaveCSS('display', 'none');
    expect(await page.evaluate(tags => {
      const tagged = [...document.querySelectorAll(tags)];
      window.sidebarFixture.dispose();
      return tagged.some(element => element.matches(tags));
    }, tags)).toBe(false);
  });
}

test('reject unrelated, ambiguous or missing session actions', async ({ page }) => {
  const setting = await mount(page);
  for (const shape of ['foreign slot', 'opaque slot', 'wrong label', 'disabled', 'no icon', 'extra action', 'missing action', 'unknown wrapper']) {
    await page.locator('.session-row').evaluate((wrapper, shape) => {
      const original = wrapper.firstElementChild;
      const slot = original.cloneNode(true), button = slot.firstElementChild;
      original.replaceWith(slot);
      window.restoreAction = () => wrapper.replaceChildren(original);
      if (shape === 'foreign slot') slot.dataset.slot = 'other.action';
      if (shape === 'opaque slot') slot.style.display = 'flex';
      if (shape === 'wrong label') button.setAttribute('aria-label', 'Plugins');
      if (shape === 'disabled') button.disabled = true;
      if (shape === 'no icon') button.querySelector('svg').remove();
      if (shape === 'extra action') slot.append(button.cloneNode(true));
      if (shape === 'missing action') button.remove();
      if (shape === 'unknown wrapper') slot.replaceWith(button);
    }, shape);
    await setting.click();
    await expect(page.locator('[data-native-official]')).toHaveCount(0);
    await expect(page.locator(logo).locator('[data-slot="sidebar.brand.mark"] svg'), shape).toBeVisible();
    await expect(page.locator(tags), shape).toHaveCount(0);
    await setting.click();
    await page.evaluate(() => window.restoreAction());
  }
});
