## Context

App sem backend, com dados no AsyncStorage. O `repository` recusa uma coleção inteira se um item for inválido.

## Goals / Non-Goals

**Goals:** avisos locais que funcionem no Expo Go.

**Non-Goals:** push remoto, tarefas em segundo plano, biblioteca de seletor de hora.

## Decisions

- **`expo-notifications`, só local.** A documentação do SDK 58 indica que avisos locais funcionam no Expo Go; push remoto, não.
- **Sincronização por reconciliação:** uma função pura em `src/domain/reminders.ts` calcula os avisos desejados a partir de tarefas e preferências; `src/data/reminders.ts` cancela e reagenda (identificador = id da tarefa). Isso cobre criar, editar, concluir, excluir e mudar ajustes sem estado paralelo. Roda também ao abrir o app.
- **Limite:** agendar os 60 avisos mais próximos (o iOS aceita 64 pendentes).
- **Compatibilidade:** `dueTime` é opcional na leitura; ausente vale `null`. Preferências ausentes valem o padrão (ligado, 60 min).
- **Android:** criar um canal "Lembretes de tarefas" antes de pedir permissão.
- **Web:** arquivo `reminders.web.ts` sem efeito.
- **Entrada de hora:** texto `HH:MM`, como a data.
- **Testes:** `node --test` no cálculo e na leitura de dados antigos; entrega do aviso verificada no emulador.

## Segurança

O texto da notificação traz só o título da tarefa, que pode aparecer na tela bloqueada. Nada é enviado para fora do aparelho.

## Risks / Trade-offs

- [Android pode atrasar o aviso sem permissão de alarme exato] → aceitar nesta versão; o Expo Go não permite declarar essa permissão.
- [Economia de bateria do fabricante] → documentar no README.
