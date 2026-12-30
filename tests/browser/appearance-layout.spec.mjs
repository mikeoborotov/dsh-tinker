import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';
import { checkFocusRing } from './outline.mjs';
import { checkLastCategoryJump, checkWorkspaceGeometry } from '../workspace-geometry.mjs';
import samples from '../image-fixtures.json' with { type:'json' };
let fixture;
test.beforeAll(async()=>{fixture=await buildFixture();});
const words = {
  en: {
    title: 'Workspace appearance', preview: 'Preview in workspace list', type: 'Select icon type', modes: ['Icon', 'Emoji', 'Image'],
    color: 'Select icon color', filterIcons: 'Filter icons', icon: 'Select icon', style: 'Icon style', filled: 'Filled',
    filterEmoji: 'Filter emoji', emoji: 'Select emoji', category: 'Jump to category', upload: 'Upload image',
    formats: 'Supported formats: PNG, JPEG, WebP, GIF and AVIF (up to 5 MB).', copy: 'A still copy up to 128 px is saved on this device.',
    file: 'Or choose a file', cancel: 'Cancel', save: 'Save', reset: 'Restore default',
  },
  ru: {
    title: 'Значок рабочего пространства', preview: 'Вид на боковой панели', type: 'Выберите тип значка', modes: ['Значок', 'Эмодзи', 'Изображение'],
    color: 'Выберите цвет значка', filterIcons: 'Отфильтруйте значки', icon: 'Выберите значок', style: 'Начертание', filled: 'Залитые',
    filterEmoji: 'Отфильтруйте эмодзи', emoji: 'Выберите эмодзи', category: 'Перейти к категории', upload: 'Загрузите изображение',
    formats: 'Поддерживаются PNG, JPEG, WebP, GIF и AVIF до 5 МБ.', copy: 'На устройстве сохранится копия без анимации (до 128 пикселей).',
    file: 'Или выберите файл', cancel: 'Отмена', save: 'Сохранить', reset: 'По умолчанию',
  },
};
const pageErrors=new WeakMap();
test.beforeEach(({page})=>{const errors=[];pageErrors.set(page,errors);page.on('pageerror',error=>errors.push(error.message));});
test.afterEach(({page})=>expect(pageErrors.get(page)).toEqual([]));
async function setup(page,{language='en',dark=true,viewport={width:1280,height:900},longName=false}={}){
 await page.setViewportSize(viewport);
 await page.route('http://fixture.test/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body style="margin:0;background:var(--dsw-alias-bg-layer-1)"><div data-row-key="workspace:w1" role="treeitem"><span><svg width="16" height="16"/></span><span><svg/></span><span>Infra</span><span><button id="menu-anchor">...</button><button>New</button></span></div><div id="overlay"></div><div id="settings"></div><div id="marker"></div></body></html>`}));
 await page.goto('http://fixture.test/');const nativeStyles=await page.addStyleTag({content:fixture.css});
 if(dark)await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme',''));
 await page.addScriptTag({content:fixture.js});await page.evaluate(({language,longName})=>{window.fixture.mount();window.fixture.setLanguage(language);if(longName)window.fixture.setWorkspaces([{workspaceId:'w1',title:'A protected workspace name '.repeat(18),sessionIds:['s1']}]);},{language,longName});
 await page.evaluate(()=>window.fixture.openWorkspaceMenu());await page.getByRole('menuitem',{name:language==='ru'?'Изменить значок':'Appearance',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
 return nativeStyles;
}
const category=(page,language='en')=>page.getByRole('button',{name:words[language].category,exact:true});
const menu=page=>page.locator('.wsp-emoji-category-menu');
const styleMenu = page => page.locator('.wsp-style-menu');
const flow = page => page.locator('.wsp-flow[role="region"]');
async function geometry(page,language='en'){
 const box=await page.getByRole('dialog').boundingBox(),save=await page.getByRole('button',{name:words[language].save,exact:true}).boundingBox();return {...box,footerY:save.y};
}
function sameGeometry(actual,expected){for(const key of ['x','y','width','height','footerY'])expect(Math.abs(actual[key]-expected[key]),key).toBeLessThan(.6);}
async function mode(page,index,language='en'){await page.getByRole('button',{name:words[language].modes[index],exact:true}).click();}
test('Workspace appearance keeps its geometry when native styles load last', async ({page}) => {
  const nativeStyles = await setup(page);
  await nativeStyles.evaluate(sheet => document.head.append(sheet));
  for (const kind of ['filled', 'all', 'emoji']) {
    if (kind === 'all') {
      await page.getByRole('button', { name: words.en.style, exact: true }).click();
      await styleMenu(page).getByRole('menuitem', { name: 'All', exact: true }).click();
    }
    if (kind === 'emoji') await mode(page, 1);
    for (const width of [1280, 641, 640, 421, 420, 390]) {
      await page.setViewportSize({width, height: 900});
      await checkWorkspaceGeometry(page, kind);
    }
  }
});
for(const [language,dark]of[['en',true],['ru',false]])test(`Workspace desktop geometry and labels ${language}`,async({page},testInfo)=>{
 await setup(page,{language,dark,longName:true});const t=words[language];const initial=await geometry(page,language);
 await checkWorkspaceGeometry(page);
 await expect(page.getByRole('dialog')).toHaveAccessibleName(t.title);
 expect(initial.width).toBe(920);expect(initial.height).toBe(740);
 const left=await page.locator('.wsp-appearance-context').boundingBox(),right=await page.locator('.wsp-appearance-editor').boundingBox();expect(left.width).toBe(208);expect(right.x).toBeGreaterThan(left.x+left.width);
 await expect(page.getByText(t.type,{exact:true})).toBeVisible();await expect(page.getByRole('group',{name:t.preview,exact:true})).toBeVisible();
 await expect(page.locator('.wsp-list-preview')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(page.locator('.wsp-list-preview')).toHaveCSS('border-width','0px');await expect(page.locator('.wsp-list-preview>span:last-child')).toHaveCSS('text-overflow','ellipsis');
 await expect(page.getByRole('dialog')).not.toContainText('Customize how');
 for(const index of [0,1,2]){
  await mode(page,index,language);sameGeometry(await geometry(page,language),initial);await expect(page.getByRole('button',{name:t.save,exact:true})).toBeInViewport();await expect(page.getByRole('button',{name:t.cancel,exact:true})).toBeInViewport();
  for (const label of index === 0 ? [t.color, t.filterIcons, t.icon] : index === 1 ? [t.filterEmoji, t.emoji] : [t.upload]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  if (index === 0) await expect(page.getByRole('button', { name: t.style, exact: true })).toHaveAccessibleDescription(t.filled);
  if (index === 1) {
    await checkWorkspaceGeometry(page, 'emoji');
    await expect(page.locator('#wsp-emoji')).toHaveCount(0);
  }
  if (index < 2) {
    const list = flow(page), first = list.locator('h3').first();
    await expect(list).toHaveAccessibleName(index ? t.emoji : t.icon);
    await expect(category(page, language)).toBeInViewport({ ratio: 1 });
    const top = (await list.boundingBox()).y;
    await list.evaluate(node => { node.scrollTop = 90; });
    expect(await list.evaluate(node => node.scrollTop)).toBe(90);
    expect(Math.abs((await first.boundingBox()).y - top)).toBeLessThanOrEqual(1);
    await list.evaluate(node => { node.scrollTop = 0; });
  } else {
    const drop = page.locator('.wsp-image-dropzone');
    let bottom = (await drop.boundingBox()).y;
    for (const item of [drop.locator('.wsp-drop-title'), drop.getByText(t.formats, { exact: true }),
      drop.getByText(t.copy, { exact: true }), drop.getByRole('button', { name: t.file, exact: true })]) {
      await expect(item).toBeInViewport({ ratio: 1 });
      const box = await item.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(bottom);
      bottom = box.y + box.height;
    }
  }
  await page.mouse.move(1100,800);await page.getByRole('dialog').screenshot({path:testInfo.outputPath(`${language}-${index}.png`),animations:'disabled'});
 }
});

async function checkGridFocus(page, label) {
  const grid = flow(page), choices = grid.locator('button.wsp-choice');
  for (const reverse of [false, true]) {
    const key = reverse ? 'Shift+Tab' : 'Tab';
    const edge = reverse ? choices.last() : choices.first();
    await edge.focus();
    await checkFocusRing(edge, `${label} ${key} start`);
    // Start one Tab before the visible rows end. Do not walk thousands of buttons
    // or assume the same number of columns on a narrow screen.
    const next = await grid.evaluate((node, reverse) => {
      const cells = node.querySelectorAll('button.wsp-choice'), bounds = node.getBoundingClientRect();
      const top = bounds.top + node.querySelector('h3').offsetHeight + 2, bottom = bounds.bottom - 2;
      for (let i = reverse ? cells.length - 1 : 0; i >= 0 && i < cells.length; i += reverse ? -1 : 1) {
        const box = cells[i].getBoundingClientRect();
        if (reverse ? box.top < top : box.bottom > bottom) return i;
      }
      return -1;
    }, reverse);
    expect(next, `${label} ${key} needs another row`).toBeGreaterThanOrEqual(0);
    await choices.nth(next + (reverse ? 1 : -1)).focus();
    const start = await grid.evaluate(node => node.scrollTop);
    await page.keyboard.press(key);
    expect(await grid.evaluate(node => node.scrollTop), `${label} ${key} must scroll`).not.toBe(start);
    const focused = choices.nth(next);
    await checkFocusRing(focused, `${label} after ${key} scroll`);
    expect(await focused.evaluate(node => {
      const box = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(box.x + box.width / 2, box.top + 1));
    }), `${label} ${key} must not leave the button behind a sticky heading`).toBe(true);
  }
}

for (const [width, height] of [[1280, 900], [390, 720], [800, 360], [390, 540]]) {
  test(`Workspace keyboard focus stays inside clipping ancestors at ${width}x${height}`, async ({ page }, info) => {
    await setup(page, { viewport: { width, height } });
    const initial = await geometry(page);
    const button = name => page.getByRole('button', { name, exact: true });
    await button('Close').focus();
    for (const name of words.en.modes) {
      await page.keyboard.press('Tab');
      await checkFocusRing(button(name), name);
    }
    await button('Custom color').press('Tab');
    await checkFocusRing(page.getByRole('searchbox', { name: 'Search icons' }), 'Search icons', 2);
    await page.keyboard.press('Tab');
    await checkFocusRing(button('Icon style'), 'Icon style');
    await page.keyboard.press('Tab');
    await checkFocusRing(category(page), 'Jump to icon category');
    await checkGridFocus(page, 'Icon');

    await mode(page, 2);
    await mode(page, 1);
    const search = page.getByRole('searchbox', { name: 'Search emoji' });
    await search.fill('rocket');
    await search.press('ArrowRight');
    await checkFocusRing(search, 'Search emoji: rocket', 2);
    await page.screenshot({ path: info.outputPath('emoji-focus.png'), animations: 'disabled', caret: 'hide' });
    await search.fill('');
    await search.press('Tab');
    await checkFocusRing(button('Jump to selected emoji'), 'Jump to selected emoji');
    await page.keyboard.press('Tab');
    await checkFocusRing(category(page), 'Jump to emoji category');
    await checkGridFocus(page, 'Emoji');
    await expect(button('Show more')).toHaveCount(0);
    await expect(page.locator('#wsp-emoji')).toHaveCount(0);
    await page.locator('.wsp-emoji-choice').last().press('Tab');
    await checkFocusRing(button('Restore default'), 'Restore default');
    await page.screenshot({ path: info.outputPath('footer-focus.png'), animations: 'disabled', caret: 'hide' });
    sameGeometry(await geometry(page), initial);
    await expect(button('Save')).toBeInViewport();
  });
}

test('Emoji jump uses a portaled native menu and keeps all sections matching the query', async ({ page }, testInfo) => {
  await setup(page);
  await mode(page, 1);
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expect(category(page)).toHaveCSS('height', '24px');
  const search = page.getByRole('searchbox', { name: 'Search emoji', exact: true });
  const before = await geometry(page), popup = menu(page);
  await category(page).click();
  await expect(popup).toBeVisible();
  expect(await popup.evaluate(node => node.closest('[role="dialog"]') === null)).toBe(true);
  await expect(popup).toHaveAttribute('role', 'menu');
  await expect(popup.getByRole('menuitem')).toHaveCount(9);
  await expect(page.getByRole('listbox')).toHaveCount(0);
  const animals = popup.getByRole('menuitem', { name: 'Animals & Nature', exact: true });
  const travel = popup.getByRole('menuitem', { name: 'Travel & Places', exact: true });
  await animals.hover();
  await expect(animals).toHaveCSS('padding', '6px 8px');
  await expect(animals).toHaveCSS('min-height', '34px');
  await expect(animals).toHaveCSS('border-radius', '12px');
  const hover = await animals.evaluate(node => getComputedStyle(node).backgroundColor);
  expect(hover).not.toBe('rgba(0, 0, 0, 0)');
  const card = await popup.boundingBox(), row = await animals.boundingBox();
  expect(Math.abs(row.x - card.x - 4)).toBeLessThan(.6);
  expect(Math.abs(row.width - card.width + 8)).toBeLessThan(.6);
  await page.screenshot({ path: testInfo.outputPath('native-menu-hover.png') });
  sameGeometry(await geometry(page), before);
  await animals.click();
  await expect(popup).toHaveCount(0);
  await expect(flow(page).getByRole('heading', { name: 'Animals & Nature', exact: true })).toBeFocused();
  await expect(flow(page).locator('section[data-category]')).toHaveCount(9);
  await category(page).click();
  await expect(animals).toHaveCSS('background-color', hover);
  await expect(travel).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  await expect(category(page)).toBeFocused();

  await search.fill('rocket');
  await category(page).click();
  await expect(popup.getByRole('menuitem')).toHaveText(['People & Body', 'Travel & Places']);
  await travel.click();
  await expect(flow(page).getByRole('heading', { name: 'Travel & Places', exact: true })).toBeFocused();
  await expect(search).toHaveValue('rocket');
  await expect(flow(page).locator('section[data-category]')).toHaveCount(2);
  const rocket = flow(page).getByRole('button', { name: 'rocket', exact: true });
  await expect(rocket).toHaveText('🚀');
  await rocket.click();
  await mode(page, 2);
  await mode(page, 1);
  await expect(search).toHaveValue('rocket');
  await expect(rocket).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.wsp-list-preview .wsp-icon')).toHaveText('🚀');
  expect(await page.evaluate(() => localStorage.getItem('dsh-workspace-plus:v1'))).toBeNull();
});

test('Icon style menu checks the selected style and Tab commits the focused row', async ({ page }) => {
  await setup(page);
  const trigger = page.getByRole('button', { name: 'Icon style', exact: true });
  const popup = styleMenu(page), rows = popup.getByRole('menuitem');
  await expect(trigger).toHaveCSS('height', '44px');
  await expect(trigger).toHaveAccessibleDescription('Filled');
  await trigger.press('ArrowDown');
  await expect(rows.first()).toBeFocused();
  await expect(rows).toHaveText(['Filled', 'Outline', 'All']);
  await expect(rows.first().locator(':scope > svg')).toHaveCSS('width', '14px');
  await expect(rows.nth(1).locator(':scope > svg')).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(popup).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleDescription('Outline');
  await expect(flow(page).locator('button.wsp-choice').first()).toHaveAttribute('data-id', /^ph:regular:/);
  for (const key of ['Shift+Tab', 'Escape']) {
    await trigger.press('Enter');
    await expect(rows.first()).toBeFocused();
    await expect(rows.first().locator(':scope > svg')).toHaveCount(0);
    await expect(rows.nth(1).locator(':scope > svg')).toHaveCSS('width', '14px');
    await page.keyboard.press(key);
    await expect(popup).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAccessibleDescription('Outline');
  }
});

for (const kind of ['icon', 'emoji']) test(`${kind} jump dismisses to the trigger or moves focus to the chosen section and its first button`, async ({ page }) => {
  await setup(page);
  if (kind === 'emoji') await mode(page, 1);
  const trigger = category(page), popup = page.locator(`.wsp-${kind}-category-menu`);
  const before = await flow(page).evaluate(node => node.scrollTop);
  for (const [open, close] of [['Enter', 'Shift+Tab'], ['Space', 'Escape']]) {
    await trigger.press(open);
    await expect(popup.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(popup.getByRole('menuitem').last()).toBeFocused();
    await page.keyboard.press(close);
    await expect(popup).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await flow(page).evaluate(node => node.scrollTop)).toBe(before);
  }
  const first = await checkLastCategoryJump(page, kind);
  await checkFocusRing(first, `${kind} after jump`);
  expect(await page.evaluate(() => localStorage.getItem('dsh-workspace-plus:v1'))).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#menu-anchor')).toBeFocused();
});

for (const [width, height] of [[800, 360], [390, 540]]) test(`Short editor reveals category headings and first rows before Tab at ${width}x${height}`, async ({ page }) => {
  await setup(page, { viewport: { width, height } });
  for (const kind of ['icon', 'emoji']) {
    if (kind === 'emoji') await mode(page, 1);
    const trigger = category(page);
    await trigger.scrollIntoViewIfNeeded();
    await trigger.press('ArrowDown');
    const popup = page.locator(`.wsp-${kind}-category-menu`);
    await expect(popup.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('End'); await page.keyboard.press('Enter');
    const section = flow(page).locator('section').last();
    const heading = section.locator('h3'), first = section.locator('button').first();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await checkFocusRing(heading, `Jump to ${kind} heading`, -2);
    await expect(first).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab'); await expect(first).toBeFocused();
  }
});

test('Category IME cannot open, select or close an outer modal',async({page})=>{
 await setup(page);await mode(page,1);await category(page).focus();await category(page).dispatchEvent('compositionstart');await category(page).press('ArrowDown');await expect(menu(page)).toHaveCount(0);await category(page).dispatchEvent('compositionend');await category(page).dispatchEvent('keyup',{key:'ArrowDown',code:'ArrowDown',keyCode:40});
 await category(page).press('ArrowDown');const first=menu(page).getByRole('menuitem').first();await expect(first).toBeFocused();await first.dispatchEvent('compositionstart');await first.press('Enter');await expect(menu(page)).toBeVisible({timeout:1000});await first.press('Escape');await expect(menu(page)).toBeVisible();await expect(page.getByRole('dialog')).toBeVisible();await first.dispatchEvent('compositionend');await first.dispatchEvent('keyup',{key:'Escape',code:'Escape',keyCode:27});await first.press('Escape');await expect(menu(page)).toHaveCount(0);await expect(page.getByRole('dialog')).toBeVisible();
});
test('Late composition Enter from emoji search cannot commit a category or assign a pasted symbol', async ({ page }) => {
  await setup(page);
  await mode(page, 1);
  const input = page.locator('#wsp-emoji-search');
  await input.focus();
  await input.dispatchEvent('compositionstart');
  await input.dispatchEvent('compositionend');
  // No closing-key keyup before focus moves from a real editable input to Menu.
  await category(page).click();
  const first = menu(page).getByRole('menuitem').first();
  await expect(first).toBeFocused();
  await first.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(menu(page)).toBeVisible({ timeout: 1000 });
  await first.press('Enter');
  await expect(menu(page)).toHaveCount(0);
  await expect(flow(page).locator('h3').first()).toBeFocused();
  const preview = page.locator('.wsp-list-preview .wsp-icon');
  const previous = await preview.textContent();
  await input.fill('🏠');
  await input.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(preview).toHaveText(previous);
  expect(await page.evaluate(() => localStorage.getItem('dsh-workspace-plus:v1'))).toBeNull();
  await flow(page).getByRole('button', { name: 'house', exact: true }).click();
  await expect(preview).toHaveText('🏠');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-workspace-plus:v1')).appearances.w1)).toEqual({ kind: 'emoji', emoji: '🏠' });
});

for (const kind of ['icon', 'emoji']) test(`Late composition ArrowDown from ${kind} search is guarded once before category opening`, async ({ page }) => {
  await setup(page);
  if (kind === 'emoji') await mode(page, 1);
  const input = page.locator(`#wsp-${kind}-search`), popup = page.locator(`.wsp-${kind}-category-menu`);
  await input.focus();
  await input.dispatchEvent('compositionstart');
  await input.dispatchEvent('compositionend');
  await category(page).press('ArrowDown');
  await expect(popup).toHaveCount(0);
  await category(page).press('ArrowDown');
  await expect(popup.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(category(page)).toBeFocused();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('Category dismisses on kind, locale, reset, editor scroll and workspace removal without losing drafts',async({page})=>{
 await setup(page);await mode(page,1);
 const search = page.getByRole('searchbox', { name: 'Search emoji', exact: true });
 await search.fill('🏠');
 await flow(page).getByRole('button', { name: 'house', exact: true }).click();
 await search.fill('rocket');
 await category(page).click();await page.evaluate(()=>window.fixture.setLanguage('ru'));await expect(menu(page)).toHaveCount(0);
 await category(page,'ru').click();await mode(page,0,'ru');await expect(menu(page)).toHaveCount(0);await mode(page,1,'ru');await expect(page.getByRole('searchbox',{name:'Поиск эмодзи',exact:true})).toHaveValue('rocket');await expect(page.locator('.wsp-list-preview .wsp-icon')).toHaveText('🏠');
 await category(page,'ru').click();await page.getByRole('button',{name:words.ru.reset,exact:true}).click();await expect(menu(page)).toHaveCount(0);await expect(page.getByRole('button',{name:words.ru.reset,exact:true})).toBeFocused();
 await page.setViewportSize({width:800,height:360});await category(page,'ru').click();await expect(menu(page)).toBeVisible();
 expect(await page.locator('.wsp-appearance-editor').evaluate(node => {
   const before = node.scrollTop;
   node.scrollTop = before ? 0 : node.scrollHeight;
   return node.scrollTop !== before;
 })).toBe(true);
 await expect(menu(page)).toHaveCount(0);
 await category(page,'ru').click();await page.evaluate(()=>window.fixture.setWorkspaces([]));await expect(page.getByRole('dialog')).toHaveCount(0);await expect(menu(page)).toHaveCount(0);await expect(page.locator('[data-menu-backing]')).toHaveCount(0);
});
test('Pending menu autofocus respects keyboard navigation and cancels stale owners', async ({ page }) => {
  await setup(page);
  await mode(page, 1);
  // Hold only the owner's API handoff. Native placement, Menu keys and focus stay real.
  await page.evaluate(() => {
    const raf = requestAnimationFrame, caf = cancelAnimationFrame;
    window.categoryFrames = [];
    window.requestAnimationFrame = callback => {
      if (callback.name !== 'enableCategoryAutoFocus') return raf(callback);
      const id = -window.categoryFrames.length - 1;
      window.categoryFrames.push({ id, callback, cancelled: false });
      return id;
    };
    window.cancelAnimationFrame = id => {
      const item = window.categoryFrames.find(item => item.id === id);
      if (item) item.cancelled = true;
      else caf(id);
    };
  });
  async function pending(trigger = category(page), popup = menu(page)) {
    const index = await page.evaluate(() => window.categoryFrames.length);
    await trigger.click();
    await expect(popup).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.categoryFrames.length)).toBe(index + 1);
    await expect(trigger).toBeFocused();
    return index;
  }
  async function release(index, cancelled = false) {
    // Deliver even a cancelled callback to simulate a frame already in progress.
    if (cancelled) await expect.poll(() => page.evaluate(index => window.categoryFrames[index].cancelled, index)).toBe(true);
    await page.evaluate(index => window.categoryFrames[index].callback(performance.now()), index);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  const first = await pending();
  await category(page).click();
  const second = await pending();
  await release(first, true);
  await expect(category(page)).toBeFocused();
  await release(second);
  await expect(menu(page).getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');

  let frame = await pending();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const people = menu(page).getByRole('menuitem', { name: 'People & Body', exact: true });
  await expect(people).toBeFocused();
  await release(frame);
  await expect(people).toBeFocused();
  await page.keyboard.press('Escape');
  frame = await pending();
  const search = page.locator('#wsp-emoji-search');
  await search.focus();
  await release(frame);
  await expect(search).toBeFocused();
  await category(page).click();

  frame = await pending();
  await mode(page, 0);
  await release(frame, true);
  await expect(menu(page)).toHaveCount(0);
  const style = page.getByRole('button', { name: 'Icon style', exact: true });
  const jump = page.locator('.wsp-icon-category-menu');
  const jumpFrame = await pending(category(page), jump);
  const styleFrame = await pending(style, styleMenu(page));
  await expect(jump).toHaveCount(0);
  await release(jumpFrame, true);
  await expect(style).toBeFocused();
  await release(styleFrame);
  await expect(styleMenu(page).getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await mode(page, 1);
  await expect(menu(page)).toHaveCount(0);

  frame = await pending();
  await page.evaluate(() => window.fixture.setLanguage('ru'));
  await expect(menu(page)).toHaveCount(0);
  await release(frame, true);
  const reset = page.getByRole('button', { name: words.ru.reset, exact: true });
  frame = await pending(category(page, 'ru'));
  await reset.click();
  await release(frame, true);
  await expect(menu(page)).toHaveCount(0);
  await expect(reset).toBeFocused();
  frame = await pending(category(page, 'ru'));
  await page.evaluate(() => window.fixture.setWorkspaces([]));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await release(frame, true);
  await expect(menu(page)).toHaveCount(0);
  await expect(page.locator('[data-menu-backing]')).toHaveCount(0);
});

test('Category outside click, X, Cancel and plugin disposal leave no portaled menu or backing',async({page})=>{
 await setup(page);await mode(page,1);await category(page).click();await page.getByRole('searchbox',{name:'Search emoji',exact:true}).click();await expect(menu(page)).toHaveCount(0);await expect(page.getByRole('searchbox',{name:'Search emoji',exact:true})).toBeFocused();
 await category(page).click();await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(menu(page)).toHaveCount(0);
 await page.evaluate(()=>window.fixture.openWorkspaceMenu());await page.getByRole('menuitem',{name:'Appearance',exact:true}).click();await mode(page,1);await category(page).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(menu(page)).toHaveCount(0);await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.evaluate(()=>window.fixture.openWorkspaceMenu());await page.getByRole('menuitem',{name:'Appearance',exact:true}).click();await mode(page,1);await category(page).click();await page.evaluate(()=>window.fixture.dispose());await expect(menu(page)).toHaveCount(0);await expect(page.locator('[data-menu-backing]')).toHaveCount(0);await expect(page.getByRole('dialog')).toHaveCount(0);
});
for(const [width,height]of[[390,620],[600,500],[800,360]])for(const language of ['en','ru'])test(`Viewport ${width}x${height} ${language} keeps geometry/footer and native popup within screen`,async({page},testInfo)=>{
 await setup(page,{language,viewport:{width,height},dark:language==='ru'});const before=await geometry(page,language);const t=words[language];
 expect(before.width).toBe(width - 48);
 expect(before.height).toBe(height - 48);
 for (const index of [0, 1, 2]) {
   await mode(page, index, language);
   sameGeometry(await geometry(page, language), before);
   for (const name of [t.reset, t.cancel, t.save]) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
 }
 await mode(page,1,language);await category(page,language).click();await expect(menu(page)).toBeVisible();const box=await menu(page).boundingBox();expect(box.x).toBeGreaterThanOrEqual(11);expect(box.y).toBeGreaterThanOrEqual(11);expect(box.x+box.width).toBeLessThanOrEqual(width-11);expect(box.y+box.height).toBeLessThanOrEqual(height-11);sameGeometry(await geometry(page,language),before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath(`viewport-${language}.png`)});
});
test('Outer geometry and footer stay fixed while Image decoding is pending, completed or rejected',async({page})=>{
 await setup(page);const before=await geometry(page);await mode(page,2);
 await page.evaluate(()=>{const NativeImage=window.Image;window.Image=function(...args){const image=new NativeImage(...args),decode=image.decode.bind(image);image.decode=()=>decode().then(()=>new Promise(resolve=>window.releaseBDecode=resolve));return image;};});
 await page.locator('#wsp-upload').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(samples.png.base64,'base64')});await page.waitForFunction(()=>window.releaseBDecode);await expect(page.getByRole('button',{name:'Loading...',exact:true})).toBeDisabled();
 const box=await page.getByRole('dialog').boundingBox(),button=await page.getByRole('button',{name:'Loading...',exact:true}).boundingBox();sameGeometry({...box,footerY:button.y},before);await page.evaluate(()=>window.releaseBDecode());await expect(page.locator('.wsp-list-preview img')).toBeVisible();sameGeometry(await geometry(page),before);
 await page.locator('#wsp-upload').setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await expect(page.getByRole('alert')).toBeVisible();sameGeometry(await geometry(page),before);
});
