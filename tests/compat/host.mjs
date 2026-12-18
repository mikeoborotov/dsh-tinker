import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const system = process.env.SystemRoot;
const system32 = path.join(system, 'System32');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Do not inherit provider credentials, DSH variables, or the user's package-manager settings.
function isolated(home, runtime) {
  fs.mkdirSync(home);
  const cwd = path.join(home, 'work');
  fs.mkdirSync(cwd);
  const env = {};
  for (const [key, dir] of Object.entries({
    HOME: '.', USERPROFILE: '.', APPDATA: 'AppData/Roaming', LOCALAPPDATA: 'AppData/Local',
    TEMP: 'AppData/Local/Temp', TMP: 'AppData/Local/Temp',
    DSH_HOME: '.dsh', DSH_AGENTS_HOME: '.agents', XDG_CONFIG_HOME: '.config', XDG_DATA_HOME: '.local/share',
    XDG_STATE_HOME: '.local/state', XDG_CACHE_HOME: '.cache', PNPM_HOME: '.pnpm', NPM_CONFIG_CACHE: '.cache/npm',
  })) {
    env[key] = path.join(home, dir);
    fs.mkdirSync(env[key], { recursive: true });
  }
  for (const key of ['USERCONFIG', 'GLOBALCONFIG']) {
    const file = path.join(home, key + '.npmrc');
    fs.writeFileSync(file, '', { flag: 'wx' });
    env['NPM_CONFIG_' + key] = file;
  }
  Object.assign(env, {
    SystemRoot: system, WINDIR: system, ComSpec: path.join(system32, 'cmd.exe'),
    PATH: path.dirname(runtime.exe) + ';' + system32, HOMEDRIVE: home.slice(0, 2), HOMEPATH: home.slice(2),
    DSH_TELEMETRY_DISABLED: '1', NPM_CONFIG_OFFLINE: 'true', NPM_CONFIG_IGNORE_SCRIPTS: 'true',
    NPM_CONFIG_UPDATE_NOTIFIER: 'false', PNPM_CONFIG_OFFLINE: 'true', PNPM_CONFIG_IGNORE_SCRIPTS: 'true',
  });
  if (runtime.kind === 'desktop') {
    env.ELECTRON_RUN_AS_NODE = '1';
    env.DSH_PRIMARY_RUNTIME = path.join(path.dirname(runtime.exe), 'resources/runtime/primary-runtime');
  }
  return { cwd, env, windowsHide: true };
}

function listeners(options) {
  const output = execFileSync(path.join(system32, 'netstat.exe'), ['-ano', '-p', 'TCP'],
    { ...options, timeout: 10_000, encoding: 'utf8' });
  return output.split('\n').map(line => line.trim().split(/\s+/))
    .filter(row => row.length === 5 && ['0.0.0.0:0', '[::]:0'].includes(row[2]));
}

// Only consume the one-time bootstrap URL in memory. Never print Host output.
function bootstrap(child) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Host did not become ready')), 40_000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`Host exited (${code})`)); });
    const lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      const url = line.match(/http:\/\/127\.0\.0\.1:\d{2,5}\/[^\x00-\x20]+/)?.[0];
      if (url) { clearTimeout(timer); resolve(url); }
    });
  });
}

export function harness(runtime, artifact, result) {
  const options = isolated(runtime.home, runtime);
  const { exe, cli, pnpm } = runtime;
  let port, child, exited;
  return {
    install() {
      assert.equal(digest(artifact.archive), artifact.sha256);
      const add = spawnSync(exe, ['--expose-internals', path.join(import.meta.dirname, 'install.mjs'),
        cli, pnpm, artifact.archive, runtime.version], { ...options, timeout: 65_000, encoding: 'utf8' });
      if (add.error) throw add.error;
      if (add.status !== 0) {
        const note = (add.stdout + add.stderr).match(/EntryValidationError|ERR_[A-Z_]+|incompatible|requires DSH|ENOENT|EACCES/i);
        throw new Error(`Plugin install exited ${add.status}: ${note?.[0] ?? 'CLI failure'}`);
      }
      const profile = path.join(options.env.DSH_HOME, 'profiles/web');
      const manifest = JSON.parse(fs.readFileSync(path.join(profile, 'package.json'), 'utf8'));
      assert.equal(manifest.dsh.profile.bundles.filter(name => name === 'dsh-tinker').length, 1);
      const pkg = fs.realpathSync(path.join(profile, 'node_modules/dsh-tinker'));
      assert.ok(pkg.startsWith(runtime.home + path.sep));
      for (const [name, hash] of Object.entries(artifact.files)) {
        const file = fs.realpathSync(path.join(pkg, name));
        assert.ok(file.startsWith(pkg + path.sep));
        assert.equal(digest(file), hash, `Installed ${name} differs from archive`);
      }
      result.filesVerified = Object.keys(artifact.files).length;
    },
    async start({ previous = false } = {}) {
      assert.ok(!child);
      const entry = previous ? runtime.previousCli : cli;
      const version = previous ? runtime.upgradeFrom : runtime.version;
      child = spawn(exe, ['--expose-internals', entry, '--profile', 'web', '--host', '127.0.0.1',
        '--port', port ?? '0', '--no-open'], { ...options, stdio: ['ignore', 'pipe', 'ignore'] });
      exited = new Promise(resolve => child.once('close', resolve));
      const host = { version, pid: child.pid, closed: false };
      result.hosts.push(host);
      const target = await bootstrap(child);
      const url = new URL(target);
      if (port) assert.equal(url.port, port);
      port = url.port;
      const rows = listeners(options);
      assert.deepEqual(rows.filter(r => r[1] === url.host).map(r => r[4]), [String(child.pid)]);
      assert.ok(rows.every(r => r[4] !== String(child.pid) || r[1] === url.host));
      host.port = Number(port);
      return { baseURL: url.origin, target, version, workspace: options.cwd, upgradeFrom: runtime.upgradeFrom };
    },
    async stop() {
      if (!child) return;
      const earlyExit = child.exitCode !== null || child.signalCode !== null;
      if (!earlyExit && child.pid) child.kill();
      await exited;
      child = null;
      const host = result.hosts.at(-1);
      host.closed = true;
      host.released = !listeners(options).some(r => r[1] === `127.0.0.1:${port}`);
      assert.ok(host.released, 'Host port still in use');
      assert.ok(!earlyExit, 'Unexpected Host exit');
    },
  };
}
