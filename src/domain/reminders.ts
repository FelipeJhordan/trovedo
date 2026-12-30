import { addDaysISO, formatDateBR } from './dates.ts';
import { followingDue } from './recurrence.ts';
import type { Settings, Subscription, Task } from './types.ts';

export const LEAD_OPTIONS: readonly number[] = [5, 15, 30, 60, 120, 1440];
export const DEFAULT_SETTINGS: Settings = { remindersEnabled: true, leadMinutes: 60 };

/** Prazo considerado quando a tarefa não tem horário. */
const DEFAULT_DUE_TIME = '09:00';
/** O iOS aceita 64 notificações pendentes. */
export const MAX_REMINDERS = 60;
/** Ocorrências futuras agendadas por tarefa que se repete. */
const OCCURRENCES = 4;

/** HH:MM (24 h); null se o formato ou o horário não existirem. */
export function parseTime(text: string): string | null {
  const match = /^([01]\d|2[0-3]):[0-5]\d$/.exec(text.trim());
  return match ? match[0] : null;
}

/** Preferências já lidas do JSON; campo ausente ou inválido vale o padrão. */
export function parseSettings(raw: unknown): Settings {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const { remindersEnabled, leadMinutes } = data;
  return {
    remindersEnabled:
      typeof remindersEnabled === 'boolean' ? remindersEnabled : DEFAULT_SETTINGS.remindersEnabled,
    leadMinutes:
      typeof leadMinutes === 'number' && LEAD_OPTIONS.includes(leadMinutes)
        ? leadMinutes
        : DEFAULT_SETTINGS.leadMinutes,
  };
}

export interface PlannedReminder {
  taskId: string;
  title: string;
  body: string;
  date: Date;
}

/** Avisos desejados: só futuros, mais próximos primeiro. */
export function planReminders(tasks: Task[], settings: Settings, now: Date): PlannedReminder[] {
  if (!settings.remindersEnabled) return [];
  const planned: PlannedReminder[] = [];
  for (const { id, title, due, dueTime, done, repeat, repeatDay } of tasks) {
    if (done || due === null) continue;
    const [hour, minute] = (dueTime ?? DEFAULT_DUE_TIME).split(':').map(Number);
    const wanted = repeat === 'none' ? 1 : OCCURRENCES;
    let occurrence = due;
    // o limite de voltas cobre séries diárias atrasadas há anos
    for (let found = 0, turn = 0; found < wanted && turn < 5000; turn++) {
      const [year, month, day] = occurrence.split('-').map(Number);
      const deadline = new Date(year, month - 1, day, hour, minute);
      const date = new Date(deadline.getTime() - settings.leadMinutes * 60_000);
      if (date.getTime() > now.getTime()) {
        const body = `Prazo: ${formatDateBR(occurrence)}${dueTime ? ` às ${dueTime}` : ''}`;
        const taskId = repeat === 'none' ? id : `${id}:${occurrence}`;
        planned.push({ taskId, title, body, date });
        found++;
      }
      if (repeat === 'none') break;
      occurrence = followingDue(occurrence, repeat, repeatDay);
    }
  }
  return planned.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_REMINDERS);
}

/** Avisos para cancelar assinaturas, às 09:00, `cancelLead` dias antes do limite. */
export function planCancelReminders(subscriptions: Subscription[], now: Date): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  for (const { id, title, cancelBy, cancelLead, canceledAt } of subscriptions) {
    if (cancelBy === null || canceledAt !== null) continue;
    const [year, month, day] = addDaysISO(cancelBy, -cancelLead).split('-').map(Number);
    const date = new Date(year, month - 1, day, 9, 0);
    if (date.getTime() <= now.getTime()) continue;
    const body = `Cancele até ${formatDateBR(cancelBy)}`;
    planned.push({ taskId: `sub:${id}`, title: `Cancelar ${title}`, body, date });
  }
  return planned;
}
