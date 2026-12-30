// T-239: one draft, search and icon style shared across the layouts.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Menu, SegmentedTabs, IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { ICONS } from './icons.js';
import { EMOJI, EMOJI_GROUPS, normalizeSearch } from './emoji-catalog.js';

const categories = [
  ['all', 'All categories', 'Все категории', 'squares-four'],
  ['DEVELOPMENT', 'Tech & code', 'Технологии и код', 'code'],
  ['OFFICE', 'Office', 'Офис', 'briefcase'],
  ['DESIGN', 'Design', 'Дизайн', 'palette'],
  ['COMMUNICATION', 'Communication', 'Общение', 'chat-circle'],
  ['MEDIA', 'Media', 'Медиа', 'headphones'],
  ['EDITOR', 'Editor', 'Редактор', 'text-t'],
  ['SYSTEM', 'System', 'Система', 'gear'],
  ['ARROWS', 'Arrows', 'Стрелки', 'arrows-out'],
  ['OBJECTS', 'Objects', 'Предметы', 'toolbox'],
  ['PEOPLE', 'People', 'Люди', 'users'],
  ['NATURE', 'Nature', 'Природа', 'leaf'],
  ['WEATHER', 'Weather', 'Погода', 'cloud-sun'],
  ['MAP', 'Maps & travel', 'Карты и поездки', 'compass'],
  ['GAMES', 'Games', 'Игры', 'game-controller'],
  ['HEALTH', 'Health', 'Здоровье', 'heart'],
  ['COMMERCE', 'Shopping', 'Покупки', 'shopping-cart'],
  ['FINANCE', 'Finance', 'Финансы', 'wallet'],
  ['BRAND', 'Brands', 'Бренды', 'apple-logo'],
].map(([id, en, ru, glyph]) => ({id, en, ru, glyph}));
const sections8 = [
  'DEVELOPMENT', 'OFFICE', 'DESIGN', 'COMMUNICATION', 'MEDIA', 'BRAND',
  'OBJECTS', 'PEOPLE', 'FINANCE', 'GAMES', 'HEALTH', 'NATURE',
  'MAP', 'WEATHER', 'SYSTEM', 'EDITOR', 'COMMERCE', 'ARROWS',
].map(id => categories.find(group => group.id === id));
const weights = t => ['fill', 'regular', 'all'].map(value => ({value, label:t(value), id:'weight-' + value, panelId:'icon-results'}));
const byId = new Map(ICONS.map(item => [item.id, item]));
const artwork = new Map(ICONS.map(item => [item.name + ':' + item.weight, item]));
const index = ICONS.filter(icon => icon.weight === 'fill').map(icon => ({
  fill:icon, regular:artwork.get(icon.name + ':regular'),
  names:[normalizeSearch(icon.ru), icon.name, icon.en],
  text:normalizeSearch([icon.ru, icon.name, icon.en, icon.keywords].join(' ')),
}));
// Phosphor 2.1.1 uses ascending ASCII names, independent of display language and legacy IDs.
const index8 = [...index].sort((a, b) => a.fill.name < b.fill.name ? -1 : a.fill.name > b.fill.name ? 1 : 0);
const displayCount = (n, t) => String(n).replace(/(\d)(?=\d{3}$)/, t('language') === 'en' ? '$1,' : '$1 ');
const page = 120;

export function Glyph({name, weight = 'regular'}) {
  return <span aria-hidden="true" className="ph-glyph" dangerouslySetInnerHTML={{__html:artwork.get(name + ':' + weight).svg}} />;
}

export function useCatalog(currentId, variant) {
  const selected = byId.get(currentId);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  // Default and migrated IDs use Fill. Reopen an explicitly saved outline in its own tab.
  const [weight, setWeight] = useState(selected.weight);
  const [pinned, setPinned] = useState(selected.name);
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 760px), (max-height: 580px)').matches);
  useEffect(() => {
    const query = matchMedia('(max-width: 760px), (max-height: 580px)');
    const resize = () => setCompact(query.matches);
    query.addEventListener('change', resize);
    return () => query.removeEventListener('change', resize);
  }, []);
  const term = normalizeSearch(query).replace(/^ph:(fill|regular):/, '');
  const fixedOrder = variant === '8';
  const results = useMemo(() => {
    const words = term.split(' ').filter(Boolean);
    const rows = (fixedOrder ? index8 : index).filter(row => words.every(word => row.text.includes(word)));
    const rank = row => !term ? Number(row.fill.name !== pinned) : row.names.includes(term) ? 0
      : row.names.some(name => name.startsWith(term)) ? 1 : row.names.some(name => name.includes(term)) ? 2 : 3;
    if (!fixedOrder) rows.sort((a,b) => rank(a) - rank(b));
    const grouped = new Map(categories.map(item => [item.id, []]));
    for (const row of rows) {
      const pair = weight === 'all' ? [row.fill, row.regular] : [row[weight]];
      grouped.get('all').push(...pair);
      for (const group of row.fill.categories) grouped.get(group).push(...pair);
    }
    return grouped;
  }, [term, weight, pinned, fixedOrder]);
  const showSelected = () => { setPinned(selected.name); setQuery(''); setCategory('all'); setWeight(selected.weight); };
  return {variant, query, setQuery, term, category, setCategory, weight, setWeight, pinned, selected, showSelected, results,
    compact, sideWeights:variant === '3' && !compact};
}

function WeightTabs({weight, setWeight, t}) {
  return <SegmentedTabs className="ph-tabs" label={t('style')} size="sm" items={weights(t)} value={weight} onChange={setWeight} />;
}

export function SideWeights({weight, setWeight, t}) {
  return <div className="wsp-kind-section ph-styles">
    <span className="wsp-field-label">{t('style')}</span>
    <div role="group" aria-label={t('style')} className="wsp-kind-tabs">
      {weights(t).map(tab => <Button key={tab.value} size="sm" className="wsp-kind-choice" aria-pressed={tab.value === weight}
        onClick={() => setWeight(tab.value)}><Glyph name={tab.value === 'all' ? 'squares-four' : 'star'} weight={tab.value === 'fill' ? 'fill' : 'regular'} />{tab.label}</Button>)}
    </div>
  </div>;
}

function Search({query, setQuery, t}) {
  return <input id="wsp-icon-search" className="wsp-appearance-input" type="search" data-modal-autofocus
    aria-label={t('searchIcons')} autoComplete="off" placeholder={t('searchIcons')} value={query} onChange={event => setQuery(event.target.value)} />;
}

function CategoriesMenu({category, setCategory, t, jump = false, sections, showName = false}) {
  const [open, setOpen] = useState(false);
  const menuItems = (sections ?? categories).map(item => ({id:item.id, label:item[t('language')], icon:<Glyph name={item.glyph} />}));
  const current = menuItems.find(item => item.id === category) ?? menuItems[0];
  const labelId = showName ? 'ph-jump-' + current.id : 'ph-category-value';
  return <Menu open={open} portal selection={sections ? 'fill' : 'check'} side="bottom" align={jump && !showName ? 'end' : 'start'} autoFocus
    className="wsp-category-anchor ph-anchor" listClassName="ph-category-menu" items={menuItems} selectedId={category}
    onSelect={id => { setCategory(id); setOpen(false); }} onClose={() => setOpen(false)}
    anchor={<Button className={jump ? 'ph-jump' : 'wsp-category-trigger'} variant={jump ? 'ghost' : 'outline'}
      size={jump ? 'sm' : 'md'} aria-label={t(sections ? 'goTo' : 'iconCategory')} title={sections ? t('goTo') : undefined}
      aria-describedby={sections && !showName ? undefined : labelId} aria-haspopup="menu" aria-expanded={open}
      onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }} onClick={() => setOpen(!open)}>
      {showName ? current.icon : sections && <Glyph name="list-bullets" />}
      <span className="wsp-category-value" id={labelId}>{showName ? current.label : sections ? t('goTo') : jump ? t('jump') : current.label}</span>
      <IconChevronDownOutlineRegular size={jump ? 14 : 16} />
    </Button>} />;
}

function Label({t, category, results, hidden, showSelected, listTitle = false, emoji = false}) {
  return <div className="ph-label">
    {listTitle ? <span className="wsp-field-label" id="ph-list-title">{t(emoji ? 'selectEmoji' : 'selectIcon')}</span>
      : <label className="wsp-field-label" htmlFor="wsp-icon-search">{t('selectIcon')}</label>}
    <span className="wsp-help" role="status">({displayCount(results.get(category).length, t)})</span>
    {hidden && <Button size="sm" className="ph-link" onClick={showSelected}>{t(emoji ? 'revealEmoji' : 'reveal')}</Button>}
  </div>;
}

function englishLabel(icon) {
  const brand = icon.ru.match(/^Логотип ([\x20-\x7e]+)$/)?.[1];
  if (brand) return brand + ' logo';
  if (icon.name === 'gitlab-logo-simple') return 'Simple GitLab logo';
  if (icon.name.endsWith('-logo')) return icon.en.slice(0, -5).replace(/\b\w/g, c => c.toUpperCase()) + ' logo';
  return icon.en.replace(/\b(cpu|usb|gps|gif|dna|rss|pdf|css|csv|doc|html|ini|jpg|js|jsx|md|png|ppt|py|rs|sql|svg|ts|tsx|txt|xls|zip|qr|btc|eur|gbp|jpy|inr|kzt|rub|id|sim|vr|[a-z])\b/g, part => part.toUpperCase())
    .replace(/^./, c => c.toUpperCase());
}

function Choices({items, appearance, restoring, onSelect, setChoice, vertical, t}) {
  function button(icon) {
    const active = !restoring && icon.id === appearance.icon;
    const name = t('language') === 'en' ? englishLabel(icon) : icon.ru;
    const label = name + ' (' + t(icon.weight === 'fill' ? 'fillHint' : 'outlineHint') + ')';
    return <Button key={icon.id} className="wsp-choice" title={label} aria-label={label} data-id={icon.id}
      ref={active ? setChoice : null} aria-pressed={active} onClick={() => onSelect(icon.id)}>
      <span className="wsp-icon" style={{color:appearance.color}} dangerouslySetInnerHTML={{__html:icon.svg}} />
    </Button>;
  }
  if (!vertical) return items.map(button);
  return items.map((icon, i) => i % 2 === 0 && <div className="ph-pair" key={icon.name}>{button(icon)}{button(items[i+1])}</div>);
}
function Results(props) {
  const {weight, category, setCategory, setQuery, results, t, variant, panel} = props;
  const grid = useRef(null);
  const [limit, setLimit] = useState(page);
  const rows = results.get(category);
  const vertical = variant === '2' && weight === 'all';
  const manual = variant === '3' && rows.length > page;
  useLayoutEffect(() => { setLimit(page); if (grid.current) grid.current.scrollTop = 0; }, [rows]);
  function extend({currentTarget:el}) {
    if (limit < rows.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 100) setLimit(limit + page);
  }
  return rows.length ? <>
    <div ref={grid} className={'wsp-choice-grid ph-grid' + (vertical ? ' ph-pairs' : '')} onScroll={manual ? undefined : extend} {...panel}>
      <Choices {...props} items={rows.slice(0, limit)} vertical={vertical} />
    </div>
    {manual && <div className="wsp-results-row">
      <span className="wsp-help">{displayCount(Math.min(limit,rows.length), t)} / {displayCount(rows.length, t)}</span>
      {limit < rows.length && <Button size="sm" onClick={() => {
        const next = grid.current.scrollHeight;
        setLimit(limit + page);
        requestAnimationFrame(() => { if (grid.current) grid.current.scrollTop = next; });
      }}>{t('showMore')}</Button>}
    </div>}
  </> : <div className="ph-empty" {...panel}>
    <span role="status">{t('noResults')}</span>
    <Button size="sm" variant="outline" onClick={() => {setQuery(''); setCategory('all');}}>{t('resetFilters')}</Button>
  </div>;
}

function Variant1(props) {
  return <>
    <Label {...props} />
    <div className="wsp-search-category ph-dropdown"><Search {...props} /><CategoriesMenu {...props} /></div>
    <WeightTabs {...props} />
    <Results {...props} />
  </>;
}

function Variant2(props) {
  const {category, setCategory, results, compact, t} = props;
  const lang = t('language');
  const list = useRef(null);
  useLayoutEffect(() => { list.current.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'}); }, [category, compact]);
  return <>
    <Label {...props} />
    <div className="ph-tools"><Search {...props} /><WeightTabs {...props} /></div>
    <div className="ph-split">
      <div className="ph-groups" ref={list} role="group" aria-label={t('iconCategories')} onWheel={e => {
        if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth && !e.deltaX) e.currentTarget.scrollLeft += e.deltaY;
      }}>
        {categories.map(group => <Button size="sm" key={group.id} aria-pressed={group.id === category}
          title={group[lang]} aria-label={group[lang]} onClick={() => setCategory(group.id)}>
          <Glyph name={group.glyph} /><span>{group[lang]}</span><span className="wsp-help">{displayCount(results.get(group.id).length, t)}</span>
        </Button>)}
      </div>
      <Results {...props} />
    </div>
  </>;
}

function Variant3(props) {
  const {results, category, setCategory, term, sideWeights, panel, compact, pinned, hidden, t} = props;
  const lang = t('language');
  const group = categories.find(item => item.id === category);
  const overview = category === 'all' && !term;
  const scroll = useRef(null), previous = useRef(0);
  useLayoutEffect(() => { if (overview) scroll.current.scrollTop = previous.current; }, [overview]);
  const groups = useMemo(() => {
    const first = artwork.get(pinned + ':fill').categories[0];
    const order = categories.slice(1);
    order.sort((a,b) => Number(b.id === first) - Number(a.id === first));
    const seen = new Set();
    return order.map(item => {
      const all = results.get(item.id);
      const items = all.filter(icon => !seen.has(icon.name)).slice(0,compact ? 6 : 8);
      items.forEach(icon => seen.add(icon.name));
      return {...item,items,count:all.length};
    });
  }, [results, compact, pinned]);
  function open(id) { previous.current = scroll.current?.scrollTop || 0; setCategory(id); }
  return <>
    <div className="ph-section-title">
      {category !== 'all' ? <Button size="sm" className="ph-back" onClick={() => setCategory('all')}><Glyph name="caret-left" />{categories[0][lang]}</Button>
        : <label className="wsp-field-label" htmlFor="wsp-icon-search">{t('selectIcon')}</label>}
      {hidden && <Button size="sm" className="ph-link" onClick={() => {
        previous.current = 0;
        if (scroll.current) scroll.current.scrollTop = 0;
        props.showSelected();
      }}>{t('reveal')}</Button>}
      <CategoriesMenu {...props} jump setCategory={open} />
    </div>
    <Search {...props} />
    {!sideWeights && <WeightTabs {...props} />}
    {overview ? <div className="ph-sections" {...panel} ref={scroll}>
      {groups.map(item => <section key={item.id} aria-label={item[lang]}>
        <Button size="sm" className="ph-heading" onClick={() => open(item.id)}>
          <span>{item[lang]}</span><span className="wsp-help">{t('all')} {item.count}<Glyph name="caret-right" /></span>
        </Button>
        <div className="wsp-choice-grid ph-sample"><Choices {...props} items={item.items} /></div>
      </section>)}
    </div> : <>
      <div className="ph-group-title">{category === 'all' ? t('results') : group[lang]} <span className="wsp-help">({displayCount(results.get(category).length, t)})</span></div>
      <Results {...props} />
    </>}
  </>;
}

function StyleMenu({weight, setWeight, t}) {
  const [open, setOpen] = useState(false);
  const items = weights(t).map(({value, label}) => ({id:value, label,
    icon:<Glyph name={value === 'all' ? 'squares-four' : 'star'} weight={value === 'fill' ? 'fill' : 'regular'} />}));
  const current = items.find(item => item.id === weight);
  return <Menu open={open} portal selection="check" side="bottom" align="end" autoFocus
    className="wsp-category-anchor ph-style-anchor" listClassName="ph-style-menu" items={items} selectedId={weight}
    onSelect={id => { setOpen(false); setWeight(id); }} onClose={() => setOpen(false)}
    anchor={<Button className="wsp-category-trigger" variant="outline" aria-label={t('style')} aria-describedby="ph-style-value"
      aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
      onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }}>
      {current.icon}<span className="wsp-category-value" id="ph-style-value">{current.label}</span><IconChevronDownOutlineRegular size={16} />
    </Button>} />;
}

const emojiGlyphs = {'smileys-emotion':'smiley', 'people-body':'hand-waving', 'animals-nature':'leaf',
  'food-drink':'fork-knife', 'travel-places':'airplane', activities:'soccer-ball', objects:'lightbulb', symbols:'heart', flags:'flag'};
const emojiSections = EMOJI_GROUPS.map(group => ({...group, glyph:emojiGlyphs[group.id]}));
const emojiKey = value => value.replace(/\uFE0F/gu, '');
const emojiByKey = new Map(EMOJI.map(entry => [emojiKey(entry.emoji), entry]));

export function EmojiCatalog({matches, ...props}) {
  const results = useMemo(() => {
    const groups = new Map(emojiSections.map(group => [group.id, []]));
    groups.set('all', matches);
    for (const item of matches) groups.get(item.group).push(item);
    return groups;
  }, [matches]);
  const selected = emojiByKey.get(emojiKey(props.appearance.emoji));
  const frame = useRef(null), lastTop = useRef(0);
  function cancelFrame() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  useLayoutEffect(() => cancelFrame, [matches]);
  function drawEmoji(root, scrolling = false) {
    if (!scrolling) {
      cancelFrame();
      lastTop.current = root.scrollTop;
      showEmojiRows(root);
      return;
    }
    // Scroll events and unfinished batches share one frame, never a queue of old rows.
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(function draw() {
      const top = root.scrollTop, delta = top - lastTop.current;
      lastTop.current = top;
      frame.current = showEmojiRows(root, delta) ? requestAnimationFrame(draw) : null;
    });
  }
  return <SectionCatalog {...props} drawEmoji={drawEmoji} variant="9" category="all" selected={selected} results={results} />;
}

// Every button keeps its grid slot. Only shape glyphs near the viewport.
function showEmojiRows(root, delta) {
  const cells = root.getElementsByClassName('wsp-emoji-choice');
  const height = cells[0].offsetHeight;
  const buffer = 3 * height;
  function firstAt(y) {
    let low = 0, high = cells.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (cells[mid].offsetTop < y) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  const top = root.scrollTop, bottom = top + root.clientHeight;
  const start = firstAt(top - buffer - height), end = firstAt(bottom + buffer);
  const fast = delta !== undefined && Math.abs(delta) > 5 * height;
  // Don't spend a fast frame's batch on a row whose centre is still clipped.
  const inset = fast ? height / 2 : 0;
  const first = firstAt(top + root.firstElementChild.firstElementChild.offsetHeight - height + inset);
  const last = firstAt(bottom - inset);
  let budget = delta === undefined ? Infinity : fast ? 12 : 24;
  const next = new Set();
  // During a fast downward swipe the leading edge will stay visible longest.
  if (fast && delta > 0) {
    for (let i = last - 1; i >= first; i--) next.add(cells[i]);
  } else {
    for (let i = first; i < last; i++) next.add(cells[i]);
  }
  for (let i = last; i < end; i++) next.add(cells[i]);
  for (let i = first - 1; i >= start; i--) next.add(cells[i]);
  for (const cell of root.querySelectorAll('[data-emoji-shown]')) {
    if (!next.has(cell)) cell.removeAttribute('data-emoji-shown');
  }
  for (const cell of next) {
    if (cell.hasAttribute('data-emoji-shown')) continue;
    if (!budget) return true;
    cell.setAttribute('data-emoji-shown', '');
    budget--;
  }
  return false;
}

// Use the same scroller, jump menu and selection tracking for both catalogs.
function SectionCatalog({variant, sideJump, compact, results, category, weight, setWeight, query, setQuery, selected, appearance, restoring, onSelect, t, drawEmoji, autoReveal = true}) {
  const emoji = !!drawEmoji;
  const lang = t('language');
  const list = useRef(null), lastChoice = useRef(null), location = useRef({initial:true});
  const position = useRef(null);
  const [current, setCurrent] = useState(null);
  const [visible, setVisible] = useState(true);
  const order8 = variant === '8';
  const sections = useMemo(() => (emoji ? emojiSections : order8 ? sections8 : categories.slice(1)).filter(group => results.get(group.id).length), [results, order8, emoji]);
  const blocks = useMemo(() => sections.map(group => {
    const items = results.get(group.id);
    return <section key={group.id} data-section={group.id} aria-labelledby={'ph-title-' + group.id}>
      <h3 id={'ph-title-' + group.id} className="ph-flow-heading" aria-label={group[lang]}>
        {variant === '7'
          ? <CategoriesMenu t={t} jump showName sections={sections} category={group.id} setCategory={jumpFromHeading} />
          : <><Glyph name={group.glyph} />{group[lang]}</>}
        <span className="wsp-help">{displayCount(items.length, t)}</span>
      </h3>
      <div className="wsp-choice-grid ph-flow-grid">
        {emoji ? items.map(item => <Button key={item.emoji} className="wsp-choice wsp-emoji-choice" title={item[lang]} aria-label={item[lang]}
          aria-pressed={!restoring && item === selected} onClick={() => onSelect(item.emoji)}>{item.emoji}</Button>)
          : <Choices {...{items, appearance, restoring, t}} onSelect={id => { lastChoice.current = group.id; onSelect(id); }} />}
      </div>
    </section>;
  }), [variant, sections, results, appearance, restoring, onSelect, t, lang, emoji, selected]);

  function sectionAtTop() {
    const root = list.current;
    return root && [...root.children].findLast(section => section.offsetTop <= root.scrollTop + 1);
  }
  function trackPosition(event) {
    const root = list.current;
    if (!root) { position.current = null; setVisible(false); return; }
    const section = sectionAtTop();
    if (section) position.current = {id:section.dataset.section, fraction:(root.scrollTop - section.offsetTop) / section.offsetHeight};
    setCurrent(section?.dataset.section);
    const bounds = root.getBoundingClientRect();
    const top = bounds.top + root.firstElementChild.firstElementChild.offsetHeight;
    setVisible([...root.querySelectorAll('[aria-pressed=true]')].some(button => {
      const rect = button.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      return center >= top && center <= bounds.bottom;
    }));
    if (emoji && event?.type === 'scroll') drawEmoji(root, true);
  }
  function jump(id, fraction = 0) {
    const section = list.current?.querySelector(`[data-section="${id}"]`);
    if (section) {
      list.current.scrollTop = section.offsetTop + fraction * section.offsetHeight;
      if (emoji) drawEmoji(list.current);
    }
    return section;
  }
  function jumpFromHeading(id) {
    // Keep keyboard focus at the destination so closing Menu cannot scroll back to the old heading.
    jump(id)?.querySelector('.ph-jump')?.focus({preventScroll:true});
  }
  function changeStyle(next) {
    if (weight === next) return;
    location.current = position.current;
    setWeight(next);
  }
  function scrollToChoice() {
    const root = list.current;
    const match = root?.querySelector(`[data-section="${lastChoice.current}"] [aria-pressed=true]`) ?? root?.querySelector('[aria-pressed=true]');
    if (!match) return false;
    const section = match.closest('section');
    const center = match.offsetTop - (root.clientHeight - match.offsetHeight) / 2;
    root.scrollTop = Math.max(section.offsetTop, center);
    if (emoji) drawEmoji(root);
    return true;
  }
  function reveal() {
    if (scrollToChoice()) return;
    // Keep a matching search or the paired view when only the other filter hides the icon.
    location.current = {reveal:true};
    if (emoji) { setQuery(''); return; }
    if (!results.get('all').some(icon => icon.name === selected.name)) setQuery('');
    if (weight !== 'all') setWeight(selected.weight);
  }
  useLayoutEffect(() => {
    const anchor = location.current;
    location.current = null;
    if (!list.current) return;
    if (anchor?.id) jump(anchor.id, anchor.fraction);
    else if (anchor?.reveal) scrollToChoice();
    else if (anchor?.initial && category !== 'all' && results.get(category).length) jump(category);
    else if (anchor?.initial && autoReveal && !restoring && !query) scrollToChoice();
    else list.current.scrollTop = 0;
  }, [results]);
  useLayoutEffect(() => {
    // Keep the same section when the grid changes its column count between sizes.
    if (position.current) jump(position.current.id, position.current.fraction);
  }, [variant]);
  useLayoutEffect(() => {
    // A selection changes the reveal link, not the pending batch of glyphs.
    trackPosition();
  }, [results, selected, restoring]);
  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    if (emoji) drawEmoji(root);
    const resize = new ResizeObserver(() => {
      trackPosition();
      if (emoji) drawEmoji(root);
    });
    resize.observe(root);
    return () => resize.disconnect();
  }, [results]);

  const listTitle = order8 || emoji;
  const tools = <div className="ph-flow-tools">
    <Label t={t} category="all" results={results} hidden={!!selected && !restoring && !visible} showSelected={reveal} listTitle={listTitle} emoji={emoji} />
    {(variant === '4' || variant === '5' || listTitle) && sections.length > 0 && <CategoriesMenu t={t} jump sections={sections} category={current} setCategory={jump} />}
  </div>;
  return <>
    {variant === '6' && sideJump && sections.length > 0 && createPortal(<>
      <span className="wsp-field-label">{t(compact ? 'jump' : 'goTo')}</span>
      <CategoriesMenu t={t} showName sections={sections} category={current} setCategory={jump} />
    </>, sideJump)}
    {emoji ? <>
      <label className="wsp-field-label" htmlFor="wsp-emoji-search">{t('filterEmoji')}</label>
      <input id="wsp-emoji-search" className="wsp-appearance-input" type="search" data-modal-autofocus autoComplete="off"
        aria-label={t('searchEmoji')} placeholder={t('searchEmoji')} value={query} onChange={event => setQuery(event.target.value)} />
    </> : <>
      {listTitle ? <label className="wsp-field-label" htmlFor="wsp-icon-search">{t('filterIcons')}</label> : tools}
      <div className="wsp-search-category ph-flow-fields">
        <Search {...{query, setQuery, t}} /><StyleMenu weight={weight} setWeight={changeStyle} t={t} />
      </div>
    </>}
    {listTitle && tools}
    {sections.length ? <div ref={list} className="ph-flow" role="region" aria-labelledby={listTitle ? 'ph-list-title' : undefined} aria-label={listTitle ? undefined : t('iconCategories')} onScroll={trackPosition}>
      {blocks}
    </div> : <div className="ph-empty">
      <span role="status">{t('noResults')}</span>
      <Button size="sm" variant="outline" onClick={() => setQuery('')}>{t('resetFilters')}</Button>
    </div>}
  </>;
}

export function IconCatalog(props) {
  const {weight, restoring, sideWeights} = props;
  const [choice, setChoice] = useState(null);
  const [visible, setVisible] = useState(true);
  useLayoutEffect(() => {
    if (!choice) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.6), {threshold:0.6});
    observer.observe(choice);
    return () => observer.disconnect();
  }, [choice]);
  if (Number(props.variant) >= 4) return <SectionCatalog {...props} />;
  const Variant = {1:Variant1, 2:Variant2, 3:Variant3}[props.variant];
  const panel = sideWeights ? {role:'group','aria-label':props.t('icons')} : {role:'tabpanel', id:'icon-results', 'aria-labelledby':'weight-' + weight};
  const hidden = !restoring && (!choice || !visible);
  const reveal = () => choice ? choice.scrollIntoView({block:'center', inline:'nearest'}) : props.showSelected();
  return <Variant {...props} setChoice={setChoice} showSelected={reveal} hidden={hidden} panel={panel} />;
}
