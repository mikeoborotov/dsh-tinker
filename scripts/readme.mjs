import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const DETAIL_DOCUMENTS = [
  { locale: 'locale/en.json', readme: 'README.md', detail: 'DETAIL.md', heading: 'Features' },
  { locale: 'locale/zh.json', readme: 'README.zh-CN.md', detail: 'DETAIL.zh-CN.md', heading: '功能' },
  { locale: 'locale/ja.json', readme: 'README.ja.md', detail: 'DETAIL.ja.md', heading: '機能' },
  { locale: 'locale/es.json', readme: 'README.es.md', detail: 'DETAIL.es.md', heading: 'Funciones' },
  { locale: 'locale/fr.json', readme: 'README.fr.md', detail: 'DETAIL.fr.md', heading: 'Fonctionnalités' },
  { locale: 'locale/de.json', readme: 'README.de.md', detail: 'DETAIL.de.md', heading: 'Funktionen' },
  { locale: 'locale/ru.json', readme: 'README.ru.md', detail: 'DETAIL.ru.md', heading: 'Возможности' },
  { locale: 'locale/pt.json', readme: 'README.pt.md', detail: 'DETAIL.pt.md', heading: 'Recursos' },
];

// Keep byte offsets in the original Buffer, including all suffix line endings.
export function detailFromReadme(readme, heading = 'Features') {
  if (!Buffer.isBuffer(readme)) throw new TypeError('README must be a Buffer');
  const headings = [];
  let fence;
  for (let offset = 0; offset < readme.length;) {
    const newline = readme.indexOf(0x0a, offset);
    const end = newline === -1 ? readme.length : newline;
    const line = readme.subarray(offset, end).toString('utf8').replace(/\r$/, '');
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence.character && marker[1].length >= fence.length && /^[ \t]*$/.test(marker[2])) fence = undefined;
    } else if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
      fence = { character: marker[1][0], length: marker[1].length };
    } else if (/^ {0,3}##[ \t]+([^ \t]+)(?:[ \t]+#+)?[ \t]*$/.exec(line)?.[1] === heading) {
      headings.push(offset);
    }
    offset = newline === -1 ? readme.length : newline + 1;
  }
  if (headings.length !== 1) throw new Error('README must contain exactly one H2 ' + heading + ' heading outside fenced code blocks; found ' + headings.length);
  return readme.subarray(headings[0]);
}

// Documentation only: no build, package-manager call or change to the full README.
export async function writeDetailDocument(root = projectRoot) {
  root = path.resolve(root);
  const documents = await Promise.all(DETAIL_DOCUMENTS.map(async ({ readme, detail, heading }) => ({
    target: path.join(root, detail),
    bytes: detailFromReadme(await readFile(path.join(root, readme)), heading),
  })));
  for (const { target, bytes } of documents) {
    let previous;
    try { previous = await readFile(target); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!previous?.equals(bytes)) await writeFile(target, bytes);
  }
  return documents[0].bytes;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 2) throw new Error('Usage: node scripts/readme.mjs');
  await writeDetailDocument();
  console.log(DETAIL_DOCUMENTS.map(doc => doc.detail).join(', ') + ' are up to date.');
}
