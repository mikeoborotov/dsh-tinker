"""Windows x64 Web fixture for the broken upstream 0.2.3-alpha.1 npm distribution.

web-lock.json is npm's v3 lock (install --package-lock-only --ignore-scripts
@deepseek-ai/dsh@0.2.3-alpha.1), omitting non-resolution metadata. web-tag.json
pins the seven ESM dependencies at the matching upstream commit. The stock CLI
is never patched. A passing test on the separate fixture is NOT a stock pass.
"""

import base64
import hashlib
import io
import json
import os
import shutil
import stat
import subprocess
import tarfile
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

VERSION = '0.2.3-alpha.1'
TREE_SHA256 = '0ac41dd64250f048dab156c7e55169e5ed418d5b68dc25b958e168b239ffe3ca'
LOCK = Path(__file__).with_name('web-lock.json')
TAG = Path(__file__).with_name('web-tag.json')
CLI = Path('node_modules/@deepseek-ai/dsh/lib/bin.js')
ERROR = "The requested module '@deepseek-ai/cordis-plugin-loader' does not provide an export named 'EntryValidationError'"
REGISTRY = 'https://registry.npmjs.org/'


def _check(ok, message):
    if not ok:
        raise RuntimeError(message)


def _sha(path):
    # Checkouts can use CRLF, but the cached lock and recorded input hashes use LF.
    if path in (LOCK, TAG):
        return hashlib.sha256(path.read_bytes().replace(b'\r\n', b'\n')).hexdigest()
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def _digest(root):
    # Windows enumeration already has the attributes. Avoid extra stat calls on
    # every one of the stock and fixture trees' 200k+ files. Never follow links.
    _check(root.resolve(strict=True) == root, 'Unexpected Web cache root')
    files = []
    pending = [root]
    while pending:
        with os.scandir(pending.pop()) as items:
            for entry in items:
                info = entry.stat(follow_symlinks=False)
                _check(not info.st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT, 'Link in Web cache')
                if stat.S_ISDIR(info.st_mode):
                    pending.append(entry.path)
                else:
                    _check(stat.S_ISREG(info.st_mode), 'Unexpected Web cache entry')
                    files.append(Path(entry.path))
    h = hashlib.sha256()
    files.sort()
    with ThreadPoolExecutor(8) as pool:
        for offset in range(0, len(files), 2048):
            batch = files[offset:offset+2048]
            for path, digest in zip(batch, pool.map(_sha, batch)):
                h.update(path.relative_to(root).as_posix().encode() + b'\0' + bytes.fromhex(digest))
    return h.hexdigest()


def _environment(base, node):
    env = {k: os.environ[k] for k in ('SystemRoot', 'WINDIR', 'ComSpec')}
    for key, sub in {'HOME': 'home', 'USERPROFILE': 'home', 'APPDATA': 'roaming',
                     'LOCALAPPDATA': 'local', 'TMP': 'tmp', 'TEMP': 'tmp', 'DSH_HOME': 'dsh',
                     'DSH_AGENTS_HOME': 'agents', 'NPM_CONFIG_CACHE': 'npm-cache'}.items():
        (base / sub).mkdir(exist_ok=True)
        env[key] = str(base / sub)
    env.update(PATH=os.pathsep.join([str(node.parent), str(Path(env['WINDIR']) / 'System32')]),
               HOMEDRIVE=base.drive, HOMEPATH=env['HOME'][len(base.drive):], DSH_TELEMETRY_DISABLED='1',
               NPM_CONFIG_IGNORE_SCRIPTS='true', NPM_CONFIG_UPDATE_NOTIFIER='false',
               NPM_CONFIG_USERCONFIG=str(base / 'npmrc'), NPM_CONFIG_GLOBALCONFIG=str(base / 'globalnpmrc'))
    return env


def _install(stock, node, env):
    lock = json.loads(LOCK.read_bytes())['packages']
    stock.mkdir()
    (stock / 'package.json').write_text(json.dumps({**lock.pop(''), 'private': True}), encoding='utf8')
    (stock / 'package-lock.json').write_bytes(LOCK.read_bytes().replace(b'\r\n', b'\n'))
    # Seed only verified tarballs from the ordinary npm cache; npm writes to a private cache.
    imported = 0
    missing = set()
    for key, pkg in lock.items():
        name = key.split('node_modules/')[-1]
        expected = f"{REGISTRY}{name}/-/{name.split('/')[-1]}-{pkg['version']}.tgz"
        sri = pkg['integrity']
        _check(pkg['resolved'] == expected and sri.startswith('sha512-'), f'Bad lock entry: {key}')
        digest = base64.b64decode(sri[7:], validate=True).hex()
        relative = Path('_cacache/content-v2/sha512') / digest[:2] / digest[2:4] / digest[4:]
        old = Path(os.environ['LOCALAPPDATA']) / 'npm-cache' / relative
        new = Path(env['NPM_CONFIG_CACHE']) / relative
        if old.is_file() and not new.exists():
            data = old.read_bytes()
            if hashlib.sha512(data).hexdigest() == digest:
                new.parent.mkdir(parents=True, exist_ok=True)
                new.write_bytes(data)
                imported += len(data)
        if not new.exists():
            missing.add(new)
    subprocess.run([node, node.parent / 'node_modules/npm/bin/npm-cli.js', 'ci', '--ignore-scripts',
                    '--prefer-offline', '--no-fund', '--no-audit', '--no-bin-links', '--no-progress',
                    '--fetch-retries=1', '--fetch-timeout=90000', '--registry=' + REGISTRY],
                   cwd=stock, env=env, check=True, timeout=600, stdout=subprocess.DEVNULL)
    for key, pkg in lock.items():
        file = stock / key / 'package.json'
        if not file.exists() and pkg.get('optional'):
            continue
        actual = json.loads(file.read_bytes())
        name = key.split('node_modules/')[-1]
        _check((actual['name'], actual['version']) == (name, pkg['version']), f'Wrong npm package: {key}')
        if name.startswith('@deepseek-ai/dsh'):
            _check(actual['version'] == VERSION, f'Unexpected DSH version: {key}')
    return imported, sum(p.stat().st_size for p in missing if p.is_file())


def _inputs(work, tag):
    seed = os.environ.get('TINKER_WEB_SEED')
    downloads = {}
    source = f"https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/{tag['commit']}/"

    def load(name, url):
        if seed and (Path(seed) / name).is_file():
            return (Path(seed) / name).read_bytes()
        with urllib.request.urlopen(url, timeout=45) as response:
            contents = response.read()
            downloads[name] = len(contents)
            return contents

    def fetch(item):
        name, digest = item
        data = load(name, source + name)
        _check(hashlib.sha256(data).hexdigest() == digest, f'Wrong source: {name}')
        target = work / 'compile' / name
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(data)

    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, tag['sources'].items()))
    ts = tag['typescript']
    data = load('typescript.tgz', f"{REGISTRY}typescript/-/typescript-{ts['version']}.tgz")
    _check('sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode() == ts['integrity'],
           'TypeScript SRI mismatch')
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        (work / 'typescript.cjs').write_bytes(archive.extractfile('package/lib/typescript.js').read())
        for entry in archive:
            name = Path(entry.name).name
            if entry.name == 'package/lib/' + name and name.startswith('lib.') and name.endswith('.d.ts'):
                (work / name).write_bytes(archive.extractfile(entry).read())
    return sum(downloads.values())


def _build(work, fixture, tag, node, env):
    esbuild = Path(__file__).resolve().parents[2] / 'node_modules/@esbuild/win32-x64/esbuild.exe'
    _check(_sha(esbuild) == tag['esbuildSHA256'], 'Expected the project lockfile version of esbuild')
    downloaded = _inputs(work, tag)
    compiler = "const ts=require('./typescript.cjs');ts.executeCommandLine(ts.sys,()=>{},process.argv.slice(1))"
    for folder, spec in tag['outputs'].items():
        path = Path('compile/vendor') / folder
        config = path / 'tsconfig.json'
        subprocess.run([node, '-e', compiler, '--', '--project', config, '--noCheck', '--pretty', 'false',
                        '--types', ' '], env=env, cwd=work, check=True, timeout=45)
        module = fixture / 'node_modules' / spec['name']
        shutil.copytree(work / path, module, ignore=shutil.ignore_patterns('lib', '*.tsbuildinfo'))
        for entry, digest in spec['entries'].items():
            out = module / entry
            subprocess.run([esbuild, path / 'lib/types/index.js', '--bundle', '--platform=node',
                            '--format=esm', '--target=es2024', '--packages=external', '--external:@deepseek-ai/*',
                            '--log-level=error', f'--tsconfig={config}', f'--outfile={out}'],
                           env=env, cwd=work, check=True, timeout=30)
            _check(_sha(out) == digest, f'Unexpected tag build: {folder}/{entry}')
    return downloaded


def _prepare(work, node, tag):
    env = _environment(work, node)
    root = work / 'release'
    root.mkdir()
    stock, fixture = root / 'stock', root / 'fixture'
    imported, downloaded = _install(stock, node, env)
    probe = subprocess.run([node, '--expose-internals', stock / CLI, 'plugin', '--profile', 'web', 'list'],
                           cwd=work, env={**env, 'NPM_CONFIG_OFFLINE': 'true'}, capture_output=True, timeout=45)
    _check(probe.returncode == 1 and ERROR.encode() in probe.stderr and b'dsh-app-boot' in probe.stderr,
           'Unexpected stock CLI result; review upstream before using the separate tag build')
    scope = stock / 'node_modules/@deepseek-ai'
    omit = {s['name'].split('/')[-1] for s in tag['outputs'].values()}
    shutil.copytree(stock, fixture, ignore=lambda directory, _: omit if Path(directory) == scope else set())
    downloaded += _build(work, fixture, tag, node, env)
    return {'importedBytes': imported, 'payloadBytes': downloaded, 'stockFailure': ERROR, 'stockExit': probe.returncode,
            'sha256': _digest(root), 'lockSHA256': _sha(LOCK), 'tagSHA256': _sha(TAG)}


def prepare(version: str, cache: Path, offline: bool) -> dict:
    """Prepare once, verify and reuse thereafter. Never access the network on a hit."""
    _check(version == VERSION and cache.is_absolute(), 'Expected 0.2.3-alpha.1 and absolute cache root')
    root = cache / version
    _check(root.resolve() == root, 'Unexpected link in Web cache path')
    node = Path(shutil.which('node.exe') or 'node.exe').resolve(strict=True)
    tag = json.loads(TAG.read_bytes())
    hit = root.exists()
    if hit:
        meta = json.loads((root / 'proof.json').read_bytes())
        _check(meta['lockSHA256'] == _sha(LOCK) and meta['tagSHA256'] == _sha(TAG)
               and meta['stockFailure'] == ERROR and meta['sha256'] == TREE_SHA256 == _digest(root / 'release'),
               'Web cache changed; inspect it before re-preparing')
    else:
        _check(not offline, 'Web cache miss in offline mode')
        cache.mkdir(exist_ok=True, parents=True)
        with tempfile.TemporaryDirectory(prefix='.web-', dir=cache) as tmp:
            work = Path(tmp)
            meta = _prepare(work, node, tag)
            _check(meta['sha256'] == TREE_SHA256, 'Unexpected alpha.1 Web tree; inspect the pinned inputs')
            ready = work / 'ready'
            ready.mkdir()
            (ready / 'proof.json').write_text(json.dumps(meta, indent=2), encoding='utf8')
            (work / 'release').rename(ready / 'release')
            ready.rename(root)
    return {**meta, 'exe': str(node), 'cli': str(root / 'release/fixture' / CLI),
            'stockCli': str(root / 'release/stock' / CLI), 'kind': 'npm+tag', 'hit': hit,
            'source': f'{REGISTRY}@deepseek-ai/dsh/-/dsh-{version}.tgz',
            'sourceTag': 'https://github.com/deepseek-ai/deepseek-harness/tree/' + tag['commit'],
            'downloadBytes': 0 if hit else meta['payloadBytes']}
