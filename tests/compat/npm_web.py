"""Pinned, unmodified Windows npm Web distributions, with a shared SHA-512 cache.

Each lock originates from npm 11's package-lock-only resolution of exactly
@deepseek-ai/dsh@<version>. Keep dependency, peer, optional/platform and integrity
fields; npm ci runs with no scripts or bin links. The registry URL is canonical.
Store the first graph once, then append key removals and replacements. $DSH and
$vendor factor out repeated DSH and Cordis versions; tarball SRIs stay per release.
Change VERSIONS only by appending, and check the expanded graph and tree hashes.
"""

import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from threading import Lock
from urllib.request import urlopen

from web import CLI, REGISTRY, _check, _digest, _environment

VERSIONS = tuple(f'0.2.1-alpha.{n}' for n in range(1, 6)) + (
    '0.2.1-rc.4', '0.2.2-alpha.2', '0.2.2-rc.4', '0.4.0-alpha.3', '0.4.1-alpha.2')
PINS = Path(__file__).with_name('npm-locks.json')
BUCKETS = [Lock() for _ in range(64)]


def _name(key):
    return key.split('node_modules/')[-1]


def _url(name, version):
    return f"{REGISTRY}{name}/-/{name.split('/')[-1]}-{version}.tgz"


def _supports(pkg, key, value):
    values = pkg.get(key, [])
    return f'!{value}' not in values and (value in values or all(v.startswith('!') for v in values))


def _payloads(packages, shared):
    """Fetch each missing archive once. npm ci itself always runs offline."""
    def fetch(item):
        hexdigest, url = item
        rel = Path('_cacache/content-v2/sha512') / hexdigest[:2] / hexdigest[2:4] / hexdigest[4:]
        path = shared / rel
        with BUCKETS[int(hexdigest[:2], 16) % len(BUCKETS)]:
            _check(path.resolve() == path, 'Redirected npm content path')
            if path.exists():
                _check(hashlib.sha512(path.read_bytes()).hexdigest() == hexdigest, 'Corrupt shared npm archive')
                return 0
            previous = Path(os.environ['LOCALAPPDATA']) / 'npm-cache' / rel
            data = previous.read_bytes() if previous.is_file() else b''
            downloaded = 0
            if not data or hashlib.sha512(data).hexdigest() != hexdigest:
                with urlopen(url, timeout=90) as response:
                    _check(response.url == url, 'Unexpected npm redirect')
                    data = response.read()
                _check(hashlib.sha512(data).hexdigest() == hexdigest, f'SRI mismatch: {url}')
                downloaded = len(data)
            path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
                tmp.write(data)
            Path(tmp.name).rename(path)
            return downloaded

    unique = {}
    for key, pkg in packages.items():
        if not key or not (_supports(pkg, 'os', 'win32') and _supports(pkg, 'cpu', 'x64')):
            continue
        url = _url(_name(key), pkg['version'])
        sri = pkg['integrity']
        digest = base64.b64decode(sri.removeprefix('sha512-'), validate=True)
        _check(pkg['resolved'] == url and sri.startswith('sha512-') and len(digest) == 64, 'Invalid npm pin')
        unique[digest.hex()] = url
    with ThreadPoolExecutor(8) as pool:
        return sum(pool.map(fetch, unique.items()))


def _lock(version):
    # npm-locks.json stores the first npm v3 graph and the changes between
    # successive releases. The expanded graph is pinned independently for each.
    _check(version in VERSIONS, 'Unknown npm version')
    pins = json.loads(PINS.read_bytes())
    packages = {}
    for v in VERSIONS:
        spec = pins[v]
        for key in spec['remove']:
            del packages[key]
        packages.update(spec['packages'])
        if v == version:
            break
    for key, pkg in packages.items():
        name = _name(key)
        if name.startswith('@deepseek-ai/dsh'):
            pkg.update(version=version, integrity=spec['integrities'][name.split('/')[-1]])
            for field in ('dependencies', 'optionalDependencies', 'peerDependencies'):
                for dep, value in pkg.get(field, {}).items():
                    if value == '$vendor':
                        pkg[field][dep] = spec['vendor'][dep]
                    elif value == '$DSH':
                        pkg[field][dep] = version
        pkg['resolved'] = _url(name, pkg['version'])
    raw = json.dumps(packages, sort_keys=True, separators=(',', ':')).encode()
    _check(hashlib.sha256(raw).hexdigest() == spec['lockSha256'], 'Expanded npm lock mismatch')
    packages[''] = dict(name='dsh-web-compat', version='0.0.0', dependencies={'@deepseek-ai/dsh': version})
    return packages, spec


def _install(work, shared, node, packages, pnpm):
    env = _environment(work, node)
    env.update(NPM_CONFIG_CACHE=str(shared), NPM_CONFIG_OFFLINE='true',
               PNPM_CONFIG_OFFLINE='true', PNPM_HOME=str(work / 'pnpm'))
    release = work / 'release'
    release.mkdir()
    lock = dict(name='dsh-web-compat', version='0.0.0', lockfileVersion=3, requires=True, packages=packages)
    (release / 'package.json').write_bytes(json.dumps({**packages[''], 'private': True}).encode())
    (release / 'package-lock.json').write_bytes(json.dumps(lock, sort_keys=True).encode())
    npm = node.parent / 'node_modules/npm/bin/npm-cli.js'
    subprocess.run([node, npm, 'ci', '--offline', '--ignore-scripts', '--no-fund', '--no-audit',
                    '--no-bin-links', '--no-progress', '--registry=' + REGISTRY],
                   env=env, cwd=release, check=True, timeout=900, stdout=subprocess.DEVNULL)
    for key, pkg in packages.items():
        file = release / key / 'package.json'
        if not key or (not file.exists() and pkg.get('optional')):
            continue
        actual = json.loads(file.read_bytes())
        _check((actual['name'], actual['version']) == (_name(key), pkg['version']), f'Wrong npm package: {key}')
    # The stock npm CLI forwards list to pnpm. Only the verified package manager
    # is borrowed from Desktop; Host, Web and every DSH dependency come from npm.
    probe_js = """
        import { pathToFileURL } from 'node:url';
        const [cli, pnpm] = process.argv.slice(1);
        process.argv = [process.execPath, cli, 'plugin', '--profile', 'web', 'list'];
        const { runCli } = await import(pathToFileURL(cli).href);
        await runCli({ packageManager: {
          command: process.execPath, args: ['--expose-internals', pnpm], env: {}
        } });
    """
    probe = subprocess.run([node, '--expose-internals', '--input-type=module', '-e', probe_js,
                            release / CLI, pnpm], cwd=work, env=env, capture_output=True, timeout=90)
    _check(probe.returncode == 0, f'Stock npm Web plugin list returned {probe.returncode}')
    return release


def prepare(version: str, cache: Path, offline: bool, *, pnpm=None, scratch=None) -> dict:
    """Use a verified local release, or acquire only missing npm tarballs."""
    _check(version in VERSIONS and cache.is_absolute(), 'Expected pinned version and absolute cache root')
    root = cache / version
    _check(root.resolve() == root and not cache.drive.startswith('\\\\'), 'Redirected npm Web path')
    node = Path(shutil.which('node.exe') or 'node.exe').resolve(strict=True)
    packages, pins = _lock(version)
    hit = root.exists()
    downloaded = 0
    if hit:
        digest = _digest(root)
        _check(digest == pins.get('treeSha256'), f'Cached npm Web tree mismatch: {version}')
    else:
        _check(not offline, f'No cached npm Web {version} in offline mode')
        _check(pnpm and Path(pnpm).is_absolute() and Path(pnpm).is_file(), 'Verified pnpm required')
        shared = cache.parent / 'npm-cache'
        _check(shared.resolve() == shared, 'Redirected shared npm cache')
        cache.mkdir(exist_ok=True, parents=True)
        shared.mkdir(exist_ok=True)
        downloaded = _payloads(packages, shared)
        with tempfile.TemporaryDirectory(prefix='.npm-', dir=cache) as tmp:
            release = _install(Path(tmp), shared, node, packages, pnpm)
            digest = _digest(release)
            if 'treeSha256' in pins:
                _check(digest == pins['treeSha256'], f'Unexpected npm Web tree: {version}')
            release.rename(root)
    # As on Desktop, the Windows helper can create a log beside its executable.
    if scratch is not None and (root / 'node_modules/@deepseek-ai/dsh-cua-windows').is_dir():
        target = scratch / 'apps' / version
        shutil.copytree(root, target, symlinks=True, copy_function=shutil.copyfile)
        _check(_digest(target) == digest, f'Temporary npm Web tree mismatch: {version}')
        root = target
    return dict(kind='npm', exe=str(node), cli=str(root / CLI), source=_url('@deepseek-ai/dsh', version),
                sha256=digest, hit=hit, downloadBytes=downloaded)
