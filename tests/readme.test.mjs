import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DETAIL_DOCUMENTS, detailFromReadme, writeDetailDocument } from '../scripts/readme.mjs';
import { dictionaries } from '../src/locales.js';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFile(path.join(projectRoot, name));
const documents = [
  ['en', 'English', 'Features'],
  ['zh', '中文', '功能'],
  ['ja', '日本語', '機能'],
  ['es', 'Español', 'Funciones'],
  ['fr', 'Français', 'Fonctionnalités'],
  ['de', 'Deutsch', 'Funktionen'],
  ['ru', 'Русский', 'Возможности'],
  ['pt', 'Português', 'Recursos'],
].map(([language, label, heading]) => {
  const suffix = language === 'en' ? '' : language === 'zh' ? '.zh-CN' : '.' + language;
  return { language, label, heading, locale: `locale/${language}.json`, readme: `README${suffix}.md`, detail: `DETAIL${suffix}.md` };
});
const expectedFiles = [
  ...documents.flatMap(doc => [doc.readme, doc.detail, doc.locale]),
  'LICENSE', 'THIRD_PARTY_NOTICES.md', 'client.js', 'cordis.patch.yml', 'icon.svg', 'index.js', 'package.json',
];

test('the generator pairs each supported locale with its own README, detail and Features heading', () => {
  assert.deepEqual(DETAIL_DOCUMENTS, documents.map(({ locale, readme, detail, heading }) => ({ locale, readme, detail, heading })));
});

test('README translations link to one another and share the original images and release links', async () => {
  const targets = text => [...text.matchAll(/\]\(([^\s)]+)/g)].map(m => m[1]).filter(href => !href.startsWith('README.'));
  const headings = text => [...text.matchAll(/^(#{1,3}) +\S/gm)].map(match => match[1]);
  const original = (await read('README.md')).toString();
  for (const { language, readme: file, detail } of documents) {
    const text = (await read(file)).toString().replaceAll('\r\n', '\n');
    const navigation = documents.map(doc =>
      doc.language === language ? `**${doc.label}**` : `[${doc.label}](${doc.readme})`).join(' \u00b7 ');
    assert.deepEqual(text.split('\n').slice(4, 7), ['# DSH Tinker', '', navigation], file);
    assert.deepEqual(targets(text), targets(original), file);
    assert.deepEqual(headings(text), headings(original), file);
    const features = (await read(detail)).toString();
    assert.equal(features.match(/<details>\s*<summary>[^<]*\S<\/summary>/g)?.length, 3, detail);
    assert.equal(features.match(/<\/details>/g)?.length, 3, detail);
    assert.ok(text.includes('`Ctrl+Alt+U`'), file);
  }
});

test('every README pins the install snippet to this release and explains why after step four', async () => {
  const { name, version } = JSON.parse(await read('package.json'));
  for (const { readme, heading } of documents) {
    const bytes = await read(readme);
    const detail = detailFromReadme(bytes, heading);
    const prefix = bytes.subarray(0, bytes.length - detail.length).toString().replaceAll('\r\n', '\n');
    const snippets = [...prefix.matchAll(/^   ```text\n   (.+)\n   ```$/gm)];
    assert.deepEqual(snippets.map(match => match[1]), [`${name}@${version}`], readme);
    assert.equal(prefix.match(/<details>/g)?.length, 1, readme);
    assert.equal(prefix.match(/<\/details>/g)?.length, 1, readme);
    const afterSnippet = prefix.slice(snippets[0].index + snippets[0][0].length);
    assert.match(afterSnippet, /^\n\n4\. .+\n\n<details>\n<summary>[^<]+<\/summary>\n\n/, readme);
    const explanation = afterSnippet.split('</summary>')[1].split('</details>')[0];
    assert.ok(explanation.includes('`' + name + '`'), readme);
    assert.match(explanation, /\b24\b/, readme);
    assert.ok(explanation.includes('[pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0)'), readme);
  }
});

test('every README describes the current release without upgrade or migration notes', async () => {
  const { name, version } = JSON.parse(await read('package.json'));
  for (const { readme } of documents) {
    const text = (await read(readme)).toString().replaceAll('\r\n', '\n');
    const prose = text.replace(`${name}@${version}`, '').replace(/https?:\/\/[^)\s]+/g, '');
    assert.doesNotMatch(prose, /\d+\.\d+\.(?:\d+|x)/i, readme);
    assert.match(text.split(/^## /m)[1], /^[^\n]+\n\n1\. /, `${readme}: start with installation steps`);
    const workspace = text.split('workspace-sidebar.png)')[1].split('workspace-icons.png)')[0];
    assert.doesNotMatch(workspace, /\b36\b/, `${readme}: old icon migration`);
  }
});

test('every backup and workspace guide uses the local Tinker controls', async () => {
  for (const { language, readme, detail } of documents) {
    const { recoveryTab, appearance, fill, regular } = dictionaries[language];
    const text = (await read(detail)).toString();
    const backup = text.split('settings-features.png)')[1].split('restore-preview.png)')[0];
    assert.ok(backup.includes(`/ Tinker / ${recoveryTab}**`), `${readme}: ${recoveryTab}`);
    const guide = text.split('workspace-sidebar.png)')[1].split('workspace-icons.png)')[0];
    for (const label of [appearance, fill, regular]) assert.ok(guide.includes(`**${label}**`), `${detail}: ${label}`);
  }
});

test('LF detail starts at Features and retains every trailing byte', () => {
  const prefix = Buffer.from('# Tinker\n\n## Install\n\nInstall first.\n\n');
  const suffix = Buffer.from('## Features\n\nFeature text.\n\n## License\n\n[MIT](LICENSE).\t  \n\n\n');
  const readme = Buffer.concat([prefix, suffix]);
  const original = Buffer.from(readme);
  const detail = detailFromReadme(readme);
  assert.ok(Buffer.isBuffer(detail));
  assert.deepEqual(detail, suffix);
  assert.deepEqual(readme, original, 'Extraction must not mutate the full README');
});

test('CRLF detail is returned without newline normalization', () => {
  const prefix = Buffer.from('# Tinker\r\n\r\n## Install\r\n\r\n');
  const suffix = Buffer.from('## Features\r\n\r\nFeatures stay intact.\r\n\r\n## License\r\n\r\n[MIT](LICENSE).\r\n');
  assert.deepEqual(detailFromReadme(Buffer.concat([prefix, suffix])), suffix);
});

test('Unicode before and after Features uses byte offsets, not character offsets', () => {
  const prefix = Buffer.from('# Настройки 🧰\n\nCafé e\u0301: 日本語.\n\n');
  const suffix = Buffer.from('## Features\n\nИконки 🧩, цвета, 日本語 и e\u0301.\n');
  assert.deepEqual(detailFromReadme(Buffer.concat([prefix, suffix])), suffix);
});

test('headings, badges and installation prefix are excluded but later sections remain', () => {
  const prefix = '# DSH Tinker\n\n![npm](https://example.test/badge)\n\n## Install\n\nInstall instructions.\n\n';
  const suffix = '## Features\n\nEnabled features.\n\n## Compatible DeepSeek Harness versions\n\n| Minimum | >=0.2.0-rc.2 |\n\n## License\n\n[MIT](LICENSE).\n';
  const detail = detailFromReadme(Buffer.from(prefix + suffix));
  assert.equal(detail.toString(), suffix);
  assert.doesNotMatch(detail.toString(), /# DSH Tinker|badge|Install instructions/);
});

test('mixed line endings and arbitrary suffix bytes are preserved exactly', () => {
  const suffix = Buffer.concat([Buffer.from('## Features\r\n\nBody\r\n'), Buffer.from([0xff, 0x00, 0x80, 0x0a, 0x0d, 0x0a])]);
  assert.deepEqual(detailFromReadme(Buffer.concat([Buffer.from('# Tinker\n\n'), suffix])), suffix);
});

test('Features at the beginning or end needs no surrounding blank line or final newline', () => {
  for (const text of ['## Features', '## Features\nBody without final newline', '## Features\r\n']) {
    const bytes = Buffer.from(text);
    assert.deepEqual(detailFromReadme(bytes), bytes);
  }
  assert.deepEqual(detailFromReadme(Buffer.from('# Tinker\n## Features')), Buffer.from('## Features'));
});

test('an ATX H2 may have up to three spaces, a tab separator or closing hashes', () => {
  for (const heading of ['##\tFeatures', '   ## Features', '## Features ##', '## Features ###  \t']) {
    const suffix = Buffer.from(heading + '\n\nText.\n');
    assert.deepEqual(detailFromReadme(Buffer.concat([Buffer.from('# Tinker\n\n'), suffix])), suffix);
  }
});

test('missing or non-H2 Features headings fail without a fallback', () => {
  for (const text of ['', '# Tinker\nREADME only.\n', '# Features\n', '### Features\n', '## features\n', '## Features extra\n', '##Features\n', '    ## Features\n', '> ## Features\n', 'Text ## Features\n', '\\## Features\n']) {
    assert.throws(() => detailFromReadme(Buffer.from(text)), /exactly one H2 Features.*found 0/);
  }
});

test('multiple real Features headings are ambiguous even after another section', () => {
  for (const text of ['## Features\nFirst.\n## Features\nSecond.\n', '## Features\n\n## License\n\n   ## Features ##\n']) {
    assert.throws(() => detailFromReadme(Buffer.from(text)), /exactly one H2 Features.*found 2/);
  }
});

test('translated headings must occur exactly once outside code, without an English fallback', () => {
  for (const { heading } of documents.slice(1)) {
    const prefix = '## Features\r\n```md\r\n## ' + heading + '\r\n```\r\n';
    const suffix = '## ' + heading + ' ##\r\n\n[MIT](LICENSE)\r\n';
    assert.throws(() => detailFromReadme(Buffer.from(prefix), heading), /exactly one H2 .*found 0/);
    assert.throws(() => detailFromReadme(Buffer.from(prefix + suffix + suffix), heading), /exactly one H2 .*found 2/);
    assert.deepEqual(detailFromReadme(Buffer.from(prefix + suffix), heading), Buffer.from(suffix));
  }
});

test('backtick fenced headings before and after the real section are ignored', () => {
  const prefix = '# Tinker\n\n```md\n## Features\n```\n\n';
  const suffix = '## Features\n\nReal content.\n\n```markdown\n## Features\n```\n\n## License\n';
  assert.deepEqual(detailFromReadme(Buffer.from(prefix + suffix)), Buffer.from(suffix));
});

test('tilde fenced headings and indented fences are ignored', () => {
  const prefix = '# Tinker\r\n\r\n   ~~~ markdown\r\n## Features\r\n   ~~~~\t\r\n\r\n';
  const suffix = '## Features\r\n\r\nReal content.\r\n\r\n~~~\r\n## Features\r\n~~~\r\n';
  assert.deepEqual(detailFromReadme(Buffer.from(prefix + suffix)), Buffer.from(suffix));
});

test('only a matching fence of sufficient length with no info text closes code', () => {
  const prefix = '````md\n## Features\n```\n## Features\n~~~~\n## Features\n```` not-a-close\n## Features\n`````\n\n';
  const suffix = '## Features\n\nActual section.\n';
  assert.deepEqual(detailFromReadme(Buffer.from(prefix + suffix)), Buffer.from(suffix));
});

test('a backtick in backtick fence info does not open a code fence', () => {
  const suffix = '## Features\n\nActual heading.\n';
  assert.deepEqual(detailFromReadme(Buffer.from('```not`a-fence\n' + suffix)), Buffer.from(suffix));
});

test('fenced-only or unclosed fenced Features is missing, not a document stub', () => {
  for (const text of ['```md\n## Features\n```\n', '~~~\n## Features\n', '````\n## Features\n```\n']) {
    assert.throws(() => detailFromReadme(Buffer.from(text)), /exactly one H2 Features.*found 0/);
  }
});

test('a fence after Features does not truncate the returned suffix', () => {
  const suffix = Buffer.from('## Features\n\nText.\n\n```md\n## Features\nNo closing fence.');
  assert.deepEqual(detailFromReadme(Buffer.concat([Buffer.from('# Tinker\n\n'), suffix])), suffix);
});

test('only Buffers are accepted', () => {
  for (const value of ['## Features', undefined, null, new Uint8Array([35, 35])]) {
    assert.throws(() => detailFromReadme(value), /README must be a Buffer/);
  }
});

test('the helper imports only Node built-ins and exposes generation without a build import', async () => {
  assert.equal(typeof writeDetailDocument, 'function');
  const source = (await read('scripts/readme.mjs')).toString();
  const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map(match => match[1]);
  assert.deepEqual(imports, ['node:fs/promises', 'node:path', 'node:url']);
  assert.doesNotMatch(source, /import\s*\(|\b(?:buildClient|packDev|execFile|spawn)\b/);
});

test('manifest and lockfile preserve 0.2 and 0.3 compatibility and admit only the tested 0.4 releases', async () => {
  const manifest = JSON.parse(await read('package.json'));
  const lock = JSON.parse(await read('package-lock.json'));
  const supported = [
    '>=0.2.0-rc.1 <=0.2.3-alpha.4',
    '0.3.0-alpha.1', '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5',
    '0.4.0-alpha.1', '0.4.0-alpha.2', '0.4.0-alpha.3', '0.4.0-rc.1', '0.4.0-rc.2', '0.4.1-alpha.1', '0.4.1-alpha.2',
  ];
  assert.deepEqual(manifest.engines, { dsh: supported.join(' || ') });
  assert.deepEqual(lock.packages[''].engines, manifest.engines);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
});

test('Compatibility points only to the latest release', async () => {
  const releases = 'https://github.com/mikeoborotov/dsh-tinker/releases';
  for (const { language, readme, heading } of documents) {
    const detail = detailFromReadme(await read(readme), heading).toString();
    const [compatibility, license] = detail.split(/^## /m).slice(-2);
    const links = [...compatibility.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)];
    assert.deepEqual(links.map(match => match[2]), [releases + '/latest'], readme);
    assert.doesNotMatch(compatibility, /\d+\.\d+\.|^\|/m, readme);
    assert.match(license, /\[MIT\]\(LICENSE\)/, readme);
    if (language === 'en') {
      assert.match(compatibility, /^Compatibility\r?\n/);
      assert.match(license, /^License\r?\n/);
      assert.deepEqual(links.map(match => match[1]), ['latest release']);
    }
  }
});

test('chat flags are distinct from native read status across package and UI descriptions', async () => {
  const manifest = JSON.parse(await read('package.json'));
  assert.equal(manifest.name, 'dsh-tinker');
  assert.equal(manifest.version, '0.7.0');
  assert.match(manifest.description, /workspaces and chats in folders, flag chats/);
  const readme = (await read('README.md')).toString();
  assert.ok(readme.includes(manifest.description));
  assert.match(readme, /\*\*Chat flags\*\*/);
  assert.doesNotMatch(readme, /unread reminder|flag for later/i);
  const scripts = { ru: /\p{Script=Cyrillic}/u, zh: /\p{Script=Han}/u, ja: /[\p{Script=Hiragana}\p{Script=Katakana}]/u };
  for (const { language, locale, detail } of documents) {
    const { meta } = JSON.parse(await read(locale));
    assert.equal(meta.title, 'Tinker');
    if (language === 'en') assert.equal(meta.description, manifest.description);
    else {
      assert.notEqual(meta.description, manifest.description);
      assert.match(meta.description, scripts[language] ?? /\p{Script=Latin}/u, locale);
    }
    assert.equal(meta.detail, detail);
    assert.equal(path.posix.dirname(meta.detail), '.', 'Root detail keeps LICENSE and notice links relative to the package root');
    assert.ok(!meta.detail.includes('\\') && !/^[A-Za-z][A-Za-z\d+.-]*:/.test(meta.detail));
    assert.ok(meta.detail.split('/').every(segment => segment && segment !== '.' && segment !== '..'));
    assert.match(meta.detail, /\.(?:md|markdown)$/i);
    assert.ok(manifest.files.includes(meta.detail));
  }
});

test('every detail opens with the Folders comparison and uses the same thirteen local PNGs with alt text', async () => {
  const images = text => [...text.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
  const paths = images((await read('DETAIL.md')).toString()).map(match => match[2]);
  assert.equal(paths.length, 13);
  assert.equal(paths[0], 'docs/images/folders.png');
  assert.deepEqual(paths.slice(-2), ['docs/images/settings-features.png', 'docs/images/restore-preview.png']);
  assert.equal(new Set(paths).size, paths.length);
  for (const { language, detail } of documents) {
    const text = (await read(detail)).toString();
    const first = text.split(/^### /m)[1].split('<details>')[0];
    assert.ok(first.includes(`**${dictionaries[language].navFeature}**`), detail);
    assert.ok(first.includes('(docs/images/folders.png)'), detail);
    const screenshots = images(text);
    assert.deepEqual(screenshots.map(match => match[2]), paths, detail);
    for (const [, alt, name] of screenshots) assert.ok(alt.trim(), `${detail}: ${name}`);
  }
  for (const name of paths) {
    assert.match(name, /^docs\/images\/[a-z0-9-]+\.png$/);
    assert.equal((await read(name)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name);
  }
  const manifest = JSON.parse(await read('package.json'));
  const locales = (await readdir(path.join(projectRoot, 'locale'))).map(name => 'locale/' + name);
  const files = manifest.files.flatMap(name => name === 'locale' ? locales : [name]);
  assert.deepEqual([...files, 'package.json'].sort(), [...expectedFiles, ...paths].sort());
});

test('the executing documentation helper participates in the dev snapshot', async () => {
  const source = (await read('scripts/pack-dev.mjs')).toString();
  assert.match(source, /for \(const name of \['scripts\/build\.mjs', 'scripts\/pack-dev\.mjs', 'scripts\/readme\.mjs'\]\) files\.set/);
});

test('each current README yields its exact Features suffix with root-relative license and notices intact', async () => {
  for (const doc of documents) {
    const readme = await read(doc.readme);
    const detail = detailFromReadme(readme, doc.heading);
    assert.deepEqual(await read(doc.detail), detail, doc.detail);
    assert.equal(detail.toString().split(/\r?\n/, 1)[0], '## ' + doc.heading);
    assert.ok(detail.length < readme.length);
    assert.deepEqual(detail, readme.subarray(readme.length - detail.length));
    assert.match(detail.toString(), /\[MIT\]\(LICENSE\)/);
    assert.match(detail.toString(), /\[THIRD_PARTY_NOTICES\.md\]\(THIRD_PARTY_NOTICES\.md\)/);
  }
});
