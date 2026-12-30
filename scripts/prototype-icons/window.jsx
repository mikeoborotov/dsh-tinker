// T-239. ?variant=1 dropdown, 2 sidebar, 3 previews, 4 continuous, 5 larger, 6 side jump, 7 clickable headings, 8 list toolbar, 9 spectrum.
import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installThemeStyles } from 'native:theme/client/styles.ts';
import { installIconSprite } from 'native:theme/client/icon-sprite.ts';
import { SidebarRoot } from 'native:side/client/SidebarRoot.tsx';
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import { CSS } from '../../src/styles.js';
import { AppearanceDialog, Preview } from '../../src/appearance-dialog.jsx';
import { Glyph } from '../../src/prototype-icon-catalog.jsx';
import { dictionaries } from '../../src/locales.js';
import { ICON_IDS, PALETTE } from '../../src/icons.js';
import { createPreferences, createStore } from '../../src/store.js';
import { useStore } from '../../src/use-store.js';

const theme = {effect:activate => activate(), on:() => {}};
installThemeStyles(theme);
installIconSprite(theme);
const css = document.createElement('style');
css.textContent = CSS;
document.head.append(css);

// Only the extra controls and sample data need copy outside Tinker's dictionaries.
const labels = {
  en: {
    'toggle.collapse':'Collapse sidebar', 'toggle.open':'Expand sidebar', 'navigation.label':'Navigation',
    spaces:'Workspaces', controls:'View options', variant:'Layout', light:'Light theme', dark:'Dark theme',
    style:'Icon style', regular:'Outline', fill:'Filled', all:'All', outlineHint:'outline', fillHint:'filled',
    iconCategory:'Icon category', iconCategories:'Icon categories', jump:'Jump to', goTo:'Jump to category', icons:'Icons',
    filterIcons:'Filter icons', reveal:'Jump to selected icon', resetFilters:'Reset filters', results:'Search results',
    filterEmoji:'Filter emoji', revealEmoji:'Jump to selected emoji',
    imageFormats:'Supported formats: PNG, JPEG, WebP, GIF and AVIF (up to 5 MB).',
    imageLocalCopy:'A still copy up to 128 px is saved on this device.', chooseImageFile:'Or choose a file',
  },
  ru: {
    'toggle.collapse':'Свернуть боковую панель', 'toggle.open':'Развернуть боковую панель', 'navigation.label':'Навигация',
    spaces:'Рабочие пространства', controls:'Настройки вида', variant:'Вариант', light:'Светлая тема', dark:'Тёмная тема',
    style:'Начертание', regular:'Контурные', fill:'Залитые', all:'Все', outlineHint:'контур', fillHint:'заливка',
    iconCategory:'Категория значков', iconCategories:'Категории значков', jump:'К разделу', goTo:'Перейти к категории', icons:'Значки',
    filterIcons:'Отфильтруйте значки', reveal:'Показать выбранный', resetFilters:'Сбросить фильтры', results:'Результаты поиска',
    filterEmoji:'Отфильтруйте эмодзи', revealEmoji:'Показать выбранный',
    imageFormats:'Поддерживаются PNG, JPEG, WebP, GIF и AVIF до 5 МБ.',
    imageLocalCopy:'На устройстве сохранится копия без анимации (до 128 пикселей).', chooseImageFile:'Или выберите файл',
  },
};
const languages = {en:'English', ru:'Русский'};
const memory = new Map();
const prefs = createPreferences({getItem:key => memory.get(key) ?? null, setItem:(key, value) => memory.set(key, value)}, ICON_IDS);
const samples = [
  ['app', 'Development', 'Разработка', 'rocket', 0], ['infra', 'Infrastructure', 'Инфраструктура', 'server', 1],
  ['design', 'Design system', 'Дизайн-система', 'palette', 2], ['research', 'Research', 'Исследования', 'flask-conical', 7],
  ['docs', 'Documentation', 'Документация', 'book-open', 5], ['office', 'Planning', 'Планирование', 'calendar', 3],
  ['ideas', 'Ideas', 'Идеи'], ['personal', 'Personal', 'Личное', 'home', 6],
].map(([workspaceId, en, ru, icon, color]) => {
  if (icon) prefs.save(workspaceId, {kind:'icon', icon, color:PALETTE[color]});
  return {workspaceId, en, ru};
});
const lists = {};
for (const lang of Object.keys(languages)) {
  const items = samples.map(item => ({workspaceId:item.workspaceId, title:item[lang]}));
  lists[lang] = {list:createStore({phase:'ready',items})};
}
const ui = createStore({target:{id:samples[0].workspaceId}});
const empty = fn => fn([]);

function Workspaces({current, items, open, t}) {
  const [collapsed, setCollapsed] = useState(false);
  return <SidebarRoot width={276} collapsed={collapsed} drawer={false} animating={false} toggleSidebar={() => setCollapsed(!collapsed)}
    usePanels={empty} useEntryPins={empty} usePanelInfo={fn => fn({activePanelId:null})} useEntryActions={fn => fn(false)}
    useShortcuts={empty} useRemoteAccess={() => false} t={t} renderFactorySlot={() => null}
    renderSlot={(name, props, options) => {
      if (name === 'sidebar.brand.name') return 'DeepSeek Harness';
      if (name !== 'sidebar.workspaces') return options?.fallback ?? options?.children ?? null;
      return <nav className={'space-list' + (props.wide ? '' : ' rail')} aria-label={t('spaces')}>
        {props.wide && <span className="wsp-help">{t('spaces')}</span>}
        {items.map(item => <Button key={item.workspaceId} aria-current={current === item ? 'true' : undefined}
          aria-label={t('appearance') + ': ' + item.title} title={item.title} onClick={e => open(item, e.currentTarget)}>
          <Preview appearance={prefs.appearance(item.workspaceId)} />{props.wide && item.title}
        </Button>)}
      </nav>;
    }} />;
}

// 10-12 are just heading comparisons over layout 9, with the same scroll position and draft.
const numbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
function initialVariant() {
  const selected = new URLSearchParams(location.hash.slice(1)).get('variant') || new URLSearchParams(location.search).get('variant');
  return numbers.includes(selected) ? selected : '9';
}
function PrototypeSwitcher({variant, onChange, dark, toggleTheme, lang, setLang, t}) {
  const themeLabel = t(dark ? 'light' : 'dark');
  return <div className="view-switch" role="group" aria-label={t('controls')}>
    {numbers.map(number => <Button key={number} size="sm" aria-label={t('variant') + ' ' + number} aria-pressed={variant === number}
      onClick={event => onChange(number, event.currentTarget)}>{number}</Button>)}
    <span aria-hidden="true" />
    {Object.entries(languages).map(([id, name]) => <Button key={id} size="sm" className="view-language" lang={id}
      title={name} aria-label={name} aria-pressed={id === lang} onClick={() => setLang(id)}>{id.toUpperCase()}</Button>)}
    <span aria-hidden="true" />
    <Button size="sm" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}><Glyph name={dark ? 'sun' : 'moon'} /></Button>
  </div>;
}

function Window() {
  const {target} = useStore(ui);
  useStore(prefs);
  const [lang, setLang] = useState('en');
  const t = key => labels[lang][key] ?? dictionaries[lang][key] ?? key;
  const workspaces = lists[lang];
  const {items} = workspaces.list.getSnapshot();
  const [currentId, setCurrentId] = useState(items[0].workspaceId);
  const current = items.find(item => item.workspaceId === currentId);
  const [variant, setVariant] = useState(initialVariant);
  const headingPreview = Number(variant) > 9;
  const [dark, setDark] = useState(true);
  useLayoutEffect(() => {
    if (headingPreview) document.body.dataset.headingPreview = variant;
    else delete document.body.dataset.headingPreview;
  }, [variant]);
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.title = dictionaries[lang].changeAppearance;
  }, [lang]);
  useLayoutEffect(() => {
    document.body.toggleAttribute('data-ds-dark-theme', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);
  function open(item, anchor, icons = false) {
    setCurrentId(item.workspaceId);
    ui.set({target:{id:item.workspaceId,anchor,icons}});
  }
  function controls(focusIcons) {
    return <PrototypeSwitcher {...{lang,setLang,t,variant,dark}} toggleTheme={() => setDark(!dark)} onChange={(number, anchor) => {
      setVariant(number);
      const url = new URL(location.href);
      url.searchParams.set('variant', number); url.hash = '';
      try { history.replaceState(null, '', url.href); }
      catch { location.replace('#variant=' + number); }
      // Compare sizes on the same tab, including the image and emoji drafts.
      if (!target) open(current, anchor, true);
      else if (Number(variant) < 4 || Number(number) < 4) focusIcons();
    }} />;
  }
  return <>
    <div className="workspace-shell" inert={!!target}>
      <Workspaces {...{current,items,open,t}} />
      <main>
        <div className="workspace-title"><Preview appearance={prefs.appearance(current.workspaceId)} />{current.title}</div>
        <Button variant="outline" onClick={e => open(current, e.currentTarget)}><Glyph name="pencil-simple" />{t('appearance')}</Button>
      </main>
    </div>
    {target ? <AppearanceDialog {...{target,ui,prefs,workspaces,t,controls,lang}} variant={headingPreview ? '9' : variant} /> : controls()}
  </>;
}
createRoot(document.getElementById('root')).render(<Window />);
