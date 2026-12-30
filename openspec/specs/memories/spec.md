# memories Specification

## Purpose

Registro e consulta de lembranças pessoais no aparelho.

## Requirements

### Requirement: Cadastro de lembrança
O sistema SHALL permitir criar e editar uma lembrança com título (obrigatório, até 80 caracteres), descrição (opcional, até 2000), data (padrão: hoje) e foto opcional.

#### Scenario: Criação válida
- **WHEN** a pessoa informa um título e toca em salvar
- **THEN** a lembrança aparece na grade de lembranças, ordenada da data mais recente para a mais antiga

#### Scenario: Título vazio
- **WHEN** a pessoa tenta salvar com o título vazio ou só com espaços
- **THEN** o sistema não salva e mostra o motivo junto ao campo

#### Scenario: Data inválida
- **WHEN** a pessoa informa uma data inexistente, como 31/02/2027
- **THEN** o sistema não salva e mostra o motivo junto ao campo

#### Scenario: Toque repetido
- **WHEN** a pessoa toca em salvar duas vezes seguidas
- **THEN** apenas uma lembrança é criada

### Requirement: Foto da lembrança
O sistema SHALL permitir anexar uma foto da galeria e mantê-la disponível após o app ser reiniciado.

#### Scenario: Acesso à galeria negado
- **WHEN** a pessoa nega o acesso às fotos
- **THEN** o sistema explica o motivo e permite salvar a lembrança sem foto

### Requirement: Favoritos e busca
O sistema SHALL permitir marcar favoritas, filtrar por favoritas e buscar por texto no título ou na descrição, sem diferenciar maiúsculas e acentos.

#### Scenario: Busca sem acento
- **WHEN** a pessoa busca "aniversario"
- **THEN** a lembrança "Aniversário da Ana" é listada

### Requirement: Exclusão de lembrança
O sistema SHALL pedir confirmação antes de excluir uma lembrança.

#### Scenario: Exclusão cancelada
- **WHEN** a pessoa toca em excluir e cancela
- **THEN** a lembrança permanece inalterada

### Requirement: Persistência local segura
O sistema SHALL manter os dados após reinício e MUST NOT sobrescrever dados que não conseguiu ler.

#### Scenario: Falha de leitura
- **WHEN** os dados salvos estão corrompidos ou ilegíveis
- **THEN** o sistema avisa a pessoa e não grava por cima deles

#### Scenario: Falha de gravação
- **WHEN** uma gravação falha
- **THEN** o sistema mostra um erro e não apresenta a alteração como salva
