<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · **中文** · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

一款让 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用起来更顺手的插件。为工作区设置图标，显示 AI 模型标志，给会话加旗标，自定义昵称和头像，让侧边栏更简洁。

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![下载量](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "过去 18 个月的下载量")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## 安装

**从 Tinker 0.4.x 或 0.5.x 升级？** 请先在 **设置 / Tinker / 备份** 中保存一份备份。上述旧版本无法读取包含 0.6.0 新增图标的设置或备份。

1. 打开**插件**，点击**添加插件**。
2. 选择 **npm 官方源**。
3. 将下面这行内容完整粘贴到 **包名或地址** 输入框中：

   ```text
   dsh-tinker@0.6.0
   ```

4. 点击**安装**，然后启用插件。

<details>
<summary>为什么要指定版本号？</summary>

这样可以确保安装的是最新版插件。新版本发布后的 24 小时内，如果只输入 `dsh-tinker`，DSH 可能会安装旧版本。这是由 DSH 使用的包管理器 [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) 的安全设置决定的。

</details>

## 功能

### 模型标志

输入框、模型选择器和会话列表都会显示模型标志。Tinker 也能识别部分通过订阅或路由平台使用的模型。如果无法确定是哪款模型，仍会显示通用 AI 图标。

<div align="center">

![同一组六个会话，左侧未显示模型标志，右侧在会话标题旁显示模型标志](docs/images/model-logos.png)

</div>

<details>
<summary>示例：在输入框中选择模型</summary>
<br>

<div align="center">

![模型选择器中显示相同的六个标志，输入框中已选中 DeepSeek V4 Pro](docs/images/model-picker.png)

</div>

</details>

### 工作区外观

为侧边栏中的每个工作区设置专属图标。

<div align="center">

![侧边栏中 Demo Lab 的默认文件夹图标换成了绿色代码图标](docs/images/workspace-sidebar.png)

</div>

在工作区菜单中选择**自定义图标**。你可以按类别浏览 1,512 个图标，也可以用支持的八种语言中的任意一种搜索图标。选择**实心**或**线框**样式，再设置颜色。你也可以使用表情符号或上传图片。

升级插件或恢复旧备份时，Tinker 会将原来的 36 个图标替换为对应的实心图标，并保留你选择的颜色。

<div align="center">

![预览中 Demo Lab 旁显示绿色代码图标，右侧是调色板、搜索框和实心图标](docs/images/workspace-icons.png)

</div>

<details>
<summary>示例：使用表情符号或图片</summary>
<br>

<div align="center">

![在工作区的表情符号选择器中搜索“rocket”](docs/images/workspace-emoji.png)

![拖入图片或选择文件，将其用作工作区图标](docs/images/workspace-image.png)

</div>

</details>

### 标记会话，稍后查看

将鼠标悬停在会话上，点击右侧的小旗，或在会话菜单中选择**稍后查看**。

默认快捷键为 `Ctrl+Alt+U`，适用于 Windows 和 Linux 桌面端，以及 Windows 上的网页端。快捷键标记的是**当前打开的会话**，而不是鼠标指向的会话。

<div align="center">

![悬停在空心小旗上时显示 Flag for later，点击后会话标题左侧出现蓝色小旗](docs/images/chat-flag.png)

</div>

蓝色小旗会一直保留，重启后也不会消失，直到你再次打开该会话。旗标不会改变已读状态。DSH 的状态图标可能会暂时遮住小旗。

### 昵称和头像

在左下角的账号菜单中选择**自定义昵称和头像**。你可以分别更改昵称和头像。点击**使用 DeepSeek 账号的昵称和头像**可同时恢复两者。账号信息不会改变。

<div align="center">

![账户栏中的 Sam 和默认头像变为 Sam Rivera 和山间日落头像](docs/images/account-sidebar.png)

</div>

<details>
<summary>示例：更改显示名称和头像</summary>
<br>

<div align="center">

![在个人资料编辑器中，可以自定义显示名称和头像，也可以改回 DeepSeek 账户的名称和头像](docs/images/account-appearance.png)

</div>

</details>

### 更简洁的侧边栏

隐藏侧边栏顶部的 DeepSeek Harness 标志，节省屏幕空间。**新会话**按钮和导航项会随之上移。

<div align="center">

![隐藏 DeepSeek Harness 标志后，New Session 按钮和 Plugins、Automation tasks、More 菜单项上移](docs/images/sidebar-branding.png)

</div>

## 只启用需要的功能

在 **设置 / Tinker** 中单独开启或关闭各项功能。

<div align="center">

![Tinker 功能页上的六个开关。示例中，模型选择器显示模型标志，会话列表不显示](docs/images/settings-features.png)

</div>

## 备份和恢复设置

在 **设置 / Tinker / 备份** 中，将 Tinker 设置保存为 JSON 文件。要恢复设置，请选择该文件，查看更改后再确认恢复。

<div align="center">

![恢复预览中并排显示当前的工作区图标和个人头像，以及备份中的对应图标和头像](docs/images/restore-preview.png)

</div>

## 设置仅保存在本地

- 外观设置和会话旗标保存在当前浏览器或桌面端的配置文件中，不会跨设备同步。
- 自定义显示名称和头像对使用同一配置文件的所有账户生效。
- 停用 Tinker 会保留设置。清除配置文件的本地存储会删除这些设置。

## 兼容性

请查看[最新版本](https://github.com/mikeoborotov/dsh-tinker/releases/latest)，了解支持的 DeepSeek Harness 版本和平台。

还在使用旧版 Tinker？请查看对应版本的[发行说明](https://github.com/mikeoborotov/dsh-tinker/releases)。

## 许可证

[MIT](LICENSE)。随附图形素材和数据的相关声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。各品牌标志的权利归相应权利人所有。使用这些标志不代表相关品牌认可或推荐本插件。
