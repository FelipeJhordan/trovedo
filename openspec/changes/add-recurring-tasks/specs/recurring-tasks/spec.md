## Purpose

Repetir tarefas em intervalos regulares, com lembrete em cada ocorrência e histórico do que foi feito.

## ADDED Requirements

### Requirement: Definir repetição
O sistema SHALL permitir escolher Não repete (padrão), Diária, Semanal, Mensal ou Anual numa tarefa com prazo.

#### Scenario: Sem prazo
- **WHEN** a pessoa escolhe repetir e a tarefa não tem prazo
- **THEN** o sistema não salva e pede a data

#### Scenario: Tarefa antiga
- **WHEN** existe uma tarefa salva antes desta função
- **THEN** ela continua igual, sem repetir

### Requirement: Concluir uma ocorrência
Ao concluir uma tarefa que se repete, o sistema SHALL guardar a ocorrência nas concluídas e mover o prazo para a primeira data da série posterior à atual e a hoje.

#### Scenario: Semanal em dia
- **WHEN** a pessoa conclui hoje uma tarefa semanal com prazo hoje
- **THEN** ela aparece nas concluídas e segue pendente para daqui a 7 dias

#### Scenario: Atrasada há várias ocorrências
- **WHEN** a pessoa conclui uma tarefa diária com 5 dias de atraso
- **THEN** o próximo prazo é amanhã e só uma ocorrência é registrada

#### Scenario: Dia 31
- **WHEN** uma tarefa mensal começa em 31/01
- **THEN** as datas seguintes são 28/02 (ou 29) e 31/03

#### Scenario: Toque duplo
- **WHEN** a pessoa toca em concluir duas vezes seguidas
- **THEN** a série avança uma única vez

#### Scenario: Reabrir do histórico
- **WHEN** a pessoa reabre uma ocorrência concluída
- **THEN** ela vira uma tarefa sem repetição e a série não muda

### Requirement: Lembretes das ocorrências
O sistema SHALL agendar avisos para as próximas 4 ocorrências de cada tarefa que se repete, com a antecedência configurada e dentro do limite total de avisos.

#### Scenario: Ocorrência não concluída
- **WHEN** a pessoa não conclui a ocorrência atual de uma tarefa semanal
- **THEN** o aviso da semana seguinte é entregue

#### Scenario: Exclusão ou fim da repetição
- **WHEN** a tarefa é excluída ou passa a não repetir
- **THEN** os avisos das ocorrências futuras são removidos
