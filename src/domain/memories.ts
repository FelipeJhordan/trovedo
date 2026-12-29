import { parseDateBR, todayISO } from './dates.ts';
import type { FieldErrors, Memory, MemoryInput, Validation } from './types.ts';

type MemoryValue = Pick<Memory, 'title' | 'description' | 'date' | 'photo' | 'favorite'>;

export function validateMemory(input: MemoryInput): Validation<MemoryValue, MemoryInput> {
  const errors: FieldErrors<MemoryInput> = {};
  const title = input.title.trim();
  const description = input.description.trim();
  const dateText = input.dateText.trim();
  const date = dateText ? parseDateBR(dateText) : todayISO();

  if (!title) errors.title = 'Informe um título.';
  else if (title.length > 80) errors.title = 'Use no máximo 80 caracteres.';
  if (description.length > 2000) errors.description = 'Use no máximo 2000 caracteres.';
  if (date === null) errors.dateText = 'Informe uma data válida (DD/MM/AAAA).';

  if (date === null || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { title, description, date, photo: input.photo, favorite: input.favorite },
  };
}

/** Data mais recente primeiro; na mesma data, a criada por último. */
export function sortMemories(list: Memory[]): Memory[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

const fold = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function searchMemories(list: Memory[], query: string, onlyFavorites: boolean): Memory[] {
  const needle = fold(query.trim());
  return sortMemories(
    list.filter(
      (memory) =>
        (!onlyFavorites || memory.favorite) &&
        (fold(memory.title).includes(needle) || fold(memory.description).includes(needle)),
    ),
  );
}
