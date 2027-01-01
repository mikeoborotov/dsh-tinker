# Windows Host/Web compatibility checks

Run the same Tinker tarball against 36 pinned DSH releases without installing Desktop: 23 versions in 0.2.x, six in 0.3.x and seven in 0.4.x. This is separate from the unit tests and the browser fixtures. It exercises the distribution's Web UI in headless Edge, not Electron window controls, macOS, sign-in or model requests.

`--series 0.4` covers `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3`, `0.4.0-rc.1`, `0.4.0-rc.2`, `0.4.1-alpha.1` and `0.4.1-alpha.2`. The composer check exercises both the original model slot and the extra wrapper in `0.4.0-rc.1`. An incompatible install is a failure, not a skip.

From the project root on Windows x64, with the locked development dependencies already installed:

```bash
python -B tests/compat/run.py path/to/dsh-tinker-0.7.0.tgz --series 0.2
python -B tests/compat/run.py path/to/dsh-tinker-0.7.0.tgz --series 0.3
python -B tests/compat/run.py path/to/dsh-tinker-0.7.0.tgz --series 0.4
python -B tests/compat/run.py path/to/dsh-tinker-0.7.0.tgz --series 0.4 --offline
```

Supply a trusted local release archive with its adjacent `.tgz.sha256` or pass `--sha256 HEX`. The runner checks the digest and compares every installed file with the archive. It does not rebuild the plugin. Run `python -B tests/compat/test_runner.py` to check the stand itself, including failure diagnostics, without downloading or running DSH.

Requires Python 3.12+ with pywin32, Node.js 24 with npm, PowerShell 7 (`pwsh`), 7-Zip (`7z`) and Microsoft Edge. Use `--workers 1` for serial execution; the default is two. Select specific pinned releases with `--versions 0.2.0-rc.1 0.2.2-rc.4`. Omitting both selectors runs only the four 0.2.3 alpha versions. Do not run overlapping cold preparations of the same version.

## Runtime storage

- `%LOCALAPPDATA%/TinkerQA/versions` keeps verified, extracted runtimes. Only misses use the network. `--offline` refuses misses. A changed cache is an error, not permission to download or overwrite it. Check the directory before moving a damaged version aside and preparing it again.
- Desktop and npm Web distributions that include the Windows computer-use helper run from a verified temporary copy. Its log can otherwise invalidate the cache. Until the run ends, allow space for one extra copy of each such runtime.
- `%LOCALAPPDATA%/TinkerQA/npm-cache` shares SHA-512 verified archives between the ten stock Web releases. `npm-locks.json` stores a base graph and successive deltas. The loader verifies the expanded graph, installs offline without scripts and checks the resulting tree. The pinned trees were prepared with Node 24.18.0 and npm 11.16.0.
- `%LOCALAPPDATA%/TinkerQA/profiles` holds temporary homes. Each scenario starts with an empty profile, loopback Host, isolated browser context and offline plugin install with scripts disabled. The same target browser context survives a Host restart. No live DSH profile is used. This is test isolation, not a sandbox for untrusted software.
- `%LOCALAPPDATA%/TinkerQA/runs/<UTC>` keeps `summary.json`, the Playwright HTML report (`html/index.html`), private diagnostics and failure traces/screenshots. Do not publish raw reports, traces or logs: they may contain local paths and temporary Host URLs. The console reports the run directory and aggregate wall time. Per-version times overlap. Byte counts cover unique downloaded payloads, not protocol overhead, metadata or traffic from other programs.

## What counts as a pass

The runner exits nonzero if any requested runtime is unavailable or any check fails. Check the stage and failed Playwright step before attributing a failure to Tinker. `host.spec.mjs` owns the lifecycle. The installer checks the actual CLI version even on releases that lack Web version metadata. `ui.mjs` checks plugin registration, settings, logo, two workspaces and their colors, reload and restart. On all three series it measures the Workspace appearance dialog, search field and icon grid in the running Host's Web UI and checks for horizontal overflow. Versions before 0.2.3 have no workspace filter: check both icons and the absence of the filter there, and exercise the filter where supported. The Host API creates workspaces; appearance changes use the UI. On 0.4 the test also adds a second folder via the API, checks both folders in the native editor and verifies that the icon stays with the workspace. Three synthetic records check retention only. They are not a test of a real account or chat.

On every version, the test selects an icon with Enter and an emoji with Space after a category jump. Each selection must focus Save without writing any settings. A mouse click must not move focus to Save. The test searches for and saves an Outline icon using a mixed Russian and Japanese query (`самолет 着陸`) and a Filled icon using `airplane takeoff`. It checks the saved icon ID and custom color for each workspace.

On 0.3 and 0.4 the test selects the first workspace from the open list after clearing the search, checks the chip icon, the composer logo and the native dropdown arrow, then opens and closes the model picker. On 0.4 it also checks the GitHub link and shared Tinker settings in Plugins, Components and Settings. It disables and re-enables the bundle in the temporary profile, checking for missing or duplicate controls and changes to stored settings. No provider, sign-in or model turn is needed.

All pinned 0.4 versions must offer the Folders switch. The test enables it, checks both custom workspace icons, creates a workspace folder, toggles it twice and switches back to the native list. Older versions without the switch must keep the native list and both icons.

## Distributions

- 14 versions of 0.2.x, all six pinned versions of 0.3.x and all pinned versions of 0.4.x except `0.4.0-alpha.3` and `0.4.1-alpha.2` use signed Windows Desktop payloads. The earliest CLI (`0.2.0-rc.1`) finds its bundled pnpm via a temporary launcher on the isolated PATH. Later versions accept an explicit package manager.
- `0.2.1-alpha.1` through `.5`, `0.2.1-rc.4`, `0.2.2-alpha.2`, `0.2.2-rc.4`, `0.4.0-alpha.3` and `0.4.1-alpha.2` use the corresponding published npm Web packages. All npm scenarios additionally require the `0.2.3-alpha.2` cache for its pnpm executable only, not its Host or UI.
- **`0.2.2-alpha.2` is an upgrade test.** On an empty profile its unmodified Host rejects Preview Notice with `settings/rejected: next is not a function`, even without Tinker. The suite clicks Continue in stock `0.2.1-rc.4` without Tinker, closes that browser context and Host, and uses the same profile with the original `0.2.2-alpha.2` CLI for installation and all plugin checks. No settings are patched. Reports record `upgradeFrom` and each Host version. To diagnose first-run onboarding instead, use `--versions 0.2.2-alpha.2 --fresh`; expect a failure on the affected distribution.
- **`0.2.3-alpha.1` is a separate Web fixture**, not a pass on the stock npm CLI. On preparation, the unmodified CLI must reproduce the missing `EntryValidationError` export before the plugin is installed. A separate copy uses seven dependencies built from the [matching DSH commit](https://github.com/deepseek-ai/deepseek-harness/tree/d98f5d68519215da48f3002da2cb9c9d2068d81d). The locked npm tarballs and source inputs have pinned integrity values. Do not generalize this result to a different distribution.

## Extending the matrix

For another Desktop version, verify the official installer and pin its metadata in `desktop.json`. Measure the tree digest only from a newly verified signed payload, then pin `treeSha256` before offline reuse. Reuse the same scenarios; make intentional version differences explicit in `ui.mjs`. Check a cold and offline run before adding the version to the default list. Keep the installer, cache, test homes and raw reports outside Git.

For a stock npm Web release, resolve the exact `@deepseek-ai/dsh@<version>` in an empty Windows x64 project with `npm install --package-lock-only --save-exact --ignore-scripts --no-audit --no-fund`. Append the version to `VERSIONS` in `npm_web.py` and its delta to `npm-locks.json`. Compare the expanded graph with the new lock, including integrity and platform fields. Verify the pnpm carrier, measure `treeSha256` on a fresh install and pin it before testing offline.
