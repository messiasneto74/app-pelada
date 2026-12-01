# Evidência #283: "Entrar com Apple" (390×844)

`/entrar` no `ng serve` (configuração development, `loginProviders.apple = true`), com o Keycloak simulado. O harness confere que o botão aparece abaixo de "Entrar com Google" e que o clique abre o Keycloak com `kc_idp_hint=apple`.

```bash
# em apps/pelada-web: npx ng serve --port 4300 --configuration development
cp docs/evidence/283-login-apple/harness-login-apple.mjs.txt /tmp/shot.mjs
mkdir -p flow && OUT=flow NODE_PATH=$(npm root -g) node /tmp/shot.mjs   # → OK — fluxo #283
```

O login de ponta a ponta com a Apple depende da conta Apple Developer e do provedor no Keycloak (`docs/login-apple.md`).
