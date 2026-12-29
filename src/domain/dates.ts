const pad = (n: number, size = 2): string => String(n).padStart(size, '0');

/** Data local (fuso do aparelho) como AAAA-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Aritmética em UTC para não depender de horário de verão.
function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function addDaysISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return utcDate(year, month, day + days).toISOString().slice(0, 10);
}

/** DD/MM/AAAA para AAAA-MM-DD; null se o formato ou a data não existirem. */
export function parseDateBR(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1) return null;
  const date = utcDate(year, month, day);
  const exists =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

export function formatDateBR(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}
