<div align="center">

![Tinker](icon.svg)

# DSH Tinker

A plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Everyday usability upgrades - workspace icons, AI model logos, chat flags, profile styling, cleaner sidebar.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads over the last 18 months")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Install

1. Open **Plugins / Add plugin**.
2. Select **Official npm registry**.
3. Enter plugin's package name:

   ```text
   dsh-tinker
   ```

4. Click **Install** and enable plugin.

## Features

### Workspace appearance

Give each workspace its own color and icon, emoji or image. Open **Appearance** from the workspace menu. This option requires access to the Rename and Delete actions. The workspace picker keeps the native icon if Tinker cannot reliably identify a workspace.

### Account appearance

Set a local display name and avatar from **Appearance** in the bottom-left account menu. Name and image are independent; reset either to the native account details. This changes the local interface, not your DeepSeek account.

### Model logos

Recognize model labs in the composer, model list and chat rows, including supported subscription and routed models. Unknown or ambiguous models keep a neutral AI icon instead of a guessed brand.

### Flag for later

Choose **Flag for later** in a chat's menu or hover over its row and click the outlined flag on the right. The keyboard shortcut flags the **currently open chat**, not the row under the pointer. The default is `Ctrl+Alt+U` on Windows and Linux desktop, and in the Windows web client.

The blue flag stays in this profile across restarts until you reopen the chat. Existing Tinker reminders appear as flags. DSH's own read status is separate. While DSH shows a status in the same spot, it takes priority over the flag.

### Cleaner sidebar

Hide the top branding row and its empty space while keeping **New Session** and navigation.

## Enable only what you need

Open **Settings / Tinker** to turn features on or off individually. You don't need to enable them all.

## Your settings stay local

- **Local storage.** Appearance and chat flags stay in this browser or desktop profile, without cross-device sync.
- **Local profile.** Name and avatar overrides do not change your account; they apply to all accounts using this storage.
- **Saved settings.** Disabling Tinker keeps your preferences. Clearing the profile's storage removes them.

## Compatible DeepSeek Harness versions

| Compatible series | Starting with |
| --- | --- |
| `0.2.x` | `0.2.0-rc.2` |
| `0.3.x` | `0.3.0-alpha.1` |

This build accepts 0.2 versions through `0.2.3-alpha.4` and only `0.3.0-alpha.1`, `0.3.0-rc.1` and `0.3.0-rc.2` in the 0.3 series. A version match does not mean every prerelease was tested.

Windows checks used the Host and web client bundled with DSH Desktop: `0.2.0-rc.2`, `0.2.2-rc.1`, `0.2.2-rc.2`, `0.2.2-rc.3`, `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.2.3-alpha.4`, `0.3.0-alpha.1`, `0.3.0-rc.1` and `0.3.0-rc.2`. Not tested on a physical Mac.

## License

[MIT](LICENSE). Bundled artwork and data notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Brand marks belong to their respective owners; no endorsement is implied.
