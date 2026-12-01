# Evidência #280: Excluir minha conta (390×844)

O harness abre `/perfil` no `ng serve` (configuração development) com a API e o Keycloak simulados pelo Playwright (`page.route`), clica em "Excluir minha conta", confere que o botão só libera com EXCLUIR, confirma e verifica que o `DELETE /me` foi chamado e que o app voltou para `/entrar`.

```bash
# em apps/pelada-web: npx ng serve --port 4300 --configuration development
cp docs/evidence/280-excluir-conta/harness-excluir-conta.mjs.txt /tmp/flow.mjs
mkdir -p flow && OUT=flow NODE_PATH=$(npm root -g) node /tmp/flow.mjs   # → OK — fluxo #280 completo
```

| # | Verificação |
|---|---|
| 01 | "Excluir minha conta" abaixo de "Sair da conta" em Meu perfil |
| 02 | Modal aberto; botão de confirmar desabilitado sem a palavra |
| 03 | Com EXCLUIR digitado, o botão libera |
| 04 | Depois de confirmar: `DELETE /me` chamado e app em `/entrar` |

O comportamento no banco e no Keycloak está coberto em `apps/api/test/280-api-excluir-conta.integration-spec.ts`.
