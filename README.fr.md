<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

Un plugin pour [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Organisez vos espaces de travail et vos conversations dans des dossiers, marquez les conversations d’un drapeau, affichez les logos des modèles d’IA et personnalisez les icônes de vos espaces de travail, votre profil et la barre latérale.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Téléchargements](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Téléchargements des 18 derniers mois")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Installation

1. Ouvrez **Plugins / Ajouter un plugin**.
2. Sélectionnez **Registre officiel npm**.
3. Collez la ligne entière dans le champ **Nom ou adresse du colis** :

   ```text
   dsh-tinker@0.7.0
   ```

4. Cliquez sur **Installer**, puis activez le plugin.

<details>
<summary>Pourquoi préciser le numéro de version ?</summary>

Si vous saisissez uniquement `dsh-tinker` dans les 24 heures qui suivent la publication, les paramètres de sécurité de [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) peuvent empêcher DSH de sélectionner la dernière version.

</details>

## Fonctionnalités

### Dossiers pour les espaces de travail et les conversations

Regroupez les espaces de travail liés dans des dossiers et sous-dossiers. Dans chaque espace, classez les conversations par thème sans déplacer de fichiers.

<div align="center">

![Les trois mêmes espaces de travail avant et après leur classement dans des dossiers. Les conversations de Storefront sont réparties entre Checkout et Wishlists. Dans Wishlists, deux conversations sur trois portent un drapeau](docs/images/folders.png)

</div>

Dans **Paramètres / Tinker / Fonctionnalités**, activez **Dossiers pour les espaces de travail et les conversations** pour remplacer la liste des espaces de travail. Cette option est désactivée par défaut et ne peut être activée que sur les clients compatibles.

Choisissez **Nouveau dossier d’espaces de travail** dans la barre latérale ou **Nouveau dossier de conversations** dans le menu d’un espace de travail. Faites glisser les éléments dans les dossiers ou utilisez leur menu. Chaque conversation reste dans son espace de travail. Pour personnaliser un dossier, choisissez **Changer l’icône**. La commande **Dissoudre** supprime uniquement le dossier. Son contenu remonte d’un niveau.

Vous pouvez lancer une recherche ou passer à une liste unique sans perdre l’organisation de vos dossiers. Sur les lignes réduites, le nombre en bleu indique combien de conversations portent un drapeau. Le nombre en gris indique le total des conversations qui correspondent au filtre d’archivage.

### Logos des modèles

Les logos s’affichent dans la zone de saisie, le sélecteur de modèle et la liste des conversations. Tinker reconnaît aussi certains modèles accessibles par abonnement ou via un service de routage. Si le modèle est inconnu ou si plusieurs modèles correspondent, l’icône générique de l’IA reste affichée.

<div align="center">

![Les six mêmes conversations avant et après l’ajout des logos des modèles à côté des titres](docs/images/model-logos.png)

</div>

<details>
<summary>Exemple : choisir un modèle dans la zone de saisie</summary>
<br>

<div align="center">

![Le sélecteur présente les six mêmes logos. DeepSeek V4 Pro est sélectionné dans la zone de saisie](docs/images/model-picker.png)

</div>

</details>

### Icônes des espaces de travail

Donnez à chaque espace de travail sa propre icône dans la barre latérale.

<div align="center">

![Dans la barre latérale, l’icône de dossier par défaut de Demo Lab est remplacée par une icône de code verte](docs/images/workspace-sidebar.png)

</div>

Dans le menu de l’espace de travail, sélectionnez **Changer l’icône**. Parcourez les 1 512 icônes par catégorie ou lancez une recherche dans l’une des huit langues disponibles. Choisissez **Pleines** ou **Contour**, puis une couleur. Vous pouvez aussi utiliser un emoji ou importer une image.

<div align="center">

![L’aperçu montre une icône de code verte à côté de Demo Lab. À droite figurent la palette de couleurs, le champ de recherche et les icônes pleines](docs/images/workspace-icons.png)

</div>

<details>
<summary>Exemples : utiliser un emoji ou une image</summary>
<br>

<div align="center">

![Recherche du mot « rocket » dans le sélecteur d’emojis de l’espace de travail](docs/images/workspace-emoji.png)

![Pour utiliser une image comme icône de l’espace de travail, déposez-la ici ou choisissez un fichier](docs/images/workspace-image.png)

</div>

</details>

### Drapeaux des conversations

Une fois l’option **Drapeaux des conversations** activée, survolez une conversation et cliquez sur le drapeau, ou choisissez **Ajouter un drapeau** dans son menu. Pour le retirer, cliquez à nouveau dessus ou choisissez **Retirer le drapeau**.

Raccourci par défaut : `Ctrl+Alt+U` (application de bureau sous Windows et Linux, navigateur sous Windows). Il permet d’ajouter ou de retirer un drapeau sur la **conversation ouverte**, pas sur celle que vous survolez.

<div align="center">

![Le bouton en forme de drapeau apparaît au survol d’une conversation. Un drapeau bleu indique que la conversation est marquée](docs/images/chat-flag.png)

</div>

Ouvrir ou archiver une conversation ne retire pas son drapeau. Les drapeaux restent en place après un redémarrage et ne modifient pas le statut de lecture.

### Apparence du profil

Dans le menu du compte en bas à gauche, choisissez **Nom et avatar**. Vous pouvez modifier séparément le nom affiché et l’avatar. Le bouton **Utiliser le nom et l’avatar du compte DeepSeek** rétablit les deux à la fois. Votre compte DeepSeek reste inchangé.

<div align="center">

![Dans la barre latérale, le nom passe de Sam à Sam Rivera et un coucher de soleil en montagne remplace l’avatar par défaut](docs/images/account-sidebar.png)

</div>

<details>
<summary>Exemple : modifier votre nom et votre avatar</summary>
<br>

<div align="center">

![L’éditeur de profil avec un avatar personnalisé, un nom affiché et la possibilité de reprendre le nom et l’avatar du compte DeepSeek](docs/images/account-appearance.png)

</div>

</details>

### Plus de place dans la barre latérale

Masquez l’en-tête DeepSeek Harness pour gagner de la place. Le bouton **Nouvelle séance** et les liens de navigation remontent dans la barre latérale.

<div align="center">

![Sans l’en-tête DeepSeek Harness, les éléments New Session, Plugins, Automation tasks et More remontent dans la barre latérale](docs/images/sidebar-branding.png)

</div>

## Activez uniquement ce dont vous avez besoin

Dans **Paramètres / Tinker**, activez ou désactivez chaque fonctionnalité séparément.

<div align="center">

![Dans l’onglet Features de Tinker, les logos des modèles sont activés dans le sélecteur de modèle, mais pas dans la liste des conversations](docs/images/settings-features.png)

</div>

## Sauvegarder et restaurer vos paramètres

Dans **Paramètres / Tinker / Sauvegarde**, enregistrez vos paramètres Tinker dans un fichier JSON. Pour les restaurer, choisissez ce fichier et vérifiez les changements avant de confirmer. L’organisation des dossiers et l’état de l’option **Dossiers pour les espaces de travail et les conversations** restent sur cet appareil et ne sont pas inclus dans la sauvegarde.

<div align="center">

![L’aperçu avant restauration compare les icônes actuelles des espaces de travail et l’avatar actuel à ceux de la sauvegarde](docs/images/restore-preview.png)

</div>

## Vos paramètres restent sur cet appareil

- Les réglages d’apparence et les drapeaux restent dans le profil actuel du navigateur ou de l’application de bureau. Ils ne sont pas synchronisés entre les appareils.
- Le nom et l’avatar personnalisés s’appliquent à tous les comptes de ce profil.
- Si vous désactivez Tinker, vos paramètres sont conservés. Si vous effacez les données du profil, ils sont supprimés.

## Compatibilité

Consultez les [notes de la dernière version](https://github.com/mikeoborotov/dsh-tinker/releases/latest) pour connaître les versions de DeepSeek Harness et les systèmes d’exploitation pris en charge.

## Licence

[MIT](LICENSE). Les mentions relatives aux illustrations et aux données fournies avec le plugin figurent dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Les marques appartiennent à leurs propriétaires respectifs. Leur utilisation n’implique pas que ces derniers approuvent le plugin.
