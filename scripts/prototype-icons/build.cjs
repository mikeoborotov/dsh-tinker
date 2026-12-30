// T-239-prototype only. Run node scripts/prototype-icons/build.cjs in a DSH shell.
// Reuses installed sources read-only. The ordinary plugin build does not use this entry.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gzipSync } = require('node:zlib');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(file, 'utf8');
if (process.env.DSH_INSTALL_DIR?.includes('app.asar') && !process.versions.electron) {
  const result = spawnSync(process.env.DSH_NODE_EXECUTABLE, [__filename, ...process.argv.slice(2)], {
    stdio: 'inherit', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
const checkout = process.env.TINKER_MODULES_ROOT || root;
const restore = process.argv.includes('--restore');
const modules = path.join(checkout, 'node_modules');
const esbuild = createRequire(path.join(checkout, 'package.json'))('esbuild');
const scope = path.dirname(process.env.DSH_INSTALL_DIR);
const packages = { ui:'dsh-client-ui-primitives', theme:'dsh-client-ui-theme', side:'dsh-client-ui-sidebar' };
for (const name of Object.values(packages)) {
  const meta = JSON.parse(read(path.join(scope, name, 'package.json')));
  if (meta.name !== '@deepseek-ai/' + name || meta.version !== '0.4.0-rc.1') throw Error('Expected DSH 0.4.0-rc.1: ' + name);
}

const data = JSON.parse(read(path.join(__dirname, 'phosphor.json')));
const names = new Map();
for (let n = 1; n <= 4; n++) {
  const file = path.join(__dirname, `ru-${n}.txt`);
  for (const row of read(file).trim().split(/\r?\n/)) {
    const [key, title, words = ''] = row.split('|');
    if (names.has(key) || !title) throw Error('Invalid label: ' + key);
    names.set(key, [title, words]);
  }
}
const originals = JSON.parse(read(path.join(root, 'src/workspace-icons.json')));
const old = new Map(originals.map(({svg, ...item}) => [data.mapping[item.id], item]));
const icons = [];
const preferred = [...new Set([...old.keys(), ...`rocket planet chat-circle brain graduation-cap game-controller globe heart tree airplane cat bicycle hand-heart bank folder house-line pencil-simple git-branch desktop compass sun shooting-star lightbulb cloud-arrow-up browsers book heart-straight headphones shopping-cart building-office fork-knife car map-pin dog basketball leaf
  code laptop printer clipboard-text pen-nib paint-brush eyedropper bezier-curve ruler shapes cursor note-pencil phone paper-plane-tilt at megaphone microphone chat-text camera play speaker-high film-strip radio
  text-t text-aa text-align-left text-b text-italic list-bullets paperclip scissors trash clock bell watch arrow-up arrow-left arrow-right arrow-down arrows-out arrows-clockwise arrow-bend-up-left arrow-square-out
  user users users-three baby person-simple smiley hand-waving student bird plant flower acorn fish mountains moon cloud-rain sun-horizon cloud-snow wind snowflake rainbow umbrella-simple train sailboat buildings
  dice-five spade tennis-ball football trophy soccer-ball heartbeat first-aid-kit barbell pulse pill stethoscope tooth shopping-bag tag storefront basket receipt barcode ticket credit-card money coins currency-btc piggy-bank chart-pie trend-up
  github-logo apple-logo figma-logo windows-logo android-logo google-logo discord-logo gitlab-logo youtube-logo slack-logo linux-logo`.split(/\s+/)])];
const rank = name => preferred.includes(name) ? preferred.indexOf(name) : preferred.length;
data.items.sort((a,b) => rank(a[0])-rank(b[0]) || names.get(a[0])[0].localeCompare(names.get(b[0])[0], 'ru'));
for (const [name, categories, tags, regular, fill] of data.items) {
  const [ru, aliases] = names.get(name);
  const before = old.get(name);
  const keywords = [tags, aliases, ...Object.values(before ?? {})].join(' ');
  for (const [weight, shapes] of [['fill',fill], ['regular',regular]]) {
    // The old workspace IDs now resolve to the filled drawings, including the default folder draft.
    const id = weight === 'fill' && before ? before.id : `ph:${weight}:${name}`;
    const svg = '<svg aria-hidden="true" viewBox="0 0 256 256" fill="currentColor">' + shapes.map(d => `<path d="${d}"/>`).join('') + '</svg>';
    icons.push({id, name, weight, ru, en:name.replaceAll('-', ' '), categories, keywords, svg});
  }
}
const ids = new Map(icons.map(item => [item.id, item]));
if (names.size !== 1512 || ids.size !== 3024 || !originals.every(icon => ids.get(icon.id)?.weight === 'fill')) throw Error('Incomplete catalog');
const payload = restore ? { icons:icons.filter(i => ['video-camera','flask','rocket-launch','planet','palette'].includes(i.name)) }
  : { icons, emoji:JSON.parse(read(path.join(root,'src/emoji-data.json'))) };
const neutral = s => s.replace(/[\u2013\u2014]/gu, '-').replace(/\u00b7/gu, ' ');
const packed = gzipSync(neutral(JSON.stringify(payload)), {level:9}).toString('base64');

// Narrow fixture entry, like tests/native-primitives.js, but resolve the components of this installation.
const exportsByFile = {
  'Modal.tsx':'Modal', 'Button.tsx':'Button', 'Menu.tsx':'Menu', 'MenuSurface.tsx':'MenuSurface',
  'Tooltip.tsx':'Tooltip', 'SegmentedTabs.tsx':'SegmentedTabs', 'useModalLayer.ts':'useModalLayer, isBehindModal',
  'useDismissOnOutsidePointer.ts':'useDismissOnOutsidePointer', 'keyboard-composition.ts':'observeComposition',
  'FishLogo.tsx':'FishLogo', 'Toast.tsx':'Toast', 'ShortcutKeys.tsx':'ShortcutKeys', 'clipboard.ts':'writeClipboard',
  'darwin-desktop.ts':'isDarwinDesktop', 'focus.ts':'focusWithoutRing',
  'icons/index.tsx':'ICON_SYMBOLS, IconFolderCloseRegular, IconChevronDownOutlineRegular, IconAppsAddOutlineRegular, IconNewChatOutlineMedium, IconNewChatOutlineRegular, IconPanelLeftOutlineRegular, IconPinFillRegular',
};
const native = {
  name:'native-dialog', setup(build) {
    build.onResolve({filter:/^@deepseek-ai\/dsh-client-ui-primitives(\/client)?$/}, () => ({ path:'ui/client/entry.ts', namespace:'host' }));
    build.onResolve({filter:/^native:/}, a => ({ path:a.path.slice(7), namespace:'host' }));
    build.onResolve({filter:/^\./,namespace:'host'}, a => ({ path:path.posix.join(path.posix.dirname(a.importer),a.path),namespace:'host' }));
    build.onLoad({filter:/.*/,namespace:'host'}, a => {
      if (a.path === 'ui/client/entry.ts') return {contents: `import './input-modality.ts';\n` + Object.entries(exportsByFile).map(([file,keys])=>`export {${keys}} from './${file}';`).join('\n'),loader:'ts',resolveDir:root};
      const [group,...parts] = a.path.split('/');
      const dir = path.join(scope, packages[group], 'src');
      const file = path.resolve(dir, ...parts);
      if (!file.startsWith(dir+path.sep) || fs.statSync(file).size > 1024*1024) throw Error(a.path);
      const loader = file.endsWith('.module.css') ? 'local-css' : path.extname(file).slice(1);
      // SidebarRoot needs only this constant. Panel pin storage is a separate, unavailable host service.
      if (a.path === 'side/client/panel-pins.ts') return {contents:read(file).match(/^export const FIXED_PANEL_ID = '[^']+'$/m)[0],loader};
      return {contents:read(file),loader,resolveDir:root};
    });
    build.onLoad({filter:/(workspace-icons|emoji-data)\.json$/}, a => ({contents:`export default sourceData.${a.path.endsWith('emoji-data.json')?'emoji':'icons'}`,loader:'js'}));
  },
};
async function build() {
  const {outputFiles} = await esbuild.build({
    absWorkingDir:root, entryPoints:[path.join(__dirname,restore ? 'restore.jsx' : 'window.jsx')], outfile:path.join(root,'dist/window.js'),
    platform:'browser',format:'iife',jsx:'automatic',bundle:true,write:false,charset:'utf8',minify:true,legalComments:'inline',
    target:['chrome120','safari17'], nodePaths:[modules], plugins:[native],
    alias:{clsx:path.join(root,'tests/native-rc2/vendor/clsx/src/index.js')},
    define:{'process.env.NODE_ENV':'"production"','process.env.DSH_CLIENT_VERSION':'undefined','process.env.DSH_CLIENT_COMMIT_HASH':'undefined','process.env.DSH_CLIENT_GIT_DIRTY':'undefined'},
  });
  const code = outputFiles.find(f=>f.path.endsWith('.js')).text;
  const css = outputFiles.find(f=>f.path.endsWith('.css')).text;
  const base = read(path.join(root,'tests/native-rc2/packages/client/web/src/base.css'));
  const tweaks = read(path.join(__dirname,'window.css'));
  const unicode = read(path.join(root,'THIRD_PARTY_NOTICES.md')).split('## Unicode emoji catalog')[1].split('```text')[1].split('```')[0];
  const license = [read(path.join(root,'LICENSE')),read(path.join(scope,packages.ui,'LICENSE')),data.license,
    ...['react','react-dom','scheduler'].map(n=>read(path.join(modules,n,'LICENSE'))),
    read(path.join(root,'tests/native-rc2/vendor/clsx/license')),unicode].join('\n\n');
  const html = `<!doctype html>
<html lang="en" data-platform="win32"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; base-uri 'none'; form-action 'none'">
<title>Workspace appearance</title>
<!-- T-239-prototype: ?variant=1 through ?variant=12. Default: 9. 10-12 compare category headings. No profile, no network. -->
<style>${base}\n${css}</style></head><body data-ds-dark-theme><div id="root"></div>
<script type="text/plain" id="notices">${license.replaceAll('</script','<\\/script')}</script>
<script type="application/octet-stream" id="assets">${packed}</script>
<script>(async()=>{const el=document.getElementById('assets');const bytes=Uint8Array.from(atob(el.textContent),c=>c.charCodeAt(0));el.remove();
const sourceData=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
${code.replace(/<\/script/gi,'<\\/script')}
})();</script><style>${tweaks}</style></body></html>\n`;
  const out=path.join(root,'dist',restore ? 'restore-icons.html' : 'workspace-icons.html');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const page = restore ? html.replace('<title>Workspace appearance</title>','<title>Restore Tinker settings?</title>')
    .replace(/<!-- T-239-prototype: .*? -->/,'<!-- T-239-prototype: restore comparison, fictional data, no profile or network. -->') : html;
  fs.writeFileSync(out,neutral(page).replace(/\r+\n/g,'\n').replace(/[ \t]+\n/g,'\n'));
  console.log(out,fs.statSync(out).size,'bytes;',payload.icons.length,'icons,',payload.emoji?.entries.length ?? 0,'emoji');
}
build().catch(e=>{console.error(e.message);process.exitCode=1;});
