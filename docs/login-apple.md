# Login com Apple (Sign in with Apple) — issue #283

A App Store exige "Entrar com Apple" porque o app oferece "Entrar com Google" (diretriz 4.8).
O app usa o Keycloak como intermediário, igual ao Google: o botão abre o Keycloak com
`kc_idp_hint=apple`, que manda para a Apple e volta para o app.

O Keycloak não tem Apple embutido; usamos a extensão
[klausbetz/apple-identity-provider-keycloak](https://github.com/klausbetz/apple-identity-provider-keycloak)
(versão `1.14.0`, compatível com o Keycloak 26.0.x do compose).

## 1. Apple Developer (precisa da conta paga, US$ 99/ano)

Em [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources):

1. **App ID** do app iOS (o mesmo ID do pacote): marcar a capability **Sign in with Apple**.
2. **Services ID** (ex.: `<id-do-pacote>.web`): marcar **Sign in with Apple** → Configure:
   - Primary App ID: o App ID acima.
   - Domains: `resenha-auth.messiasneto.com`
   - Return URLs: `https://resenha-auth.messiasneto.com/realms/pelada/broker/apple/endpoint`
3. **Key**: criar uma chave com **Sign in with Apple** marcada. Baixar o `.p8` (só dá para baixar uma vez) e anotar o **Key ID**.
4. Anotar o **Team ID** (canto superior direito da conta).
5. Se a pessoa escolher "Ocultar meu e-mail", a Apple entrega um endereço `@privaterelay.appleid.com`. Para os e-mails de convite chegarem, cadastrar o domínio/remetente do SendGrid em **Services → Sign in with Apple for Email Communication**.

## 2. Keycloak (no PC onde roda o compose)

```powershell
npm.cmd run keycloak:apple-provider    # baixa o .jar em infra/keycloak/providers
docker compose restart keycloak
```

No console admin (`http://localhost:8080/admin`), realm **pelada** → **Identity providers** → **Apple**:

| Campo | Valor |
|---|---|
| Alias | `apple` (o app usa esse nome) |
| Client ID | o **Services ID** |
| Client Secret | o conteúdo inteiro do arquivo `.p8` |
| Team ID | o Team ID |
| Key ID | o Key ID da chave |
| Default Scopes | `name%20email` |
| First login flow | `first broker login` (o mesmo do Google) |

A Apple só envia nome e e-mail no **primeiro** login de cada pessoa. Se testar e apagar a conta,
remova também o app em "Usar Apple ID" nos Ajustes do iPhone para a Apple mandar os dados de novo.

## 3. Ligar o botão no app

O botão "Entrar com Apple" fica escondido até o build ter `PELADA_LOGIN_APPLE=1`:

```powershell
$env:PELADA_LOGIN_APPLE = "1"
npm.cmd run build:web:staging
```

O build do app de loja (Capacitor) usa o mesmo environment.
