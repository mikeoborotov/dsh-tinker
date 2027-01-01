import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename } from 'node:path';
import { build } from 'esbuild';
import { DETAIL_DOCUMENTS } from '../scripts/readme.mjs';
import { ICON_IDS, iconById, iconLabel } from '../src/icons.js';
const languages = ['en','zh','ja','es','fr','de','ru','pt'];
const rootPath=fileURLToPath(new URL('../',import.meta.url));
const source=await readFile(new URL('../src/client.jsx',import.meta.url),'utf8');
const registration=source.match(/ctx\.slots\.inject\('settings\.section\.icon',[\s\S]*?SettingsSectionIcon\)\);/)?.[0];
const result=await build({absWorkingDir:rootPath,stdin:{resolveDir:rootPath,contents:`
export { Context } from './tests/native-shortcuts-rc2/runtime/cordis.js';
export { SlotRegistry } from './tests/native-settings-rc2/packages/client/ui-renderer/src/client/registry.ts';
export { SettingsSectionIcon } from './src/settings-icon.jsx';
export { dictionaries } from './src/locales.js';
`},bundle:true,write:false,platform:'node',format:'esm',jsx:'automatic',alias:{
  '@deepseek-ai/cordis':fileURLToPath(new URL('./native-shortcuts-rc2/runtime/cordis.js',import.meta.url)),
  '@deepseek-ai/cosmokit':fileURLToPath(new URL('./native-shortcuts-rc2/runtime/cosmokit.js',import.meta.url)),
  '@deepseek-ai/dsh-client-ui-slots':fileURLToPath(new URL('./native-settings-rc2/packages/client/ui-slots/src/index.ts',import.meta.url)),
}});
const {Context,SlotRegistry,SettingsSectionIcon,dictionaries}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const install=ctx=>Function('ctx','SettingsSectionIcon',registration)(ctx,SettingsSectionIcon);

test('exact native Switch and lower optional SlotRegistry fixture hashes stay portable',async()=>{
  const attributes=await readFile(new URL('../.gitattributes',import.meta.url),'utf8');
  assert.match(attributes,/^tests\/native-settings-rc2\/\*\* -text\s*$/m,'Preserve exact native fixture bytes on fresh Windows autocrlf checkouts');
  for(const [directory,manifest]of[['native-rc2/','switch-files.json'],['native-settings-rc2/','provenance.json']]){
    const base=new URL(directory,import.meta.url),data=JSON.parse(await readFile(new URL(manifest,base),'utf8'));
    for(const file of data.files){const bytes=await readFile(new URL(file.path,base));assert.equal(bytes.length,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  }
});
test('all Tinker dictionaries include every UI string and metadata description',async()=>{
  assert.deepEqual(Object.keys(dictionaries).sort(),[...languages].sort());
  for(const language of languages) {
    const metadata=JSON.parse(await readFile(new URL(`../locale/${language}.json`,import.meta.url),'utf8'));
    const dict=dictionaries[language];
    assert.equal(dict.language,language);
    assert.equal(dict.settingsDescription,metadata.meta.description);
    assert.deepEqual(Object.keys(dict).sort(),Object.keys(dictionaries.en).sort());
    const script={ru:/\p{Script=Cyrillic}/u,zh:/\p{Script=Han}/u,ja:/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u}[language] ?? /\p{Script=Latin}/u;
    for (const [key,value] of Object.entries(dict)) if(key!=='language') {
      assert.match(value,script,language+': '+key);
      assert.deepEqual(value.match(/\{[^}]+\}/g),dictionaries.en[key].match(/\{[^}]+\}/g),language+': '+key);
    }
    assert.equal(new Set([dict.markUnread,dict.removeFlag,dict.unreadLabel]).size,3);
    assert.ok(dict.profileFeatureDescription.includes(dict.profileCustomize));
    assert.ok(dict.workspacesDescription.includes(dict.appearance));
  }
  assert.equal(dictionaries.en.profileCustomize,'Appearance');assert.equal(dictionaries.ru.profileCustomize,'Имя и аватар');
  assert.equal(dictionaries.en.profileDialogTitle,'DeepSeek Harness profile appearance');assert.equal(dictionaries.ru.profileDialogTitle,'Оформление профиля DeepSeek Harness');
});

test('all languages distinguish the icon categories and every icon by name and style',()=>{
  assert.equal(ICON_IDS.length,3024);
  const categories=new Set(ICON_IDS.flatMap(id=>iconById(id).categories));
  assert.equal(categories.size,18);
  const categoryKeys=[...categories].map(id=>'iconCategory.'+id).sort();
  for(const language of languages) {
    const dict=dictionaries[language], t=key=>dict[key];
    assert.ok(!Object.keys(dict).some(key=>key.startsWith('icon.')),language);
    assert.deepEqual(Object.keys(dict).filter(key=>key.startsWith('iconCategory.')).sort(),categoryKeys);
    assert.equal(new Set(categoryKeys.map(t)).size,categories.size,language);
    const choices=new Set([dict.icon,dict.emoji,dict.image]);
    for(const id of ICON_IDS) {
      const {labels,weight}=iconById(id);
      const hint=weight==='fill'?dict.fillHint:dict.outlineHint;
      assert.ok(labels[language]?.trim() && hint,language+': '+id);
      const label=iconLabel(id,t);
      assert.equal(label,`${labels[language]} (${hint})`,language+': '+id);
      assert.ok(!choices.has(label),language+': '+label);
      choices.add(label);
    }
    assert.equal(choices.size,ICON_IDS.length+3,language);
  }
});

test('all READMEs and plugin detail documents use the actual menu and reset labels in the right sections',async()=>{
  for(const {locale,readme,detail} of DETAIL_DOCUMENTS) {
    const dict=dictionaries[basename(locale,'.json')];
    for (const file of [readme,detail]) {
      const text=await readFile(new URL('../'+file,import.meta.url),'utf8');
      assert.ok(text.includes('/ Tinker / '+dict.recoveryTab+'**'),file+': recoveryTab');
      const sections=text.split(/^### /m);
      for (const [section,key] of [[1,'navFeature'],[1,'navNewWorkspaceFolder'],[1,'navNewSessionFolder'],[1,'navEditIcon'],[1,'navDissolve'],
        [3,'appearance'],[4,'unreadRecoveryTitle'],[4,'markUnread'],[4,'removeFlag'],[5,'profileCustomize'],[5,'profileReset']]) {
        assert.ok(sections[section].includes('**'+dict[key]+'**'),file+': '+key);
      }
    }
  }
});

test('translated commands stay distinct from neighboring Harness actions and read-status shortcuts',()=>{
  for(const [language,workspace,account,chat] of [
    ['zh',['重命名','编辑工作区…','在文件夹显示','在 Finder 中显示','归档所有会话','删除工作区'],['设置','意见反馈','退出登录'],['标为已读','标为未读','切换已读/未读']],
    ['ja',['名前を変更','ワークスペースを編集…','フォルダーに表示','Finder に表示','すべてのセッションをアーカイブ','ワークスペースを削除'],['設定','フィードバック','ログアウト'],['既読にする','未読にする','既読・未読を切り替え']],
    ['es',['Cambiar nombre','Editar espacio de trabajo…','Mostrar en la carpeta','Mostrar en Finder','Archivar todas las sesiones','Eliminar espacio de trabajo'],['Configuración','Comentarios','Cerrar sesión'],['Marcar como leído','Marcar como no leído','Alternar leído/no leído']],
    ['fr',['Renommer','Modifier l’espace de travail…','Afficher dans le dossier','Afficher dans le Finder','Archiver toutes les sessions',"Supprimer l'espace de travail"],['Paramètres','Commentaires','Se déconnecter'],['Marquer comme lu','Marquer comme non lu','Basculer lu/non lu']],
    ['de',['Umbenennen','Arbeitsbereich bearbeiten…','Im Ordner anzeigen','Im Finder anzeigen','Alle Sitzungen archivieren','Arbeitsbereich löschen'],['Einstellungen','Rückmeldung','Abmelden'],['Als gelesen markieren','Als ungelesen markieren','Gelesen/ungelesen umschalten']],
    ['ru',['Переименовать','Изменить рабочее пространство…','Показать в папке','Показать в Finder','Архивировать все сеансы','Архивировать все сессии','Удалить рабочую область','Удалить рабочее пространство'],['Настройки','Обратная связь','Выйти'],['Отметить как прочитанное','Отметить как непрочитанное','Переключить прочитано/не прочитано','Отметить как прочитанное/непрочитанное']],
    ['pt',['Renomear','Editar espaço de trabalho…','Mostrar na pasta','Mostrar no Finder','Arquivar todas as sessões','Excluir espaço de trabalho'],['Configurações','Comentários','Sair'],['Marcar como lido','Marcar como não lido','Alternar lido/não lido']],
  ]) {
    const {appearance,profileCustomize,markUnread}=dictionaries[language];
    assert.equal(new Set([appearance,profileCustomize,markUnread]).size,3);
    for(const [label,neighbors] of [[appearance,workspace],[profileCustomize,account],[markUnread,chat]]) assert.ok(!neighbors.includes(label),label);
  }
});
test('production optional icon registration waits on the old SDK, renders current 16px owner props, and cleans up',async()=>{
  assert.ok(registration,'the production call must use the public optional icon inject path');
  const root=new Context(),key='settings.section.icon';
  try{
    await root.plugin(ctx=>{new SlotRegistry(ctx);});
    const frame=await root.plugin({inject:['slots'],apply(ctx){ctx.slots.register({name:'root',children:{'settings.section':{kind:'list',scope:'root'},'fixture.icon-owner':{kind:'single',scope:'root'}}},()=>null);}});
    const section=await root.plugin({inject:['slots'],apply(ctx){ctx.slots.inject('settings.section',()=>ctx.slots.register({name:'settings.section',id:'workspace-plus',order:80,label:'Tinker'},()=>null));}});
    let owner=await root.plugin({inject:['slots'],apply:install});
    assert.equal(root.slots.spec(key),undefined);assert.equal(root.slots.entries('settings.section').length,1);
    const declare=()=>root.plugin({inject:['slots'],apply(ctx){ctx.slots.register({name:'fixture.icon-owner',children:{[key]:{kind:'list',scope:'root',inline:true}}},()=>null);}});
    let shell=await declare();await settle();let entries=root.slots.entries(key);assert.equal(entries.length,1);assert.equal(entries[0].options.id,'workspace-plus');
    const icon=entries[0].component({size:16,active:true});assert.equal(icon.type,'svg');assert.equal(icon.props.width,16);assert.equal(icon.props.height,16);assert.equal(icon.props.stroke,'currentColor');assert.equal(icon.props['aria-hidden'],'true');
    await shell.dispose();await settle();assert.equal(root.slots.spec(key),undefined);assert.equal(root.slots.entries('settings.section').length,1);
    shell=await declare();await settle();assert.equal(root.slots.entries(key).length,1);
    await owner.dispose();await settle();assert.equal(root.slots.entries(key).length,0);
    owner=await root.plugin({inject:['slots'],apply:install});await settle();assert.equal(root.slots.entries(key).length,1);await owner.dispose();await shell.dispose();
    const waiting=await root.plugin({inject:['slots'],apply:install});await waiting.dispose();shell=await declare();await settle();assert.equal(root.slots.entries(key).length,0);
    await shell.dispose();await section.dispose();await frame.dispose();
  }finally{await root.fiber.dispose();}
});
