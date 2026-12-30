# task-reminders Specification

## Purpose

Avisar a pessoa quando o prazo de uma tarefa se aproxima.

## Requirements

### Requirement: Horário do prazo
O sistema SHALL permitir informar um horário opcional (HH:MM, 24 h) para tarefas com prazo.

#### Scenario: Horário inválido
- **WHEN** a pessoa informa 25:00 e salva
- **THEN** o sistema não salva e mostra o motivo junto ao campo

#### Scenario: Tarefa criada antes desta mudança
- **WHEN** o app é atualizado e há tarefas salvas sem horário
- **THEN** todas continuam listadas sem perda de dados

### Requirement: Aviso antes do prazo
Com os lembretes ligados, o sistema SHALL agendar uma notificação para cada tarefa pendente com prazo, na antecedência configurada. Sem horário informado, o sistema SHALL considerar o prazo às 09:00.

#### Scenario: Antecedência padrão
- **WHEN** a pessoa salva uma tarefa com prazo às 15:00 sem ter mudado os ajustes
- **THEN** o aviso é agendado para as 14:00 do mesmo dia

#### Scenario: Momento do aviso já passou
- **WHEN** o horário do aviso é anterior a agora
- **THEN** a tarefa é salva sem agendar aviso

### Requirement: Avisos sempre coerentes
O sistema SHALL manter os avisos agendados de acordo com o estado atual das tarefas e das preferências.

#### Scenario: Concluir ou excluir
- **WHEN** uma tarefa é concluída ou excluída
- **THEN** o aviso dela é cancelado

#### Scenario: Editar ou reabrir
- **WHEN** o prazo muda ou a tarefa é reaberta
- **THEN** existe um único aviso, no novo momento

#### Scenario: Falha no agendamento
- **WHEN** o agendamento falha
- **THEN** a tarefa permanece salva e o sistema informa que o aviso não foi criado

### Requirement: Preferências de lembrete
O sistema SHALL permitir ligar ou desligar os lembretes e escolher a antecedência entre 5 min, 15 min, 30 min, 1 h (padrão), 2 h e 1 dia, e SHALL manter a escolha após reinício.

#### Scenario: Mudar a antecedência
- **WHEN** a pessoa troca de 1 h para 1 dia
- **THEN** os avisos pendentes são reagendados

#### Scenario: Desligar
- **WHEN** a pessoa desliga os lembretes
- **THEN** nenhum aviso permanece agendado

### Requirement: Permissão de notificação
O sistema SHALL pedir permissão somente quando houver um aviso a agendar ou quando a pessoa ligar os lembretes.

#### Scenario: Permissão negada
- **WHEN** a pessoa nega a permissão
- **THEN** a tarefa é salva e os Ajustes explicam como liberar as notificações

#### Scenario: Plataforma sem suporte
- **WHEN** o app roda na web
- **THEN** os Ajustes informam que lembretes só funcionam no celular
