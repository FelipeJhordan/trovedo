import { parseDateBR } from './dates.ts';
import { parseTime } from './reminders.ts';
import type { FieldErrors, Priority, Task, TaskFilter, TaskInput, Validation } from './types.ts';

type TaskValue = Pick<Task, 'title' | 'notes' | 'due' | 'dueTime' | 'priority' | 'repeat' | 'repeatDay'>;

export function validateTask(input: TaskInput): Validation<TaskValue, TaskInput> {
  const errors: FieldErrors<TaskInput> = {};
  const title = input.title.trim();
  const notes = input.notes.trim();
  const dueText = input.dueText.trim();
  const due = dueText ? parseDateBR(dueText) : null;
  const timeText = input.timeText.trim();
  const dueTime = timeText ? parseTime(timeText) : null;

  if (!title) errors.title = 'Informe um título.';
  else if (title.length > 80) errors.title = 'Use no máximo 80 caracteres.';
  if (notes.length > 2000) errors.notes = 'Use no máximo 2000 caracteres.';
  if (dueText && due === null) errors.dueText = 'Informe uma data válida (DD/MM/AAAA).';
  if (timeText && dueTime === null) errors.timeText = 'Informe um horário válido (HH:MM).';
  else if (timeText && !dueText) errors.timeText = 'Informe também a data do prazo.';

  const repeat = input.repeat;
  if (repeat !== 'none' && !dueText) errors.dueText = 'Informe a data para repetir.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const repeatDay = repeat === 'none' || due === null ? null : Number(due.slice(8));
  return {
    ok: true,
    value: { title, notes, due, dueTime, priority: input.priority, repeat, repeatDay },
  };
}

const rank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function compareDue(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a.localeCompare(b);
}

/** Prazo (sem prazo por último), depois prioridade, depois ordem de criação. */
export function sortTasks(list: Task[]): Task[] {
  return [...list].sort(
    (a, b) =>
      compareDue(a.due, b.due) || rank[a.priority] - rank[b.priority] || a.createdAt - b.createdAt,
  );
}

export function filterTasks(list: Task[], filter: TaskFilter): Task[] {
  const pending = sortTasks(list.filter((task) => !task.done));
  if (filter === 'pending') return pending;
  const done = sortTasks(list.filter((task) => task.done));
  return filter === 'done' ? done : [...pending, ...done];
}

export function isOverdue(task: Task, today: string): boolean {
  return !task.done && task.due !== null && task.due < today;
}
