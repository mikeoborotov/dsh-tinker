<div align="center">

![Tinker](icon.svg)

# DSH Tinker

[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **Português**

Um plug-in para o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Organize espaços de trabalho e conversas em pastas, marque conversas com bandeiras, veja os logotipos dos modelos de IA e personalize os ícones dos espaços de trabalho, seu perfil e a barra lateral.

[![npm](https://img.shields.io/npm/v/dsh-tinker?logo=npm&label=npm)](https://www.npmjs.com/package/dsh-tinker) [![Downloads](https://img.shields.io/npm/d18m/dsh-tinker?logo=npm&label=downloads "Downloads nos últimos 18 meses")](https://www.npmjs.com/package/dsh-tinker) [![MIT](https://img.shields.io/badge/license-MIT-111111.svg)](LICENSE)

</div>

## Instalação

1. Abra **Plug-ins / Adicionar plug-in**.
2. Selecione **Registro oficial do npm**.
3. Cole a linha inteira no campo **Nome ou endereço do pacote**:

   ```text
   dsh-tinker@0.7.0
   ```

4. Clique em **Instalar** e ative o plug-in.

<details>
<summary>Por que incluir o número da versão?</summary>

Se você digitar apenas `dsh-tinker` nas primeiras 24 horas após o lançamento, as configurações de segurança do [pnpm](https://github.com/pnpm/pnpm/releases/tag/v11.0.0) podem impedir que o DSH selecione a versão mais recente.

</details>

## Recursos

### Pastas para espaços de trabalho e conversas

Agrupe espaços de trabalho relacionados em pastas e subpastas. Em cada espaço, organize as conversas por assunto sem mover nenhum arquivo.

<div align="center">

![Os mesmos três espaços de trabalho antes e depois de organizá-los em pastas. As conversas de Storefront foram divididas entre Checkout e Wishlists. Duas das três conversas de Wishlists têm bandeira](docs/images/folders.png)

</div>

Em **Configurações / Tinker / Recursos**, ative **Pastas para espaços de trabalho e conversas** para substituir a lista de espaços de trabalho. Essa opção vem desativada e só pode ser ativada em clientes compatíveis.

Escolha **Nova pasta de espaços de trabalho** na barra lateral ou **Nova pasta de sessões** no menu de um espaço de trabalho. Arraste os itens para as pastas ou use o menu de cada item. As conversas permanecem no espaço de trabalho de origem. Use **Editar ícone** para mudar o ícone. A opção **Desagrupar** move o conteúdo da pasta para o nível acima sem apagar nenhum item.

Você pode pesquisar ou mudar para uma lista única sem perder a organização das pastas. Nas linhas recolhidas, o número azul indica quantas conversas têm bandeira e o cinza mostra o total de conversas que correspondem ao filtro de arquivamento.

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

### Bandeiras das conversas

Com o recurso **Bandeiras das conversas** ativado, passe o mouse sobre uma conversa e clique na bandeira ou escolha **Adicionar bandeira** no menu da conversa. Para remover a bandeira, clique nela novamente ou escolha **Remover bandeira**.

Atalho padrão: `Ctrl+Alt+U` (no aplicativo para Windows e Linux e na versão web para Windows). O atalho adiciona ou remove a bandeira da **conversa aberta**, não da que está sob o ponteiro do mouse.

<div align="center">

![O botão da bandeira aparece ao passar o mouse sobre uma conversa. A bandeira azul indica que a conversa está marcada](docs/images/chat-flag.png)

</div>

Abrir ou arquivar uma conversa não remove a bandeira. As bandeiras permanecem mesmo após reiniciar o aplicativo e não alteram o status de leitura.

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

![Aba Features do Tinker com os logotipos ativados no seletor de modelos e desativados ao lado das conversas](docs/images/settings-features.png)

</div>

## Como fazer backup e restaurar suas configurações

Em **Configurações / Tinker / Backup**, salve as configurações do Tinker em um arquivo JSON. Para restaurá-las, escolha o arquivo e confira as alterações antes de confirmar. A organização das pastas e o estado da opção que ativa o recurso ficam neste dispositivo e não fazem parte do backup.

<div align="center">

![A prévia compara os ícones dos espaços de trabalho e a foto do perfil antes e depois da restauração](docs/images/restore-preview.png)

</div>

## Suas configurações ficam neste dispositivo

- As configurações de aparência e as bandeiras ficam no perfil atual do navegador ou do aplicativo para computador. Não há sincronização entre dispositivos.
- Se você personalizar o nome ou a foto, a mudança vale para todas as contas deste perfil.
- Desativar o Tinker mantém suas configurações. Limpar os dados do perfil apaga essas configurações.

## Compatibilidade

Consulte a [versão mais recente](https://github.com/mikeoborotov/dsh-tinker/releases/latest) para ver quais versões do DeepSeek Harness e quais plataformas são compatíveis.

## Licença

[MIT](LICENSE). Os avisos sobre as ilustrações e os dados incluídos no pacote estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). As marcas pertencem aos respectivos titulares. O uso dessas marcas não implica o apoio dos titulares ao Tinker.
