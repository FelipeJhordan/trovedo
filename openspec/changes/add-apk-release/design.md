## Context

Compilar localmente exigiria baixar SDK, NDK e Gradle; o runner do GitHub já traz o SDK Android.

## Goals / Non-Goals

**Goals:** APK instalável sem segredos no repositório.

**Non-Goals:** assinatura de produção.

## Decisions

- `expo prebuild` no runner; a pasta `android/` não é versionada.
- Permissão `contents: write` só para criar a release, com o token do próprio workflow.

## Risks / Trade-offs

- [Chave de depuração é pública] → marcar como teste; produção exige chave própria em segredos.
