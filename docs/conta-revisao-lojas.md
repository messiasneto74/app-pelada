# Conta de revisão das lojas (#284)

A Google Play ("Acesso ao app") e a App Store ("Informações para revisão do app") pedem um login
que o revisor use para testar o app. A conta precisa entrar com **e-mail e senha** (o revisor não
usa Google nem Apple) e já ter algo para ver.

## Criar (ou conferir) a conta

Rodar no PC onde a API e o Keycloak de produção estão de pé, apontando para as URLs públicas:

```powershell
$env:SEED_API_URL = "https://resenha-api.messiasneto.com"
$env:SEED_KEYCLOAK_URL = "https://resenha-auth.messiasneto.com"
$env:REVIEW_EMAIL = "netomessias74+revisao@gmail.com"
$env:REVIEW_PHONE = "62900000001"     # qualquer número que nenhuma outra conta use
npm.cmd run seed:review-account
```

O script:

1. Cadastra a conta pelo `POST /register` (se já existir, segue).
2. Entra com e-mail e senha e grava o telefone (o app pede telefone no primeiro acesso).
3. Se a conta ainda não tem pelada, cria a **Pelada de Demonstração** (quinta, Quadra Central) com
   12 jogadores (2 goleiros), uma partida na próxima quinta às 20h e 10 confirmados, pronta para o
   revisor fechar a lista e sortear os times.
4. Mostra e-mail e senha no terminal. A senha é gerada na hora (ou use `REVIEW_PASSWORD`) e não
   fica salva em arquivo: guarde num cofre de senhas.

Rodar de novo não duplica a pelada.

## O que colar nas lojas

- Usuário: o `REVIEW_EMAIL`
- Senha: a mostrada pelo script
- Observação sugerida: "Entre com e-mail e senha na tela inicial. A conta já organiza a 'Pelada de
  Demonstração': abra a aba Partida para ver a lista de presença e sortear os times. A exclusão de
  conta fica em Meu perfil → Excluir minha conta (não use nesta conta de revisão)."

O servidor precisa estar no ar durante toda a revisão (horas a dias).
