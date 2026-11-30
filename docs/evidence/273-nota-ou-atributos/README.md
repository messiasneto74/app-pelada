# Evidência #273: avaliação por nota OU atributos (390×844)

Harness funcional com os previews dev `/dev/avaliacao-atributos/{regras,perfil,elenco,sorteio}`,
que usam os componentes reais das telas. Regras e perfil ficam guardados no
`sessionStorage` da aba, então salvar, editar e recarregar seguem o fluxo real.

Para rodar (com `ng serve --port 4300` no ar em `apps/pelada-web`):

```bash
cp docs/evidence/273-nota-ou-atributos/harness-fluxo-atributos.mjs.txt /tmp/flow.mjs
mkdir -p flow && BASE=http://localhost:4300 OUT=flow NODE_PATH=$(npm root -g) node /tmp/flow.mjs
```

O script falha (assert) se algum passo divergir e imprime `OK — fluxo #273 completo` no final.

| # | Passo | Verificação |
|---|---|---|
| 01 | Regras: escolhe "Atributos", remove Força, adiciona Drible (sugestão) e Goleiro (próprio) | A lista só aparece no modo Atributos; vêm os 6 padrão + sugestões |
| 02 | Perfil depois de salvar as regras | Mostra Drible e Goleiro, não mostra Força nem Nota |
| 03 | Editar perfil: Drible 3, Goleiro 7 | Sem campo de nota |
| 04 | Salva e recarrega a página | Drible 3/10 e Goleiro 7/10 persistidos |
| 05 | Elenco (modo atributos) | Sem o badge de nota |
| 06 | Sorteio (modo atributos) | Sem "· Nota X" nos jogadores |
| 07 | Compartilhar (modo atributos) | Texto sem notas e sem o toggle "Ocultar notas" |
| 08 | Regras de volta para "Nota" → Perfil | Nota 7 aparece e o cartão de atributos some |
| 09 | Elenco (modo nota) | O badge de nota volta |
