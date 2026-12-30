<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md) · [Português](README.pt.md)

Ein Plugin für [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness): eigene Symbole für Arbeitsbereiche, Logos der KI-Modelle, Fähnchen für Chats, ein individuelles Profil und mehr Platz in der Seitenleiste.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads in den letzten 18 Monaten")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Installation

**Sie verwenden Tinker 0.4.x oder 0.5.x?** Erstellen Sie vor dem Update unter **Einstellungen / Tinker / Sicherung** eine Sicherung. Diese Versionen können Einstellungen und Sicherungen nicht lesen, wenn sie Symbole enthalten, die erst mit 0.6.0 hinzugekommen sind.

1. Öffnen Sie **Plugins / Plugin hinzufügen**.
2. Wählen Sie **Offizielle npm-Registrierung**.
3. Fügen Sie die gesamte Zeile in das Feld **Name oder Adresse des Pakets** ein:

   ```text
   dsh-tinker@0.6.0
   ```

4. Klicken Sie auf **Installieren** und aktivieren Sie das Plugin.

<details>
<summary>Warum ist die Versionsnummer angegeben?</summary>

So stellen Sie sicher, dass Sie die neueste Version des Plugins installieren. Wenn Sie in den ersten 24 Stunden nach der Veröffentlichung nur `dsh-tinker` eingeben, installiert DSH möglicherweise eine ältere Version. Das liegt an den Sicherheitseinstellungen von [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0), dem Paketmanager von DSH.

</details>

## Funktionen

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

Beim Update des Plugins oder beim Wiederherstellen einer älteren Sicherung ersetzt Tinker die 36 ursprünglichen Symbole durch passende gefüllte Symbole. Ihre Farbauswahl bleibt erhalten.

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

### Für später vormerken

Bewegen Sie den Mauszeiger über einen Chat und klicken Sie auf das Fähnchen rechts in der Zeile. Oder wählen Sie im Chatmenü **Für später vormerken**.

Standardkürzel: `Ctrl+Alt+U` (Desktop unter Windows und Linux, Webclient unter Windows). Damit merken Sie den **geöffneten Chat** vor, nicht den unter dem Mauszeiger.

<div align="center">

![Beim Zeigen auf das leere Fähnchen erscheint „Flag for later“. Nach dem Klick steht ein blaues Fähnchen links neben dem Chattitel.](docs/images/chat-flag.png)

</div>

Das blaue Fähnchen bleibt auch nach einem Neustart sichtbar, bis Sie den Chat erneut öffnen. Der Lesestatus bleibt unverändert. Statussymbole von DSH können das Fähnchen vorübergehend verdecken.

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

![Sechs Schalter auf dem Tab „Features“ von Tinker. Hier sind Modelllogos in der Modellauswahl eingeschaltet und neben den Chats ausgeschaltet.](docs/images/settings-features.png)

</div>

## Einstellungen sichern und wiederherstellen

Unter **Einstellungen / Tinker / Sicherung** können Sie Ihre Tinker-Einstellungen als JSON-Datei speichern. Zum Wiederherstellen wählen Sie die Datei aus und prüfen die Änderungen, bevor Sie sie bestätigen.

<div align="center">

![Die Vorschau vergleicht die aktuellen Symbole der Arbeitsbereiche und das Profilbild mit denen aus der Sicherung.](docs/images/restore-preview.png)

</div>

## Ihre Einstellungen bleiben lokal

- Die Einstellungen zum Erscheinungsbild und die Fähnchen bleiben in diesem Browser- oder Desktop-Profil. Sie werden nicht zwischen Geräten synchronisiert.
- Ein eigener Name oder ein eigenes Profilbild gilt für alle Konten in diesem Profil.
- Wenn Sie Tinker deaktivieren, bleiben Ihre Einstellungen erhalten. Wenn Sie den Profilspeicher leeren, werden sie gelöscht.

## Kompatibilität

Welche Versionen von DeepSeek Harness und welche Plattformen Tinker unterstützt, steht in den [Hinweisen zur aktuellen Version](https://github.com/mikeoborotov/dsh-tinker/releases/latest).

Nutzen Sie eine ältere Version von Tinker? Lesen Sie die [Hinweise zu Ihrer Version](https://github.com/mikeoborotov/dsh-tinker/releases).

## Lizenz

[MIT](LICENSE). Hinweise zu den mitgelieferten Grafiken und Daten finden Sie in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Die Markenrechte liegen bei den jeweiligen Inhabern. Die Verwendung der Marken bedeutet nicht, dass die Inhaber Tinker empfehlen.
