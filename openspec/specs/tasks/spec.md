# tasks Specification

## Purpose

Gestão de tarefas pessoais com prazo e prioridade.

## Requirements

### Requirement: Cadastro de tarefa
O sistema SHALL permitir criar e editar uma tarefa com título (obrigatório, até 80 caracteres), notas (opcional, até 2000), prazo opcional e prioridade baixa, média (padrão) ou alta.

#### Scenario: Criação válida
- **WHEN** a pessoa informa um título e salva
- **THEN** a tarefa aparece entre as pendentes

#### Scenario: Entrada inválida
- **WHEN** o título está vazio ou o prazo é uma data inexistente
- **THEN** o sistema não salva e mostra o motivo junto ao campo

#### Scenario: Prazo rápido
- **WHEN** a pessoa escolhe "Hoje", "Amanhã" ou "Em 7 dias"
- **THEN** o prazo é preenchido com a data correspondente no fuso do aparelho

### Requirement: Conclusão e filtros
O sistema SHALL permitir concluir e reabrir tarefas e filtrar por pendentes, concluídas ou todas.

#### Scenario: Concluir tarefa
- **WHEN** a pessoa marca uma tarefa pendente como concluída
- **THEN** ela sai da lista de pendentes e aparece nas concluídas

### Requirement: Ordenação e atraso
O sistema SHALL ordenar pendentes por prazo (sem prazo por último) e depois por prioridade, e sinalizar as atrasadas.

#### Scenario: Tarefa atrasada
- **WHEN** o prazo é anterior a hoje e a tarefa está pendente
- **THEN** ela é exibida com o sinal de atrasada

### Requirement: Exclusão de tarefa
O sistema SHALL pedir confirmação antes de excluir uma tarefa.

#### Scenario: Exclusão confirmada
- **WHEN** a pessoa confirma a exclusão
- **THEN** a tarefa deixa de existir, inclusive após reiniciar o app
