import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import data from '../src/workspace-icons.json' with { type: 'json' };
import {
  DEFAULT_COLOR, PALETTE, ICON_IDS, fillAppearance, iconById, iconByName, iconLabel, iconSVG, searchIcons,
} from '../src/icons.js';

const entries = Object.entries(data.icons);
const names = Object.keys(data.icons);
const languages = ['en', 'ru', 'zh', 'ja', 'es', 'fr', 'de', 'pt'];
const fingerprint = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex');

test('the pinned Phosphor catalog and legacy screenshots carry their respective license notices', async () => {
  const { catalog } = data.sources;
  assert.equal(catalog.package, '@phosphor-icons/core');
  assert.equal(catalog.version, '2.1.1');
  assert.equal(catalog.license, 'MIT');
  assert.equal(catalog.archiveSha256, '313332be6190b724da24107addd781799b48bf76b13963f24501112ffe1baadd');
  const notices = await readFile(new URL('../THIRD_PARTY_NOTICES.md', import.meta.url), 'utf8');
  assert(notices.includes(catalog.url) && notices.includes(catalog.archiveSha256));
  assert(notices.includes('Copyright (c) 2023 Phosphor Icons'));
  assert(notices.includes('Copyright (c) 2026 Lucide Icons and Contributors'));
  assert(notices.includes('Copyright (c) 2013-present Cole Bemis'));
  assert.equal(entries.length, 1512);
  assert.equal(fingerprint(entries.map(([name, row]) => [name, row.categories, row.regular, row.fill])),
    '301ad716c380b049d7a7cf9288a045904b1f80cd1099b25de5deefac11351867');
  assert.equal(fingerprint(entries.map(([name, row]) => [name, row.tags, row.alias])),
    '93ec99bd4de19978eda7fb226181cc1aa2c83c007f8fa08e350850df4f6cd5b8');
  assert.equal(entries.flatMap(([, row]) => row.tags).length, 8170);
  assert.equal(entries.filter(([, row]) => row.alias).length, 18);
  assert.equal(entries.filter(([, row]) => row.legacy).length, 36);
  assert.equal(entries.filter(([, row]) => row.legacy?.keywords).length, 10);
  assert.equal(new Set(entries.flatMap(([, row]) => row.categories)).size, 18);
});

test('all results are unique shared objects in ASCII name order, filled before outline', () => {
  assert.equal(ICON_IDS.length, 3024);
  assert.equal(new Set(ICON_IDS).size, ICON_IDS.length);
  assert(Object.isFrozen(ICON_IDS));
  const all = searchIcons('  \t\n', 'all'), filled = searchIcons(''), outlines = searchIcons('', 'regular');
  assert.deepEqual(all.map(icon => icon.id), ICON_IDS);
  assert.deepEqual(filled.map(icon => icon.name), names);
  assert.deepEqual(outlines.map(icon => icon.name), names);
  for (const [i, name] of names.entries()) {
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    if (i) assert(names[i - 1] < name, name);
    const fill = filled[i], regular = outlines[i];
    assert.equal(all[i * 2], fill);
    assert.equal(all[i * 2 + 1], regular);
    assert.equal(fill.id, data.icons[name].legacy?.id ?? `ph:fill:${name}`);
    assert.equal(regular.id, `ph:regular:${name}`);
    assert.equal(fill.categories, regular.categories);
    assert.equal(fill.labels, regular.labels);
    assert(fill.categories.length && fill.categories.every(category => /^[A-Z]+$/.test(category)));
    for (const icon of [fill, regular]) {
      assert.equal(iconByName(name, icon.weight), icon);
      assert.equal(iconById(icon.id), icon);
      assert(Object.isFrozen(icon) && Object.isFrozen(icon.labels) && Object.isFrozen(icon.categories));
    }
  }
  assert.notEqual(searchIcons(''), filled);
  assert.deepEqual(searchIcons('', 'unknown'), []);
  assert.equal(iconByName('acorn', 'constructor'), undefined);
  assert.equal(iconByName('__proto__', 'fill'), undefined);
});

test('SVGs contain only the original local paths and unknown IDs fall back to the legacy folder ID', () => {
  const path = /<path d="([Mm][AaCcHhLlMmQqSsTtVvZz0-9.,-]+)"\/>/g;
  let count = 0;
  for (const id of ICON_IDS) {
    const { name, weight } = iconById(id), svg = iconSVG(id);
    const paths = [...svg.matchAll(path)].map(match => match[1]);
    assert(paths.length > 0);
    assert.deepEqual(paths, data.icons[name][weight]);
    assert.equal(svg.replace(path, ''), '<svg aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"></svg>');
    count += paths.length;
  }
  assert.equal(count, 3034);
  for (const id of [null, undefined, {}, '__proto__', 'constructor', 'ph:fill:folder-simple', '"><script>alert(1)</script>']) {
    assert.equal(iconById(id), undefined);
    assert.equal(iconSVG(id), iconSVG('folder'));
  }
  assert.notEqual(iconSVG('folder'), iconSVG(ICON_IDS[0]));
  const element = { style: {}, replaceChildren() { this.innerHTML = ''; } };
  fillAppearance(element, { kind: 'icon', icon: 'server', color: '#A0b1c2' });
  assert.equal(element.innerHTML, iconSVG('server'));
  assert.equal(element.style.color, '#A0b1c2');
});

test('all eight languages, tags, aliases and old search terms resolve to their own icon', () => {
  assert.deepEqual(data.languages, languages);
  for (const language of languages) assert.equal(new Set(entries.map(([, row]) => row.labels[language])).size, 1512);
  for (const [name, { labels, keywords, tags, alias, legacy }] of entries) {
    for (const values of [labels, keywords, ...(legacy ? [legacy.labels] : [])]) {
      assert.deepEqual(Object.keys(values), languages);
      assert(Object.values(values).every(value => value.trim()), name);
    }
    // One combined query per name exercises every term without a search per individual word.
    const terms = [name, ...Object.values(labels), ...Object.values(keywords), ...tags, alias];
    if (legacy) terms.push(legacy.id, ...Object.values(legacy.labels), legacy.keywords);
    assert(searchIcons(terms.join(' ')).includes(iconByName(name, 'fill')), name);
  }
});

test('search combines substrings in any order and language, preserving hyphens and pasted IDs', () => {
  const landing = [iconByName('airplane-landing', 'fill'), iconByName('airplane-landing', 'regular')];
  for (const query of ['runway touchdown', 'ПРИЛЕТ аэропорт', '机场 降落', '到着便 空港', 'llegada avion',
    'arrivee avion', 'Flughafen Landung', 'aterragem aeroporto', 'самолет 着陸', 'аэроп 着陸', 'airplane-landing',
    'PH:regular:airplane-landing', 'ph:fill:airplane-landing']) {
    assert.deepEqual(searchIcons(query, 'all'), landing, query);
    assert.deepEqual(searchIcons(query.split(' ').reverse().join('\t'), 'regular'), [landing[1]], query);
  }
  assert.deepEqual(searchIcons('папка замок').map(icon => icon.name), ['folder-lock', 'folder-simple-lock']);
  assert.deepEqual(searchIcons('файл замок').map(icon => icon.name), ['file-lock']);
  for (const [name, query] of [['seal-check', 'circle-wavy-check'], ['seal-check', 'wavy circle check'],
    ['file-magnifying-glass', 'file-search'], ['file-magnifying-glass', 'search file'],
    ['chart-line-up', 'chart-no-axes-combined'], ['rocket-launch', 'FUSEE ロケット'], ['gear', 'Einstellungen 设置']]) {
    assert(searchIcons(query).includes(iconByName(name, 'fill')), query);
  }
  for (const [name, query] of [['sort-ascending', '昇順 上向き矢印'], ['sort-descending', '降順 下向き矢印'],
    ['download-simple', 'download чертой'], ['champagne', 'champagne bottle'], ['book-open-user', 'book portrait']]) {
    assert(!searchIcons(query).includes(iconByName(name, 'fill')), query);
  }
  assert.deepEqual(searchIcons('zzzkx-not-an-icon-431009', 'all'), []);
});

test('labels follow the resolved language and weight, with English fallback', () => {
  const translate = language => key => ({ language, fillHint: 'filled', outlineHint: 'outline' })[key];
  for (const language of languages) {
    const label = data.icons['airplane-landing'].labels[language];
    assert.equal(iconLabel('ph:fill:airplane-landing', translate(language)), `${label} (filled)`);
    assert.equal(iconLabel('ph:regular:airplane-landing', translate(language)), `${label} (outline)`);
  }
  assert.equal(iconLabel('folder', translate('unknown')), 'Simple folder (filled)');
  assert.equal(iconLabel('unknown', translate('constructor')), 'Simple folder (filled)');
});

test('the twelve swatches are in spectrum order with a separate default blue', () => {
  assert.equal(DEFAULT_COLOR, '#4176e6');
  assert.deepEqual(PALETTE, ['#e5484d', '#e97924', '#d9a514', '#78c008', '#22a06b', '#16a5a3',
    '#54b4fc', '#4176e6', '#8b5cf6', '#c898f0', '#d946a3', '#77808c']);
});
