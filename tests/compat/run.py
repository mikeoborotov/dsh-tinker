"""Run the Windows Host/Web compatibility suite against one immutable Tinker archive."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
from time import monotonic

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
WEB = '0.2.3-alpha.1'
PNPM_SOURCE = '0.2.3-alpha.2'
PILOT = [f'0.2.3-alpha.{i}' for i in range(1, 5)]
# The stock 0.2.2-alpha.2 settings service rejects a first-run acknowledgement
# even without Tinker. Test the upgrade path, not a forged acknowledgement.
UPGRADES = {'0.2.2-alpha.2': '0.2.1-rc.4'}


def catalog():
    from desktop import DESKTOP
    from npm_web import VERSIONS
    sources = {v: 'desktop' for v in DESKTOP}
    for version in [*VERSIONS, WEB]:
        if version in sources:
            raise ValueError(f'Ambiguous source for {version}')
        sources[version] = 'npm+tag' if version == WEB else 'npm'
    return sources


def series_versions(series):
    def key(version):
        base, _, suffix = version.partition('-')
        name, _, number = suffix.partition('.')
        return (*map(int, base.split('.')), {'alpha': 0, 'rc': 1, '': 2}[name], int(number or 0))
    return sorted((v for v in catalog() if v.startswith(series + '.')), key=key)


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def offline_guard(event, args):
    # Scope: the Python distribution preparer. Edge separately permits the test origin only.
    if event in ('socket.connect', 'socket.getaddrinfo', 'urllib.Request'):
        raise PermissionError('Network access during offline preparation')


def artifact(path, expected):
    path = path.resolve(strict=True)
    sha = hashlib.sha256(path.read_bytes()).hexdigest()
    if not expected:
        expected = Path(str(path) + '.sha256').read_text('utf-8').split()[0]
    if sha != expected.lower():
        raise ValueError('Archive SHA-256 mismatch')
    files = {}
    with tarfile.open(path, 'r:gz') as archive:
        for item in archive:
            name = item.name.removeprefix('package/')
            if (not item.isfile() or name == item.name or name in files or
                    re.search(r'[\\:]', name) or set(name.split('/')) & {'', '.', '..'}):
                raise ValueError('Unexpected archive member')
            files[name] = hashlib.sha256(archive.extractfile(item).read()).hexdigest()
        manifest = json.load(archive.extractfile('package/package.json'))
        if manifest['name'] != 'dsh-tinker' or manifest.get('dependencies'):
            raise ValueError('Expected a standalone stable dsh-tinker archive')
    return dict(archive=str(path), sha256=sha, version=manifest['version'], files=files)


def prepare(version, cache, offline, kind, pnpm=None, scratch=None):
    start = monotonic()
    try:
        if kind == 'npm+tag':
            from web import prepare as load
        elif kind == 'npm':
            from npm_web import prepare as load
        else:
            from desktop import prepare as load
        if kind != 'desktop' and not pnpm:
            raise RuntimeError('Missing verified pnpm carrier')
        if kind == 'npm':
            runtime = load(version, cache, offline, pnpm=pnpm, scratch=scratch)
        else:
            runtime = load(version, cache, offline)
        if kind != 'desktop':
            runtime['pnpm'] = pnpm
        runtime.setdefault('kind', 'desktop')
        if runtime['kind'] != kind:
            raise RuntimeError('Unexpected DSH distribution')
        if offline and (not runtime['hit'] or runtime['downloadBytes'] != 0):
            raise RuntimeError('Offline cache contract failed')
        if kind == 'desktop' and scratch is not None:
            from desktop import for_run
            runtime = for_run(runtime, version, scratch)
    except Exception as exc:
        # Never silently skip a missing runtime, or mark an infrastructure failure as a plugin failure.
        runtime = dict(kind=kind, error=type(exc).__name__ + ': ' + str(exc)[:300], hit=False, downloadBytes=None)
    runtime.update(version=version, seconds=round(monotonic() - start, 2))
    print(version, kind, runtime.get('error', 'cache hit' if runtime['hit'] else 'prepared'),
          runtime['seconds'], 's', flush=True)
    return runtime


def prepare_all(requested, sources, cache, offline, workers, scratch=None):
    pending = requested.copy()
    prepared = {}
    pnpm = None
    if any(sources[v] != 'desktop' for v in requested):
        # A cold npm preflight must never execute an unverified pnpm, even if its
        # carrier would normally come last in version order. Verify it only once.
        carrier = prepare(PNPM_SOURCE, cache, offline, 'desktop', scratch=scratch)
        prepared[PNPM_SOURCE] = carrier
        pnpm = carrier.get('pnpm')
        if PNPM_SOURCE in pending:
            pending.remove(PNPM_SOURCE)
    # Schedule the double-tree verification first; keep report rows in request order.
    pending.sort(key=lambda v: v != WEB)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for entry in pool.map(lambda v: prepare(v, cache, offline, sources[v], pnpm, scratch), pending):
            prepared[entry['version']] = entry
    return prepared


def browser_tests(report, scratch, workers, count):
    import win32job
    import win32api
    import win32con
    # Keep the entire process tree in a Windows job, including pnpm, Edge and both Hosts.
    job = win32job.CreateJobObject(None, '')
    key = win32job.JobObjectExtendedLimitInformation
    info = win32job.QueryInformationJobObject(job, key)
    info['BasicLimitInformation']['LimitFlags'] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(job, key, info)
    node = Path(shutil.which('node')).resolve()
    system = Path(os.environ['SystemRoot'])
    edge = next((p for key in ('ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA') if key in os.environ
                 if (p := Path(os.environ[key])/'Microsoft/Edge/Application/msedge.exe').is_file()), None)
    if not edge:
        raise FileNotFoundError('Microsoft Edge not found')
    local = scratch/'AppData/Local'
    tmp = local/'Temp'
    roaming = scratch/'AppData/Roaming'
    for subdir in (tmp, roaming):
        subdir.mkdir(parents=True)
    env = dict(SystemRoot=str(system), WINDIR=str(system), ComSpec=str(system/'System32/cmd.exe'),
               PATH=str(node.parent) + ';' + str(system/'System32'), TEMP=str(tmp), TMP=str(tmp),
               USERPROFILE=str(scratch), HOME=str(scratch), APPDATA=str(roaming),
               LOCALAPPDATA=str(local), COMPAT_REPORT=str(report), COMPAT_WORKERS=str(workers),
               COMPAT_EDGE=str(edge))
    cmd = [node, REPO/'node_modules/@playwright/test/cli.js', 'test', '-c', HERE/'playwright.config.mjs']
    with (report/'runner.log').open('wb') as log, subprocess.Popen(
            cmd, cwd=REPO, env=env, stdout=log, stderr=subprocess.STDOUT) as proc:
        try:
            handle = win32api.OpenProcess(win32con.PROCESS_SET_QUOTA | win32con.PROCESS_TERMINATE, False, proc.pid)
            win32job.AssignProcessToJobObject(job, handle)
            handle.Close()
            return proc.wait(timeout=60 + count * 170)
        finally:
            job.Close()
            if proc.poll() is None:
                proc.kill()


def remove_profiles(parent, scratch):
    # Never follow junctions (including pnpm links) or remove a pre-existing directory.
    if scratch.resolve(strict=True) != scratch or scratch.parent != parent or not scratch.name.startswith('qa-'):
        raise ValueError('Unexpected scratch path')
    def check(folder):
        for entry in folder.iterdir():
            if entry.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                if not (entry.is_junction() or entry.is_symlink()):
                    raise ValueError('Unexpected reparse point')
                continue
            if entry.is_dir():
                check(entry)
    check(scratch)
    shutil.rmtree(scratch)  # Python 3.12 does not descend into directory junctions on Windows.


def summarize(report, rows):
    results = report/'playwright.json'
    data = json.loads(results.read_bytes()) if results.is_file() else {}
    specs = {s['title']: s for suite in data.get('suites', []) for s in suite.get('specs', [])}
    for row in rows:
        if row.get('error'):
            row.update(status='blocked', stage='prepare')
            continue
        version = row['version']
        details = report/f'{version}.json'
        if details.is_file():
            row.update(json.loads(details.read_bytes()))
        spec = specs.get(f"{version} ({row['kind']})")
        row['status'] = 'failed'
        if spec:
            result = spec['tests'][0]['results'][0]
            row['testSeconds'] = result['duration'] / 1000
            row['steps'] = [dict(title=s['title'], passed='error' not in s) for s in result.get('steps', [])]
            if result['status'] == 'passed' and row.get('stage') == 'complete':
                row['status'] = 'passed'


def run(args):
    start = monotonic()
    sources = catalog()
    requested = series_versions(args.series) if args.series else list(dict.fromkeys(args.versions))
    if not requested or set(requested) - sources.keys():
        raise ValueError('Select a nonempty series or exact pinned DSH versions')
    plugin = artifact(args.archive, args.sha256)
    root = Path(os.environ['LOCALAPPDATA']).resolve() / 'TinkerQA'
    for folder in [root, root/'versions', root/'runs', root/'profiles']:
        folder.mkdir(exist_ok=True)
        if folder.resolve() != folder:
            raise ValueError('Refusing redirected QA storage')
    report = root/'runs'/datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    report.mkdir()
    print('Local report:', report, flush=True)
    print('Requested:', ', '.join(requested), flush=True)
    upgrades = {} if args.fresh else {v: UPGRADES[v] for v in requested if v in UPGRADES}
    needed = list(dict.fromkeys([*requested, *upgrades.values()]))
    scratch = Path(tempfile.mkdtemp(prefix='qa-', dir=root/'profiles'))
    versions, rows = [], []
    summary = dict(tinker=plugin['version'], sha256=plugin['sha256'], offline=args.offline,
                   workers=args.workers, versions=rows)
    try:
        prepared = prepare_all(needed, sources, root/'versions', args.offline, args.workers, scratch=scratch)
        elapsed = round(monotonic() - start, 2)
        summary.update(prepareSeconds=elapsed, downloads={v: data['downloadBytes'] for v, data in prepared.items()})
        for v in requested:
            entry = prepared[v]
            if v in upgrades:
                previous = prepared[upgrades[v]]
                entry['upgradeFrom'] = upgrades[v]
                if 'error' in previous:
                    entry.setdefault('error', f"Cannot prepare {upgrades[v]} for the upgrade: {previous['error']}")
                elif 'error' not in entry:
                    if previous['exe'] != entry['exe'] or previous['kind'] != entry['kind'] or entry['kind'] != 'npm':
                        raise ValueError('Expected two npm releases using the same Node runtime')
                    entry['previousCli'] = previous['cli']
            row = {k: entry[k] for k in ('version', 'kind', 'hit', 'source', 'sha256', 'downloadBytes',
                                         'treeSha256', 'sourceTag', 'stockFailure', 'downloadSeconds', 'upgradeFrom',
                                         'seconds', 'error') if k in entry}
            rows.append(row)
            if 'error' not in entry:
                versions.append(dict(entry, home=str(scratch/v)))
        write(report/'plan.json', dict(versions=versions, artifact=plugin))
        t = monotonic()
        code = browser_tests(report, scratch, args.workers, len(versions)) if versions else 1
        summary.update(testSeconds=round(monotonic()-t, 2), playwrightExitCode=code)
        summarize(report, rows)
        summary['exitCode'] = int(bool(code) or any(row['status'] != 'passed' for row in rows))
    finally:
        try:
            remove_profiles(root/'profiles', scratch)
        finally:
            summary.update(totalSeconds=round(monotonic()-start, 2), profilesRemoved=not scratch.exists())
            write(report/'summary.json', summary)
    for row in rows:
        print(row['version'], row['status'], row.get('stage', 'browser'), row.get('testSeconds', '-'))
    print('Seconds:', summary['totalSeconds'], 'including preparation:', elapsed)
    return summary['exitCode']


def argument_parser():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--sha256', help='Expected digest; defaults to adjacent .sha256 file')
    parser.add_argument('--offline', action='store_true', help='Require verified cache hits')
    parser.add_argument('--fresh', action='store_true', help='Require first-run onboarding on the target, even on 0.2.2-alpha.2')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--versions', nargs='+', default=PILOT, help='Exact versions (default: four 0.2.3 alphas)')
    group.add_argument('--series', choices=['0.2', '0.3', '0.4'], help='Run all pinned versions of the series')
    parser.add_argument('--workers', type=int, choices=[1, 2, 3, 4], default=2)
    return parser


if __name__ == '__main__':
    sys.dont_write_bytecode = True
    parser = argument_parser()
    args = parser.parse_args()
    if sys.platform != 'win32' or sys.version_info < (3, 12) or not __debug__:
        parser.error('Use Python 3.12+ on Windows, without -O')
    if not all(re.fullmatch(r'\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?', v) for v in args.versions):
        parser.error('Use exact DSH versions')
    if args.offline:
        sys.addaudithook(offline_guard)
    raise SystemExit(run(args))
