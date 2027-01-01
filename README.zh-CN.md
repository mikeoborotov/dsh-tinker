<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · **中文** · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件。将工作区和会话分门别类地放入文件夹，给会话加旗标，显示 AI 模型标志，还能自定义工作区图标、个人资料和侧边栏。

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![下载量](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "过去 18 个月的下载量")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## 安装

1. 打开**插件**，点击**添加插件**。
2. 选择 **npm 官方源**。
3. 将下面这行内容完整粘贴到 **包名或地址** 输入框中：

   ```text
   dsh-tinker@0.7.0
   ```

4. 点击**安装**，然后启用插件。

<details>
<summary>为什么要指定版本号？</summary>

新版本发布后的 24 小时内，如果只输入 `dsh-tinker`，受 [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) 安全设置的影响，DSH 可能不会选中最新版。

</details>

## 功能

### 工作区和会话文件夹

用多级文件夹整理相关的工作区，还可以在每个工作区内按主题整理会话。文件在磁盘上的位置不会改变。

<div align="center">

![三个工作区使用文件夹整理前后的对比。Storefront 的会话分在 Checkout 和 Wishlists 两个文件夹中，Wishlists 中的三个会话有两个带旗标](docs/images/folders.png)

</div>

在 **设置 / Tinker / 功能** 中开启**工作区和会话文件夹**，即可用文件夹视图替换工作区列表。此功能默认关闭，只能在兼容的客户端中开启。

在侧边栏中选择**新建工作区文件夹**，或在工作区菜单中选择**新建会话文件夹**。你可以将工作区或会话拖入文件夹，也可以通过各自的菜单移动。会话始终留在原工作区。选择**编辑图标**可更改文件夹图标。选择**解散**会将文件夹中的内容移到上一级，不会删除这些内容。

搜索或切换到单一列表时，原有的文件夹布局会保留。折叠后，行内的蓝色数字表示已添加旗标的会话数，灰色数字表示符合当前归档筛选条件的会话总数。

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

### 会话旗标

启用**会话旗标**后，将鼠标悬停在会话上，点击小旗，或在会话菜单中选择**添加旗标**。再次点击小旗或选择**移除旗标**即可取消标记。

默认快捷键为 `Ctrl+Alt+U`，适用于 Windows 和 Linux 桌面端，以及 Windows 上的网页端。此快捷键可为**当前打开的会话**添加或移除旗标，不影响鼠标指向的其他会话。

<div align="center">

![鼠标悬停在会话上时会显示旗标按钮，已添加旗标的会话会显示蓝色小旗](docs/images/chat-flag.png)

</div>

打开或归档会话都不会移除旗标。重启后旗标仍会保留。旗标不会改变会话的已读状态。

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

![Tinker 功能页中，模型选择器的模型标志已开启，会话列表的模型标志已关闭](docs/images/settings-features.png)

</div>

## 备份和恢复设置

在 **设置 / Tinker / 备份** 中，将 Tinker 设置保存为 JSON 文件。要恢复设置，请选择该文件，查看更改后再确认恢复。文件夹布局和文件夹功能的开关状态仅保存在本机，不包含在备份中。

<div align="center">

![恢复预览中并排显示当前的工作区图标和个人头像，以及备份中的对应图标和头像](docs/images/restore-preview.png)

</div>

## 设置仅保存在本地

- 外观设置和会话旗标保存在当前浏览器或桌面端的配置文件中，不会跨设备同步。
- 自定义显示名称和头像对使用同一配置文件的所有账户生效。
- 停用 Tinker 会保留设置。清除配置文件的本地存储会删除这些设置。

## 兼容性

请查看[最新版本](https://github.com/mikeoborotov/dsh-tinker/releases/latest)，了解支持的 DeepSeek Harness 版本和平台。

## 许可证

[MIT](LICENSE)。随附图形素材和数据的相关声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。各品牌标志的权利归相应权利人所有。使用这些标志不代表相关品牌认可或推荐本插件。
