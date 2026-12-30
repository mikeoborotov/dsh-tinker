<div align="center">

![Tinker](icon.svg)

# DSH Tinker

**English** · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

A plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Everyday usability upgrades - workspace icons, AI model logos, chat flags, profile styling, cleaner sidebar.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads over the last 18 months")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Install

**Upgrading from Tinker 0.4.x or 0.5.x?** Save a backup in **Settings / Tinker / Backup** before updating. These versions can’t read settings or backups that contain icons introduced in 0.6.0.

1. Open **Plugins / Add plugin**.
2. Select **Official npm registry**.
3. Paste the full line into **Package name or address**:

   ```text
   dsh-tinker@0.6.0
   ```

4. Click **Install** and enable the plugin.

<details>
<summary>Why is the version included?</summary>

To make sure you install the latest version of the plugin. If you enter just `dsh-tinker` in the first 24 hours after a release, DSH may install an older version. This is due to the security settings in [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0), the package manager DSH uses.

</details>

## Features

### Model logos

See model logos in the composer, picker and chat list. This includes supported subscription and routed models. Unknown or ambiguous models keep a generic AI icon.

<div align="center">

![The same six chats before and after adding model logos beside their titles](docs/images/model-logos.png)

</div>

<details>
<summary>Examples: Choosing a model in the composer</summary>
<br>

<div align="center">

![The model picker shows the same six logos, with DeepSeek V4 Pro selected in the composer](docs/images/model-picker.png)

</div>

</details>

### Workspace appearance

Give each workspace its own sidebar icon.

<div align="center">

![Demo Lab in the sidebar before and after replacing the default folder with a green code icon](docs/images/workspace-sidebar.png)

</div>

Open **Appearance** in the workspace menu. Browse 1,512 icons by category or search in any of the eight supported languages. Choose **Filled** or **Outline** and pick a color. You can also use an emoji or upload an image.

When you update the plugin or restore an older backup, Tinker replaces the 36 original icons with their filled equivalents and keeps your colors.

<div align="center">

![A green code icon next to Demo Lab in the preview, with the color palette, search box and filled icons](docs/images/workspace-icons.png)

</div>

<details>
<summary>Examples: Adding an emoji or image</summary>
<br>

<div align="center">

![Searching for “rocket” in the workspace emoji picker](docs/images/workspace-emoji.png)

![Drop an image or choose a file to use as the workspace icon](docs/images/workspace-image.png)

</div>

</details>

### Flag for later

Hover over a chat and click the flag on the right, or choose **Flag for later** from its menu.

Default shortcut: `Ctrl+Alt+U` (Windows and Linux desktop, Windows web client). It flags the **open chat**, not the one under the pointer.

<div align="center">

![Hovering over the outlined flag shows Flag for later. After a click, a blue flag appears to the left of the chat title](docs/images/chat-flag.png)

</div>

The blue flag stays until you reopen the chat, even after a restart. Flags don’t change read status. DSH status icons can temporarily hide the flag.

### Account appearance

Open **Appearance** in the bottom-left account menu. Change your display name and avatar separately. **Reset to DeepSeek account details** restores both. Your DeepSeek account stays unchanged.

<div align="center">

![The account row changes from Sam with a default avatar to Sam Rivera with a mountain sunset avatar](docs/images/account-sidebar.png)

</div>

<details>
<summary>Examples: Changing your name and avatar</summary>
<br>

<div align="center">

![The profile editor with a custom avatar, a display name and the option to reset to DeepSeek account details](docs/images/account-appearance.png)

</div>

</details>

### Cleaner sidebar

Hide the DeepSeek Harness header to save screen space. **New Session** and the navigation links move up.

<div align="center">

![Hiding the DeepSeek Harness header moves New Session, Plugins, Automation tasks and More up the sidebar](docs/images/sidebar-branding.png)

</div>

## Enable only what you need

Turn each feature on or off in **Settings / Tinker**.

<div align="center">

![Six switches on the Tinker Features tab. In this example, model logos are on in the model picker and off beside chats](docs/images/settings-features.png)

</div>

## Back up and restore your settings

In **Settings / Tinker / Backup**, save your Tinker settings as a JSON file. To restore them, choose the file and review the changes before you confirm.

<div align="center">

![The restore preview compares your current workspace icons and profile picture with those in the backup](docs/images/restore-preview.png)

</div>

## Your settings stay local

- Appearance settings and flags stay in this browser or desktop profile. They don’t sync across devices.
- A custom name or avatar applies to every account in this profile.
- Disabling Tinker keeps your settings. Clearing profile storage deletes them.

## Compatibility

See the [latest release](https://github.com/mikeoborotov/dsh-tinker/releases/latest) for supported DeepSeek Harness versions and platform compatibility.

Using an older version of Tinker? Check its [release notes](https://github.com/mikeoborotov/dsh-tinker/releases).

## License

[MIT](LICENSE). Bundled artwork and data notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Brand marks belong to their respective owners; no endorsement is implied.
