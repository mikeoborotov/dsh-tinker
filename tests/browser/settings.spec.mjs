import { test, expect } from '@playwright/test';
import { buildFixture } from '../build-fixture.mjs';
import enMetadata from '../../locale/en.json' with { type:'json' };
import ruMetadata from '../../locale/ru.json' with { type:'json' };
import { STORAGE_KEY, LEGACY_BACKUP_KEY } from '../../src/store.js';
import { PROFILE_STORAGE_KEY } from '../../src/profile-store.js';
import { UNREAD_STORAGE_KEY } from '../../src/unread.js';
let fixture;
test.beforeAll(async()=>{fixture=await buildFixture('tests/settings-fixture.jsx');});
const errors=new WeakMap();
test.beforeEach(({page})=>{const list=[];errors.set(page,list);page.on('pageerror',error=>list.push(error.message));});
test.afterEach(({page})=>expect(errors.get(page)).toEqual([]));
const panel=page=>page.locator('#settings');
const tabs={
  en:{features:'Features',recovery:'Backup',label:'Tinker settings',download:'Download file',choose:'Choose file…'},
  ru:{features:'Функции',recovery:'Резервная копия',label:'Настройки Tinker',download:'Скачать файл',choose:'Выбрать файл…'},
};
const tab=(page,name,language='en')=>panel(page).getByRole('tab',{name:tabs[language][name],exact:true});
const tabpanel=(page,name,language='en')=>panel(page).getByRole('tabpanel',{name:tabs[language][name],exact:true,includeHidden:true});
const sharedRecovery=page=>panel(page).locator('.wsp-settings-recovery');
const unreadRecovery=page=>panel(page).locator('.wsp-settings-unread-recovery');
const records=page=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)])));
async function expectBackupOnly(page,language='en') {
  const backup=tabpanel(page,'recovery',language);
  await expect(backup.getByRole('button')).toHaveText([tabs[language].download,tabs[language].choose]);
  await expect(backup.getByRole('heading',{level:3})).toHaveCount(2);
  await expect(backup.locator('input[type=file]')).toHaveCount(1);
  await expect(sharedRecovery(page)).toHaveCount(0);await expect(unreadRecovery(page)).toHaveCount(0);
}
const sharedResetConfirm={name:'Reset plugin settings',message:'Reset workspace icons and five feature switches? Profile appearance and chat flags will not change.'};
const unreadResetConfirm={name:'Remove chat flags',message:'Remove only chat flags? Appearance and chats will not change.'};
const sharedActions=['Retry reading saved settings',sharedResetConfirm.name];
const unreadActions=['Retry reading chat flags',unreadResetConfirm.name];
const settingsRead='Could not read Tinker settings.';
const unreadRecoveryError='Chat flags could not be read.';
async function resetRecovery(page,scope,{name,message},accept=true) {
  const confirmation=page.waitForEvent('dialog').then(async dialog=>{const message=dialog.message();if(accept)await dialog.accept();else await dialog.dismiss();return message;});
  await scope.getByRole('button',{name,exact:true}).click();expect(await confirmation).toBe(message);
}
async function expectSelected(page,name,language='en') {
  const other=name==='features'?'recovery':'features';
  await expect(tab(page,name,language)).toHaveAttribute('aria-selected','true');await expect(tab(page,name,language)).toHaveAttribute('tabindex','0');
  await expect(tab(page,other,language)).toHaveAttribute('aria-selected','false');await expect(tab(page,other,language)).toHaveAttribute('tabindex','-1');
  await expect(tabpanel(page,name,language)).toBeVisible();await expect(tabpanel(page,name,language)).toHaveJSProperty('hidden',false);
  await expect(tabpanel(page,other,language)).toBeHidden();await expect(tabpanel(page,other,language)).toHaveJSProperty('hidden',true);
}
async function mount(page,{language='en',dark=true,records={},trackStorage=false}={}) {
  await page.route('https://settings.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><div id="settings" style="width:620px;padding:24px 30px"></div><div id="overlay"></div><div id="marker"></div><div id="reference"></div></body></html>'}));
  await page.goto('https://settings.test/');await page.addStyleTag({content:fixture.css});
  await page.evaluate(({dark,records,trackStorage})=>{
    if(dark)document.body.setAttribute('data-ds-dark-theme','');for(const[key,value]of Object.entries(records))localStorage.setItem(key,value);
    if(trackStorage){window.settingsStorageWrites=[];for(const method of ['setItem','removeItem','clear']){const original=Storage.prototype[method];Storage.prototype[method]=function(...args){if(this===localStorage)window.settingsStorageWrites.push({method,args});return original.apply(this,args);};}}
  },{dark,records,trackStorage});
  await page.addScriptTag({content:fixture.js});await page.evaluate(language=>window.settingsFixture.mount(language),language);await expect(panel(page).getByRole('heading',{name:'Tinker',exact:true})).toBeVisible();
}
const labels={en:['Workspace appearance','Profile appearance','Hide DeepSeek Harness logo','In the model picker','Beside chats','Flag for later'],ru:['Значки рабочих пространств','Оформление профиля','Скрыть логотип DeepSeek Harness','В меню выбора модели','В списке чатов','Отметить на потом']};
for(const language of ['en','ru'])test(`approved A grouped settings without metadata description ${language}`,async({page},testInfo)=>{
  await mount(page,{language});await expect(panel(page).locator('.wsp-settings-description')).toHaveCount(0);for(const metadata of [enMetadata,ruMetadata])await expect(panel(page)).not.toContainText(metadata.meta.description);
  const list=panel(page).getByRole('tablist',{name:tabs[language].label,exact:true});await expect(list.getByRole('tab')).toHaveText([tabs[language].features,tabs[language].recovery]);await expect(list).toHaveClass(/\bwsp-settings-tabs\b/);
  await expect(panel(page).locator('.wsp-settings-tabpanel')).toHaveCount(2);await expectSelected(page,'features',language);await expect(panel(page).locator('details,summary')).toHaveCount(0);
  for(const name of ['features','recovery']) {
    const control=tab(page,name,language),target=tabpanel(page,name,language);await expect(control).toHaveClass(/\bwsp-settings-tab\b/);await expect(control).toHaveJSProperty('tagName','BUTTON');await expect(control).toHaveAttribute('type','button');
    const id=await control.getAttribute('id'),targetId=await target.getAttribute('id');expect(id).toBeTruthy();expect(targetId).toBeTruthy();await expect(control).toHaveAttribute('aria-controls',targetId);await expect(target).toHaveAttribute('aria-labelledby',id);await expect(target).toHaveAttribute('tabindex','0');
  }
  const groups=panel(page).locator('.wsp-settings-group');await expect(groups).toHaveCount(3);
  await expect(groups.locator('h3')).toHaveText(language==='en'?['Appearance','AI model logos','Chats']:['Оформление','Логотипы моделей ИИ','Чаты']);
  for(const[index,count]of[3,2,1].entries())await expect(groups.nth(index).getByRole('switch')).toHaveCount(count);
  await expect(panel(page).getByRole('switch')).toHaveCount(6);
  for(const name of labels[language])await expect(panel(page).getByRole('switch',{name,exact:true})).toHaveAttribute('aria-checked','true');
  const descriptions=await panel(page).locator('.wsp-settings-feature-description').allTextContents();expect(descriptions).toHaveLength(6);expect(descriptions.every(text=>text.length>0&&!text.endsWith('.'))).toBe(true);
  if(language==='en')expect(descriptions).toEqual(['Adds "Appearance" option to set custom workspace icons','Adds "Appearance" option to set local profile name and picture','Keep navigation without the sidebar brand','Show logos in the selector and model list','Show the selected model logo beside each chat in left sidebar','A local flag stays across restarts until you reopen the chat. It does not change read status in DSH']);
  else expect(descriptions.at(-1)).toBe('Флажок хранится на этом устройстве даже после перезапуска и исчезает при следующем открытии чата. Статус прочтения не меняется');
  await expect(panel(page).getByRole('combobox')).toHaveCount(0);await expect(panel(page).getByRole('button',{name:/Import|Export|Save$/})).toHaveCount(0);
  await expect(panel(page)).not.toContainText(/prototype|demo only|6\/6|Compatible with/i);
  await panel(page).screenshot({path:testInfo.outputPath(`settings-${language}.png`)});
  await tab(page,'recovery',language).click();await expectSelected(page,'recovery',language);await expect(panel(page).getByRole('switch')).toHaveCount(0);
  await expect(panel(page).locator('.wsp-settings-description')).toHaveCount(0);for(const metadata of [enMetadata,ruMetadata])await expect(panel(page)).not.toContainText(metadata.meta.description);
  const backup=tabpanel(page,'recovery',language);
  await expectBackupOnly(page,language);
  for(const text of language==='en'?[
    'Create a backup','Save all Tinker settings in one JSON file, including workspace icons, profile appearance and chat flags.',
    'Restore from a backup','Review the changes first. The backup will replace your current settings only after you confirm.',
  ]:[
    'Создать резервную копию','В файл JSON войдут все настройки Tinker, включая значки рабочих пространств, оформление профиля и флажки чатов.',
    'Восстановить из копии','Сначала вы увидите, что изменится. Настройки из файла заменят текущие только после вашего подтверждения.',
  ])await expect(backup.getByText(text,{exact:true})).toBeVisible();
  await expect(backup.locator('svg[aria-hidden=true]')).toHaveCount(2);
  await expect(tabpanel(page,'features',language).getByRole('switch',{includeHidden:true})).toHaveCount(6);await panel(page).screenshot({path:testInfo.outputPath(`settings-backup-${language}.png`)});
});
test('the GitHub button beside the Tinker heading opens the project without changing settings', async ({ page }) => {
  await mount(page, { trackStorage: true });
  const heading = panel(page).getByRole('heading', { name: 'Tinker', exact: true });
  const github = panel(page).getByRole('button', { name: 'GitHub', exact: true });
  await expect(github).toBeVisible();
  await expect(github.locator('svg')).toBeVisible();
  await expect(github).not.toHaveAttribute('title');
  const title = await heading.boundingBox(), link = await github.boundingBox();
  expect(link.x).toBeGreaterThan(title.x + title.width);
  expect(Math.abs(link.y + link.height / 2 - title.y - title.height / 2)).toBeLessThanOrEqual(1);
  await page.evaluate(() => { window.open = (...args) => { window.opened = args; }; });
  await github.click();
  expect(await page.evaluate(() => window.opened)).toEqual(['https://github.com/mikeoborotov/dsh-tinker', '_blank', 'noopener,noreferrer']);
  await expectSelected(page, 'features');
  await tab(page, 'recovery').click();
  await expect(github).toBeVisible();
  expect(await page.evaluate(() => window.settingsStorageWrites)).toEqual([]);
});
test('Chinese settings and flag recovery follow the active locale without resetting the tab or touching storage', async ({ page }) => {
  const seed = { [UNREAD_STORAGE_KEY]: '{broken' };
  await mount(page, { language: 'zh', records: seed, trackStorage: true });
  const settings = panel(page), list = settings.getByRole('tablist'), alert = settings.getByRole('alert');
  await expect(list).toHaveAccessibleName('Tinker 设置');
  await expect(list.getByRole('tab')).toHaveText(['功能', '备份']);
  const features = settings.getByRole('tabpanel', { name: '功能', exact: true });
  await expect(features.getByRole('heading', { name: '外观', exact: true })).toBeVisible();
  await expect(features.getByRole('switch', { name: /\p{Script=Han}/u })).toHaveCount(6);
  for (const name of ['工作区图标', '本地昵称和头像', '隐藏 DeepSeek Harness 标志', '模型选择器', '会话列表', '稍后查看']) {
    await expect(features.getByRole('switch', { name, exact: true })).toHaveAttribute('aria-checked', 'true');
  }
  await expect(features.locator('.wsp-settings-feature-description')).toHaveText(Array(6).fill(/\p{Script=Han}/u));
  await expect(alert).toHaveText('无法读取会话旗标。');
  await list.getByRole('tab', { name: '备份', exact: true }).click();
  const backup = settings.getByRole('tabpanel', { name: '备份', exact: true });
  await expect(backup).toBeVisible();
  await expect(backup.getByRole('button', { name: '下载文件', exact: true })).toBeVisible();
  await expect(backup.getByRole('button', { name: '选择文件…', exact: true })).toBeVisible();
  await expect(unreadRecovery(page)).toHaveAccessibleName('会话旗标');
  await expect(unreadRecovery(page).getByRole('button')).toHaveText(['重新读取会话旗标', '移除会话旗标']);
  await expect(backup.getByRole('button')).toHaveText(['下载文件', '选择文件…', '重新读取会话旗标', '移除会话旗标']);
  await page.evaluate(() => window.fixture.setLanguage('ru'));
  await expectSelected(page, 'recovery', 'ru');
  await expect(alert).toHaveText('Не удалось прочитать флажки чатов.');
  await expect(unreadRecovery(page).getByRole('button')).toHaveText(['Загрузить флажки ещё раз', 'Удалить флажки чатов']);
  await page.evaluate(() => window.fixture.setLanguage('en'));
  await expectSelected(page, 'recovery');
  await expect(alert).toHaveText(unreadRecoveryError);
  await expect(unreadRecovery(page).getByRole('button')).toHaveText(unreadActions);
  expect(await records(page)).toEqual(seed);
  expect(await page.evaluate(() => window.settingsStorageWrites)).toEqual([]);
});

for(const language of ['en','ru'])test(`settings tabs expose stable ARIA relationships and full keyboard navigation ${language}`,async({page})=>{
  await mount(page,{language,records:{[LEGACY_BACKUP_KEY]:'{"version":1,"profiles":{},"bindings":{}}'},trackStorage:true});const before=await records(page);
  const list=panel(page).getByRole('tablist',{name:tabs[language].label,exact:true});
  const relations=await list.getByRole('tab').evaluateAll(nodes=>nodes.map(node=>{const target=document.getElementById(node.getAttribute('aria-controls'));return {id:node.id,controls:node.getAttribute('aria-controls'),role:target?.getAttribute('role'),labelledby:target?.getAttribute('aria-labelledby'),tabindex:target?.getAttribute('tabindex')};}));
  expect(new Set(relations.flatMap(({id,controls})=>[id,controls])).size).toBe(4);for(const relation of relations){expect(relation.id).toBeTruthy();expect(relation.controls).toBeTruthy();expect(relation.role).toBe('tabpanel');expect(relation.labelledby).toBe(relation.id);expect(relation.tabindex).toBe('0');}
  await tab(page,'features',language).focus();await page.keyboard.press('Tab');await expect(tabpanel(page,'features',language)).toBeFocused();await page.keyboard.press('Tab');await expect(panel(page).getByRole('switch').first()).toBeFocused();
  await tab(page,'features',language).focus();await page.keyboard.press('ArrowRight');await expectSelected(page,'recovery',language);await expect(tab(page,'recovery',language)).toBeFocused();
  await expectBackupOnly(page,language);
  await page.keyboard.press('Tab');await expect(tabpanel(page,'recovery',language)).toBeFocused();
  const order=[tabs[language].download,tabs[language].choose];
  for(const name of order){await page.keyboard.press('Tab');await expect(tabpanel(page,'recovery',language).getByRole('button',{name,exact:true})).toBeFocused();}
  await page.keyboard.press('Tab');await expect(page.getByRole('switch',{name:'Native reference',exact:true})).toBeFocused();
  for(const name of order.reverse()){await page.keyboard.press('Shift+Tab');await expect(tabpanel(page,'recovery',language).getByRole('button',{name,exact:true})).toBeFocused();}
  await page.keyboard.press('Shift+Tab');await expect(tabpanel(page,'recovery',language)).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(tab(page,'recovery',language)).toBeFocused();
  for(const[key,name]of[['ArrowRight','features'],['ArrowLeft','recovery'],['ArrowLeft','features'],['End','recovery'],['Home','features']]){await page.keyboard.press(key);await expectSelected(page,name,language);await expect(tab(page,name,language)).toBeFocused();}
  await tab(page,'recovery',language).focus();await page.keyboard.press('Enter');await expectSelected(page,'recovery',language);await expect(tab(page,'recovery',language)).toBeFocused();
  await tab(page,'features',language).focus();await page.keyboard.press('Space');await expectSelected(page,'features',language);await expect(tab(page,'features',language)).toBeFocused();
  expect(await records(page)).toEqual(before);expect(await page.evaluate(()=>window.settingsStorageWrites)).toEqual([]);
});
for(const scenario of ['fresh','current','legacy'])test(`tab navigation and locale rerender never mutate storage or repeat migration (${scenario})`,async({page})=>{
  const legacy='{"version":1,"profiles":{"saved":{"kind":"emoji","emoji":"📚"}},"bindings":{"w1":"saved"},"features":{"composer":false}}';
  const seed=scenario==='fresh'?{}:{[STORAGE_KEY]:scenario==='legacy'?legacy:'{"version":2,"appearances":{"w1":{"kind":"emoji","emoji":"📚"}},"features":{"composer":false}}',[PROFILE_STORAGE_KEY]:'{"version":1,"enabled":false,"name":"Keep me","image":null}',[UNREAD_STORAGE_KEY]:'{"version":1,"unread":{"other":true}}','unrelated-preference':'keep exact bytes',...(scenario==='current'?{[LEGACY_BACKUP_KEY]:'old raw recovery bytes'}:{})};
  await mount(page,{records:seed,trackStorage:true});
  if(scenario==='legacy')await expect.poll(async()=>JSON.parse((await records(page))[STORAGE_KEY]).version).toBe(2);
  const before=await records(page),writes=await page.evaluate(()=>window.settingsStorageWrites),ids=await panel(page).getByRole('tab').evaluateAll(nodes=>nodes.map(node=>({id:node.id,controls:node.getAttribute('aria-controls'),labelledby:document.getElementById(node.getAttribute('aria-controls'))?.getAttribute('aria-labelledby')}))),switches=await panel(page).getByRole('switch').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-checked')));
  if(scenario==='legacy'){expect(JSON.parse(before[STORAGE_KEY]).version).toBe(2);expect(before[LEGACY_BACKUP_KEY]).toBe(legacy);expect(writes.map(({method,args})=>[method,args[0]])).toEqual([['setItem',LEGACY_BACKUP_KEY],['setItem',STORAGE_KEY]]);}else{expect(writes).toEqual([]);expect(before).toEqual(seed);}
  await tab(page,'recovery').click();await page.keyboard.press('ArrowLeft');await page.keyboard.press('End');await expectSelected(page,'recovery');
  await expectBackupOnly(page);
  await page.evaluate(()=>window.fixture.setLanguage('ru'));await expectSelected(page,'recovery','ru');await expect(panel(page).getByRole('tablist',{name:tabs.ru.label,exact:true})).toBeVisible();
  expect(await panel(page).getByRole('tab').evaluateAll(nodes=>nodes.map(node=>({id:node.id,controls:node.getAttribute('aria-controls'),labelledby:document.getElementById(node.getAttribute('aria-controls'))?.getAttribute('aria-labelledby')})))).toEqual(ids);
  await tab(page,'features','ru').click();expect(await panel(page).getByRole('switch').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-checked')))).toEqual(switches);
  await tab(page,'recovery','ru').click();await page.evaluate(()=>window.fixture.rerenderSettings());await expectSelected(page,'recovery','ru');
  await expectBackupOnly(page,'ru');
  expect(await records(page)).toEqual(before);expect(await page.evaluate(()=>window.settingsStorageWrites)).toEqual(writes);
  await mount(page,{trackStorage:true});await expectSelected(page,'features');expect(await records(page)).toEqual(before);expect(await page.evaluate(()=>window.settingsStorageWrites)).toEqual([]);
});
for(const dark of [true,false])test(`native Switch geometry and styling are not polluted ${dark?'dark':'light'}`,async({page})=>{
  await mount(page,{dark});const control=panel(page).getByRole('switch').first(),reference=page.getByRole('switch',{name:'Native reference',exact:true});
  const styles=node=>{const s=getComputedStyle(node),thumb=getComputedStyle(node.firstElementChild);return {width:s.width,height:s.height,padding:s.padding,border:s.border,borderRadius:s.borderRadius,background:s.backgroundColor,thumbWidth:thumb.width,thumbHeight:thumb.height,thumbBackground:thumb.backgroundColor,transform:thumb.transform};};
  await expect(control).toHaveCSS('width','36px');await expect(control).toHaveCSS('height','20px');await expect(control.locator('span')).toHaveCount(1);
  expect(await control.evaluate(styles)).toEqual(await reference.evaluate(styles));await control.hover();expect(await control.evaluate(styles)).toEqual(await reference.evaluate(styles));
  await control.focus();await page.keyboard.press('Space');await expect(control).toHaveAttribute('aria-checked','false');await expect(control).toBeFocused();
  await reference.click();await expect(reference).toHaveAttribute('aria-checked','false');await expect(control.locator('span')).toHaveCSS('transform','none');await expect(reference.locator('span')).toHaveCSS('transform','none');expect(await control.evaluate(styles)).toEqual(await reference.evaluate(styles));
  await control.focus();await page.keyboard.press('Enter');await expect(control).toHaveAttribute('aria-checked','true');
});
test('Workspace entry is absent from Settings; controls persist through their original independent stores',async({page})=>{
  await mount(page);await expect(panel(page).locator('#wsp-workspace')).toHaveCount(0);await expect(panel(page).getByRole('combobox')).toHaveCount(0);
  for(const name of labels.en){
    const control=panel(page).getByRole('switch',{name,exact:true});await control.click();await expect(control).toHaveAttribute('aria-checked','false');
  }
  const records=await page.evaluate(keys=>keys.map(key=>localStorage.getItem(key)),[STORAGE_KEY,PROFILE_STORAGE_KEY,UNREAD_STORAGE_KEY]);
  expect(JSON.parse(records[0]).features).toEqual({workspaces:false,composer:false,sessions:false,unread:false,branding:false});expect(JSON.parse(records[1]).enabled).toBe(false);expect(records[2]).toBeNull();
  await page.reload();await page.addStyleTag({content:fixture.css});await page.addScriptTag({content:fixture.js});await page.evaluate(()=>window.settingsFixture.mount());
  for(const name of labels.en)await expect(panel(page).getByRole('switch',{name,exact:true})).toHaveAttribute('aria-checked','false');
});
test('failed shared preference write leaves the native controlled switch and saved bytes unchanged; retry works',async({page})=>{
  await mount(page);await page.evaluate(key=>window.settingsFixture.failWrites(key),STORAGE_KEY);const control=panel(page).getByRole('switch',{name:'Workspace appearance',exact:true});await control.click();
  const settingsWrite='Could not save Tinker settings. Check browser storage and try again.';
  await expect(control).toHaveAttribute('aria-checked','true');await expect(panel(page).getByRole('alert')).toHaveText(settingsWrite);expect(await page.evaluate(key=>localStorage.getItem(key),STORAGE_KEY)).toBeNull();
  await tab(page,'recovery').click();await expect(panel(page).getByRole('alert')).toHaveText(settingsWrite);await expect(panel(page).getByRole('alert')).toBeVisible();await expectBackupOnly(page);
  await tab(page,'features').click();await expect(control).toHaveAttribute('aria-checked','true');expect(await page.evaluate(key=>localStorage.getItem(key),STORAGE_KEY)).toBeNull();
  await page.evaluate(()=>window.settingsFixture.restoreWrites());await control.click();await expect(control).toHaveAttribute('aria-checked','false');await expect(panel(page).getByRole('alert')).toHaveCount(0);
});
test('profile write error disables its switch until the original profile retry path recovers',async({page})=>{
  await mount(page);await page.evaluate(key=>window.settingsFixture.failWrites(key),PROFILE_STORAGE_KEY);const control=panel(page).getByRole('switch',{name:'Profile appearance',exact:true});await control.click();
  await expect(control).toBeDisabled();await expect(control).toHaveAttribute('aria-checked','true');expect(await page.evaluate(key=>localStorage.getItem(key),PROFILE_STORAGE_KEY)).toBeNull();
  const retry=tabpanel(page,'features').getByRole('button',{name:'Retry reading saved settings',exact:true});await expect(retry).toBeVisible();
  await tab(page,'recovery').click();await expect(retry).toBeHidden();await expect(tabpanel(page,'recovery').getByRole('button',{name:'Retry reading saved settings',exact:true})).toBeVisible();await expect(panel(page).getByRole('alert')).toContainText('Profile appearance could not be saved');
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,'Retry reading saved settings']);
  await tab(page,'features').click();await page.evaluate(()=>window.settingsFixture.restoreWrites());await retry.click();await expect(control).toBeEnabled();await control.click();await expect(control).toHaveAttribute('aria-checked','false');
});
test('conflicting pre-upgrade bytes stay private and unchanged when migration is retried',async({page})=>{
  const seed={
    [STORAGE_KEY]:' {"version":1,"profiles":{},"bindings":{}}\r\n',
    [LEGACY_BACKUP_KEY]:'{"version":1,"profiles":{},"bindings":{}}',
  };
  await mount(page,{records:seed,trackStorage:true});
  const alert=panel(page).getByRole('alert'),conflict='The saved settings differ from the copy kept before the upgrade. Your original settings are unchanged.';
  await expect(alert).toHaveText(conflict);await tab(page,'recovery').click();
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,...sharedActions]);
  await sharedRecovery(page).getByRole('button',{name:'Retry reading saved settings',exact:true}).click();
  await page.evaluate(key=>navigator.locks.request(key,()=>{}),UNREAD_STORAGE_KEY);
  await expect(alert).toHaveText(conflict);expect(await records(page)).toEqual(seed);
  expect(await page.evaluate(()=>window.settingsStorageWrites)).toEqual([]);
});
for(const [scenario,seed] of [
  ['fresh',{}],
  ['current',{[STORAGE_KEY]:'{"version":2,"appearances":{},"features":{"composer":false}}'}],
  ['pre-upgrade key only',{[LEGACY_BACKUP_KEY]:' {"version":1,"profiles":{},"bindings":{}}\r\n'}],
])test(`healthy ${scenario} settings expose full Backup without emergency controls`,async({page})=>{
  await mount(page,{records:seed,trackStorage:true});
  await expectSelected(page,'features');await expect(panel(page).getByRole('button')).toHaveText(['GitHub']);
  await tab(page,'recovery').click();await expectSelected(page,'recovery');await expectBackupOnly(page);
  await expect(panel(page).locator('details,summary')).toHaveCount(0);
  expect(await records(page)).toEqual(seed);
  expect(await page.evaluate(()=>window.settingsStorageWrites)).toEqual([]);
});
test('profile read error offers only retry alongside the full backup actions and keeps the Features retry',async({page})=>{
  const raw='{bad-profile';await mount(page,{records:{[PROFILE_STORAGE_KEY]:raw}});const before=await records(page),features=tabpanel(page,'features'),retry=features.getByRole('button',{name:'Retry reading saved settings',exact:true});
  await expect(features.getByRole('alert')).toContainText('Saved profile appearance is invalid');await expect(retry).toBeVisible();await expect(features.getByRole('switch',{name:'Profile appearance',exact:true})).toBeDisabled();
  await tab(page,'recovery').click();const backup=tabpanel(page,'recovery');await expect(retry).toBeHidden();
  await expect(sharedRecovery(page)).toHaveCount(1);await expect(unreadRecovery(page)).toHaveCount(0);
  await expect(sharedRecovery(page).getByRole('heading',{name:'Profile appearance',exact:true})).toBeVisible();
  await expect(backup.getByRole('alert')).toContainText('Saved profile appearance is invalid');
  await expect(backup.getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,'Retry reading saved settings']);
  expect(before).toEqual({[PROFILE_STORAGE_KEY]:raw});
  await backup.getByRole('button',{name:'Retry reading saved settings',exact:true}).click();expect(await records(page)).toEqual(before);
  const valid='{"version":1,"enabled":false,"name":"Keep me","image":null}';await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:PROFILE_STORAGE_KEY,value:valid});await tab(page,'features').click();await retry.click();
  await expect(features.getByRole('alert')).toHaveCount(0);await expect(features.getByRole('switch',{name:'Profile appearance',exact:true})).toBeEnabled();await expect(features.getByRole('switch',{name:'Profile appearance',exact:true})).toHaveAttribute('aria-checked','false');expect(await records(page)).toEqual({[PROFILE_STORAGE_KEY]:valid});
  await tab(page,'recovery').click();await expectBackupOnly(page);
});
test('corrupt settings offer retry and confirmed reset while preserving profile and flag records',async({page})=>{
  const profile=JSON.stringify({version:1,enabled:true,name:'Keep me',image:null}),unread=JSON.stringify({version:1,unread:{other:true}}),raw='{invalid';
  await mount(page,{records:{[STORAGE_KEY]:raw,[PROFILE_STORAGE_KEY]:profile,[UNREAD_STORAGE_KEY]:unread}});const before=await records(page);await expect(panel(page).getByRole('alert')).toBeVisible();
  await expect(panel(page).getByRole('alert')).toHaveText(settingsRead);
  await tab(page,'recovery').click();const recovery=sharedRecovery(page);await expect(panel(page).getByRole('alert')).toBeVisible();await expect(unreadRecovery(page)).toHaveCount(0);
  await expect(recovery.getByRole('heading',{level:3})).toHaveText('Plugin settings');
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,...sharedActions]);
  expect(before[STORAGE_KEY]).toBe(raw);
  await recovery.getByRole('button',{name:'Retry reading saved settings',exact:true}).click();expect(await records(page)).toEqual(before);
  await resetRecovery(page,recovery,sharedResetConfirm,false);expect(await records(page)).toEqual(before);await resetRecovery(page,recovery,sharedResetConfirm);
  await expectSelected(page,'recovery');await expect(panel(page).getByRole('alert')).toHaveCount(0);await expectBackupOnly(page);await expect(panel(page).locator('details,summary')).toHaveCount(0);
  const after=await records(page);expect(after[PROFILE_STORAGE_KEY]).toBe(profile);expect(after[UNREAD_STORAGE_KEY]).toBe(unread);expect(after[LEGACY_BACKUP_KEY]).toBeUndefined();expect(JSON.parse(after[STORAGE_KEY])).toEqual({version:2,appearances:{},features:{workspaces:true,composer:true,sessions:true,unread:true,branding:true}});
});
test('corrupt flags offer retry and confirmed removal without a separate download',async({page})=>{
  const shared='{"version":2,"appearances":{},"features":{"composer":false}}',profile='{"version":1,"enabled":false,"name":"Keep me","image":null}',raw='{bad-unread';
  await mount(page,{records:{[STORAGE_KEY]:shared,[PROFILE_STORAGE_KEY]:profile,[UNREAD_STORAGE_KEY]:raw}});const before=await records(page);await expect(panel(page).getByRole('alert')).toHaveText(unreadRecoveryError);await expect(unreadRecovery(page)).toBeHidden();
  await tab(page,'recovery').click();const recovery=unreadRecovery(page);await expect(panel(page).getByRole('alert')).toHaveText(unreadRecoveryError);await expect(panel(page).getByRole('alert')).toBeVisible();await expect(sharedRecovery(page)).toHaveCount(0);
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,...unreadActions]);
  expect(before[UNREAD_STORAGE_KEY]).toBe(raw);
  await expect(recovery.getByRole('button',{name:'Retry reading chat flags',exact:true})).toBeVisible();await expect(recovery.getByRole('button',{name:'Remove chat flags',exact:true})).toBeVisible();await recovery.getByRole('button',{name:'Retry reading chat flags',exact:true}).click();expect(await records(page)).toEqual(before);
  await resetRecovery(page,recovery,unreadResetConfirm,false);expect(await records(page)).toEqual(before);await resetRecovery(page,recovery,unreadResetConfirm);await expectBackupOnly(page);await expect(panel(page).getByRole('alert')).toHaveCount(0);expect(await records(page)).toEqual({[STORAGE_KEY]:shared,[PROFILE_STORAGE_KEY]:profile});
});
test('combined settings and flag errors keep retries and resets independent despite pre-upgrade bytes',async({page},testInfo)=>{
  const shared='\r\n{bad-shared: "сохранить"}\n',unread=' {bad-unread\r\n',legacy='old recovery bytes\r\n',profile='{"version":1,"enabled":false,"name":"Keep me","image":null}';
  await mount(page,{records:{[STORAGE_KEY]:shared,[UNREAD_STORAGE_KEY]:unread,[LEGACY_BACKUP_KEY]:legacy,[PROFILE_STORAGE_KEY]:profile}});const before=await records(page),alerts=panel(page).getByRole('alert');await expect(alerts).toHaveCount(2);const messages=[settingsRead,unreadRecoveryError];await expect(alerts).toHaveText(messages);
  await tab(page,'recovery').click();await expect(alerts).toHaveText(messages);for(let index=0;index<2;index++)await expect(alerts.nth(index)).toBeVisible();const sharedControls=sharedRecovery(page),unreadControls=unreadRecovery(page);
  await expect(sharedControls).toHaveCount(1);await expect(unreadControls).toHaveCount(1);
  await expect(sharedControls.getByRole('heading',{level:3})).toHaveText('Plugin settings');
  await expect(sharedControls.getByRole('button')).toHaveText(sharedActions);await expect(unreadControls.getByRole('button')).toHaveText(unreadActions);
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,...sharedActions,...unreadActions]);
  const unreadHeading=unreadControls.getByRole('heading',{name:'Chat flags',level:3,exact:true});await expect(unreadHeading).toBeVisible();const headingId=await unreadHeading.getAttribute('id');expect(headingId).toBeTruthy();await expect(unreadControls).toHaveAttribute('aria-labelledby',headingId);await panel(page).screenshot({path:testInfo.outputPath('settings-combined-recovery-en.png')});
  await page.evaluate(()=>window.fixture.setLanguage('ru'));await expectSelected(page,'recovery','ru');
  await expect(alerts).toHaveText(['Не удалось прочитать настройки Tinker.','Не удалось прочитать флажки чатов.']);
  await expect(sharedControls.getByRole('heading',{level:3})).toHaveText('Настройки плагина');
  await expect(tabpanel(page,'recovery','ru').getByRole('button')).toHaveText([tabs.ru.download,tabs.ru.choose,'Повторить чтение настроек','Сбросить настройки плагина','Загрузить флажки ещё раз','Удалить флажки чатов']);
  const ruHeading=unreadControls.getByRole('heading',{name:'Флажки чатов',level:3,exact:true});await expect(ruHeading).toBeVisible();await expect(ruHeading).toHaveAttribute('id',headingId);await panel(page).screenshot({path:testInfo.outputPath('settings-combined-recovery-ru.png')});
  await page.evaluate(()=>window.fixture.setLanguage('en'));await expectSelected(page,'recovery');await expect(alerts).toHaveText(messages);
  expect(before).toEqual({[STORAGE_KEY]:shared,[UNREAD_STORAGE_KEY]:unread,[LEGACY_BACKUP_KEY]:legacy,[PROFILE_STORAGE_KEY]:profile});expect(await records(page)).toEqual(before);
  await sharedControls.getByRole('button',{name:'Retry reading saved settings',exact:true}).click();
  await unreadControls.getByRole('button',{name:'Retry reading chat flags',exact:true}).click();expect(await records(page)).toEqual(before);await expect(alerts).toHaveText(messages);
  await resetRecovery(page,sharedControls,sharedResetConfirm,false);expect(await records(page)).toEqual(before);await resetRecovery(page,sharedControls,sharedResetConfirm);
  await expect(alerts).toHaveCount(1);await expect(alerts).toHaveText(unreadRecoveryError);await expect(sharedControls).toHaveCount(0);await expect(unreadControls.getByRole('button')).toHaveText(unreadActions);
  await expect(tabpanel(page,'recovery').getByRole('button')).toHaveText([tabs.en.download,tabs.en.choose,...unreadActions]);
  const afterShared=await records(page);expect(afterShared[UNREAD_STORAGE_KEY]).toBe(unread);expect(afterShared[PROFILE_STORAGE_KEY]).toBe(profile);expect(afterShared[LEGACY_BACKUP_KEY]).toBe(legacy);expect(JSON.parse(afterShared[STORAGE_KEY])).toEqual({version:2,appearances:{},features:{workspaces:true,composer:true,sessions:true,unread:true,branding:true}});
  await resetRecovery(page,unreadControls,unreadResetConfirm,false);expect(await records(page)).toEqual(afterShared);await resetRecovery(page,unreadControls,unreadResetConfirm);await expectBackupOnly(page);await expect(alerts).toHaveCount(0);
  const afterUnread={...afterShared};delete afterUnread[UNREAD_STORAGE_KEY];expect(await records(page)).toEqual(afterUnread);
});
