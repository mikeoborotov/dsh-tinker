import { useEffect, useMemo, useState } from 'react';

const archiveMode = { hide: 'exclude', all: 'include', only: 'only' };

// The host bounds the request in UTF-16 code units, not code points.
export function sanitizeQuery(value) {
  return value.replaceAll('\0', '').slice(0, 500).replace(/[\uD800-\uDBFF]$/, '');
}

// The session list is authoritative. A hit from an old index cannot add a row.
export function searchableRows(rows, archive) {
  return rows.filter(row => !row.blank && (archive === 'all' || !!row.archived === (archive === 'only')));
}

const baseLetters = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ı: 'i', ħ: 'h', ŧ: 't' };
function fold(text) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/gu, '').normalize('NFKC')
    .toLowerCase().replace(/[øłđðıħŧ]/gu, char => baseLetters[char]);
}

// Subsequence matches must start at a word, including camel-case humps and unspaced scripts.
function fuzzy(label, term) {
  let at = 0;
  for (const word of label.split(/[^\p{L}\p{N}]+|(?<=\p{Ll})(?=\p{Lu})|(?=[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Hang}])/u)) {
    const text = fold(word);
    if (!at && !text.startsWith(term[0])) continue;
    for (const char of text) {
      if (term.startsWith(char, at)) at += char.length;
      if (at === term.length) return true;
    }
  }
  return false;
}

// The flat view has no folder nodes. Resolve both paths from the saved layout,
// but trust only current workspace membership, never a stale session binding.
function locations(spaces, snapshot) {
  const folders = new Map(snapshot?.folders?.map(folder => [folder.id, folder]));
  function path(key, owner) {
    const names = [];
    let id = snapshot?.bindings?.[key];
    while (id) {
      const folder = folders.get(id);
      if (!folder || folder.workspaceId !== owner || names.length >= folders.size) return [];
      names.push(folder.name);
      id = folder.parentId;
    }
    return names.reverse();
  }
  const workspaces = new Map(spaces.map(space => {
    const parents = space.id ? path(`workspace:${space.id}`, null) : [];
    return [space.id, { path: space.path, names: [...parents, space.name] }];
  }));
  return row => {
    const space = workspaces.get(row.workspaceId ?? '');
    if (!space) return { row, path: row.cwd };
    const parents = row.workspaceId ? path(`session:${row.id}`, row.workspaceId) : [];
    const breadcrumb = [...space.names, ...parents].join(' / ');
    return { row: { ...row, breadcrumb }, path: space.path ?? row.cwd };
  };
}

function localMatches(rows, query, spaces, snapshot) {
  const terms = query.trim().split(/\s+/u).map(fold).filter(Boolean);
  const tiers = [[], [], [], []]; // phrase, whole words, partial, fuzzy
  const visible = new Map();
  if (!rows.length) return { visible, tiers };
  const locate = locations(spaces, snapshot);
  for (const source of rows) {
    const { row, path } = locate(source);
    visible.set(row.id, row);
    if (!terms.length) continue;
    const labels = [row.name, row.breadcrumb].filter(Boolean);
    const keys = [...labels, row.id, path].filter(Boolean).map(fold);
    const missing = terms.filter(term => !keys.some(key => key.includes(term)));
    if (missing.length) {
      if (missing.every(term => labels.some(label => fuzzy(label, term)))) tiers[3].push(row);
    } else if (terms.length > 1 && keys.some(key => key.replace(/[^\p{L}\p{N}_]{1,3}/gu, ' ').includes(terms.join(' ')))) {
      tiers[0].push(row);
    } else {
      const words = keys.flatMap(key => key.split(/[^\p{L}\p{N}_]+/u));
      tiers[terms.every(term => words.includes(term)) ? 1 : 2].push(row);
    }
  }
  return { visible, tiers };
}

function combine({ visible, tiers: [phrases, words, partial, fuzzyRows] }, hits) {
  const ordered = new Map([...phrases, ...words].map(row => [row.id, row]));
  for (const [id, snippet] of hits ?? []) {
    const row = visible.get(id);
    if (row) ordered.set(id, snippet ? { ...row, snippet } : row);
  }
  for (const row of [...partial, ...fuzzyRows]) if (!ordered.has(row.id)) ordered.set(row.id, row);
  return [...ordered.values()];
}

export function mergeSearch(rows, query, hits, spaces = [], snapshot) {
  return query.trim() ? combine(localMatches(rows, query, spaces, snapshot), hits) : [];
}

export function startSearch({ query, archive, search, allowed }, publish, before) {
  const controller = new AbortController();
  const { signal } = controller;
  const request = { query, archived: archiveMode[archive] };
  if (before) Object.assign(request, { expanded: true, continuation: true, seen: [...before.seen] });
  let retries = 0;
  let retained = before?.hits;
  async function run() {
    const hits = new Map(before?.hits);
    // Skip every delivered ID on the next page, including hidden rows. Never retain their text.
    const seen = new Set(before?.seen);
    try {
      for await (const frame of search(retries ? { ...request, continuation: true } : request, signal)) {
        if (signal.aborted) return;
        if (frame.type === 'done') {
          if (frame.available !== false && frame.complete === false && retries < 3 &&
              (!frame.progress || frame.progress.state === 'indexing')) {
            retained = hits;
            publish({ hits, pending: true, error: false });
            timer = setTimeout(run, 2000 * 2 ** retries);
            retries++;
            return;
          }
          const error = frame.available === false || frame.complete === false;
          const hasMore = frame.available !== false && frame.hasMore && seen.size > (before?.seen.size ?? 0);
          publish({ hits, seen, pending: false, error, hasMore });
          return;
        }
        for (const item of frame.items) {
          seen.add(item.sessionId);
          if (!allowed.has(item.sessionId)) continue;
          const snippet = item.field !== 'title' && typeof item.snippet === 'string'
            ? item.snippet.replace(/\s+/g, ' ').trim() : '';
          hits.set(item.sessionId, snippet);
        }
        if (!retries) publish({ hits: new Map(hits), pending: true, error: false });
      }
      if (!signal.aborted) publish({ hits, pending: false, error: true });
    } catch {
      if (!signal.aborted) publish({ hits: retries ? retained : hits, pending: false, error: true });
    }
  }
  let timer = setTimeout(run, before ? 0 : 150);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

export function useFolderSearch(env) {
  const query = sanitizeQuery(env.query).trim();
  const { archive } = env.snapshot.view;
  const active = query !== '';
  const rows = useMemo(() => active ? searchableRows(env.rows, archive) : [], [active, env.rows, archive]);
  // Live status updates and reorderings must not restart a running search.
  const ids = useMemo(() => JSON.stringify(rows.map(row => row.id).sort()), [rows]);
  const nativeSearch = env.native?.searchSessions;
  const sessions = nativeSearch ? null : env.ctx?.sessions;
  const scope = useMemo(() => ({
    query, archive, allowed: new Set(JSON.parse(ids)),
    search: nativeSearch ?? sessions?.searchStream?.bind(sessions),
  }), [query, archive, ids, nativeSearch, sessions]);
  const [remote, setRemote] = useState(null);
  const [page, setPage] = useState(null);
  const before = page?.scope === scope ? page : undefined;
  const enabled = !!(query && scope.search && rows.length);
  useEffect(() => {
    if (!before) setPage(null);
    setRemote(null);
    if (enabled) return startSearch(scope, state => setRemote({ scope, before, ...state }), before);
  }, [scope, before, enabled]);
  const current = remote?.scope === scope && remote.before === before ? remote : null;
  const local = useMemo(() => localMatches(rows, query, env.spaces ?? [], env.snapshot), [rows, query, env.spaces, env.snapshot]);
  return {
    results: combine(local, current?.hits ?? before?.hits),
    pending: current?.pending ?? enabled,
    error: current?.error ?? (active && rows.length > 0 && !scope.search),
    hasMore: current?.hasMore ?? false,
    loadMore: () => { if (current?.hasMore) setPage({ scope, hits: current.hits, seen: current.seen }); },
  };
}
