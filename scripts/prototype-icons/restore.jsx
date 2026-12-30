// Isolated comparison, with the original 0.5.1 review component. No file or storage access.
import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installThemeStyles } from 'native:theme/client/styles.ts';
import { installIconSprite } from 'native:theme/client/icon-sprite.ts';
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import { CSS } from '../../src/styles.js';
import { BACKUP_CSS } from '../../src/backup-styles.js';
import { BackupReview, BackupResult } from '../../src/backup-review.jsx';
import { backupChanges } from '../../src/backup-changes.js';
import { dictionaries } from '../../src/locales.js';

const theme = {effect:activate => activate(), on:() => {}};
installThemeStyles(theme);
installIconSprite(theme);
const style = document.createElement('style');
style.textContent = CSS + BACKUP_CSS + `
.wsp-panel { margin:10dvh auto; padding:24px }
[role=presentation]:has(>.wsp-backup-review) { padding-bottom:70px }
`;
document.head.append(style);

const icon = (icon, color) => ({kind:'icon', icon, color});
const before = {
  settings:{features:{branding:true}, appearances:{
    studio:icon('ph:regular:video-camera','#4176e6'), lab:icon('flask-conical','#78c008'),
    dev:icon('ph:fill:planet','#c898f0'), notes:{kind:'emoji', emoji:'📚'},
  }},
  profile:{enabled:true, name:'Alex', image:null}, flags:{unread:{}},
};
const data = {
  exportedAt:'2026-12-29T15:30:00Z', tinkerVersion:'0.5.1',
  settings:{features:{branding:false}, appearances:{
    studio:icon('video','#4176e6'), lab:icon('flask-conical','#16a5a3'),
    dev:icon('rocket','#e97924'), artwork:icon('palette','#d946a3'),
  }},
  profile:{enabled:true, name:'Alex Morgan', image:null}, flags:{unread:{roadmap:true}},
};
const names = {
  en:['Studio','Research','Development','Design','Notes','Release plan'],
  ru:['Студия','Исследования','Разработка','Дизайн','Заметки','План выпуска'],
};
const labels = {
  video:['Video camera','Видеокамера'], 'ph:regular:video-camera':['Video camera','Видеокамера'],
  'flask-conical':['Flask','Колба'], 'ph:fill:planet':['Ringed planet','Планета с кольцами'],
  rocket:['Rocket launch','Запуск ракеты'], palette:["Artist's palette",'Палитра'],
};
function Comparison() {
  const [lang, setLang] = useState('en');
  const [screen, setScreen] = useState('review');
  const ru = lang === 'ru';
  function t(key) {
    if (!key.startsWith('icon.')) return dictionaries[lang][key] ?? key;
    const id = key.slice(5), outline = id.startsWith('ph:regular:');
    return labels[id][Number(ru)] + ' (' + (ru ? outline ? 'контур' : 'заливка' : outline ? 'outline' : 'filled') + ')';
  }
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.style.colorScheme = 'dark';
    document.title = t('backupReview');
  }, [lang]);
  const items = ['studio','lab','dev','artwork','notes'].map((workspaceId,i)=>({workspaceId,title:names[lang][i]}));
  const changes = backupChanges(before, data, items, {roadmap:{title:names[lang][5]}});
  const review = {data, name:'tinker-backup-2026-12-29_18-30-00.json', changes};
  const close = () => setScreen('start');
  return <>
    <main className="wsp-panel"><header className="wsp-settings-heading"><h2>Tinker</h2></header>
      <Button variant="outline" onClick={()=>setScreen('review')}>{t('backupOpen')}</Button>
    </main>
    {screen === 'review' && <BackupReview {...{review, t, close}} defaultName={()=>''} restore={()=>setScreen('done')} />}
    {screen === 'done' && <BackupResult result={{title:'backupDoneTitle',body:'backupDone'}} {...{t,close}} />}
    <div className="view-switch" role="group" aria-label={ru ? 'Язык' : 'Language'}>
      {['en','ru'].map(code=><Button className="view-language" key={code} size="sm" lang={code} aria-pressed={lang===code} onClick={()=>setLang(code)}>{code.toUpperCase()}</Button>)}
    </div>
  </>;
}
createRoot(document.getElementById('root')).render(<Comparison />);
