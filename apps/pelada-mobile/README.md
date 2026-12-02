# @pelada/mobile (Capacitor — STORE-1)

Shell nativo que embute o build estático de `apps/pelada-web`. **Não** duplique UI aqui — só ícone, splash, permissões e deep links.

## Pré-requisitos

Capacitor 9 (Android 17 / API 37, iOS 16+). Para rodar `npx cap sync` / `cap open`:

- **Node 24+** (o CLI do Capacitor 9 exige; o resto do monorepo segue em Node 22+)
- **Android:** Android Studio 2026.1.4+ (AGP 9.4.1, Gradle 9.8.2), JDK 21; `./gradlew bundleRelease` → `.aab`. `compileSdk`/`targetSdk` 37, `minSdk` 26 (Android 8.0+). Release com R8 (`minifyEnabled true`).
- **iOS:** macOS + Xcode 27+ (Archive → TestFlight), deployment target 16.0. O app inicia por `App.swift` (SwiftUI); o deep link do login chega por `.onOpenURL` e vai para o plugin `@capacitor/app`.
- Barras do sistema: o Android 15+ roda em tela cheia (edge-to-edge) e o Capacitor 9 aplica as margens das barras no lado nativo (`SystemBars.insetsHandling` = `native`), então o `env(safe-area-inset-*)` do web não soma espaço extra.

API e Keycloak em **HTTPS** (ver [docs/deploy-staging.md](../../docs/deploy-staging.md)).

### Deep links / OAuth

| Plataforma | Config |
|------------|--------|
| Android | `AndroidManifest.xml` — `com.messiasneto.vamoplay://callback` + `https://{host}/entrar` (`manifestPlaceholders.peladaDeepLinkHost` em `android/app/build.gradle`) |
| iOS | `Info.plist` — URL scheme `com.messiasneto.vamoplay` (Universal Links / Associated Domains no Xcode ao publicar) |
| Keycloak | Mesmos hosts do web staging + scheme do app na ficha do client `pelada-web` |

Política de privacidade na loja: `https://app.<dominio>/privacidade.html` (ver `apps/pelada-web/public/privacidade.html`).

Ícone/splash: cores Resenha `#173d32` / `#dcf58a` (drawables vetoriais; substituir PNG legacy antes da produção se quiser arte final).

## Comandos (raiz do monorepo)

```powershell
npm.cmd run build:mobile          # build web produção + cap sync
npm.cmd run build:mobile:staging    # build web staging + cap sync
npm.cmd run cap:open:android
npm.cmd run cap:open:ios            # só macOS
```

## Play Store / App Store (mantenedor)

1. Keystore de upload em cofre (não commitar).
2. Play Console → teste interno → enviar `.aab` de `android/app/build/outputs/bundle/release/`.
3. App Store Connect → TestFlight após Archive no Xcode.

Política de privacidade e suporte: [docs/privacidade-mvp.md](../../docs/privacidade-mvp.md).

Referência completa: [docs/publicacao-lojas-play-app-store.md](../../docs/publicacao-lojas-play-app-store.md).
