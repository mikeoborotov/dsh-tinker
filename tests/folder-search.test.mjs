import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { mergeSearch, sanitizeQuery, searchableRows, startSearch } from '../src/folders/search.js';

const rows = [
  { id: 'one', name: 'Проект', archived: false },
  { id: 'two', name: 'Review', archived: true },
  { id: 'three', name: 'Release' },
  { id: 'four', name: 'Draft', blank: true },
];
const ids = items => items.map(item => item.id);
const scope = { query: 'release', archive: 'hide', allowed: new Set(['one', 'three']) };

test('search query stays within the host UTF-16 limit without splitting a pair', () => {
  assert.equal(sanitizeQuery('A\0B'), 'AB');
  assert.equal(sanitizeQuery('x'.repeat(499) + '𐐀'), 'x'.repeat(499));
  assert.equal(sanitizeQuery('x'.repeat(498) + '𐐀y').length, 500);
});

test('metadata search respects visibility, archive and blank sessions', () => {
  assert.deepEqual(ids(searchableRows(rows, 'all')), ['one', 'two', 'three']);
  assert.deepEqual(ids(searchableRows(rows, 'hide')), ['one', 'three']);
  assert.deepEqual(ids(searchableRows(rows, 'only')), ['two']);
  assert.deepEqual(ids(mergeSearch(rows, ' ПРОЕКТ ')), ['one']);
  assert.deepEqual(ids(mergeSearch(rows, 'Wo')), ['two']);
  assert.deepEqual(mergeSearch(rows, '   ', new Map([['one', 'hit']])), []);
});

test('local matches first, then host rank; no duplicate, stale or archived rows', () => {
  const hits = new Map([['three', '3'], ['missing', 'private'], ['two', '2'], ['one', '1']]);
  const result = mergeSearch(searchableRows(rows, 'hide'), 'проект', hits);
  assert.deepEqual(ids(result), ['one', 'three']);
  assert.equal(result[0].snippet, '1');
  assert.equal(rows[0].snippet, undefined);
});

test('terms match across names and paths, with width, accents and case folded', () => {
  const spaces = [{ id: 'ws', name: 'Łódź Tools', path: 'D:/Repos/Résumé' }];
  const list = [{ id: 'a1b2', name: 'Ｃafé build', workspaceId: 'ws' }, { id: 'b', name: 'Review', cwd: '/sandbox' }];
  const find = query => ids(mergeSearch(list, query, undefined, spaces));
  assert.deepEqual(find('CaFe lodz RÉSUMÉ'), ['a1b2']);
  assert.deepEqual(find('BUI repos'), ['a1b2']);
  assert.deepEqual(find('sbx'), []);
  assert.deepEqual(find('sandbox'), ['b']);
  assert.deepEqual(find('a12'), []);
  assert.deepEqual(find('caf missing'), []);
  assert.deepEqual(find('lt'), ['a1b2']);
});

test('virtual paths cover both hierarchies even in flat mode and decorate host hits', () => {
  const spaces = [{ id: 'ws', name: 'Tools', path: 'D:/Repos' }, { id: '', name: 'Ungrouped' }];
  const list = [{ id: 'one', workspaceId: 'ws', name: 'Build' }, { id: 'two', workspaceId: 'ws', name: 'Review' },
    { id: 'three', workspaceId: null, name: 'Loose' }, { id: 'four', workspaceId: 'gone', name: 'Moved' }];
  const snapshot = {
    view: { mode: 'flat' },
    folders: [
      { id: 'a', name: 'Team', workspaceId: null, parentId: null },
      { id: 'b', name: 'Café', workspaceId: null, parentId: 'a' },
      { id: 'c', name: 'Задачи', workspaceId: 'ws', parentId: null },
      { id: 'd', name: 'Запуск', workspaceId: 'ws', parentId: 'c' },
      { id: 'e', name: 'Secret', workspaceId: 'gone', parentId: null },
    ],
    bindings: { 'workspace:ws': 'b', 'workspace:gone': 'b', 'session:one': 'd', 'session:two': 'e',
      'session:three': 'a', 'session:four': 'e' },
  };
  const find = (query, hits) => mergeSearch(list, query, hits, spaces, snapshot);
  assert.deepEqual(ids(find('team cafe tools задачи ЗАПУСК build repos')), ['one']);
  assert.deepEqual(ids(find('team')), ['one', 'two']);
  assert.deepEqual(find('secret'), []);
  const hits = find('body', new Map([...list.map(row => [row.id, 'snippet']), ['hidden', 'private']]));
  assert.deepEqual(hits.map(hit => hit.breadcrumb), ['Team / Café / Tools / Задачи / Запуск', 'Team / Café / Tools', 'Ungrouped', undefined]);
  assert.equal(hits[0].snippet, 'snippet');
  assert.equal(list[0].breadcrumb, undefined);
});

test('phrases and whole words lead host rank, then partial and word-start subsequences', () => {
  const list = ['myBuildServer', 'builder', 'Build', 'message', 'rebuild'].map(name => ({ name, id: name }));
  assert.deepEqual(ids(mergeSearch(list, 'bld')), ['myBuildServer', 'builder', 'Build']);
  assert.deepEqual(ids(mergeSearch(list, 'uildr')), []);
  assert.deepEqual(ids(mergeSearch(list, 'build', new Map([['message', 'hit']]))),
    ['Build', 'message', 'myBuildServer', 'builder', 'rebuild']);
  const titles = ['server and build', 'build-server', 'build the server'].map(name => ({ name, id: name }));
  assert.deepEqual(ids(mergeSearch(titles, 'build server')), ['build-server', 'server and build', 'build the server']);
});

test('debounces keystrokes, aborts the stream and ignores late replies', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const replies = [];
  const requests = [];
  const gate = Promise.withResolvers();
  async function* search(request, signal) {
    requests.push({ request, signal });
    await gate.promise;
    yield { type: 'matches', items: [{ sessionId: 'one', snippet: 'old' }] };
    throw new Error('late failure');
  }
  const run = () => startSearch({ ...scope, search }, reply => replies.push(reply));
  const cancel = run();
  t.mock.timers.tick(149);
  cancel();
  const abort = run();
  t.mock.timers.tick(150);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].request, { query: 'release', archived: 'exclude' });
  abort();
  assert.equal(requests[0].signal.aborted, true);
  gate.resolve();
  await setImmediate();
  assert.deepEqual(replies, []);
});

test('stream publishes only visible text snippets, preserves rank and continues on demand', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const replies = [];
  const requests = [];
  async function* search(request) {
    requests.push(request);
    yield { type: 'matches', items: request.seen
      ? [{ sessionId: 'three', field: 'title', snippet: 'duplicate' }]
      : [{ sessionId: 'missing', snippet: 'private' }, { sessionId: 'one', snippet: 'line\n <img>  ' }] };
    yield { type: 'done', hasMore: !request.seen, available: true, complete: true };
  }
  const run = before => startSearch({ ...scope, archive: 'all', search }, state => replies.push(state), before);
  run();
  t.mock.timers.tick(150);
  await setImmediate();
  assert.equal(replies[0].pending, true);
  assert.deepEqual([...replies[1].hits], [['one', 'line <img>']]);
  assert.equal(replies[1].hasMore, true);
  run(replies[1]);
  t.mock.timers.tick(0);
  await setImmediate();
  assert.deepEqual(requests[1], { query: 'release', archived: 'include', expanded: true, continuation: true, seen: ['missing', 'one'] });
  assert.deepEqual([...replies.at(-1).hits], [['one', 'line <img>'], ['three', '']]);
  assert.equal(replies.at(-1).hasMore, false);
});

test('a page of hidden hits does not block the next page or repeat forever', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let page;
  async function* search() {
    yield { type: 'matches', items: [{ sessionId: 'missing', snippet: 'private' }] };
    yield { type: 'done', hasMore: true };
  }
  const run = () => startSearch({ ...scope, search }, state => { page = state; }, page);
  run();
  t.mock.timers.tick(150);
  await setImmediate();
  assert.equal(page.hits.size, 0);
  assert.equal(page.hasMore, true);
  run();
  t.mock.timers.tick(0);
  await setImmediate();
  assert.equal(page.hasMore, false);
});

test('host failure does not erase local results or expose raw errors', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let result, request;
  startSearch({ ...scope, archive: 'only', search(input) { request = input; throw new Error('private'); } }, state => { result = state; });
  t.mock.timers.tick(150);
  await setImmediate();
  assert.equal(request.archived, 'only');
  assert.deepEqual(result, { hits: new Map(), pending: false, error: true });
  assert.deepEqual(ids(mergeSearch(searchableRows(rows, 'only'), 'review', result.hits)), ['two']);
});

test('retries an indexing window with continuation, then stops at completion', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  let page;
  async function* search(request) {
    requests.push(request);
    yield { type: 'matches', items: [{ sessionId: requests.length === 1 ? 'one' : 'three', snippet: 'text' }] };
    yield { type: 'done', available: true, complete: requests.length === 2, progress: { state: 'indexing' } };
  }
  startSearch({ ...scope, search }, state => { page = state; });
  t.mock.timers.tick(150);
  await setImmediate();
  assert.equal(page.pending, true);
  assert.deepEqual([...page.hits.keys()], ['one']);
  t.mock.timers.tick(2000);
  await setImmediate();
  assert.deepEqual(requests[1], { query: 'release', archived: 'exclude', continuation: true });
  assert.equal(page.pending, false);
  assert.deepEqual([...page.hits.keys()], ['three']);
  t.mock.timers.tick(60000);
  assert.equal(requests.length, 2);
});

for (const reason of ['unavailable', 'interrupted']) {
  test(`${reason} message search reports failure alongside matching local rows`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let page;
    async function* search() {
      yield { type: 'matches', items: [{ sessionId: 'one', snippet: 'partial' }] };
      if (reason === 'unavailable') yield { type: 'done', available: false, complete: false };
    }
    startSearch({ ...scope, search }, state => { page = state; });
    t.mock.timers.tick(150);
    await setImmediate();
    assert.equal(page.pending, false);
    assert.equal(page.error, true);
    assert.deepEqual(ids(mergeSearch(searchableRows(rows, 'hide'), scope.query, page.hits)), ['three', 'one']);
  });
}

test('incomplete search retries are bounded, cancellable, and skip inactive indexes', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [progress, cancel, expected] of [[undefined, false, 4], ['indexing', true, 1], ['paused', false, 1]]) {
    let runs = 0, page;
    async function* search() {
      runs++;
      yield { type: 'done', available: true, complete: false, progress: progress && { state: progress } };
    }
    const abort = startSearch({ ...scope, search }, state => { page = state; });
    for (const ms of [150, 2000, 4000, 8000, 60000]) {
      t.mock.timers.tick(ms);
      await setImmediate();
      if (cancel) abort();
    }
    assert.equal(runs, expected);
    if (!cancel) {
      assert.equal(page.pending, false);
      assert.equal(page.error, true, progress ?? 'exhausted');
    }
  }
});
