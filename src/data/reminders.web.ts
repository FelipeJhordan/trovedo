// Web: não há avisos locais agendados.
import type { planReminders } from '../domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export const remindersSupported: boolean = false;

export async function getPermission(): Promise<ReminderPermission> {
  return 'undetermined';
}

export async function requestPermission(): Promise<ReminderPermission> {
  return 'undetermined';
}

export async function syncReminders(_planned: ReturnType<typeof planReminders>): Promise<void> {}
