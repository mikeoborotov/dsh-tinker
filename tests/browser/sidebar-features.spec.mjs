import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';
import { UNREAD_STORAGE_KEY } from '../../src/unread.js';
let fixture;
test.beforeAll(async () => { fixture = await buildFixture('tests/sidebar-fixture.jsx'); });
const pageErrors=new WeakMap();
test.beforeEach(({page}) => { const errors=[];pageErrors.set(page,errors);page.on('pageerror', reason=>errors.push(reason.message)); });
test.afterEach(({page})=>expect(pageErrors.get(page)).toEqual([]));
async function mount(page, platform = 'web', options = {}) {
  await page.route('https://sidebar.test/**', route => route.fulfill({ contentType:'text/html', body:`<!doctype html><html ${platform==='windows'?'data-windows-titlebar':platform==='darwin'?'data-platform="darwin"':''}><body><div id="app"></div><style>#app{height:900px;width:300px}.test-session-row{display:flex;align-items:center;height:34px;cursor:pointer}.test-status{display:inline-flex;align-items:center;justify-content:center;width:16px;flex:none}.test-time{margin-left:auto}.test-row-actions{display:none;align-items:center;gap:10px;margin-left:auto}.test-session-row:hover .test-row-actions{display:inline-flex}.test-session-row:hover .test-time{display:none}html[data-windows-titlebar]{--dsh-windows-titlebar-height:32px}</style></body></html>` }));
  await page.goto('https://sidebar.test/'); await attach(page,options);
}
async function attach(page,options={}) {
  await page.addStyleTag({content:fixture.css}); await page.addScriptTag({content:fixture.js}); await page.evaluate(options=>window.sidebarFixture.mount(options),options);
  await expect(page.locator('[data-row-key="session:s1"]')).toBeVisible();
}
const row = (page,id='s1') => page.locator(`[data-row-key="session:${id}"]`);
const reminder = (page,id='s1') => row(page,id).getByRole('img',{name:'Flagged',exact:true});
const quotaFailure = 'Could not save the flag. Not enough local storage. Free up space and try again.';
async function expectFailureToast(page, message) {
  // The native Toast portals to the body; settings and the row also expose alerts.
  const toast = page.locator('body > [role="alert"]');
  await expect(toast).toBeVisible();
  await expect(toast).toHaveText(message);
}
async function mark(page,id='s1') { await row(page,id).hover(); await row(page,id).getByRole('button',{name:'Flag',exact:true}).click(); }
async function unmark(page,id='s1') { await row(page,id).hover(); await row(page,id).getByRole('button',{name:'Remove flag',exact:true}).click(); }

test('a saved v1 record appears as a theme-aware flag without rewriting storage', async({page})=>{
  await mount(page);
  const raw = '{"version":1, "unread":{"s2":true}}';
  await page.evaluate(value=>localStorage.setItem('dsh-workspace-plus:unread:v1',value),raw);
  await page.reload(); await attach(page);
  const flag=reminder(page,'s2'), svg=flag.locator('svg');
  await expect(flag).toHaveAttribute('title','Flagged');
  await expect(svg).toHaveAttribute('aria-hidden','true');
  await expect(svg).toHaveAttribute('width','14'); await expect(svg).toHaveAttribute('height','14');
  await expect(svg).toHaveCSS('fill','rgb(65, 118, 230)');
  await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme',''));
  await expect(svg).toHaveCSS('fill','rgb(122, 170, 255)');
  await page.evaluate(()=>document.body.style.setProperty('--dsw-alias-state-business-primary','#123abc'));
  await expect(svg).toHaveCSS('stroke','rgb(18, 58, 188)');
  await expect(svg).toHaveCSS('fill','rgb(18, 58, 188)');
  await expect(flag.locator('[data-state], circle')).toHaveCount(0);
  await page.evaluate(()=>window.sidebarFixture.setLanguage('ru'));
  await expect(row(page,'s2').getByRole('img',{name:'С флажком'})).toHaveAttribute('title','С флажком');
  expect(await page.evaluate(key=>localStorage.getItem(key),UNREAD_STORAGE_KEY)).toBe(raw);
});

test('hover action flags the current chat without opening, changing model or restarting', async({page})=>{
  await mount(page); const before=await page.evaluate(()=>window.sidebarFixture.rows());
  await mark(page);
  await expect(reminder(page)).toBeVisible();
  await expect(reminder(page).locator('path')).toHaveAttribute('d',await row(page).locator('.wsp-session-action path').getAttribute('d'));
  expect(await page.evaluate(()=>window.sidebarFixture.opens())).toBe(0);
  expect(await page.evaluate(()=>window.sidebarFixture.rows())).toEqual(before);
  await expect(row(page).locator('.wsp-session-icon')).toHaveAttribute('title','Qwen');
  await page.evaluate(()=>window.sidebarFixture.status('s1','idle')); await expect(reminder(page)).toBeVisible();
  await row(page).getByText('First',{exact:true}).click(); await expect(reminder(page)).toBeVisible();
  await unmark(page); await expect(reminder(page)).toHaveCount(0);
  expect(await page.evaluate(()=>window.sidebarFixture.opens())).toBe(1);
});

test('native menu supports keyboard selection, closes and returns focus without opening the row', async({page})=>{
  await mount(page); await row(page,'s2').hover(); const anchor=row(page,'s2').getByRole('button',{name:'Menu s2'});
  await anchor.click(); await page.keyboard.press('ArrowDown');
  // DSH also offers "Mark as unread". Tinker's reminder must be distinguishable.
  await expect(page.getByRole('menuitem',{name:'Mark as unread',exact:true})).toHaveCount(0);
  await expect(page.getByRole('menuitem',{name:'Flag',exact:true})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0); await expect(anchor).toBeFocused();
  await expect(reminder(page,'s2')).toBeVisible(); expect(await page.evaluate(()=>window.sidebarFixture.opens())).toBe(0);
});

test('failed native menu write restores focus and shows a native failure toast, not a flag',async({page})=>{
  await mount(page);await page.evaluate(()=>window.sidebarFixture.failWrites());await row(page,'s2').hover();
  const anchor=row(page,'s2').getByRole('button',{name:'Menu s2'});await anchor.click();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0);await expect(anchor).toBeFocused();
  await expectFailureToast(page,quotaFailure);await expect(reminder(page,'s2')).toHaveCount(0);
});

test('a flag survives reload and repeated openings until removed manually',async({page})=>{
  await mount(page); await mark(page,'s2'); await page.reload(); await attach(page);
  await expect(reminder(page,'s2')).toBeVisible();
  await page.evaluate(()=>{window.sidebarFixture.open('s2');window.sidebarFixture.open('s2');});
  await page.evaluate(key=>navigator.locks.request(key,()=>{}),UNREAD_STORAGE_KEY);
  await expect(reminder(page,'s2')).toBeVisible();
  await unmark(page,'s2');await expect(reminder(page,'s2')).toHaveCount(0);
});

async function holdUnreadLock(page) {
  await page.evaluate(key=>new Promise(ready=>{
    void navigator.locks.request(key,async()=>{await new Promise(release=>{window.releaseUnreadLock=release;ready();});});
  }),UNREAD_STORAGE_KEY);
}
for(const fail of [false,true]) test(`plugin reenable while a durable mark is queued preserves ${fail?'its failure notice':'its current-chat mark'}`,async({page})=>{
  await mount(page);await holdUnreadLock(page);await mark(page);await page.evaluate(()=>window.sidebarFixture.restartPlugin());
  await page.evaluate(fail=>{if(fail)window.sidebarFixture.failWrites();window.releaseUnreadLock();},fail);
  if(fail) {await expectFailureToast(page,quotaFailure);await expect(reminder(page)).toHaveCount(0);}
  else {
    await expect(reminder(page)).toBeVisible();expect(await page.evaluate(()=>window.sidebarFixture.unread().s1)).toBe(true);
    await page.evaluate(()=>window.sidebarFixture.open('s1'));await expect(reminder(page)).toBeVisible();
  }
});

test('two real same-origin windows serialize flags and observe manual removal',async({page,context})=>{
  await mount(page);const other=await context.newPage();await mount(other);
  try {
    await Promise.all([mark(page,'s1'),mark(other,'s2')]);
    await expect.poll(()=>page.evaluate(()=>window.sidebarFixture.unread())).toEqual({s1:true,s2:true});
    await expect(reminder(page,'s2')).toBeVisible();await expect(reminder(other,'s1')).toBeVisible();
    await other.evaluate(()=>window.sidebarFixture.open('s1'));
    await unmark(other,'s1');
    await expect(reminder(page,'s1')).toHaveCount(0);await expect(reminder(other,'s1')).toHaveCount(0);
    await expect(reminder(page,'s2')).toBeVisible();await expect(reminder(other,'s2')).toBeVisible();
  } finally {await other.close();}
});

test('trailing flag stays separate from running/warning/completion/archive status',async({page})=>{
  await mount(page); await mark(page);
  await expect(reminder(page)).toHaveCount(1);
  await expect(row(page).locator('[data-slot="sidebar.session.row.trailing"] .wsp-manual-unread')).toBeVisible();
  for(const status of ['ongoing','warning','done','archived']) {
    await page.evaluate(status=>window.sidebarFixture.status('s1',status),status);
    await expect(reminder(page)).toBeVisible();
    if(status!=='archived') await expect(row(page).locator(`.test-status>[data-state="${status}"]`)).toBeVisible();
    expect(await page.evaluate(()=>window.sidebarFixture.unread().s1)).toBe(true);
  }
  await page.evaluate(()=>window.sidebarFixture.status('s1','idle')); await expect(reminder(page)).toBeVisible();
});

test('legacy host shows a leading flag only while the native status allows it',async({page})=>{
  await mount(page,'web',{trailing:false});await mark(page);
  await expect(row(page).locator('.test-status .wsp-manual-unread')).toBeVisible();
  await page.evaluate(()=>window.sidebarFixture.status('s1','ongoing'));await expect(reminder(page)).toHaveCount(0);
  await page.evaluate(()=>window.sidebarFixture.status('s1','idle'));await expect(reminder(page)).toBeVisible();
});

test('feature disable removes action and marker but retains the saved flag',async({page})=>{
  await mount(page); await mark(page,'s2'); await page.getByRole('switch',{name:'Chat flags'}).click();
  await expect(reminder(page,'s2')).toHaveCount(0); await expect(page.getByRole('button',{name:/^(Flag|Remove flag)$/})).toHaveCount(0);
  expect(await page.evaluate(()=>window.sidebarFixture.unread().s2)).toBe(true);
  await page.getByRole('switch',{name:'Chat flags'}).click(); await expect(reminder(page,'s2')).toBeVisible();
});

test('Chinese flag action differs from native read status and the saved flag follows language changes', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => window.sidebarFixture.setLanguage('zh'));
  const chat = row(page, 's2');
  await chat.hover();
  await expect(chat.getByRole('button', { name: '添加旗标', exact: true })).toBeVisible();
  await chat.getByRole('button', { name: 'Menu s2' }).click();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: '添加旗标', exact: true })).toBeFocused();
  await expect(page.getByRole('menuitem', { name: /^(标为未读|标为已读)$/ })).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(chat.getByRole('img', { name: '已添加旗标', exact: true })).toHaveAttribute('title', '已添加旗标');
  await page.evaluate(() => window.sidebarFixture.setLanguage('ru'));
  await expect(chat.getByRole('img', { name: 'С флажком', exact: true })).toBeVisible();
  await page.evaluate(() => window.sidebarFixture.setLanguage('en'));
  await expect(reminder(page, 's2')).toHaveAttribute('title', 'Flagged');
  expect(await page.evaluate(() => window.sidebarFixture.opens())).toBe(0);
  expect(await page.evaluate(() => window.sidebarFixture.unread())).toEqual({ s2: true });
});

test('Chinese hover action reports a failed flag write instead of showing a saved marker', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => { window.sidebarFixture.setLanguage('zh'); window.sidebarFixture.failWrites(); });
  const chat = row(page, 's2');
  await chat.hover();
  await chat.getByRole('button', { name: '添加旗标', exact: true }).click();
  const failure = '无法保存会话旗标。 本地存储空间不足，请释放空间后重试。';
  await expect(chat.getByRole('alert')).toHaveText(failure);
  await expectFailureToast(page, failure);
  await expect(chat.locator('.wsp-manual-unread')).toHaveCount(0);
  expect(await page.evaluate(() => window.sidebarFixture.unread())).toEqual({});
});

test('RU labels, write failure and corrupt-state recovery are visible instead of false success',async({page})=>{
  await mount(page); await page.evaluate(()=>window.sidebarFixture.setLanguage('ru')); await row(page,'s2').hover();
  const action=row(page,'s2').getByRole('button',{name:'Поставить флажок',exact:true});
  await expect(action).toBeVisible();
  await page.evaluate(()=>window.sidebarFixture.failWrites()); await action.click();
  const failure='Не удалось сохранить флажок. В локальном хранилище не хватает места. Освободите место и повторите попытку.';
  await expect(row(page,'s2').getByRole('alert')).toHaveText(failure); await expectFailureToast(page,failure); expect(await page.evaluate(()=>window.sidebarFixture.unread().s2)).toBeUndefined();
  await page.getByRole('tab',{name:'Резервная копия',exact:true}).click();
  const backup=page.getByRole('tabpanel',{name:'Резервная копия',exact:true});
  await expect(backup.getByRole('button')).toHaveText(['Скачать файл','Выбрать файл…','Загрузить флажки ещё раз','Удалить флажки чатов']);
  await backup.getByRole('button',{name:'Загрузить флажки ещё раз',exact:true}).click();
  await expect(backup.locator('.wsp-settings-unread-recovery')).toHaveCount(0);
  expect(await page.evaluate(key=>localStorage.getItem(key),UNREAD_STORAGE_KEY)).toBeNull();
  await page.reload(); await attach(page); await page.evaluate(()=>window.sidebarFixture.corruptUnread());
  await page.reload(); await attach(page); await expect(page.getByRole('alert').first()).toHaveText('Chat flags could not be read.');
  await page.getByRole('tablist',{name:'Tinker settings',exact:true}).getByRole('tab',{name:'Backup',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept()); await page.locator('.wsp-settings-unread-recovery').getByRole('button',{name:'Remove chat flags',exact:true}).click();
  await mark(page,'s2'); await expect(reminder(page,'s2')).toBeVisible();
});

for (const platform of ['web','windows','darwin']) {
  test(`brand row removed with its height; New Session and toggle survive (${platform})`,async({page})=>{
    await mount(page,platform);
    const fresh=page.getByRole('button',{name:'New Session',exact:true}).last(), after=await fresh.evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
    await expect(page.locator('[data-wsp-brand-row]')).toHaveCSS('height','0px');
    await expect(page.locator('[data-wsp-brand-hidden]')).toBeHidden();
    await fresh.click(); expect(await page.evaluate(()=>window.sidebarFixture.starts())).toBe(1);
    await page.getByRole('button',{name:'Collapse sidebar'}).click(); await expect(page.getByRole('button',{name:'Expand sidebar'})).toBeVisible();
    await page.getByRole('button',{name:'Expand sidebar'}).click(); await expect(page.locator('[data-wsp-brand-row]')).toHaveCSS('height','0px');
    await page.getByRole('switch',{name:'Hide DeepSeek Harness logo',exact:true}).click();
    await expect(page.locator('[data-wsp-brand-row]')).toHaveCount(0); await expect(page.getByText('DeepSeek Harness',{exact:true})).toBeVisible();
    const before=await fresh.evaluate(el=>el.getBoundingClientRect().top+window.scrollY); expect(before-after).toBeGreaterThan(platform==='windows'?35:45);
    await page.getByRole('switch',{name:'Hide DeepSeek Harness logo',exact:true}).click(); await expect(page.locator('[data-wsp-brand-row]')).toHaveCSS('height','0px');
    if(platform==='web') {
      await page.evaluate(()=>window.scrollTo(0,0));
      await expect(fresh).toBeVisible();
      await page.screenshot({path:'test-results/sidebar-next-light.png'});
      await page.evaluate(()=>document.body.setAttribute('data-ds-dark-theme','')); await page.screenshot({path:'test-results/sidebar-next-dark.png'});
    }
    await page.evaluate(()=>window.sidebarFixture.dispose()); await expect(page.locator('[data-wsp-brand-row]')).toHaveCount(0); await expect(page.locator('[data-wsp-owned]')).toHaveCount(0);
  });
}
