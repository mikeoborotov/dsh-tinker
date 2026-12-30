<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **Português**

Um plug-in para o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Ícones para espaços de trabalho, logotipos dos modelos de IA, bandeiras nas conversas, perfil personalizado e uma barra lateral mais simples.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads nos últimos 18 meses")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Instalação

**Você usa o Tinker 0.4.x ou 0.5.x?** Antes de atualizar, faça um backup em **Configurações / Tinker / Backup**. Essas versões não conseguem ler configurações ou backups que contenham ícones adicionados na versão 0.6.0.

1. Abra **Plug-ins / Adicionar plug-in**.
2. Selecione **Registro oficial do npm**.
3. Cole a linha inteira no campo **Nome ou endereço do pacote**:

   ```text
   dsh-tinker@0.6.0
   ```

4. Clique em **Instalar** e ative o plug-in.

<details>
<summary>Por que incluir o número da versão?</summary>

Para garantir que você instale a versão mais recente do plug-in. Se você digitar apenas `dsh-tinker` nas primeiras 24 horas após o lançamento de uma nova versão, o DSH poderá instalar uma versão anterior. Isso se deve às configurações de segurança do [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0), o gerenciador de pacotes que o DSH usa.

</details>

## Recursos

### Logotipos dos modelos

Os logotipos aparecem no campo de mensagem, no seletor de modelos e na lista de conversas. Isso também vale para modelos compatíveis acessados por assinatura ou por serviços de roteamento. Se o Tinker não conseguir identificar o modelo com certeza, o ícone genérico de IA permanece.

<div align="center">

![As mesmas seis conversas antes e depois da inclusão dos logotipos dos modelos ao lado dos títulos](docs/images/model-logos.png)

</div>

<details>
<summary>Exemplo: como escolher um modelo no campo de mensagem</summary>
<br>

<div align="center">

![O seletor mostra os mesmos seis logotipos. O modelo selecionado no campo de mensagem é o DeepSeek V4 Pro](docs/images/model-picker.png)

</div>

</details>

### Aparência dos espaços de trabalho

Escolha um ícone para cada espaço de trabalho na barra lateral.

<div align="center">

![Demo Lab na barra lateral antes e depois da troca da pasta padrão por um ícone verde de código](docs/images/workspace-sidebar.png)

</div>

No menu do espaço de trabalho, selecione **Personalizar ícone**. Explore os 1.512 ícones por categoria ou pesquise em qualquer um dos oito idiomas disponíveis. Escolha **Preenchidos** ou **Contorno** e selecione uma cor. Você também pode usar um emoji ou carregar uma imagem.

Ao atualizar o Tinker ou restaurar um backup antigo, os 36 ícones originais são substituídos pelos ícones preenchidos correspondentes. As cores que você escolheu são mantidas.

<div align="center">

![A prévia mostra um ícone verde de código ao lado de Demo Lab. À direita ficam a paleta de cores, o campo de busca e os ícones preenchidos](docs/images/workspace-icons.png)

</div>

<details>
<summary>Exemplos: como usar um emoji ou uma imagem</summary>
<br>

<div align="center">

![Pesquisa por “rocket” no seletor de emojis do espaço de trabalho](docs/images/workspace-emoji.png)

![Área para soltar uma imagem ou escolher um arquivo como ícone do espaço de trabalho](docs/images/workspace-image.png)

</div>

</details>

### Marcar para depois

Passe o mouse sobre uma conversa e clique na bandeira à direita ou escolha **Marcar para depois** no menu da conversa.

Atalho padrão: `Ctrl+Alt+U` (no aplicativo para Windows e Linux e na versão web para Windows). O atalho marca a **conversa aberta**, não a que está sob o ponteiro do mouse.

<div align="center">

![Ao passar o mouse sobre a bandeira sem preenchimento, aparece a dica “Flag for later”. Após o clique, uma bandeira azul aparece à esquerda do título da conversa](docs/images/chat-flag.png)

</div>

A bandeira azul fica visível até você reabrir a conversa, mesmo que reinicie o aplicativo. Ela não altera o status de leitura. Os ícones de status do DSH podem ocultá-la temporariamente.

### Aparência do perfil

No menu da conta, no canto inferior esquerdo, selecione **Nome e foto**. Você pode alterar o nome de exibição e a foto separadamente. **Usar nome e foto da conta DeepSeek** restaura os dois de uma só vez. Sua conta DeepSeek não muda.

<div align="center">

![Antes, a barra lateral mostra Sam com o avatar padrão. Depois, mostra Sam Rivera com uma ilustração do pôr do sol nas montanhas](docs/images/account-sidebar.png)

</div>

<details>
<summary>Exemplo: como alterar o nome e a foto</summary>
<br>

<div align="center">

![Editor de perfil com foto personalizada, nome de exibição e a opção de voltar a usar os dados da conta DeepSeek](docs/images/account-appearance.png)

</div>

</details>

### Barra lateral mais simples

Oculte o cabeçalho do DeepSeek Harness para ganhar espaço na tela. O botão **Nova sessão** e os links de navegação sobem na barra lateral.

<div align="center">

![Com o cabeçalho do DeepSeek Harness oculto, os itens New Session, Plugins, Automation tasks e More ficam mais acima na barra lateral](docs/images/sidebar-branding.png)

</div>

## Ative só o que você usa

Em **Configurações / Tinker**, ative ou desative cada recurso separadamente.

<div align="center">

![Seis opções na aba Features do Tinker. Neste exemplo, os logotipos aparecem no seletor de modelos, mas não ao lado das conversas](docs/images/settings-features.png)

</div>

## Como fazer backup e restaurar suas configurações

Em **Configurações / Tinker / Backup**, salve as configurações do Tinker em um arquivo JSON. Para restaurá-las, escolha o arquivo e confira as alterações antes de confirmar.

<div align="center">

![A prévia compara os ícones dos espaços de trabalho e a foto do perfil antes e depois da restauração](docs/images/restore-preview.png)

</div>

## Suas configurações ficam neste dispositivo

- As configurações de aparência e as bandeiras ficam no perfil atual do navegador ou do aplicativo para computador. Não há sincronização entre dispositivos.
- Se você personalizar o nome ou a foto, a mudança vale para todas as contas deste perfil.
- Desativar o Tinker mantém suas configurações. Limpar os dados do perfil apaga essas configurações.

## Compatibilidade

Consulte a [versão mais recente](https://github.com/mikeoborotov/dsh-tinker/releases/latest) para ver quais versões do DeepSeek Harness e quais plataformas são compatíveis.

Usa uma versão anterior do Tinker? Consulte as [notas da versão](https://github.com/mikeoborotov/dsh-tinker/releases).

## Licença

[MIT](LICENSE). Os avisos sobre as ilustrações e os dados incluídos no pacote estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). As marcas pertencem aos respectivos titulares. O uso dessas marcas não implica o apoio dos titulares ao Tinker.
