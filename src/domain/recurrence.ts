import { addDaysISO, todayISO } from './dates.ts';
import type { Repeat, Task } from './types.ts';

export const REPEATS: readonly Repeat[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Não repete',
  daily: 'Diária',
  weekly: 'Semanal',
  monthly: 'Mensal',
  yearly: 'Anual',
};

/** Data seguinte da série; em mês curto usa o último dia, sem deslocar as próximas. */
export function followingDue(due: string, repeat: Repeat, repeatDay: number | null): string {
  if (repeat === 'daily') return addDaysISO(due, 1);
  if (repeat === 'weekly') return addDaysISO(due, 7);
  const [year, month, day] = due.split('-').map(Number);
  const months = month - 1 + (repeat === 'yearly' ? 12 : 1);
  const y = year + Math.floor(months / 12);
  const m = (months % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${y}-${pad(m)}-${pad(Math.min(repeatDay ?? day, last))}`;
}

/** Conclui uma ocorrência: a série avança e a cópia concluída fica no histórico. */
export function completeOccurrence(
  list: Task[],
  id: string,
  copyId: string,
  now: Date = new Date(),
): Task[] {
  const task = list.find((item) => item.id === id);
  if (!task || task.done || task.repeat === 'none' || task.due === null) return list;
  const today = todayISO(now);
  let due = followingDue(task.due, task.repeat, task.repeatDay);
  while (due <= today) due = followingDue(due, task.repeat, task.repeatDay);
  const copy: Task = {
    ...task,
    id: copyId,
    done: true,
    repeat: 'none',
    repeatDay: null,
    createdAt: now.getTime(),
  };
  return [...list.map((item) => (item.id === id ? { ...item, due } : item)), copy];
}
