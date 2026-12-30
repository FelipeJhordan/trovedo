## Context

Lembretes são locais e recalculados quando o app abre ou os dados mudam; nada roda em segundo plano.

## Goals / Non-Goals

**Goals:** repetição simples, sem duplicar tarefas na lista.

**Non-Goals:** regras de calendário completas.

## Decisions

- Campos `repeat` e `repeatDay` (dia de referência, para o mês curto não deslocar a série) na própria tarefa.
- Concluir grava, numa única escrita, a cópia concluída e o novo prazo.
- Excluir a tarefa encerra a série e mantém o histórico.

## Risks / Trade-offs

- [Sem abrir o app, só há 4 ocorrências agendadas] → cada abertura renova.
- [Muitas diárias consomem o limite de 60] → valem os avisos mais próximos.
