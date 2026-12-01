# Política de privacidade e exclusão de conta (lojas)

Páginas estáticas incluídas no build web (publicadas no mesmo domínio do app):

| Página | Arquivo | URL |
|---|---|---|
| Política de privacidade | `apps/pelada-web/public/privacidade.html` | `https://<dominio-do-app>/privacidade.html` |
| Exclusão de conta | `apps/pelada-web/public/excluir-conta.html` | `https://<dominio-do-app>/excluir-conta.html` |

As duas são linkadas em **Meu perfil** (exigência da Apple: política acessível de dentro do app).
A exclusão dentro do app é **Meu perfil → Excluir minha conta** (`DELETE /me`, issue #280).

Campos marcados em amarelo (`data-campo="contato-email"` e `data-campo="responsavel"`) precisam
ser preenchidos antes de enviar às lojas.

Respostas dos formulários das lojas: [lojas-formularios.md](lojas-formularios.md).
