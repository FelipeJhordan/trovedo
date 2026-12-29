export type Priority = 'low' | 'medium' | 'high';
export type TaskFilter = 'pending' | 'done' | 'all';

export interface Memory {
  id: string;
  title: string;
  description: string;
  /** AAAA-MM-DD, fuso local */
  date: string;
  /** caminho relativo (nativo) ou data URI (web) */
  photo: string | null;
  favorite: boolean;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  /** AAAA-MM-DD, fuso local */
  due: string | null;
  /** HH:MM, 24 h */
  dueTime: string | null;
  priority: Priority;
  done: boolean;
  createdAt: number;
}

export interface MemoryInput {
  title: string;
  description: string;
  /** DD/MM/AAAA */
  dateText: string;
  photo: string | null;
  favorite: boolean;
}

export interface TaskInput {
  title: string;
  notes: string;
  /** DD/MM/AAAA ou vazio */
  dueText: string;
  /** HH:MM ou vazio */
  timeText: string;
  priority: Priority;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
export type Validation<V, I> = { ok: true; value: V } | { ok: false; errors: FieldErrors<I> };

export interface Settings {
  remindersEnabled: boolean;
  /** antecedência do aviso, em minutos */
  leadMinutes: number;
}
