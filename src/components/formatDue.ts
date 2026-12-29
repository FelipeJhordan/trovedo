import { formatDateBR } from '../domain/dates';

export function formatDue(due: string, dueTime: string | null): string {
  return dueTime ? `${formatDateBR(due)} às ${dueTime}` : formatDateBR(due);
}
