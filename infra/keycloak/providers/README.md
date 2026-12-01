# Extensões do Keycloak

O compose monta esta pasta em `/opt/keycloak/providers`. Os `.jar` não vão para o Git: baixe com

```powershell
npm.cmd run keycloak:apple-provider
```

e reinicie o Keycloak (`docker compose restart keycloak`). Detalhes em `docs/login-apple.md`.
