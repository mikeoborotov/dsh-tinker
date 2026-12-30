import data from './workspace-icons.json' with { type: 'json' };
import { normalizeSearch } from './emoji-catalog.js';

const byId = new Map(), byName = new Map();
// Keep both weights adjacent in ASCII name order, independent of language and saved IDs.
for (const name of Object.keys(data.icons).sort()) {
  const { labels, categories, legacy } = data.icons[name];
  Object.freeze(labels);
  Object.freeze(categories);
  // An existing ID is the only ID for its filled replacement, not an alias.
  const fill = Object.freeze({ id: legacy?.id ?? `ph:fill:${name}`, name, weight: 'fill', categories, labels });
  const regular = Object.freeze({ id: `ph:regular:${name}`, name, weight: 'regular', categories, labels });
  byId.set(fill.id, fill);
  byId.set(regular.id, regular);
  byName.set(name, { fill, regular });
}

export const ICON_IDS = Object.freeze([...byId.keys()]);
export function iconById(id) { return byId.get(id); }
export function iconByName(name, weight) {
  if (weight === 'fill' || weight === 'regular') return byName.get(name)?.[weight];
}

export function iconLabel(id, t) {
  const { labels, weight } = iconById(id) ?? iconById('folder');
  const language = t('language');
  const label = Object.hasOwn(labels, language) ? labels[language] : labels.en;
  return `${label} (${t(weight === 'fill' ? 'fillHint' : 'outlineHint')})`;
}

export function iconSVG(id) {
  // Only path data from the bundled catalog goes into markup, never the supplied ID.
  const { name, weight } = iconById(id) ?? iconById('folder');
  const paths = data.icons[name][weight].map(d => `<path d="${d}"/>`).join('');
  return `<svg aria-hidden="true" viewBox="0 0 256 256" fill="currentColor">${paths}</svg>`;
}

function searchText(name) {
  const { labels, keywords, tags, alias, legacy } = data.icons[name];
  const fields = [name, name.replaceAll('-', ' '), ...Object.values(labels), ...Object.values(keywords), ...tags];
  if (alias) fields.push(alias, alias.replaceAll('-', ' '));
  if (legacy) fields.push(legacy.id, ...Object.values(legacy.labels), legacy.keywords);
  return normalizeSearch(fields.join(' '));
}

export function searchIcons(query, weight = 'fill') {
  if (weight !== 'fill' && weight !== 'regular' && weight !== 'all') return [];
  // A pasted ID supplies a name, not a change to the selected weight filter.
  const terms = normalizeSearch(query).split(' ').map(term => term.replace(/^ph:(fill|regular):/, '')).filter(Boolean);
  const results = [];
  for (const [name, pair] of byName) {
    if (terms.length) {
      // Build one shared search string per name only on the first nonempty query.
      pair.text ??= searchText(name);
      if (!terms.every(term => pair.text.includes(term))) continue;
    }
    if (weight === 'all') results.push(pair.fill, pair.regular);
    else results.push(pair[weight]);
  }
  return results;
}
