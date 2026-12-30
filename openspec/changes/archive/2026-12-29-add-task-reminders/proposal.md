## Why

Tarefas têm prazo, mas o app não avisa quando ele se aproxima; a pessoa precisa lembrar de abrir o Trovedo.

## What Changes

- Tarefa ganha horário opcional no prazo.
- Notificação local antes do prazo, por padrão 1 hora antes.
- Tela "Ajustes" (aberta pelo Início) para ligar/desligar os lembretes e escolher a antecedência.

Fora do escopo: notificações push/remotas, antecedência por tarefa, mais de um aviso por tarefa, repetição, lembretes de lembranças, mudanças na ordenação e no sinal de atraso.

## Capabilities

### New Capabilities
- `task-reminders`: horário do prazo, agendamento de avisos locais e preferências de antecedência.

### Modified Capabilities

## Impact

Nova dependência `expo-notifications`; campo opcional `dueTime` na tarefa; nova chave de armazenamento para preferências. Dados já salvos continuam válidos.
