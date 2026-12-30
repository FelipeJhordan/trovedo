## Why

Para instalar o app num celular sem Expo Go, é preciso um APK publicado.

## What Changes

- Workflow do GitHub Actions que, ao receber uma tag `v*`, testa, compila um APK arm64 (menor, para celulares atuais) e um universal e os publica numa pré-release.

Fora do escopo: loja, assinatura de produção, iOS.

## Capabilities

### New Capabilities
- `apk-release`: publicação do APK de teste.

### Modified Capabilities

## Impact

`.github/workflows/apk-release.yml`. Depende de `android.package`, definido em `redesign-night-theme`.
