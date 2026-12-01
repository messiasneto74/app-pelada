# Política de privacidade e exclusão de conta (lojas)

Páginas estáticas incluídas no build web (publicadas no mesmo domínio do app):

| Página | Arquivo | URL |
|---|---|---|
| Política de privacidade | `apps/pelada-web/public/privacidade.html` | `https://<dominio-do-app>/privacidade.html` |
| Exclusão de conta | `apps/pelada-web/public/excluir-conta.html` | `https://<dominio-do-app>/excluir-conta.html` |

As duas são linkadas em **Meu perfil** (exigência da Apple: política acessível de dentro do app).
A exclusão dentro do app é **Meu perfil → Excluir minha conta** (`DELETE /me`, issue #280).

Responsável (controlador): Messias Neto. Contato de privacidade e exclusão: netomessias74@gmail.com
(definidos pelo mantenedor em 2026-11-30). O teste `scripts/lib/legal-pages.spec.mjs` garante que
nenhum campo pendente volte para as páginas.

Respostas dos formulários das lojas: [lojas-formularios.md](lojas-formularios.md).
