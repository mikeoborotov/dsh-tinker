<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md) · [Português](README.pt.md)

Ein Plugin für [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Ordnen Sie Arbeitsbereiche und Chats in Ordnern, markieren Sie Chats mit Fähnchen und blenden Sie die Logos der KI-Modelle ein. Passen Sie die Symbole der Arbeitsbereiche, Ihr Profil und die Seitenleiste an.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads in den letzten 18 Monaten")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Installation

1. Öffnen Sie **Plugins / Plugin hinzufügen**.
2. Wählen Sie **Offizielle npm-Registrierung**.
3. Fügen Sie die gesamte Zeile in das Feld **Name oder Adresse des Pakets** ein:

   ```text
   dsh-tinker@0.7.0
   ```

4. Klicken Sie auf **Installieren** und aktivieren Sie das Plugin.

<details>
<summary>Warum ist die Versionsnummer angegeben?</summary>

Wenn Sie in den ersten 24 Stunden nach der Veröffentlichung nur `dsh-tinker` eingeben, können die Sicherheitseinstellungen von [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) verhindern, dass DSH die neueste Version auswählt.

</details>

## Funktionen

### Ordner für Arbeitsbereiche und Chats

Gruppieren Sie zusammengehörige Arbeitsbereiche in Ordnern und Unterordnern. Innerhalb jedes Arbeitsbereichs können Sie Chats nach Thema sortieren, ohne Dateien zu verschieben.

<div align="center">

![Dieselben drei Arbeitsbereiche vor und nach dem Gruppieren in Ordnern. Die Chats in Storefront sind auf Checkout und Wishlists verteilt. Zwei der drei Chats in Wishlists sind mit Fähnchen markiert.](docs/images/folders.png)

</div>

Aktivieren Sie unter **Einstellungen / Tinker / Funktionen** die Option **Ordner für Arbeitsbereiche und Chats**, um die Liste der Arbeitsbereiche durch die Ordneransicht zu ersetzen. Die Funktion ist standardmäßig ausgeschaltet und lässt sich nur in kompatiblen Clients einschalten.

Wählen Sie in der Seitenleiste **Neuer Ordner für Arbeitsbereiche** oder im Menü eines Arbeitsbereichs **Neuer Sitzungsordner**. Ziehen Sie die Einträge in einen Ordner oder verschieben Sie sie über das jeweilige Menü. Chats bleiben in ihrem Arbeitsbereich. Mit **Symbol ändern** wählen Sie ein anderes Ordnersymbol. **Auflösen** verschiebt den Inhalt eine Ebene nach oben, ohne ihn zu löschen.

Ihre Ordnerstruktur bleibt erhalten, wenn Sie suchen oder zu einer einzigen Liste wechseln. In zugeklappten Zeilen zeigt die blaue Zahl, wie viele Chats ein Fähnchen haben. Die graue Zahl zeigt, wie viele Chats insgesamt dem Archivfilter entsprechen.

### Modelllogos

Tinker zeigt die Logos der Modelle im Eingabefeld, in der Modellauswahl und in der Chatliste an. Das gilt auch für unterstützte Modelle, die Sie über ein Abo oder einen Routingdienst nutzen. Ist das Modell unbekannt oder nicht eindeutig erkennbar, bleibt das allgemeine KI-Symbol stehen.

<div align="center">

![Dieselben sechs Chats, links ohne und rechts mit Modelllogos neben den Titeln](docs/images/model-logos.png)

</div>

<details>
<summary>Beispiel: Modell im Eingabefeld auswählen</summary>
<br>

<div align="center">

![Die Modellauswahl zeigt dieselben sechs Logos. Im Eingabefeld ist DeepSeek V4 Pro ausgewählt.](docs/images/model-picker.png)

</div>

</details>

### Symbole für Arbeitsbereiche

Geben Sie jedem Arbeitsbereich ein eigenes Symbol in der Seitenleiste.

<div align="center">

![Demo Lab in der Seitenleiste, zuerst mit dem Standardordner und dann mit einem grünen Codesymbol](docs/images/workspace-sidebar.png)

</div>

Öffnen Sie im Menü des Arbeitsbereichs **Symbol ändern**. Durchsuchen Sie die 1.512 Symbole nach Kategorien oder geben Sie einen Suchbegriff in einer der acht unterstützten Sprachen ein. Wählen Sie **Gefüllt** oder **Umriss** und dann eine Farbe. Sie können auch ein Emoji verwenden oder ein Bild hochladen.

<div align="center">

![In der Vorschau steht ein grünes Codesymbol neben Demo Lab. Rechts sind die Farbpalette, das Suchfeld und die gefüllten Symbole zu sehen.](docs/images/workspace-icons.png)

</div>

<details>
<summary>Beispiele: Emoji oder Bild hinzufügen</summary>
<br>

<div align="center">

![Suche nach „rocket“ in der Emoji-Auswahl für den Arbeitsbereich](docs/images/workspace-emoji.png)

![Ein Bild als Symbol für den Arbeitsbereich verwenden: Bild hier ablegen oder Datei auswählen](docs/images/workspace-image.png)

</div>

</details>

### Chatfähnchen

Wenn **Chatfähnchen** aktiviert sind, bewegen Sie den Mauszeiger über einen Chat und klicken Sie auf das Fähnchen oder wählen Sie im Chatmenü **Fähnchen setzen**. Zum Entfernen klicken Sie erneut auf das Fähnchen oder wählen Sie **Fähnchen entfernen**.

Standardkürzel: `Ctrl+Alt+U` (Desktop unter Windows und Linux, Webclient unter Windows). Damit setzen oder entfernen Sie das Fähnchen beim **geöffneten Chat**, nicht beim Chat unter dem Mauszeiger.

<div align="center">

![Beim Überfahren eines Chats mit der Maus erscheint die Schaltfläche mit dem Fähnchen. Ein blaues Fähnchen kennzeichnet einen vorgemerkten Chat.](docs/images/chat-flag.png)

</div>

Das Fähnchen bleibt erhalten, wenn Sie den Chat öffnen oder archivieren. Es bleibt auch nach einem Neustart gesetzt und ändert den Lesestatus nicht.

### Name und Profilbild

Öffnen Sie unten links das Kontomenü und wählen Sie **Name und Profilbild**. Sie können den Anzeigenamen und das Profilbild unabhängig voneinander ändern. Mit **Name und Bild zurücksetzen** übernehmen Sie für beides wieder die Angaben aus Ihrem DeepSeek-Konto. Das Konto selbst bleibt unverändert.

<div align="center">

![Die Kontozeile zeigt links Sam mit dem Standardbild, rechts Sam Rivera mit einem Sonnenuntergang in den Bergen als Profilbild.](docs/images/account-sidebar.png)

</div>

<details>
<summary>Beispiel: Namen und Profilbild ändern</summary>
<br>

<div align="center">

![Profildialog mit eigenem Bild, Anzeigenamen und der Option, wieder die Angaben aus dem DeepSeek-Konto zu verwenden](docs/images/account-appearance.png)

</div>

</details>

### Mehr Platz in der Seitenleiste

Blenden Sie die Kopfzeile von DeepSeek Harness aus. **Neue Sitzung** und die übrigen Menüpunkte rücken nach oben.

<div align="center">

![Ohne die Kopfzeile von DeepSeek Harness stehen „New Session“, „Plugins“, „Automation tasks“ und „More“ weiter oben in der Seitenleiste.](docs/images/sidebar-branding.png)

</div>

## Nur die gewünschten Funktionen aktivieren

Unter **Einstellungen / Tinker** können Sie jede Funktion einzeln ein- oder ausschalten.

<div align="center">

![Auf dem Tab „Features“ von Tinker sind Modelllogos in der Modellauswahl eingeschaltet und neben den Chats ausgeschaltet.](docs/images/settings-features.png)

</div>

## Einstellungen sichern und wiederherstellen

Unter **Einstellungen / Tinker / Sicherung** können Sie Ihre Tinker-Einstellungen als JSON-Datei speichern. Zum Wiederherstellen wählen Sie die Datei aus und prüfen die Änderungen, bevor Sie sie bestätigen. Die Ordnerstruktur und die Schalterstellung für die Ordneransicht bleiben auf diesem Gerät und sind nicht in der Sicherung enthalten.

<div align="center">

![Die Vorschau vergleicht die aktuellen Symbole der Arbeitsbereiche und das Profilbild mit denen aus der Sicherung.](docs/images/restore-preview.png)

</div>

## Ihre Einstellungen bleiben lokal

- Die Einstellungen zum Erscheinungsbild und die Fähnchen bleiben in diesem Browser- oder Desktop-Profil. Sie werden nicht zwischen Geräten synchronisiert.
- Ein eigener Name oder ein eigenes Profilbild gilt für alle Konten in diesem Profil.
- Wenn Sie Tinker deaktivieren, bleiben Ihre Einstellungen erhalten. Wenn Sie den Profilspeicher leeren, werden sie gelöscht.

## Kompatibilität

Welche Versionen von DeepSeek Harness und welche Plattformen Tinker unterstützt, steht in den [Hinweisen zur aktuellen Version](https://github.com/mikeoborotov/dsh-tinker/releases/latest).

## Lizenz

[MIT](LICENSE). Hinweise zu den mitgelieferten Grafiken und Daten finden Sie in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Die Markenrechte liegen bei den jeweiligen Inhabern. Die Verwendung der Marken bedeutet nicht, dass die Inhaber Tinker empfehlen.
