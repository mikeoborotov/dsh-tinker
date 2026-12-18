# Windows Host/Web compatibility checks

Run the same Tinker tarball against four DSH versions without installing Desktop. This is separate from the unit tests and the browser fixtures. It exercises the distribution's Web UI in headless Edge, not Electron window controls, macOS, sign-in or model requests.

From the project root on Windows x64, with the locked development dependencies already installed:

```bash
python -B tests/compat/run.py path/to/dsh-tinker-0.3.1.tgz
python -B tests/compat/run.py path/to/dsh-tinker-0.3.1.tgz --offline
```

Supply a trusted local release archive with its adjacent `.tgz.sha256` or pass `--sha256 HEX`. The runner checks the digest and compares every installed file with the archive. It does not rebuild the plugin. Run `python -B tests/compat/test_runner.py` to check the stand itself, including failure diagnostics, without downloading or running DSH.

Requires Python 3.12+ with pywin32, Node.js 24 with npm, PowerShell 7 (`pwsh`), 7-Zip (`7z`) and Microsoft Edge. Use `--workers 1` for serial execution; the default is two. Select specific pinned releases with `--versions 0.2.3-alpha.2 0.2.3-alpha.4`. Do not run overlapping cold preparations of the same version.

## Runtime storage

- `%LOCALAPPDATA%/TinkerQA/versions` keeps verified, extracted runtimes. Only misses use the network. `--offline` refuses misses. A changed cache is an error, not permission to download or overwrite it. Check the directory before moving a damaged version aside and preparing it again.
- `%LOCALAPPDATA%/TinkerQA/profiles` holds temporary homes. Each version gets a clean Web profile, loopback Host, isolated browser context and offline plugin install with scripts disabled. The same browser context survives a Host restart. No live DSH profile is used. This is test isolation, not a sandbox for untrusted software.
- `%LOCALAPPDATA%/TinkerQA/runs/<UTC>` keeps `summary.json`, the Playwright HTML report (`html/index.html`), private diagnostics and failure traces/screenshots. Do not publish raw reports, traces or logs: they may contain local paths and temporary Host URLs. The console reports the run directory and aggregate wall time. Per-version times overlap. Byte counts cover unique downloaded payloads, not protocol overhead, metadata or traffic from other programs.

## What counts as a pass

The runner exits nonzero if any requested runtime is unavailable or any check fails. Check the stage and failed Playwright step before attributing a failure to Tinker. `host.spec.mjs` owns the lifecycle. `ui.mjs` checks the boot version, plugin registration, settings, logo, two workspaces and their colors, search, reload and restart. Workspace creation uses the Host API; editing uses the UI. Three synthetic records check retention only. They are not a test of a real account or chat.

`0.2.3-alpha.2` through `.4` use signed Windows Desktop payloads. **`0.2.3-alpha.1` is a separate Web fixture**, not a pass on the stock npm CLI. On preparation, the unmodified CLI must reproduce the missing `EntryValidationError` export before the plugin is installed. A separate copy uses seven dependencies built from the [matching DSH commit](https://github.com/deepseek-ai/deepseek-harness/tree/d98f5d68519215da48f3002da2cb9c9d2068d81d). It uses only the pnpm executable from alpha.2, so that cache entry is also needed. The locked npm tarballs and source inputs have pinned integrity values. Do not generalize this result to a different distribution.

## Extending the matrix

For another Desktop version, verify the official installer and pin its metadata in `desktop.json`. Measure the tree digest only from a newly verified signed payload, then pin `treeSha256` before offline reuse. Reuse the same scenarios; make intentional version differences explicit in `ui.mjs`. Check a cold and offline run before adding the version to the default list. Keep the installer, cache, test homes and raw reports outside Git.
