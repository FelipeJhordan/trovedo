## Purpose

Permitir que a pessoa guarde uma cópia dos seus dados e a recupere no mesmo ou em outro aparelho.

## ADDED Requirements

### Requirement: Exportar
O sistema SHALL gerar um arquivo com lembranças e fotos, tarefas, compras, assinaturas e preferências, e oferecer salvar ou compartilhar.

#### Scenario: Exportação completa
- **WHEN** a pessoa toca em exportar
- **THEN** o aparelho oferece o destino para um arquivo com todos os dados

#### Scenario: Aviso de conteúdo
- **WHEN** a pessoa pede para exportar
- **THEN** o app informa que o arquivo não é protegido por senha e contém dados pessoais e financeiros

### Requirement: Restaurar
O sistema SHALL substituir os dados atuais pelos do arquivo escolhido, somente após confirmação que mostre a data do backup e a quantidade de itens.

#### Scenario: Outro aparelho
- **WHEN** a pessoa restaura o arquivo numa instalação vazia
- **THEN** os dados e fotos aparecem, e os lembretes futuros são reagendados

#### Scenario: Cancelar
- **WHEN** a pessoa cancela a confirmação
- **THEN** nada muda

### Requirement: Arquivo não confiável
O sistema SHALL validar o arquivo inteiro antes de gravar e MUST NOT alterar dados se ele for inválido.

#### Scenario: Arquivo estranho, corrompido ou de versão mais nova
- **WHEN** o arquivo não passa na validação
- **THEN** o app explica o motivo e os dados atuais permanecem

#### Scenario: Caminho de foto malicioso
- **WHEN** o arquivo aponta uma foto para fora da pasta de fotos
- **THEN** o arquivo é recusado

#### Scenario: Falha no meio da gravação
- **WHEN** a gravação falha durante a restauração
- **THEN** os dados anteriores são mantidos
