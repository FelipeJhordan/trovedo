import { addDaysISO, formatDateBR, parseDateBR } from './dates.ts';
import type {
  Cycle,
  FieldErrors,
  Purchase,
  PurchaseInput,
  Subscription,
  SubscriptionInput,
  Validation,
} from './types.ts';

export const CANCEL_LEADS: readonly number[] = [1, 3, 7];
export const DEFAULT_CANCEL_LEAD = 3;
const MAX_CENTS = 999_999_999;
const AMOUNT_ERROR = 'Informe um valor entre 0,01 e 9.999.999,99.';
const DATE_ERROR = 'Informe uma data válida (DD/MM/AAAA).';

/** "1.234,56", "199,9" ou "199.90" para centavos; null se não for um valor aceito. */
export function parseAmount(text: string): number | null {
  const value = text.trim().replace(/^R\$\s*/, '');
  const match =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(value) ?? /^(\d+)\.(\d{1,2})$/.exec(value);
  if (!match) return null;
  const cents = Number(match[1].replace(/\./g, '')) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** 123456 para "1234,56". */
export function centsToText(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
}

export function formatBRL(cents: number): string {
  const [whole, fraction] = centsToText(cents).split(',');
  return `R$ ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${fraction}`;
}

function checkTitle(title: string): string | undefined {
  if (!title) return 'Informe uma descrição.';
  if (title.length > 80) return 'Use no máximo 80 caracteres.';
  return undefined;
}

type PurchaseValue = Pick<Purchase, 'title' | 'cents' | 'date'>;

export function validatePurchase(input: PurchaseInput): Validation<PurchaseValue, PurchaseInput> {
  const errors: FieldErrors<PurchaseInput> = {};
  const title = input.title.trim();
  const titleError = checkTitle(title);
  const cents = parseAmount(input.amountText);
  const date = parseDateBR(input.dateText);
  if (titleError) errors.title = titleError;
  if (cents === null) errors.amountText = AMOUNT_ERROR;
  if (date === null) errors.dateText = DATE_ERROR;
  if (titleError || cents === null || date === null) return { ok: false, errors };
  return { ok: true, value: { title, cents, date } };
}

type SubscriptionValue = Omit<Subscription, 'id' | 'createdAt'>;

export function validateSubscription(
  input: SubscriptionInput,
): Validation<SubscriptionValue, SubscriptionInput> {
  const errors: FieldErrors<SubscriptionInput> = {};
  const title = input.title.trim();
  const titleError = checkTitle(title);
  const cents = parseAmount(input.amountText);
  const start = parseDateBR(input.startText);
  const canceledAt = input.canceledText.trim() ? parseDateBR(input.canceledText) : null;
  const cancelBy = input.cancelByText.trim() ? parseDateBR(input.cancelByText) : null;
  if (titleError) errors.title = titleError;
  if (cents === null) errors.amountText = AMOUNT_ERROR;
  if (start === null) errors.startText = DATE_ERROR;
  if (input.canceledText.trim() && canceledAt === null) errors.canceledText = DATE_ERROR;
  if (input.cancelByText.trim() && cancelBy === null) errors.cancelByText = DATE_ERROR;
  if (Object.keys(errors).length > 0 || cents === null || start === null) {
    return { ok: false, errors };
  }
  const cancelLead = CANCEL_LEADS.includes(input.cancelLead) ? input.cancelLead : DEFAULT_CANCEL_LEAD;
  return {
    ok: true,
    value: { title, cents, cycle: input.cycle, start, canceledAt, cancelBy, cancelLead },
  };
}

/** Data da cobrança `index` contada do início; dia inexistente vira o último do mês. */
function chargeDate(start: string, cycle: Cycle, index: number): string {
  const [year, month, day] = start.split('-').map(Number);
  const months = month - 1 + index * (cycle === 'monthly' ? 1 : 12);
  const y = year + Math.floor(months / 12);
  const m = (months % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${y}-${pad(m)}-${pad(Math.min(day, last))}`;
}

/** Datas de cobrança entre `from` e `to` (inclusive), antes do cancelamento. */
export function chargeDates(sub: Subscription, from: string, to: string): string[] {
  const dates: string[] = [];
  for (let index = 0; ; index++) {
    const date = chargeDate(sub.start, sub.cycle, index);
    if (date > to || (sub.canceledAt !== null && date >= sub.canceledAt)) return dates;
    if (date >= from) dates.push(date);
  }
}

export function monthRange(month: string): { from: string; to: string } {
  const [year, number] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${last}` };
}

export function shiftMonth(month: string, step: number): string {
  return addDaysISO(`${month}-15`, step * 30).slice(0, 7);
}

export const isActive = (sub: Subscription, today: string) =>
  sub.canceledAt === null || sub.canceledAt > today;

export interface ReportRow {
  date: string;
  kind: 'Compra' | 'Assinatura';
  title: string;
  cents: number;
}

export function reportRows(
  purchases: Purchase[],
  subscriptions: Subscription[],
  from: string,
  to: string,
): ReportRow[] {
  const rows: ReportRow[] = purchases
    .filter((p) => p.date >= from && p.date <= to)
    .map(({ date, title, cents }) => ({ date, kind: 'Compra', title, cents }));
  for (const sub of subscriptions) {
    for (const date of chargeDates(sub, from, to)) {
      rows.push({ date, kind: 'Assinatura', title: sub.title, cents: sub.cents });
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export const sumCents = (rows: { cents: number }[]) => rows.reduce((sum, r) => sum + r.cents, 0);

/** Gasto do mês até hoje e custo mensal das assinaturas ativas (anual / 12). */
export function financeTotals(purchases: Purchase[], subscriptions: Subscription[], today: string) {
  const { from, to } = monthRange(today.slice(0, 7));
  const spent = reportRows(purchases, subscriptions, from, to).filter(
    (row) => row.kind === 'Compra' || row.date <= today,
  );
  const active = subscriptions.filter((sub) => isActive(sub, today));
  const yearly = sumCents(active.filter((sub) => sub.cycle === 'yearly'));
  const monthly = sumCents(active.filter((sub) => sub.cycle === 'monthly'));
  return { spent: sumCents(spent), monthly: monthly + Math.round(yearly / 12) };
}

// Aspas sempre; o apóstrofo impede que a planilha execute o texto como fórmula.
function csvText(text: string): string {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCSV(rows: ReportRow[]): string {
  const lines = [
    'Data;Tipo;Descrição;Valor',
    ...rows.map((r) => `${formatDateBR(r.date)};${r.kind};${csvText(r.title)};${centsToText(r.cents)}`),
    `;;Total;${centsToText(sumCents(rows))}`,
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** 'near' a partir do dia do aviso, 'late' depois do limite. */
export function cancelStatus(sub: Subscription, today: string): 'none' | 'later' | 'near' | 'late' {
  if (sub.cancelBy === null || !isActive(sub, today)) return 'none';
  if (today > sub.cancelBy) return 'late';
  return today >= addDaysISO(sub.cancelBy, -sub.cancelLead) ? 'near' : 'later';
}
