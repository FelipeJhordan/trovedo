export type Priority = 'low' | 'medium' | 'high';
export type TaskFilter = 'pending' | 'done' | 'all';
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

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
  repeat: Repeat;
  /** dia do mês de referência da série */
  repeatDay: number | null;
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
  repeat: Repeat;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
export type Validation<V, I> = { ok: true; value: V } | { ok: false; errors: FieldErrors<I> };

export interface Settings {
  remindersEnabled: boolean;
  /** antecedência do aviso, em minutos */
  leadMinutes: number;
}

export type Cycle = 'monthly' | 'yearly';

export interface Purchase {
  id: string;
  title: string;
  /** valor em centavos */
  cents: number;
  /** AAAA-MM-DD */
  date: string;
  createdAt: number;
}

export interface Subscription {
  id: string;
  title: string;
  cents: number;
  cycle: Cycle;
  start: string;
  canceledAt: string | null;
  /** data limite para cancelar */
  cancelBy: string | null;
  /** dias de antecedência do aviso */
  cancelLead: number;
  createdAt: number;
}

export interface PurchaseInput {
  title: string;
  amountText: string;
  dateText: string;
}

export interface SubscriptionInput {
  title: string;
  amountText: string;
  cycle: Cycle;
  startText: string;
  canceledText: string;
  cancelByText: string;
  cancelLead: number;
}
