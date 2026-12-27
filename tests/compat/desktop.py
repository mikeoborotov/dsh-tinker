"""Pinned Windows Desktop payloads. Never run an installer or repair a cache in place."""

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import struct
import subprocess
import tempfile
from time import monotonic
from urllib.request import urlopen


DESKTOP = json.loads(Path(__file__).with_suffix('.json').read_bytes())
EXE = 'DeepSeek Harness.exe'
ASAR = 'resources/app.asar'
CLI = 'dsh/node_modules/@deepseek-ai/dsh/lib/bin.js'
PNPM = 'resources/runtime/primary-runtime/dependencies/pnpm/bin/pnpm.mjs'
CUA = 'resources/app.asar.unpacked/dsh/node_modules/@deepseek-ai/dsh-cua-windows'


def _check(actual, expected, label):
    if actual != expected:
        raise ValueError(f'Desktop {label}: expected {expected}, got {actual}')


def _sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def _signature(path, version):
    # Only on first acquisition. Windows may consult the certificate authority.
    script = r"""
    $ErrorActionPreference = 'Stop'
    $file = Get-Item -LiteralPath $env:VERIFY_FILE
    $auth = Get-AuthenticodeSignature -LiteralPath $file.FullName
    if ($auth.Status -ne 'Valid' -or
        $auth.SignerCertificate.Subject -notlike '*Hangzhou DeepSeek Artificial Intelligence Co., Ltd.*' -or
        $file.VersionInfo.ProductName -ne 'DeepSeek Harness' -or
        $file.VersionInfo.FileVersion -ne $env:VERIFY_VERSION) { throw 'Unexpected Desktop signature or version' }
    """
    subprocess.run(['pwsh', '-NoProfile', '-NonInteractive', '-Command', script],
                   env=dict(os.environ, VERIFY_FILE=str(path), VERIFY_VERSION=version),
                   timeout=90, check=True)


def _extract(stage, version, ref):
    installer = stage / 'installer.exe'
    archive = stage / 'app-64.7z'
    payload = stage / 'app'
    start = monotonic()
    with urlopen(ref['source'], timeout=90) as response, installer.open('xb') as out:
        _check(response.url, ref['source'], 'download URL')
        while chunk := response.read(1024 * 1024):
            if out.tell() + len(chunk) > ref['installerBytes']:
                raise ValueError('Oversized Desktop installer')
            out.write(chunk)
    seconds = round(monotonic() - start, 2)
    _check(installer.stat().st_size, ref['installerBytes'], 'installer size')
    _check(_sha(installer), ref['installerSha256'], 'installer digest')
    _signature(installer, version)
    subprocess.run(['7z', 'e', installer, archive.name, '-r', f'-o{stage}', '-aos', '-bso0'],
                   timeout=180, check=True)
    _check(_sha(archive), ref['archiveSha256'], 'embedded archive digest')
    subprocess.run(['7z', 'x', archive, f'-o{payload}', '-aos', '-bso0'], timeout=300, check=True)
    _signature(payload / EXE, version)
    return payload, seconds


def _metadata(path):
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError(f'Linked Desktop cache path: {path}')
    return info


def _inventory(root):
    hashes = {}
    size = 0
    pending = [root]
    while pending:
        for path in pending.pop().iterdir():
            info = _metadata(path)
            if stat.S_ISDIR(info.st_mode):
                pending.append(path)
            elif stat.S_ISREG(info.st_mode) and info.st_nlink == 1:
                hashes[path.relative_to(root).as_posix()] = _sha(path)
                size += info.st_size
            else:
                raise ValueError(f'Unexpected Desktop cache entry: {path}')
    digest = hashlib.sha256()
    for name in sorted(hashes):
        digest.update(name.encode('utf-8') + b'\0' + bytes.fromhex(hashes[name]))
    return hashes, size, digest.hexdigest()


def _verify_asar(path, version, ref):
    # These are virtual paths inside Electron's ASAR, not OS files.
    with path.open('rb') as stream:
        _, header_size, _, json_size = struct.unpack('<4I', stream.read(16))
        index = json.loads(stream.read(json_size))

        def read(name):
            entry = index
            for part in name.split('/'):
                entry = entry['files'][part]
            stream.seek(8 + header_size + int(entry['offset']))
            return stream.read(entry['size'])

        for name in ('package.json', 'dsh/node_modules/@deepseek-ai/dsh/package.json'):
            _check(json.loads(read(name))['version'], version, name)
        _check(hashlib.sha256(read(CLI)).hexdigest(), ref['cliSha256'], 'CLI digest')


def _verify(root, version, ref, *, fresh=False):
    hashes, size, digest = _inventory(root)
    _check(len(hashes), ref['extractedFiles'], 'file count')
    _check(size, ref['extractedBytes'], 'extracted size')
    for name, key in ((EXE, 'exeSha256'), (ASAR, 'asarSha256'), (PNPM, 'pnpmSha256')):
        _check(hashes.get(name), ref[key], name)
    _verify_asar(root / ASAR, version, ref)
    # A new pin can only be measured from a newly verified signed installer.
    if not fresh or 'treeSha256' in ref:
        _check(digest, ref.get('treeSha256'), 'tree digest')
    return digest


def for_run(entry: dict, version: str, scratch: Path) -> dict:
    # The Windows helper can write a log beside its executable even on a Web-only run.
    # Keep the verified cache immutable. Never exclude the log from integrity checks.
    root = Path(entry['exe']).parent
    if not (root / CUA).is_dir():
        return entry
    target = scratch / 'apps' / version
    shutil.copytree(root, target, symlinks=True, copy_function=shutil.copyfile)
    _verify(target, version, DESKTOP[version])
    return dict(entry, exe=str(target / EXE), cli=str(target / ASAR / CLI), pnpm=str(target / PNPM))


def prepare(version: str, cache: Path, offline: bool) -> dict:
    """Return verified entry points. A miss in offline mode must not touch the cache."""
    if version not in DESKTOP or not re.fullmatch(r'\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?', version):
        raise ValueError(f'Unpinned Desktop version: {version}')
    if not cache.is_absolute() or '..' in cache.parts or cache.drive.startswith('\\\\'):
        raise ValueError('Desktop cache must be an absolute local path')
    ref = DESKTOP[version]
    root = cache / version
    hit = True
    download_seconds = 0
    for path in [*reversed(root.parents), root]:
        try:
            info = _metadata(path)
        except FileNotFoundError:
            hit = False
            break
        if not stat.S_ISDIR(info.st_mode):
            raise NotADirectoryError(path)
    if hit:
        digest = _verify(root, version, ref)
    elif offline:
        raise FileNotFoundError(f'Desktop {version} is not cached (offline)')
    else:
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='.stage-', dir=cache) as stage:
            payload, download_seconds = _extract(Path(stage), version, ref)
            digest = _verify(payload, version, ref, fresh=True)
            # Atomic on this volume; on Windows rename refuses any existing destination.
            payload.rename(root)
    return {'exe': str(root / EXE), 'cli': str(root / ASAR / CLI), 'pnpm': str(root / PNPM),
            'downloadBytes': 0 if hit else ref['installerBytes'], 'downloadSeconds': download_seconds, 'hit': hit,
            'source': ref['source'], 'sha256': ref['installerSha256'], 'treeSha256': digest}
