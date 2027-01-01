<div align="center">

![Tinker](icon.svg)

# DSH Tinker

**English** · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

A plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Organize workspaces and chats in folders, flag chats, see AI model logos, and customize workspace icons, your profile and the sidebar.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads over the last 18 months")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Install

1. Open **Plugins / Add plugin**.
2. Select **Official npm registry**.
3. Paste the full line into **Package name or address**:

   ```text
   dsh-tinker@0.7.0
   ```

4. Click **Install** and enable the plugin.

<details>
<summary>Why is the version included?</summary>

For the first 24 hours after a release, [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) security settings may prevent DSH from selecting the latest version if you enter only `dsh-tinker`.

</details>

## Features

### Folders for workspaces and chats

Group related workspaces in nested folders. Inside each workspace, organize chats by topic without moving any files.

<div align="center">

![The same three workspaces before and after grouping them in folders. Storefront chats are split into Checkout and Wishlists, with two of the three Wishlists chats flagged](docs/images/folders.png)

</div>

Turn on **Folders for workspaces and chats** in **Settings / Tinker / Features** to replace the workspace list. The feature is off by default and can only be enabled in compatible clients.

Choose **New workspace folder** in the sidebar, or **New session folder** in a workspace menu. Drag items into folders or use their menus. Chats stay in their workspace. **Edit icon** changes the icon. **Dissolve** moves the contents up one level without deleting them.

Search or switch to a single list without losing your layout. On collapsed rows, the blue number counts flagged chats and the gray number counts all chats that match the archive filter.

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

### Chat flags

With **Chat flags** enabled, hover over a chat and click the flag, or choose **Flag** from its menu. Click the flag again or choose **Remove flag** to clear it.

Default shortcut: `Ctrl+Alt+U` (Windows and Linux desktop, Windows web client). It toggles the flag on the **open chat**, not the one under the pointer.

<div align="center">

![Hover over a chat to see the flag button. A blue flag marks a flagged chat](docs/images/chat-flag.png)

</div>

Opening or archiving a chat does not remove its flag. Flags survive restarts and don’t change read status.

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

![The Tinker Features tab with model logos on in the model picker and off beside chats](docs/images/settings-features.png)

</div>

## Back up and restore your settings

In **Settings / Tinker / Backup**, save your Tinker settings as a JSON file. To restore them, choose the file and review the changes before you confirm. The folder layout and its switch stay on this device and are not part of the backup.

<div align="center">

![The restore preview compares your current workspace icons and profile picture with those in the backup](docs/images/restore-preview.png)

</div>

## Your settings stay local

- Appearance settings and flags stay in this browser or desktop profile. They don’t sync across devices.
- A custom name or avatar applies to every account in this profile.
- Disabling Tinker keeps your settings. Clearing profile storage deletes them.

## Compatibility

See the [latest release](https://github.com/mikeoborotov/dsh-tinker/releases/latest) for supported DeepSeek Harness versions and platform compatibility.

## License

[MIT](LICENSE). Bundled artwork and data notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Brand marks belong to their respective owners; no endorsement is implied.
