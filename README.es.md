<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

Un complemento para [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Organiza espacios de trabajo y chats en carpetas, marca chats con banderas y personaliza los iconos de los espacios de trabajo, tu perfil y la barra lateral. Tinker te muestra los logotipos de los modelos de IA.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Descargas](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Descargas de los últimos 18 meses")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Instalación

1. Abre **Complementos / Agregar complemento**.
2. Selecciona **Registro oficial de npm**.
3. Pega la línea completa en el campo **Nombre o dirección del paquete**:

   ```text
   dsh-tinker@0.7.0
   ```

4. Haz clic en **Instalar** y habilita el complemento.

<details>
<summary>¿Por qué se incluye el número de versión?</summary>

Si escribes solo `dsh-tinker` durante las primeras 24 horas tras la publicación, la configuración de seguridad de [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) puede impedir que DSH seleccione la última versión.

</details>

## Funciones

### Carpetas para espacios de trabajo y chats

Agrupa los espacios de trabajo relacionados en carpetas y subcarpetas. Dentro de cada espacio, organiza los chats por tema sin mover ningún archivo.

<div align="center">

![Los mismos tres espacios de trabajo antes y después de agruparlos en carpetas. Los chats de Storefront se reparten entre Checkout y Wishlists. Dos de los tres chats de Wishlists tienen bandera](docs/images/folders.png)

</div>

En **Configuración / Tinker / Funciones**, activa **Carpetas para espacios de trabajo y chats** para sustituir la lista de espacios de trabajo. Esta función está desactivada de forma predeterminada y solo se puede activar en clientes compatibles.

Elige **Nueva carpeta de espacios de trabajo** en la barra lateral o **Nueva carpeta de sesiones** en el menú de un espacio de trabajo. Arrastra los elementos a las carpetas o usa sus menús para moverlos. Cada chat permanece en su espacio de trabajo. Usa **Cambiar icono** para elegir otro icono. La opción **Desagrupar** mueve el contenido de la carpeta un nivel hacia arriba sin eliminarlo.

Puedes buscar o cambiar a una lista única sin perder la organización de las carpetas. En las filas contraídas, el número azul indica cuántos chats tienen bandera y el gris, el total de chats que coinciden con el filtro de chats archivados.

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

### Banderas de los chats

Con la opción **Banderas de los chats** activada, pasa el cursor sobre un chat y haz clic en la bandera o elige **Poner bandera** en el menú del chat. Para quitarla, vuelve a hacer clic en la bandera o elige **Quitar bandera**.

Atajo de teclado predeterminado: `Ctrl+Alt+U` (en la aplicación de escritorio para Windows y Linux y en la versión web para Windows). Pone o quita la bandera del **chat abierto**, no del que está bajo el cursor.

<div align="center">

![Al pasar el cursor sobre un chat aparece el botón de la bandera. Los chats marcados llevan una bandera azul](docs/images/chat-flag.png)

</div>

La bandera no se quita al abrir o archivar el chat ni al reiniciar la aplicación. No cambia el estado de lectura.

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

![Pestaña Features de Tinker con los logotipos de los modelos activados en el selector de modelos y desactivados junto a los chats](docs/images/settings-features.png)

</div>

## Cómo guardar y restaurar tu configuración

En **Configuración / Tinker / Copia de seguridad**, guarda la configuración de Tinker en un archivo JSON. Para restaurarla, elige el archivo y revisa los cambios antes de confirmar. La organización de las carpetas y el estado del interruptor de esta función se guardan solo en este dispositivo y no se incluyen en la copia de seguridad.

<div align="center">

![La vista previa compara los iconos de los espacios de trabajo y el avatar que usas ahora con los de la copia de seguridad](docs/images/restore-preview.png)

</div>

## Tu configuración se guarda localmente

- Las preferencias de aspecto y las banderas de los chats se guardan en el perfil actual del navegador o de la aplicación de escritorio. No se sincronizan entre dispositivos.
- Si personalizas tu nombre o tu avatar, el cambio se aplica a todas las cuentas de este perfil.
- Al desactivar Tinker, se conserva la configuración. Si borras los datos del perfil, la configuración se elimina.

## Compatibilidad

Consulta la [última versión](https://github.com/mikeoborotov/dsh-tinker/releases/latest) para ver con qué versiones de DeepSeek Harness y sistemas operativos es compatible Tinker.

## Licencia

[MIT](LICENSE). Los avisos sobre los recursos gráficos y los datos incluidos figuran en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Las marcas pertenecen a sus respectivos titulares. Su uso no implica que estos respalden el complemento.
