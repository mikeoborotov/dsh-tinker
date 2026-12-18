// Use the distribution's plugin manager, not a manual copy or an engine override.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const [cli, pnpm, archive, version] = process.argv.slice(2);
const home = path.dirname(process.cwd());
if (path.basename(process.cwd()) !== 'work' || process.env.USERPROFILE !== home ||
    process.env.DSH_HOME !== path.join(home, '.dsh') || ![cli, pnpm, archive].every(path.isAbsolute)) {
  throw new Error('Expected an isolated Web profile and absolute inputs');
}
// Early Web builds don't expose release.version to the browser. Always check the
// actual CLI package (inside ASAR on Desktop), as well as the cache manifest.
const manifest = JSON.parse(fs.readFileSync(path.resolve(path.dirname(cli), '../package.json'), 'utf8'));
if (manifest.name !== '@deepseek-ai/dsh' || manifest.version !== version) throw new Error('Wrong CLI version');
if (version === '0.2.0-rc.1') {
  // This CLI predates the packageManager argument. Supply only its own pinned pnpm.
  const bin = process.env.PNPM_HOME;
  if (bin !== path.join(home, '.pnpm')) throw new Error('Wrong pnpm home');
  process.env.QA_NODE = process.execPath;
  process.env.QA_PNPM = pnpm;
  fs.writeFileSync(path.join(bin, 'pnpm.cmd'), '@"%QA_NODE%" --expose-internals "%QA_PNPM%" %*\r\n', { flag: 'wx' });
  process.env.PATH = bin + path.delimiter + process.env.PATH;
}
process.argv = [process.execPath, cli, 'plugin', '--profile', 'web', 'add', archive,
  '--offline', '--ignore-scripts', '--config.auto-install-peers=false',
  '--config.store-dir=' + path.join(home, '.cache', 'store')];
const { runCli } = await import(pathToFileURL(cli).href);
await runCli({ packageManager: {
  command: process.execPath, args: ['--expose-internals', pnpm],
  env: process.env.ELECTRON_RUN_AS_NODE ? { ELECTRON_RUN_AS_NODE: '1' } : {},
} });
