# #290 — compartilhar, convite e vibração nativos

`harness-recursos-nativos.mjs.txt` (Playwright, 390×844) roda duas vezes, contra dois
`ng serve` com `environment` diferente, para cobrir os três estados do convite:

| Arquivo | Servidor (config) | O que mostra |
|---|---|---|
| `01-convite-navegador.png` | `ng serve --configuration development` (porta 4301) | No navegador, o link usa a origem atual (`http://localhost:4301/convite/tok-1`); sem "Compartilhar convite" (Chromium headless não tem Web Share) |
| `02-convite-nativo.png` | mesmo servidor, `androidBridge` injetado (simula o app) | Com `webUrl` configurada (`environment.development.ts`), o link usa a URL pública (`http://localhost:4200/...`), não a porta do servidor; botão "Compartilhar convite" aparece |
| `03-convite-nativo-sem-weburl.png` | `ng serve --configuration production` (porta 4302), `environment.ts` com `webUrl: ''` e hosts não-placeholder (só para o teste — nunca committed assim) | Sem `webUrl` configurada, o app bloqueia e mostra erro em vez de gerar `https://localhost/convite/...` (achado B1 do Cursor na PR #291, corrigido no commit `4765842`) |
| `04-sorteio-compartilhar-navegador.png` | porta 4301, sem `androidBridge` | Modal "Compartilhar times" do sorteio: no navegador mostra "Salvar imagem" e não mostra "Compartilhar…" |
| `05-sorteio-compartilhar-nativo.png` | porta 4301, com `androidBridge` | No app nativo some "Salvar imagem" (a WebView não baixa Blob) e "Compartilhar…" sempre aparece, usando `@capacitor/share` |

Como simular "app nativo" num `ng serve` comum: `Capacitor.getPlatform()` só deixa de
ser `'web'` com `window.androidBridge` (Android) ou
`window.webkit.messageHandlers.bridge` (iOS) presentes — o harness injeta
`window.androidBridge = {}` via `addInitScript` antes de qualquer script da página.

Para o caso 3, o `environment.ts` real de produção tem hosts placeholder
(`api.example.com`/`auth.example.com`) e uma guarda (`environment-guard.ts`) que
derruba o app de propósito nesse caso — então o teste local trocou temporariamente
esses hosts por outros não-placeholder (mesma forma de `build:mobile` sem
`PELADA_WEB_URL`/`build:mobile:staging`), só para o `ng serve` local, sem
committar o arquivo nesse estado.
