import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, Menu, IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { iconById, iconByName, iconLabel, iconSVG, searchIcons } from './icons.js';
import { EMOJI, EMOJI_GROUPS, searchEmoji } from './emoji-catalog.js';

const iconGroups = [
  ['DEVELOPMENT', 'code'], ['OFFICE', 'briefcase'], ['DESIGN', 'palette'], ['COMMUNICATION', 'chat-circle'],
  ['MEDIA', 'headphones'], ['BRAND', 'apple-logo'], ['OBJECTS', 'toolbox'], ['PEOPLE', 'users'],
  ['FINANCE', 'wallet'], ['GAMES', 'game-controller'], ['HEALTH', 'heart'], ['NATURE', 'leaf'],
  ['MAP', 'compass'], ['WEATHER', 'cloud-sun'], ['SYSTEM', 'gear'], ['EDITOR', 'text-t'],
  ['COMMERCE', 'shopping-cart'], ['ARROWS', 'arrows-out'],
].map(([id, glyph]) => ({ id, glyph }));
const emojiGlyphs = {
  'smileys-emotion': 'smiley', 'people-body': 'hand-waving', 'animals-nature': 'leaf', 'food-drink': 'fork-knife',
  'travel-places': 'airplane', activities: 'soccer-ball', objects: 'lightbulb', symbols: 'heart', flags: 'flag',
};
const emojiKey = value => value.replace(/\uFE0F/gu, '');
const emojiByKey = new Map(EMOJI.map(entry => [emojiKey(entry.emoji), entry]));
const displayCount = (n, lang) => String(n).replace(/(\d)(?=\d{3}$)/, lang === 'en' ? '$1,' : '$1 ');

function Glyph({ name, weight = 'regular' }) {
  const icon = iconByName(name, weight);
  return <span aria-hidden="true" className="wsp-glyph" dangerouslySetInnerHTML={{ __html: iconSVG(icon.id) }} />;
}

// The menu and the list share one order. Count matches before expanding category overlaps.
function useCatalog(emoji, query, weight) {
  return useMemo(() => {
    const matches = emoji ? searchEmoji(query) : searchIcons(query, weight);
    const groups = new Map((emoji ? EMOJI_GROUPS : iconGroups).map(group => [group.id, { ...group, items: [] }]));
    for (const item of matches) {
      if (emoji) groups.get(item.group).items.push(item);
      else for (const id of item.categories) groups.get(id).items.push(item);
    }
    return { matches, sections: [...groups.values()].filter(group => group.items.length) };
  }, [emoji, query, weight]);
}

// Only one native popup can own the keyboard. Each opening has its own focus request,
// even if the same trigger closes and reopens before the next animation frame.
export function useCatalogMenu(kind, language, target, available) {
  const generation = useRef(null);
  const [request, setRequest] = useState(null), [focus, setFocus] = useState(null);
  function show(trigger) {
    if (!available) return;
    generation.current = { trigger, name: trigger.dataset.wspCatalogMenu };
    setRequest(generation.current);
  }
  function close(restoreFocus = false) {
    const current = generation.current;
    if (!current) return;
    generation.current = null;
    setRequest(null); setFocus(null);
    if (restoreFocus && current.trigger.isConnected && document.activeElement?.closest('.wsp-' + current.name + '-menu')) {
      current.trigger.focus({ preventScroll: true });
    }
  }
  useLayoutEffect(() => { close(true); }, [kind, language, target, available]);
  useEffect(() => {
    if (!request || generation.current !== request) return;
    const { trigger } = request;
    let active = true;
    // Older portals mount a hidden measurement list. Arm native autoFocus after
    // placement, unless the user already navigated into or away from the menu.
    const frame = requestAnimationFrame(function enableCategoryAutoFocus() {
      if (active && generation.current === request && trigger.isConnected && document.activeElement === trigger
        && !trigger.closest('[inert], [hidden]')) setFocus(request);
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [request]);
  return { open: request?.name, autoFocus: focus === request, show, close };
}

function CatalogMenu({ menu, name, items, selectedId, onSelect, t }) {
  const style = name === 'style', open = menu.open === name;
  const current = style && items.find(item => item.id === selectedId);
  return <Menu open={open} portal selection={style ? 'check' : 'fill'} side="bottom" align="end" autoFocus={open && menu.autoFocus}
    className="wsp-category-anchor" listClassName={'wsp-' + name + '-menu'} items={items} selectedId={selectedId}
    onSelect={id => { menu.close(); onSelect(id); }} onClose={() => menu.close()}
    anchor={<Button data-wsp-catalog-menu={name} className={style ? 'wsp-category-trigger wsp-style-trigger' : 'wsp-jump wsp-' + name}
      size={style ? 'md' : 'sm'} variant={style ? 'outline' : 'ghost'} aria-label={t(style ? 'style' : 'goTo')}
      aria-describedby={style ? 'wsp-style-value' : undefined} title={style ? undefined : t('goTo')}
      aria-haspopup="menu" aria-expanded={open} onClick={event => open ? menu.close() : menu.show(event.currentTarget)}>
      {style && current.icon}<span className="wsp-category-value" id={style ? 'wsp-style-value' : 'wsp-category-value'}>{style ? current.label : t('goTo')}</span>
      <IconChevronDownOutlineRegular size={style ? 16 : 14} />
    </Button>} />;
}

// Every button keeps its grid slot and accessible name. Shape only nearby glyphs.
function showEmojiRows(root, delta) {
  const cells = root.getElementsByClassName('wsp-emoji-choice');
  if (!cells.length) return false;
  const height = cells[0].offsetHeight, buffer = 3 * height;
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
  // During a fast swipe, prioritize fully visible centers at the leading edge.
  const inset = fast ? height / 2 : 0;
  const first = firstAt(top + root.firstElementChild.firstElementChild.offsetHeight - height + inset);
  const last = firstAt(bottom - inset);
  let budget = delta === undefined ? Infinity : fast ? 12 : 24;
  const next = new Set();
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

function useEmojiRows(list, emoji, matches) {
  const frame = useRef(null), lastTop = useRef(0);
  function cancel() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  useLayoutEffect(() => cancel, [matches]);
  return function drawRows(reason) {
    const root = list.current;
    if (!emoji || !root) return;
    // A wrapped reveal link can disappear on click. An unfinished batch already
    // reads the new viewport on its next frame; don't paint the rest at once.
    if (reason === 'resize' && frame.current !== null) return;
    if (reason !== 'scroll') {
      cancel(); lastTop.current = root.scrollTop; showEmojiRows(root);
      return;
    }
    // Scroll events and unfinished batches share a single pending frame.
    if (frame.current !== null) return;
    const id = requestAnimationFrame(() => {
      if (frame.current !== id || list.current !== root) return;
      frame.current = null;
      const top = root.scrollTop, delta = top - lastTop.current;
      lastTop.current = top;
      if (showEmojiRows(root, delta)) drawRows('scroll');
    });
    frame.current = id;
  };
}

export function AppearanceCatalog({ appearance, restoring, autoReveal, lastIconCategory, onSelect, saveButton, menu, query, setQuery, weight, setWeight, t }) {
  const emoji = appearance.kind === 'emoji';
  const lang = t('language') === 'language' ? 'en' : t('language');
  const selected = emoji ? emojiByKey.get(emojiKey(appearance.emoji)) : iconById(appearance.icon);
  const { matches, sections } = useCatalog(emoji, query, weight);
  const input = useRef(null), list = useRef(null), anchor = useRef({ initial: true });
  const [current, setCurrent] = useState(null), [visible, setVisible] = useState(true);
  const drawRows = useEmojiRows(list, emoji, matches);
  const categories = useMemo(() => sections.map(group => ({
    id: group.id, label: emoji ? group[lang] ?? group.en : t('iconCategory.' + group.id),
    icon: <Glyph name={emoji ? emojiGlyphs[group.id] : group.glyph} />,
  })), [sections, emoji, lang, t]);
  // Scrolling, opening a popup and adjusting the color must not rebuild thousands of rows.
  const blocks = useMemo(() => sections.map(({ id, items }, index) => {
    const category = categories[index];
    return <section key={id} data-category={id} aria-labelledby={'wsp-title-' + id}>
      <h3 id={'wsp-title-' + id} className="wsp-flow-heading" tabIndex={-1} aria-label={category.label}>
        {category.icon}{category.label}<span className="wsp-help">{displayCount(items.length, lang)}</span>
      </h3>
      <div className={'wsp-choice-grid' + (emoji ? ' wsp-emoji-grid' : '')}>
        {items.map(item => {
          const label = emoji ? item[lang] ?? item.en : iconLabel(item.id, t);
          return <Button key={emoji ? item.emoji : item.id} className={emoji ? 'wsp-choice wsp-emoji-choice' : 'wsp-choice'}
            data-id={item.id} title={label} aria-label={label} aria-pressed={!restoring && item === selected}
            onClick={event => {
              if (emoji) onSelect({ kind: 'emoji', emoji: item.emoji });
              else { lastIconCategory.current = id; onSelect({ kind: 'icon', icon: item.id }); }
              if (event.detail === 0) saveButton.current?.focus();
            }}>
            {emoji ? item.emoji : <span className="wsp-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSVG(item.id) }} />}
          </Button>;
        })}
      </div>
    </section>;
  }), [sections, categories, lang, emoji, t, restoring, selected, onSelect, lastIconCategory, saveButton]);

  function sectionAtTop(root) {
    return [...root.children].findLast(section => section.offsetTop <= root.scrollTop + 1);
  }
  function trackPosition() {
    const root = list.current;
    if (!root) { setCurrent(null); setVisible(false); return; }
    setCurrent(sectionAtTop(root)?.dataset.category);
    const bounds = root.getBoundingClientRect();
    const top = bounds.top + root.firstElementChild.firstElementChild.offsetHeight;
    setVisible([...root.querySelectorAll('[aria-pressed=true]')].some(button => {
      const rect = button.getBoundingClientRect(), center = rect.top + rect.height / 2;
      return center >= top && center <= bounds.bottom;
    }));
  }
  function jump(id, fraction = 0) {
    const root = list.current, section = root?.querySelector(`[data-category="${id}"]`);
    if (section) root.scrollTop = section.offsetTop + fraction * section.offsetHeight;
    return section;
  }
  function focusInList(target) {
    // Keep the exact inner scroll position, but expose the list in a short outer editor.
    list.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    target.focus({ preventScroll: true });
  }
  function confirmJump(id) {
    // Move focus before native Menu restores its trigger. Tab now enters this section.
    const heading = jump(id)?.querySelector('h3');
    if (heading) focusInList(heading);
    drawRows();
  }
  function changeStyle(next) {
    if (weight === next) return;
    const root = list.current, section = root && sectionAtTop(root);
    if (section) anchor.current = { id: section.dataset.category, fraction: (root.scrollTop - section.offsetTop) / section.offsetHeight };
    setWeight(next);
  }
  function scrollToChoice(focus) {
    const root = list.current;
    const choice = root?.querySelector(`[data-category="${lastIconCategory.current}"] [aria-pressed=true]`) ?? root?.querySelector('[aria-pressed=true]');
    if (!choice) return false;
    const center = choice.offsetTop - (root.clientHeight - choice.offsetHeight) / 2;
    root.scrollTop = Math.max(choice.closest('section').offsetTop, center);
    if (focus) focusInList(choice);
    return true;
  }
  function reveal() {
    if (scrollToChoice(true)) { drawRows(); return; }
    // Remove only filters that hide this selection, preserving the paired view.
    anchor.current = { reveal: true };
    if (emoji || !matches.some(icon => icon.name === selected.name)) setQuery('');
    if (!emoji && weight !== 'all') setWeight(selected.weight);
  }
  useLayoutEffect(() => {
    const root = list.current, destination = anchor.current;
    anchor.current = null;
    if (!root) return;
    if (destination?.id) jump(destination.id, destination.fraction);
    else if (destination?.reveal || (destination?.initial && autoReveal && !restoring && !query)) scrollToChoice(destination.reveal);
    else root.scrollTop = 0;
    drawRows();
    const resize = new ResizeObserver(() => { trackPosition(); drawRows('resize'); });
    resize.observe(root);
    return () => resize.disconnect();
  }, [matches]);
  // Selecting a button during a swipe must not flush the rest of the pending batch.
  useLayoutEffect(trackPosition, [matches, selected, restoring]);

  const searchId = emoji ? 'wsp-emoji-search' : 'wsp-icon-search';
  const searchLabel = t(emoji ? 'searchEmoji' : 'searchIcons');
  const search = <input ref={input} id={searchId} className="wsp-appearance-input" type="search" data-modal-autofocus autoComplete="off"
    aria-label={searchLabel} placeholder={searchLabel} value={query} onChange={event => { menu.close(); setQuery(event.target.value); }} />;
  return <>
    <label className="wsp-field-label" htmlFor={searchId}>{t(emoji ? 'filterEmoji' : 'filterIcons')}</label>
    {emoji ? search : <div className="wsp-search-category">
      {search}
      <CatalogMenu menu={menu} name="style" t={t} selectedId={weight} onSelect={changeStyle}
        items={['fill', 'regular', 'all'].map(id => ({ id, label: t(id),
          icon: <Glyph name={id === 'all' ? 'squares-four' : 'star'} weight={id === 'fill' ? 'fill' : 'regular'} /> }))} />
    </div>}
    <div className="wsp-flow-tools">
      <div className="wsp-flow-label">
        <span className="wsp-field-label" id="wsp-list-title">{t(emoji ? 'selectEmoji' : 'selectIcon')}</span>
        <span className="wsp-help" role="status">({displayCount(matches.length, lang)})</span>
        {selected && !restoring && !visible && <Button size="sm" className="wsp-link" onClick={reveal}>{t(emoji ? 'revealEmoji' : 'reveal')}</Button>}
      </div>
      {sections.length > 0 && <CatalogMenu menu={menu} name={emoji ? 'emoji-category' : 'icon-category'} t={t}
        items={categories} selectedId={current} onSelect={confirmJump} />}
    </div>
    {sections.length ? <div ref={list} className="wsp-flow" role="region" aria-labelledby="wsp-list-title"
      style={emoji ? undefined : { '--wsp-art-color': appearance.color }} onScroll={() => { trackPosition(); drawRows('scroll'); }}>
      {blocks}
    </div> : <div className="wsp-empty">
      <span role="status">{t('noResults')}</span>
      <Button size="sm" variant="outline" onClick={() => { setQuery(''); input.current.focus(); }}>{t('resetFilters')}</Button>
    </div>}
  </>;
}
