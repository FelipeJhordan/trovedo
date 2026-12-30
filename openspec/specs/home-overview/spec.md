# home-overview Specification

## Purpose

Navegação principal por abas e visão geral do dia na tela Início do app.

## Requirements

### Requirement: Navegação por abas
O sistema SHALL oferecer as abas Início, Lembranças e Tarefas.

#### Scenario: Troca de aba
- **WHEN** a pessoa toca em uma aba
- **THEN** a tela correspondente é exibida

### Requirement: Resumo em grade
A tela Início SHALL mostrar em grade de duas colunas os totais de tarefas pendentes, atrasadas, lembranças e favoritas, atalhos para criar tarefa e lembrança, e até 3 próximas tarefas e 4 lembranças recentes.

#### Scenario: Primeiro uso
- **WHEN** não há nenhum registro
- **THEN** os totais mostram zero e há um convite para criar o primeiro item

#### Scenario: Atualização imediata
- **WHEN** uma tarefa é concluída
- **THEN** o resumo reflete o novo total sem reiniciar o app

### Requirement: Layout alinhado
O sistema SHALL alinhar cartões em grade com largura e espaçamento uniformes a partir de 320 px de largura, sem rolagem horizontal.

#### Scenario: Quantidade ímpar
- **WHEN** há um número ímpar de lembranças
- **THEN** o último cartão mantém a mesma largura dos demais
