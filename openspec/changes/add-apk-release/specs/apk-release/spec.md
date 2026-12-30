## Purpose

Disponibilizar um APK de teste do app a partir de uma versão marcada no repositório.

## ADDED Requirements

### Requirement: Publicação por tag
O sistema SHALL compilar um APK arm64 e um APK universal e anexar os dois a uma pré-release quando uma tag `v*` é enviada.

#### Scenario: Tag nova
- **WHEN** a tag `v0.1.0` é enviada
- **THEN** a pré-release `v0.1.0` passa a ter `trovedo-v0.1.0-arm64.apk` e `trovedo-v0.1.0-universal.apk`

#### Scenario: Processador errado no arquivo
- **WHEN** o APK arm64 traz código de outro processador, ou o universal não traz os quatro
- **THEN** nenhuma release é criada

#### Scenario: Verificação falha
- **WHEN** testes, typecheck ou lint falham
- **THEN** nenhuma release é criada

### Requirement: Aviso de APK de teste
A release SHALL informar que o APK usa chave de depuração e não é versão de loja.

#### Scenario: Leitura da release
- **WHEN** alguém abre a release
- **THEN** o aviso aparece na descrição
