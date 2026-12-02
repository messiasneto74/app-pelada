# #288 — web com @capacitor/* 9

O web usa `@capacitor/core`, `@capacitor/app` e `@capacitor/browser` para decidir entre login web e nativo. Depois da troca para a versão 9, o harness `harness-capacitor9.mjs.txt` (Playwright, 390×844, `ng serve --configuration development`, Keycloak e API simulados) confere:

| Arquivo | O que mostra |
|---|---|
| `01-entrar.png` | Entrar abre normalmente |
| `02-criar-conta.png` | Aba Criar conta |
| `03-privacidade.png` / `04-excluir-conta.png` | Páginas legais |
| `05-apoie.png` | Área logada (aba Apoiar) carregando com sessão |

Além das capturas, o harness clica em "Entrar com Google" e exige que o navegador vá para o Keycloak com `kc_idp_hint=google` e `redirect_uri` do web (fluxo web, não nativo).
