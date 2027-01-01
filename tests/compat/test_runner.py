"""Local checks for the stand. They do not download or launch Harness."""
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import desktop
import npm_web
import run
import web


class Stand(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='stand-check-')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()

    def test_missing_and_modified_caches_never_download(self):
        version = run.PNPM_SOURCE
        with patch.object(desktop, 'urlopen', side_effect=AssertionError) as fetch:
            with self.assertRaises(FileNotFoundError):
                desktop.prepare(version, self.root, True)
            folder = self.root/version
            folder.mkdir()
            (folder/'unexpected').touch()
            for offline in (False, True):
                with self.assertRaisesRegex(ValueError, 'file count'):
                    desktop.prepare(version, self.root, offline)
            fetch.assert_not_called()

    def test_desktop_helper_writes_only_in_verified_disposable_copy(self):
        version = '0.4.0-alpha.1'
        base = self.root/'cache'/version
        entry = dict(exe=str(base/desktop.EXE))
        scratch = self.root/'qa-run'
        self.assertIs(desktop.for_run(entry, version, scratch), entry)
        (base/desktop.CUA).mkdir(parents=True)
        (base/desktop.EXE).write_bytes(b'payload')
        with patch.object(desktop, '_verify') as verify:
            runtime = desktop.for_run(entry, version, scratch)
            copy = Path(runtime['exe']).parent
            verify.assert_called_once_with(copy, version, desktop.DESKTOP[version])
            self.assertTrue(all(Path(runtime[key]).is_relative_to(scratch) for key in ('exe', 'cli', 'pnpm')))
            (copy/desktop.CUA/'helper.log').touch()
            self.assertFalse((base/desktop.CUA/'helper.log').exists())
        run.remove_profiles(self.root, scratch)
        self.assertTrue(Path(entry['exe']).exists())

    def test_npm_helper_writes_only_in_verified_disposable_copy(self):
        version = '0.4.0-alpha.3'
        cache, scratch = self.root/'cache', self.root/'qa-run'
        base = cache/version
        cli = base/web.CLI
        cli.parent.mkdir(parents=True)
        cli.write_bytes(b'cli')
        helper = Path('node_modules/@deepseek-ai/dsh-cua-windows/native/bin/win-x64')

        def prepare():
            return run.prepare(version, cache, True, 'npm', pnpm='verified', scratch=scratch)

        with patch.object(npm_web, '_lock', return_value=({}, {'treeSha256': web._digest(base)})):
            self.assertEqual(Path(prepare()['cli']), cli)
        (base/helper).mkdir(parents=True)
        (base/helper/'helper.exe').write_bytes(b'helper')
        pins = {'treeSha256': web._digest(base)}
        with patch.object(npm_web, '_lock', return_value=({}, pins)):
            entry = prepare()
            copy = scratch/'apps'/version
            self.assertEqual(Path(entry['cli']), copy/web.CLI)
            self.assertEqual(entry['pnpm'], 'verified')
            self.assertEqual(web._digest(copy), pins['treeSha256'])
            (copy/helper/'dsh-cua-windows.log').touch()
            run.remove_profiles(self.root, scratch)
            self.assertEqual(web._digest(base), pins['treeSha256'])
            with patch.object(shutil, 'copytree', side_effect=lambda src, dst, **kw: dst.mkdir(parents=True)):
                self.assertIn('tree mismatch', prepare()['error'])

    def test_wrong_digest_rejected_before_unpack(self):
        fake = self.root/'archive.tgz'
        fake.write_bytes(b'wrong')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            run.artifact(fake, '0'*64)

    def test_failed_runtime_copy_blocks_only_that_version(self):
        args = run.argument_parser().parse_args(['plugin.tgz', '--series', '0.4', '--offline', '--workers', '1'])
        versions = run.series_versions(args.series)
        hit = dict(hit=True, downloadBytes=0)
        payload = dict(hit, kind='desktop', exe='test.exe', pnpm='verified')

        def copy_runtime(entry, version, scratch):
            if version == versions[0]:
                raise OSError('out of space')
            return entry

        with patch.dict('os.environ', LOCALAPPDATA=str(self.root)), \
             patch.object(run, 'artifact', return_value=dict(sha256='test', version='test')), \
             patch.object(desktop, 'prepare', side_effect=lambda *a: payload.copy()), \
             patch.object(npm_web, 'prepare', side_effect=lambda *a, **kw: dict(hit, kind='npm', exe='node')), \
             patch.object(desktop, 'for_run', side_effect=copy_runtime), \
             patch.object(run, 'browser_tests', return_value=1) as tests:
            self.assertEqual(run.run(args), 1)
        report = tests.call_args.args[0]
        result = json.loads((report/'summary.json').read_bytes())
        self.assertEqual(result['exitCode'], 1)
        self.assertTrue(result['profilesRemoved'])
        self.assertEqual([row['version'] for row in result['versions']], versions)
        self.assertEqual(result['versions'][0]['status'], 'blocked')
        self.assertIn('out of space', result['versions'][0]['error'])
        self.assertEqual([v['version'] for v in json.loads((report/'plan.json').read_bytes())['versions']], versions[1:])

    def test_web_offline_miss_and_mismatched_metadata(self):
        with patch.object(web, '_prepare', side_effect=AssertionError) as fetch:
            with self.assertRaisesRegex(RuntimeError, 'offline'):
                web.prepare(run.WEB, self.root, True)
            root = self.root/run.WEB
            root.mkdir()
            run.write(root/'proof.json', {'lockSHA256': 'wrong'})
            with self.assertRaisesRegex(RuntimeError, 'changed'):
                web.prepare(run.WEB, self.root, False)
            fetch.assert_not_called()

    def test_incomplete_report_is_not_a_pass(self):
        rows = [dict(version=run.WEB, kind='npm+tag'), dict(version=run.PNPM_SOURCE, error='missing')]
        run.summarize(self.root, rows)
        self.assertEqual([r['status'] for r in rows], ['failed', 'blocked'])

    def test_published_series_02(self):
        # A missing catalog entry must not silently reduce the regression matrix.
        args = run.argument_parser().parse_args(['plugin.tgz', '--series', '0.2'])
        versions = run.series_versions(args.series)
        expected = [f'0.2.{minor}-{stage}.{n}' for minor, stage, numbers in [
            (0, 'rc', range(1, 3)), (1, 'alpha', range(1, 6)), (1, 'rc', range(1, 6)),
            (2, 'alpha', range(2, 4)), (2, 'rc', range(1, 6)), (3, 'alpha', range(1, 5)),
        ] for n in numbers]
        self.assertEqual(versions, expected)
        sources = run.catalog()
        self.assertEqual(sources[run.WEB], 'npm+tag')
        self.assertEqual(sources[run.PNPM_SOURCE], 'desktop')
        self.assertEqual(sum(sources[v] == 'npm' for v in versions), 8)

    def test_published_series_03(self):
        args = run.argument_parser().parse_args(['plugin.tgz', '--series', '0.3', '--offline'])
        versions = run.series_versions(args.series)
        self.assertEqual(versions, ['0.3.0-alpha.1', '0.3.0-rc.1', '0.3.0-rc.2',
                                    '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5'])
        sources = run.catalog()
        self.assertTrue(all(sources[v] == 'desktop' for v in versions))

    def test_published_series_04(self):
        args = run.argument_parser().parse_args(['plugin.tgz', '--series', '0.4', '--offline'])
        versions = run.series_versions(args.series)
        self.assertEqual(versions, ['0.4.0-alpha.1', '0.4.0-alpha.2', '0.4.0-alpha.3',
                                    '0.4.0-rc.1', '0.4.0-rc.2', '0.4.1-alpha.1', '0.4.1-alpha.2'])
        sources = run.catalog()
        self.assertEqual([sources[v] for v in versions], ['desktop', 'desktop', 'npm', 'desktop', 'desktop', 'desktop', 'npm'])

    def test_default_selection_is_still_the_pilot(self):
        args = run.argument_parser().parse_args(['plugin.tgz'])
        self.assertIsNone(args.series)
        self.assertEqual(args.versions, [f'0.2.3-alpha.{i}' for i in range(1, 5)])

    def test_wrong_distribution_rejected(self):
        with patch.object(desktop, 'prepare', return_value={'kind': 'npm'}):
            result = run.prepare(run.PNPM_SOURCE, self.root, False, 'desktop')
        self.assertIn('Unexpected DSH distribution', result['error'])

    def test_exact_npm_releases_and_cache_pins(self):
        for version in npm_web.VERSIONS:
            with self.subTest(version=version):
                packages, spec = npm_web._lock(version)
                scope = 'node_modules/@deepseek-ai/dsh'
                self.assertEqual(packages[scope]['version'], version)
                # A nested third-party dependency is not itself a DSH package.
                versions = {pkg['version'] for key, pkg in packages.items()
                            if key.rsplit('node_modules/', 1)[-1].startswith('@deepseek-ai/dsh')}
                self.assertEqual(versions, {version})
                self.assertRegex(spec['treeSha256'], r'^[0-9a-f]{64}$')

    def test_pnpm_must_be_verified_before_npm(self):
        version = npm_web.VERSIONS[0]
        with patch.object(npm_web, 'prepare') as load:
            result = run.prepare_all([version], run.catalog(), self.root, True, 2)
            load.assert_not_called()
            self.assertIn('Missing verified pnpm carrier', result[version]['error'])
            self.assertIn('offline', result[run.PNPM_SOURCE]['error'])

    def test_carrier_is_prepared_only_once(self):
        version = npm_web.VERSIONS[0]
        hit = dict(hit=True, downloadBytes=0)
        with patch.object(desktop, 'prepare', return_value=dict(hit, pnpm='verified')) as carrier, \
             patch.object(npm_web, 'prepare', return_value=dict(hit, kind='npm')) as load:
            result = run.prepare_all([version, run.PNPM_SOURCE], run.catalog(), self.root, True, 1)
            carrier.assert_called_once_with(run.PNPM_SOURCE, self.root, True)
            load.assert_called_once_with(version, self.root, True, pnpm='verified', scratch=None)
            self.assertEqual(result[version]['pnpm'], 'verified')

    def test_npm_offline_miss_and_corrupt_tree(self):
        version = npm_web.VERSIONS[0]
        with patch.object(npm_web, '_payloads', side_effect=AssertionError) as fetch:
            with self.assertRaisesRegex(RuntimeError, 'offline'):
                npm_web.prepare(version, self.root, True)
            (self.root/version).mkdir()
            (self.root/version/'changed').touch()
            for offline in (False, True):
                with self.assertRaisesRegex(RuntimeError, 'tree mismatch'):
                    npm_web.prepare(version, self.root, offline)
            fetch.assert_not_called()

    def test_upgrade_requires_verified_predecessor_and_fresh_never_uses_it(self):
        version, previous = '0.2.2-alpha.2', '0.2.1-rc.4'
        args = SimpleNamespace(archive=None, sha256=None, versions=[version], series=None,
                               offline=True, workers=1, fresh=False)
        prepared = {version: dict(version=version, kind='npm', hit=True, downloadBytes=0, exe='node'),
                    previous: dict(error='cache miss', downloadBytes=None)}
        with patch.dict('os.environ', LOCALAPPDATA=str(self.root)), \
             patch.object(run, 'artifact', return_value=dict(sha256='test', version='test')), \
             patch.object(run, 'prepare_all') as prepare, patch.object(run, 'browser_tests', return_value=1) as tests:
            prepare.return_value = {v: row.copy() for v, row in prepared.items()}
            self.assertEqual(run.run(args), 1)
            self.assertEqual(prepare.call_args.args[0], [version, previous])
            tests.assert_not_called()
            summary = next(self.root.rglob('summary.json'))
            data = json.loads(summary.read_bytes())
            self.assertEqual(data['versions'][0]['status'], 'blocked')
            self.assertEqual(data['versions'][0]['upgradeFrom'], previous)
            self.assertEqual(data['exitCode'], 1)
            args.fresh = True
            prepare.return_value = {version: prepared[version].copy()}
            self.assertEqual(run.run(args), 1)
            self.assertEqual(prepare.call_args.args[0], [version])
            plan = json.loads((tests.call_args.args[0]/'plan.json').read_bytes())
            self.assertNotIn('upgradeFrom', plan['versions'][0])

    def test_cleanup_refuses_unknown_directory(self):
        keep = self.root/'keep'
        keep.mkdir()
        with self.assertRaises(ValueError):
            run.remove_profiles(self.root, keep)
        self.assertTrue(keep.exists())

    def test_install_failure_is_not_a_pass(self):
        scratch = self.root/'qa-test'
        scratch.mkdir()
        report = self.root/'report'
        report.mkdir()
        missing = str(self.root/'missing.js')
        entry = dict(version=run.WEB, kind='npm', home=str(scratch/'home'),
                     exe=shutil.which('node'), cli=missing, pnpm=missing)
        archive = self.root/'empty.tgz'
        archive.touch()
        run.write(report/'plan.json', dict(versions=[entry], artifact=dict(
            archive=str(archive), sha256=hashlib.sha256(b'').hexdigest())))
        self.assertEqual(run.browser_tests(report, scratch, 1, 1), 1)
        rows = [dict(version=run.WEB, kind='npm')]
        run.summarize(report, rows)
        result = json.loads((report/'playwright.json').read_bytes())['suites'][0]['specs'][0]['tests'][0]['results'][0]
        self.assertIn('Plugin install exited', result['error']['message'][:400])
        self.assertEqual(rows[0]['stage'], 'install')
        self.assertEqual(rows[0]['status'], 'failed')
        self.assertFalse(rows[0]['steps'][0]['passed'])
        self.assertTrue((report/'html/index.html').is_file())
        self.assertTrue(list(report.rglob('trace.zip')))
        self.assertTrue(list(report.rglob('*.png')))
        run.remove_profiles(self.root, scratch)
        self.assertFalse(scratch.exists())


if __name__ == '__main__':
    unittest.main()
