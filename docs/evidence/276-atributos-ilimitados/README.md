# Evidência #276: atributos avaliados sem limite (390×844)

O harness usa os previews dev de #273 (`/dev/avaliacao-atributos/regras` e `/perfil`, com estado no `sessionStorage`). Ele adiciona as 8 sugestões extras e mais 2 atributos próprios, num total de **16**. Depois salva, recarrega as Regras, edita "Liderança" = 8 no perfil, salva e recarrega.

```bash
# em apps/pelada-web: npx ng serve --port 4300
cp docs/evidence/276-atributos-ilimitados/harness-16-atributos.mjs.txt /tmp/flow.mjs
mkdir -p flow3 && OUT=flow3 NODE_PATH=$(npm root -g) node /tmp/flow.mjs   # → OK — fluxo #276 (16 atributos) completo
```

| # | Verificação |
|---|---|
| 01 | Sugestões e "Adicionar" seguem habilitados; título "Atributos avaliados (16)" |
| 02 | Depois de salvar e recarregar as Regras, os 16 continuam lá |
| 03 | O perfil edita os 16 sliders; "Liderança 8/10" persiste depois de recarregar |
