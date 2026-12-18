// Use the distribution's plugin manager, not a manual copy or an engine override.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [cli, pnpm, archive] = process.argv.slice(2);
const home = path.dirname(process.cwd());
if (path.basename(process.cwd()) !== 'work' || process.env.USERPROFILE !== home ||
    process.env.DSH_HOME !== path.join(home, '.dsh') || ![cli, pnpm, archive].every(path.isAbsolute)) {
  throw new Error('Expected an isolated Web profile and absolute inputs');
}
process.argv = [process.execPath, cli, 'plugin', '--profile', 'web', 'add', archive,
  '--offline', '--ignore-scripts', '--config.auto-install-peers=false',
  '--config.store-dir=' + path.join(home, '.cache', 'store')];
const { runCli } = await import(pathToFileURL(cli).href);
await runCli({ packageManager: {
  command: process.execPath, args: ['--expose-internals', pnpm],
  env: process.env.ELECTRON_RUN_AS_NODE ? { ELECTRON_RUN_AS_NODE: '1' } : {},
} });
