<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

Un complemento para [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Iconos para los espacios de trabajo, logotipos de modelos de IA, banderas para marcar chats, un perfil personalizable y más espacio en la barra lateral.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Descargas](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Descargas de los últimos 18 meses")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Instalación

**¿Usas Tinker 0.4.x o 0.5.x?** Antes de actualizar, guarda una copia en **Configuración / Tinker / Copia de seguridad**. Estas versiones no pueden leer la configuración ni las copias de seguridad que contengan iconos nuevos de la versión 0.6.0.

1. Abre **Complementos / Agregar complemento**.
2. Selecciona **Registro oficial de npm**.
3. Pega la línea completa en el campo **Nombre o dirección del paquete**:

   ```text
   dsh-tinker@0.6.0
   ```

4. Haz clic en **Instalar** y habilita el complemento.

<details>
<summary>¿Por qué se incluye el número de versión?</summary>

Para asegurarte de instalar la última versión del complemento. Si escribes solo `dsh-tinker` en las primeras 24 horas tras la publicación de una nueva versión, DSH puede instalar una versión anterior. Esto se debe a la configuración de seguridad de [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0), el gestor de paquetes que usa DSH.

</details>

## Funciones

### Logotipos de los modelos

Verás los logotipos en el campo de mensaje, el selector de modelos y la lista de chats. Tinker también reconoce algunos modelos disponibles por suscripción o a través de servicios de enrutamiento. Si no reconoce un modelo o no puede distinguirlo de otro, se mantiene el icono genérico de IA.

<div align="center">

![Los mismos seis chats antes y después de añadir los logotipos de los modelos junto a los títulos](docs/images/model-logos.png)

</div>

<details>
<summary>Ejemplo: cómo elegir un modelo al escribir un mensaje</summary>
<br>

<div align="center">

![El selector muestra los mismos seis logotipos. En el campo de mensaje está seleccionado DeepSeek V4 Pro](docs/images/model-picker.png)

</div>

</details>

### Aspecto de los espacios de trabajo

Asigna a cada espacio de trabajo su propio icono en la barra lateral.

<div align="center">

![Demo Lab en la barra lateral antes y después de sustituir la carpeta predeterminada por un icono de código verde](docs/images/workspace-sidebar.png)

</div>

En el menú del espacio de trabajo, selecciona **Cambiar icono**. Explora los 1512 iconos por categoría o busca en cualquiera de los ocho idiomas disponibles. Elige **Rellenos** o **De contorno** y selecciona un color. También puedes usar un emoji o subir una imagen.

Cuando actualizas Tinker o restauras una copia de seguridad anterior, el complemento sustituye los 36 iconos originales por sus equivalentes con relleno y conserva los colores que elegiste.

<div align="center">

![La vista previa muestra un icono de código verde junto a Demo Lab. A la derecha aparecen la paleta de colores, el buscador y los iconos con relleno](docs/images/workspace-icons.png)

</div>

<details>
<summary>Ejemplos: cómo añadir un emoji o una imagen</summary>
<br>

<div align="center">

![Búsqueda de «rocket» en el selector de emojis del espacio de trabajo](docs/images/workspace-emoji.png)

![Arrastra una imagen o elige un archivo para usarlo como icono del espacio de trabajo](docs/images/workspace-image.png)

</div>

</details>

### Marcar para después

Pasa el cursor sobre un chat y haz clic en la bandera de la derecha o elige **Marcar para después** en el menú del chat.

Atajo de teclado predeterminado: `Ctrl+Alt+U` (en la aplicación de escritorio para Windows y Linux y en la versión web para Windows). Marca el **chat abierto**, no el que está bajo el cursor.

<div align="center">

![Al pasar el cursor sobre la bandera sin relleno aparece «Flag for later». Al hacer clic, aparece una bandera azul a la izquierda del título del chat](docs/images/chat-flag.png)

</div>

La bandera azul se mantiene incluso después de reiniciar la aplicación y desaparece cuando vuelves a abrir el chat. No cambia el estado de lectura. Los iconos de estado de DSH pueden ocultarla temporalmente.

### Aspecto del perfil

En el menú de tu cuenta, en la esquina inferior izquierda, selecciona **Nombre y avatar**. Puedes cambiarlos por separado. El botón **Usar el nombre y el avatar de DeepSeek** restablece ambos. Los cambios de nombre y avatar no modifican tu cuenta de DeepSeek.

<div align="center">

![En la barra lateral, el nombre cambia de Sam a Sam Rivera y el avatar predeterminado se sustituye por una ilustración de un atardecer en la montaña](docs/images/account-sidebar.png)

</div>

<details>
<summary>Ejemplo: cómo cambiar tu nombre y avatar</summary>
<br>

<div align="center">

![El editor de perfil muestra un avatar personalizado, un nombre y la opción de volver a usar los datos de la cuenta de DeepSeek](docs/images/account-appearance.png)

</div>

</details>

### Más espacio en la barra lateral

Oculta el encabezado de DeepSeek Harness para ganar espacio. El botón **Nueva sesión** y los enlaces de navegación se desplazarán hacia arriba.

<div align="center">

![Al ocultar el encabezado de DeepSeek Harness, New Session, Plugins, Automation tasks y More suben en la barra lateral](docs/images/sidebar-branding.png)

</div>

## Activa solo lo que necesites

En **Configuración / Tinker** puedes activar o desactivar cada función por separado.

<div align="center">

![Seis interruptores en la pestaña Features de Tinker. En este ejemplo, los logotipos aparecen en el selector de modelos, pero no junto a los chats](docs/images/settings-features.png)

</div>

## Cómo guardar y restaurar tu configuración

En **Configuración / Tinker / Copia de seguridad**, guarda la configuración de Tinker en un archivo JSON. Para restaurarla, elige el archivo y revisa los cambios antes de confirmar.

<div align="center">

![La vista previa compara los iconos de los espacios de trabajo y el avatar que usas ahora con los de la copia de seguridad](docs/images/restore-preview.png)

</div>

## Tu configuración se guarda localmente

- Las preferencias de aspecto y las banderas de los chats se guardan en el perfil actual del navegador o de la aplicación de escritorio. No se sincronizan entre dispositivos.
- Si personalizas tu nombre o tu avatar, el cambio se aplica a todas las cuentas de este perfil.
- Al desactivar Tinker, se conserva la configuración. Si borras los datos del perfil, la configuración se elimina.

## Compatibilidad

Consulta la [última versión](https://github.com/mikeoborotov/dsh-tinker/releases/latest) para ver con qué versiones de DeepSeek Harness y sistemas operativos es compatible Tinker.

¿Usas una versión anterior de Tinker? Consulta sus [notas de publicación](https://github.com/mikeoborotov/dsh-tinker/releases).

## Licencia

[MIT](LICENSE). Los avisos sobre los recursos gráficos y los datos incluidos figuran en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Las marcas pertenecen a sus respectivos titulares. Su uso no implica que estos respalden el complemento.
