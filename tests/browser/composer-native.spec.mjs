import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { CSS } from '../../src/styles.js';

let code;
test.beforeAll(async () => {
  code = (await build({
    stdin: { contents: "export * from './src/adapters.js'; export * from './src/model-menu.js';", resolveDir: process.cwd() },
    bundle: true, platform: 'browser', format: 'iife', globalName: 'Logos', write: false,
  })).outputFiles[0].text;
});

// ModelSelect and InputBar in dsh-v0.4.0-alpha.1 and .2. Only the host controls compact mode.
const layout = `
  button { display:flex; align-items:center; gap:4px }
  .team { display:grid; grid-auto-flow:column }
  .compact { display:var(--dsh-composer-model-icon-display, none); line-height:0 }
  .label,.effort { display:var(--dsh-composer-model-text-display, block) }
  .teamIcon { display:var(--dsh-composer-model-text-display, contents) }
  .spinner { display:inline-block; flex:none }
  [data-model-compact] { --dsh-composer-model-icon-display:block; --dsh-composer-model-text-display:none }
`;
const svg = (glyph, size = 16) => `<svg data-icon="dsw-icon-${glyph}-outline-regular" width="${size}" height="${size}" aria-hidden="true"><path d="M0 0h8v8z"/></svg>`;
const arrow = svg('chevron-down', 12);
const spinner = '<span class="spinner" data-state="ongoing" aria-hidden="true" style="width:14px;height:14px"></span>';
const label = '<span class="label"><span data-provider-id="router" data-model-id="deepseek-v4">DeepSeek</span></span>';
const glyph = `<span class="compact">${svg('data')}</span>`;
// SlotOutlet keeps the inline anchor even when rendering the fallback Models glyph.
const teamSlot = content => `<span data-slot="conversation.input.model.teamIcon" style="display:contents">${content}</span>`;
const menu = `<div data-model-menu id="picker-menu" role="group"><div class="scrollable" role="menu" id="picker-models">
  <section data-menu-group role="group" aria-labelledby="heading"><div data-menu-group-heading id="heading">Router</div>
    <button role="menuitemradio" title="DeepSeek" aria-checked="true"><span>${label}</span><span>${svg('check', 14)}</span></button>
  </section></div></div>`;

const modelSlot = (children, busy = false) => `<div data-slot="conversation.input.model"><div><button id="trigger" title="DeepSeek" aria-busy="${busy}"
  aria-haspopup="menu" aria-expanded="true" aria-controls="picker-menu" style="--dsh-model-anchor:--dsh-model-picker">${children}</button></div></div>`;
const otherSlot = modelSlot(glyph + label + arrow).replace('id="trigger"', 'class="other"');

async function mount(page, children, busy = false, wrappedSlot = false) {
  const slot = modelSlot(children, busy);
  await page.setContent(`<main><div id="toolbar"><div data-slot="conversation.input.right"><div data-slot-item><span id="marker"></span></div></div>
    ${wrappedSlot ? `<div>${slot}</div>` : slot}</div></main>
    <div data-document-portal style="display:contents">${menu}</div>`);
  await page.addStyleTag({ content: CSS + layout });
  await page.addScriptTag({ content: code });
  await page.evaluate(() => {
    const marker = document.querySelector('#marker');
    const groups = [{ id: 'router', name: 'Router', models: [{ id: 'deepseek-v4', name: 'DeepSeek' }] }];
    const composer = Logos.attachComposerIcon(marker, { provider: 'router', model: 'deepseek-v4' });
    const list = Logos.attachModelMenuIcons(marker, { getSnapshot: () => ({ groups }), subscribe: () => () => {} });
    window.cleanup = () => { list(); composer(); };
  });
}

for (const [kind, leading] of [['direct', svg('data')], ['wrapped', glyph]]) {
  test(`${kind} Models glyph never hides the chevron`, async ({ page }) => {
    await mount(page, leading + label + arrow);
    const chevron = page.locator('#trigger > svg:last-child');
    expect(await chevron.evaluate(el => el.style.display)).toBe('');
    await expect(chevron).toBeVisible();
    await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.locator('#toolbar').evaluate(el => el.setAttribute('data-model-compact', ''));
    await expect(page.locator('#trigger .label')).toBeHidden();
    await expect(page.locator('#trigger [data-icon^="dsw-icon-data"]')).toBeHidden();
    await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
    await expect(chevron).toBeVisible();
    await page.evaluate(() => window.cleanup());
    await expect(page.locator('#trigger [data-icon^="dsw-icon-data"]')).toBeVisible();
    await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  });

  test(`busy ${kind} trigger keeps both the logo and the portaled model list`, async ({ page }) => {
    await mount(page, leading + label + spinner, true);
    await expect(page.locator('#trigger [data-state]')).toBeVisible();
    await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
    await expect(page.locator('.wsp-model-menu-icon')).toHaveAttribute('data-vendor', 'DeepSeek');
    const check = page.locator('#picker-menu [data-icon^="dsw-icon-check"]');
    await expect(check).toBeVisible();
    await check.evaluate((el, spinner) => el.outerHTML = spinner, spinner);
    await expect(page.locator('#picker-menu [data-state]')).toBeVisible();
    await expect(page.locator('.wsp-model-menu-icon:visible')).toHaveCount(1);
  });
}

for (const [kind, leading] of [['legacy', '<svg width="16" height="16"/>'], ['tagged', svg('data')]]) {
  test(`direct ${kind} glyph leaves the SVG loader alone`, async ({ page }) => {
    await mount(page, leading + '<span>DeepSeek</span><svg width="14" height="14" data-state="ongoing"/>', true);
    await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
    await expect(page.locator('.wsp-model-menu-icon')).toHaveAttribute('data-vendor', 'DeepSeek');
    await expect(page.locator('#trigger > svg[width="16"]')).toBeHidden();
    await expect(page.locator('#trigger > svg[data-state="ongoing"]')).toBeVisible();
    await page.evaluate(() => window.cleanup());
    await expect(page.locator('#trigger > svg:visible')).toHaveCount(2);
  });
}

test('switching Team, busy and compact preserves the only visible Team indicator', async ({ page }) => {
  await mount(page, glyph + label + arrow);
  const trigger = page.locator('#trigger');
  await trigger.evaluate((el, { team, badge, spinner }) => {
    el.className = 'team';
    el.querySelector('.compact').innerHTML = team;
    el.querySelector('.label').insertAdjacentHTML('afterend', `<span class="teamIcon">${badge}</span><span class="effort">High</span>`);
    el.setAttribute('aria-busy', 'true');
    el.lastElementChild.outerHTML = spinner;
  }, { team: teamSlot(svg('agents')), badge: teamSlot(svg('agents', 14)), spinner });
  await expect(trigger.locator('.wsp-composer-icon:visible')).toHaveCount(1);
  await expect(trigger.locator('.teamIcon svg')).toBeVisible();
  await expect(trigger.locator('.effort')).toBeVisible();
  await expect(trigger.locator('[data-state]')).toBeVisible();
  await page.locator('#toolbar').evaluate(el => el.setAttribute('data-model-compact', ''));
  await expect(trigger.locator('.compact svg')).toBeVisible();
  await expect(trigger.locator('.teamIcon svg')).toBeHidden();
  await expect(trigger.locator('.wsp-composer-icon:visible')).toHaveCount(0);
  await expect(trigger.locator('[data-state]')).toBeVisible();
  await trigger.evaluate((el, { glyph, arrow }) => {
    el.className = '';
    el.querySelector('.teamIcon').remove();
    el.querySelector('.compact').outerHTML = glyph;
    el.setAttribute('aria-busy', 'false');
    el.lastElementChild.outerHTML = arrow;
  }, { glyph, arrow });
  await expect(trigger.locator('.wsp-composer-icon:visible')).toHaveCount(1);
  await expect(trigger.locator('.compact svg')).toBeHidden();
  await expect(page.locator('#trigger > svg:last-child')).toBeVisible();
  await expect(page.locator('.wsp-model-menu-icon')).toHaveCount(1);
});

test('a Team slot without a contribution still uses the compact model logo', async ({ page }) => {
  await mount(page, `<span class="compact">${teamSlot(svg('data'))}</span>${label}<span class="teamIcon">${teamSlot('')}</span>${arrow}`);
  await page.locator('#toolbar').evaluate(el => el.setAttribute('data-model-compact', ''));
  await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
  await expect(page.locator('.compact svg')).toBeHidden();
  await expect(page.locator('#trigger > svg')).toBeVisible();
});

test('switching the model slot to Codex leaves both the bolt and chevron visible', async ({ page }) => {
  await mount(page, glyph + label + arrow);
  await page.locator('#trigger').evaluate((el, children) => {
    el.className = 'codexModelSelectTrigger';
    el.innerHTML = children;
  }, `${svg('bolt')}<span class="codexModelSelectLabel">DeepSeek</span>${arrow}`);
  await expect(page.locator('#trigger > svg:visible')).toHaveCount(2);
  await expect(page.locator('#trigger .wsp-composer-icon:visible')).toHaveCount(1);
  await expect(page.locator('.wsp-model-menu-icon')).toHaveCount(0);
});

test('0.4.0-rc.1 model wrapper keeps the logo, chevron and menu scoped across replacements', async ({ page }) => {
  await mount(page, glyph + label + arrow, false, true);
  const logo = page.locator('#trigger .wsp-composer-icon:visible');
  const chevron = page.locator('#trigger > svg:last-child');
  const menuIcon = page.locator('#picker-menu .wsp-model-menu-icon:visible');
  await expect(logo).toHaveCount(1);
  await expect(chevron).toBeVisible();
  await expect(menuIcon).toHaveAttribute('data-vendor', 'DeepSeek');

  const wrapper = page.locator('#toolbar > div:has(#trigger)');
  await wrapper.evaluate((el, { fresh, other }) => {
    el.previousElementSibling.insertAdjacentHTML('beforeend', other);
    el.parentElement.insertAdjacentHTML('afterend', `<div>${other}</div>`);
    el.outerHTML = `<div data-slot="other">${other}</div><div data-slot-item>${other}</div>
      <div><div>${other}</div></div><div>${fresh}</div>`;
  }, { fresh: modelSlot(glyph + label + arrow), other: otherSlot });
  await expect(logo).toHaveCount(1);
  await expect(chevron).toBeVisible();
  await expect(menuIcon).toHaveCount(1);
  await expect(page.locator('.other [data-wsp-owned]')).toHaveCount(0);
  await wrapper.evaluate(el => el.remove());
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
});

test('ambiguous direct and wrapped model slots leave both triggers and the menu alone', async ({ page }) => {
  await mount(page, glyph + label + arrow);
  await page.locator('#toolbar').evaluate((el, other) => el.insertAdjacentHTML('beforeend', `<div>${other}</div>`), otherSlot);
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#toolbar button > svg:visible')).toHaveCount(2);
  await page.locator('#toolbar > div:has(.other)').evaluate(el => el.setAttribute('data-slot-item', ''));
  await expect(page.locator('#trigger .wsp-composer-icon:visible')).toHaveCount(1);
  await expect(page.locator('#picker-menu .wsp-model-menu-icon:visible')).toHaveCount(1);
  await expect(page.locator('.other [data-wsp-owned]')).toHaveCount(0);
});

test('only the model slot owns the trigger, including after a slot replacement', async ({ page }) => {
  await mount(page, glyph + label + arrow);
  await page.locator('[data-slot="conversation.input.right"]').evaluate(el => {
    el.insertAdjacentHTML('beforeend', '<button id="other" aria-busy="false" title="Other" aria-haspopup="menu"><svg width="16" height="16"/><span>Other</span></button>');
  });
  await expect(page.locator('#other [data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#other svg')).toBeVisible();
  await expect(page.locator('#trigger .wsp-composer-icon:visible')).toHaveCount(1);
  await page.locator('[data-slot="conversation.input.model"]').evaluate(el => {
    const fresh = el.cloneNode(true);
    fresh.querySelectorAll('[data-wsp-owned]').forEach(icon => icon.remove());
    fresh.querySelector('.compact').removeAttribute('style');
    el.replaceWith(fresh);
  });
  await expect(page.locator('#trigger .wsp-composer-icon:visible')).toHaveCount(1);
  await page.locator('[data-slot="conversation.input.model"]').evaluate(el => el.remove());
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#other svg')).toBeVisible();
});

for (const [kind, children] of [
  ['missing chevron', '<svg width="16" height="16"/><span>Other</span>'],
  ['text beside glyph', `<span>${svg('data')}Other</span><span>High</span>${arrow}`],
]) test(`leave an unknown button in the model slot untouched: ${kind}`, async ({ page }) => {
  await mount(page, children);
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#trigger')).toContainText('Other');
  await expect(page.locator('#trigger svg').first()).toBeVisible();
});

test('unknown or changed leading content does not turn the chevron into a model glyph', async ({ page }) => {
  await mount(page, label + arrow);
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#trigger > svg')).toBeVisible();
  await page.locator('#trigger').evaluate((el, glyph) => el.insertAdjacentHTML('afterbegin', glyph), glyph);
  await expect(page.locator('.wsp-composer-icon:visible')).toHaveCount(1);
  await expect(page.locator('.wsp-model-menu-icon')).toHaveCount(1);
  await page.locator('.compact svg').evaluate(svg => svg.dataset.icon = 'other-icon');
  await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  await expect(page.locator('#trigger > svg')).toBeVisible();
  await expect(page.locator('.compact')).not.toHaveAttribute('style', /display:\s*none/);
});

test('a replaced portal remains tied to the same wrapped trigger, not to other panes', async ({ page }) => {
  await mount(page, glyph + label + arrow);
  const icon = page.locator('.wsp-model-menu-icon');
  await expect(icon).toHaveCount(1);
  await page.locator('#picker-menu').evaluate((el, menu) => el.outerHTML = menu, menu);
  await expect(icon).toHaveAttribute('data-vendor', 'DeepSeek');
  await page.locator('[data-document-portal]').evaluate((el, menu) => el.outerHTML = `<div data-document-portal>${menu}</div>`, menu);
  await expect(icon).toHaveCount(1);
  await page.locator('#picker-models').evaluate(el => el.removeAttribute('role'));
  await expect(icon).toHaveCount(0);
});
