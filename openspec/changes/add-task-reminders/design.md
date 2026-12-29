## Context

App sem backend, com dados no AsyncStorage. O `repository` recusa uma coleção inteira se um item for inválido.

## Goals / Non-Goals

**Goals:** avisos locais que funcionem no Expo Go.

**Non-Goals:** push remoto, tarefas em segundo plano, biblioteca de seletor de hora.

## Decisions

- **`expo-notifications`, só local.** A documentação do SDK 58 indica que avisos locais funcionam no Expo Go; push remoto, não.
- **Sincronização por reconciliação:** uma função pura em `src/domain/reminders.ts` calcula os avisos desejados a partir de tarefas e preferências; `src/data/reminders.ts` cancela e reagenda (identificador = id da tarefa). Isso cobre criar, editar, concluir, excluir e mudar ajustes sem estado paralelo. Roda também ao abrir o app.
- **Contratos entre módulos:**
  - `src/domain/types.ts`: `Task.dueTime: string | null` (`HH:MM`); `TaskInput.timeText: string` (`HH:MM` ou vazio); `Settings { remindersEnabled: boolean; leadMinutes: number }`.
  - `src/domain/reminders.ts`: `LEAD_OPTIONS = [5,15,30,60,120,1440]`, `DEFAULT_SETTINGS`, `parseTime(text): string | null`, `parseSettings(raw: unknown): Settings`, `planReminders(tasks, settings, now: Date): { taskId; title; body; date: Date }[]` (só futuros, mais próximos primeiro, máximo 60).
  - `validateTask` devolve `dueTime`; horário sem data é erro em `timeText`.
  - `src/data/reminders.ts` (+ `.web.ts`): `remindersSupported: boolean`, `getPermission(): Promise<'granted'|'denied'|'undetermined'>`, `requestPermission()` (mesmo retorno, cria o canal antes), `syncReminders(planned): Promise<void>` (cancela tudo e reagenda; chamadas serializadas; rejeita em falha).
  - `useStore()` ganha `settings`, `saveSettings(next: Settings): Promise<void>`, `permission`, `reminderError: string | null`. O store sincroniza após carregar e após toda alteração de tarefa ou ajuste; falha de aviso não desfaz o salvamento.
- **Limite:** agendar os 60 avisos mais próximos (o iOS aceita 64 pendentes).
- **Compatibilidade:** `dueTime` é opcional na leitura; ausente vale `null`. Preferências ausentes valem o padrão (ligado, 60 min).
- **Android:** criar um canal "Lembretes de tarefas" antes de pedir permissão.
- **Canal indisponível:** no Expo Go (SDK 58) as funções de canal do Android falham (verificado no emulador Android 13); o aviso é agendado sem canal, no padrão do sistema.
- **Web:** arquivo `reminders.web.ts` sem efeito.
- **Entrada de hora:** texto `HH:MM`, como a data.
- **Testes:** `node --test` no cálculo e na leitura de dados antigos; entrega do aviso verificada no emulador.

## Segurança

O texto da notificação traz só o título da tarefa, que pode aparecer na tela bloqueada. Nada é enviado para fora do aparelho.

## Risks / Trade-offs

- [Android pode atrasar o aviso sem permissão de alarme exato] → aceitar nesta versão; o Expo Go não permite declarar essa permissão.
- [Economia de bateria do fabricante] → documentar no README.
