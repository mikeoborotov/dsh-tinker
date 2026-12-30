<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · **日本語** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) をもっと使いやすくするプラグインです。ワークスペースのアイコンやプロフィールの表示設定を変更できます。AIモデルのロゴも表示されます。セッションにフラグを付けたり、サイドバーをすっきりさせたりできます。

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![ダウンロード数](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "過去18か月のダウンロード数")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## インストール

**Tinker 0.4.x または 0.5.x から更新する場合は、** 更新前に **設定 / Tinker / バックアップ** でバックアップを保存してください。これらの旧バージョンでは、0.6.0 で追加されたアイコンを含む設定やバックアップを読み込めません。

1. **プラグイン** を開き、**プラグインを追加** をクリックします。
2. **公式npmレジストリ** を選択します。
3. **パッケージ名またはアドレス** に次の行をそのまま貼り付けます。

   ```text
   dsh-tinker@0.6.0
   ```

4. **インストール** をクリックし、プラグインを有効にします。

<details>
<summary>なぜバージョンを指定するのですか？</summary>

プラグインの最新版を確実にインストールするためです。新しいバージョンの公開から24時間以内に `dsh-tinker` とだけ入力すると、DSH が古いバージョンをインストールすることがあります。これは、DSH が使用するパッケージマネージャー [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) のセキュリティ設定によるものです。

</details>

## 機能

### モデルのロゴ

メッセージ入力欄、モデルの選択メニュー、セッション一覧にモデルのロゴが表示されます。サブスクリプションやルーター経由で利用するモデルにも一部対応しています。モデルが不明な場合や候補を1つに絞れない場合は、通常のAIアイコンが表示されます。

<div align="center">

![同じ6件のセッションで、タイトルの横にモデルのロゴを表示する前と後を比較](docs/images/model-logos.png)

</div>

<details>
<summary>例：メッセージ入力欄でモデルを選ぶ</summary>
<br>

<div align="center">

![モデルの選択メニューには同じ6種類のロゴが並び、入力欄ではDeepSeek V4 Proを選択中](docs/images/model-picker.png)

</div>

</details>

### ワークスペースの外観

サイドバーに表示するアイコンをワークスペースごとに変えられます。

<div align="center">

![サイドバーのDemo Labで、既定のフォルダーを緑色のコードアイコンに変更する前と後を比較](docs/images/workspace-sidebar.png)

</div>

ワークスペースのメニューで **アイコンを変更** を選びます。1,512 種類のアイコンをカテゴリー別に表示したり、対応する 8 言語のどれでも検索したりできます。**塗りつぶし** または **アウトライン** を選び、色を指定します。絵文字を使ったり、画像をアップロードしたりすることもできます。

プラグインの更新時や以前のバックアップからの復元時には、従来の 36 種類のアイコンがそれぞれ対応する塗りつぶしアイコンに置き換わります。選んだ色はそのままです。

<div align="center">

![プレビューでは Demo Lab の横に緑色のコードアイコンが表示され、右にはカラーパレット、検索欄、塗りつぶしアイコンが並ぶ](docs/images/workspace-icons.png)

</div>

<details>
<summary>例：絵文字や画像を使う</summary>
<br>

<div align="center">

![ワークスペースの絵文字一覧で「rocket」を検索](docs/images/workspace-emoji.png)

![ワークスペースのアイコンにする画像をドロップするか、ファイルから選択](docs/images/workspace-image.png)

</div>

</details>

### 後で見る

セッションにポインターを合わせて右側のフラグをクリックするか、セッションのメニューから **後で見る** を選びます。

既定のショートカットは `Ctrl+Alt+U` です（WindowsとLinuxのデスクトップ版、WindowsのWeb版）。ポインターを合わせたセッションではなく、**今開いているセッション** にフラグが付きます。

<div align="center">

![輪郭だけのフラグにポインターを合わせると「Flag for later」と表示され、クリックするとセッション名の左に青いフラグが表示される](docs/images/chat-flag.png)

</div>

青いフラグは再起動しても残り、セッションをもう一度開くと消えます。既読状態は変わりません。DSHのステータスアイコンが一時的にフラグを隠すことがあります。

### プロフィールの表示設定

左下のアカウントメニューで **表示名と画像を変更** を選びます。表示名とプロフィール画像は個別に変更できます。**DeepSeekの表示名と画像に戻す** をクリックすると、両方ともアカウントのものに戻ります。DeepSeekのアカウント情報自体は変わりません。

<div align="center">

![アカウント欄の表示名をSamからSam Riveraに、既定のプロフィール画像を山と夕日のイラストに変更](docs/images/account-sidebar.png)

</div>

<details>
<summary>例：表示名とプロフィール画像を変える</summary>
<br>

<div align="center">

![プロフィールの編集画面に、設定した画像と表示名、DeepSeekアカウントの表示に戻すボタンが並ぶ](docs/images/account-appearance.png)

</div>

</details>

### サイドバーをすっきりさせる

DeepSeek Harnessのヘッダーを非表示にすると、**新しいセッション** ボタンやメニューが上に移動し、サイドバーを広く使えます。

<div align="center">

![DeepSeek Harnessのヘッダーを隠すと、サイドバーのNew Session、Plugins、Automation tasks、Moreが上に移動する](docs/images/sidebar-branding.png)

</div>

## 必要な機能だけを有効にする

**設定 / Tinker** で機能ごとにオンとオフを切り替えられます。

<div align="center">

![Tinkerの「Features」タブに並ぶ6つのスイッチ。この例ではモデルの選択メニューにロゴを表示し、セッション一覧では非表示にしている](docs/images/settings-features.png)

</div>

## 設定のバックアップと復元

**設定 / Tinker / バックアップ** で、Tinkerの設定をJSONファイルに保存できます。復元するには、そのファイルを選択し、変更内容を確認してから復元を確定します。

<div align="center">

![復元前の確認画面で、各ワークスペースのアイコンとプロフィール画像について、現在の設定とバックアップを比較](docs/images/restore-preview.png)

</div>

## 設定の保存先

- 外観の設定とフラグは、使用中のブラウザーまたはデスクトップアプリのプロファイルに保存されます。端末間では同期されません。
- 変更した表示名と画像は、このプロファイルで使うすべてのアカウントに適用されます。
- Tinkerを無効にしても設定は残りますが、プロファイルのストレージを消去すると設定も削除されます。

## 互換性

対応するDeepSeek HarnessのバージョンとOSについては、[最新リリース](https://github.com/mikeoborotov/dsh-tinker/releases/latest)をご覧ください。

旧バージョンのTinkerをお使いの場合は、[リリース一覧](https://github.com/mikeoborotov/dsh-tinker/releases)から該当するバージョンのリリースノートをご確認ください。

## ライセンス

[MIT](LICENSE)。同梱の画像やデータに関する表記は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) をご覧ください。各商標はそれぞれの権利者に帰属します。商標の使用は、権利者がこのプラグインを推奨していることを意味しません。
