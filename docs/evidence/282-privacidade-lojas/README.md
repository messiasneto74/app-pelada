# Evidência #282: política de privacidade, página de exclusão e links no app (390×844)

| # | Verificação |
|---|---|
| 01 | `/privacidade.html` servida pelo build web |
| 02 | `/excluir-conta.html` (URL de exclusão exigida pela Google Play) |
| 03 | Meu perfil com os links "Política de privacidade · Como excluir a conta" (harness de #280) |

```bash
# em apps/pelada-web: npx ng serve --port 4300 --configuration development
cp docs/evidence/282-privacidade-lojas/harness-paginas-legais.mjs.txt /tmp/shots.mjs
mkdir -p flow && OUT=flow NODE_PATH=$(npm root -g) node /tmp/shots.mjs   # → OK — páginas legais servidas
```

## Contato preenchido (2ª rodada)

| # | Verificação |
|---|---|
| 04 | `privacidade.html`: responsável "Messias Neto" e e-mail com link |
| 05 | `excluir-conta.html`: e-mail para pedidos sem acesso ao app |

```bash
cp docs/evidence/282-privacidade-lojas/harness-contato.mjs.txt /tmp/contato.mjs
mkdir -p flow && OUT=flow NODE_PATH=$(npm root -g) node /tmp/contato.mjs   # na raiz; → OK — contato preenchido
```
