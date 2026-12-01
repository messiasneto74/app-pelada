# Respostas dos formulários das lojas (Google Play e App Store)

Copiar estas respostas nos formulários do Play Console e do App Store Connect. Elas batem com
`apps/pelada-web/public/privacidade.html`; se o app mudar o que coleta, atualize os três juntos.

## Identidade do app

| Campo | Valor |
|---|---|
| Nome do app (Play e App Store) | VamoPlay |
| ID do pacote (Android `applicationId` / iOS bundle id) | `com.messiasneto.vamoplay` (não muda depois de publicado) |
| Deep link do login nativo | `com.messiasneto.vamoplay://callback` (cadastrar em "Valid redirect URIs" do client `pelada-web` no Keycloak de produção) |

## URLs

| Campo | URL |
|---|---|
| Política de privacidade | `https://<dominio-do-app>/privacidade.html` |
| Exclusão de conta (Play: "URL de exclusão de conta") | `https://<dominio-do-app>/excluir-conta.html` |

Hoje o domínio é `resenha.messiasneto.com`.

## Google Play: Segurança dos dados

- O app coleta ou compartilha dados do usuário? **Sim**
- Todos os dados são criptografados em trânsito? **Sim** (HTTPS)
- Você oferece uma forma de os usuários pedirem a exclusão dos dados? **Sim** (no app e pela URL acima)
- Compartilhamento com terceiros: **Não** (prestadores de serviço como Cloudflare e SendGrid não contam como compartilhamento na definição do Google)

| Tipo de dado (categoria do Play) | Coletado | Obrigatório? | Finalidade |
|---|---|---|---|
| Informações pessoais → Nome | Sim | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Informações pessoais → Endereço de e-mail | Sim | Obrigatório | Gerenciamento da conta |
| Informações pessoais → Número de telefone | Sim | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Informações pessoais → IDs do usuário | Sim | Obrigatório | Gerenciamento da conta |
| Fotos e vídeos → Fotos | Sim | Opcional | Funcionalidade do app |
| Informações financeiras → Outras informações financeiras | Sim (registros do caixa da pelada, sem cartão nem conta bancária) | Opcional | Funcionalidade do app |
| Atividade no app → Outros conteúdos gerados pelo usuário | Sim (presença, avaliações, placares) | Opcional | Funcionalidade do app |

Não coletados: localização, contatos, histórico de navegação, identificadores de publicidade, dados de saúde, mensagens, arquivos, áudio, diagnósticos de falha.

Os dados são processados de forma efêmera? **Não.**

## App Store: Privacidade do app

- "Você ou seus parceiros coletam dados deste app?" **Sim**
- Rastreamento (tracking): **Não** em todos os itens. O app não precisa do pedido de rastreamento (ATT).

| Tipo de dado (Apple) | Vinculado à identidade? | Usado para rastreamento? | Finalidade |
|---|---|---|---|
| Informações de contato → Nome | Sim | Não | Funcionalidade do app |
| Informações de contato → E-mail | Sim | Não | Funcionalidade do app |
| Informações de contato → Telefone | Sim | Não | Funcionalidade do app |
| Conteúdo do usuário → Fotos ou vídeos | Sim | Não | Funcionalidade do app |
| Conteúdo do usuário → Outro conteúdo do usuário | Sim | Não | Funcionalidade do app |
| Informações financeiras → Outras informações financeiras | Sim | Não | Funcionalidade do app |
| Identificadores → ID do usuário | Sim | Não | Funcionalidade do app |

## Classificação etária

O app deve sair **Livre** (Brasil, ClassInd) / **Everyone** / **4+**.

**IARC (Google Play):** categoria "Utilitário, produtividade, comunicação ou outro".

| Pergunta | Resposta |
|---|---|
| Violência, sexo, linguagem imprópria, drogas, jogos de azar | Não |
| Os usuários podem interagir ou trocar conteúdo? | Sim (membros da mesma pelada veem nomes, fotos e avaliações uns dos outros) |
| Compartilha a localização do usuário? | Não |
| Permite compras digitais? | Não |
| É um navegador da web ou mecanismo de pesquisa? | Não |

**Apple:** todas as perguntas de conteúdo como "Nenhum". Em "Conteúdo gerado pelo usuário / interação social" marcar que há interação limitada entre membros da mesma pelada. "Concursos e jogos de azar": Não. "Acesso irrestrito à web": Não.

## Outros campos

- Público-alvo (Play): 18 anos ou mais (13+ também é aceitável). Não marcar faixas abaixo de 13 para não entrar nas regras de apps para crianças.
- Anúncios (Play): **O app não contém anúncios.**
- Compras no app: **Nenhuma.** A tela de apoio por Pix fica escondida no app de loja (`apps/pelada-web/src/app/core/apoio/apoio.config.ts`).
- Acesso ao app (Play) / Informações para revisão (Apple): usuário e senha da conta de revisão, ver `docs/conta-revisao-lojas.md`.
