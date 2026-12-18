"""Local checks for the stand. They do not download or launch Harness."""
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

import desktop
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

    def test_wrong_digest_rejected_before_unpack(self):
        fake = self.root/'archive.tgz'
        fake.write_bytes(b'wrong')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            run.artifact(fake, '0'*64)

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
