// Puro (sem React/Expo): o armazenamento é injetado para rodar em `node --test`.
import { REPEATS } from '../domain/recurrence.ts';
import { parseTime } from '../domain/reminders.ts';
import type { Memory, Purchase, Subscription, Task } from '../domain/types.ts';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface Collections {
  memories: Memory;
  tasks: Task;
  purchases: Purchase;
  subscriptions: Subscription;
}

export type CollectionName = keyof Collections;

export const SCHEMA_VERSION = 1;
export const STORAGE_KEYS: Record<CollectionName, string> = {
  memories: 'trovedo:memories',
  tasks: 'trovedo:tasks',
  purchases: 'trovedo:purchases',
  subscriptions: 'trovedo:subscriptions',
};

export const READ_ERROR = 'Não foi possível ler os dados salvos. Nada foi alterado.';
export const WRITE_ERROR = 'Não foi possível salvar. Tente novamente.';

type Fields = Record<string, unknown>;

const isText = (value: unknown): value is string => typeof value === 'string';
const isDate = (value: unknown) => isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isTime = (value: unknown) => isText(value) && parseTime(value) === value;
const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasBase = (item: Fields) =>
  isText(item.id) && item.id !== '' && isText(item.title) && Number.isFinite(item.createdAt);

const isCents = (value: unknown) => Number.isInteger(value) && (value as number) > 0;
const isOptionalDate = (value: unknown) => value === null || isDate(value);

const isRepeat = (value: unknown) =>
  value === undefined || (REPEATS as readonly unknown[]).includes(value);

const validators: Record<CollectionName, (item: Fields) => boolean> = {
  memories: (item) =>
    hasBase(item) &&
    isText(item.description) &&
    isDate(item.date) &&
    (item.photo === null || isText(item.photo)) &&
    typeof item.favorite === 'boolean',
  tasks: (item) =>
    hasBase(item) &&
    isText(item.notes) &&
    (item.due === null || isDate(item.due)) &&
    (item.dueTime === undefined || item.dueTime === null || isTime(item.dueTime)) &&
    ['low', 'medium', 'high'].includes(item.priority as string) &&
    typeof item.done === 'boolean' &&
    isRepeat(item.repeat) &&
    (item.repeatDay === undefined || item.repeatDay === null || Number.isInteger(item.repeatDay)),
  purchases: (item) => hasBase(item) && isCents(item.cents) && isDate(item.date),
  subscriptions: (item) =>
    hasBase(item) &&
    isCents(item.cents) &&
    ['monthly', 'yearly'].includes(item.cycle as string) &&
    isDate(item.start) &&
    isOptionalDate(item.canceledAt) &&
    isOptionalDate(item.cancelBy) &&
    Number.isInteger(item.cancelLead),
};

/** Valida a lista inteira de uma coleção; usado na leitura e na restauração. */
export function parseItems<K extends CollectionName>(name: K, list: unknown): Collections[K][] {
  if (!Array.isArray(list)) throw new Error('Lista ausente');
  // Um item inválido invalida a coleção: descartá-lo o apagaria na próxima gravação.
  if (!list.every((item) => isRecord(item) && validators[name](item))) {
    throw new Error('Item inválido');
  }
  // Tarefas salvas por versões anteriores não têm horário nem repetição.
  const items =
    name === 'tasks' ? list.map((item) => ({ dueTime: null, repeat: 'none', repeatDay: null, ...item })) : list;
  return items as Collections[K][];
}

function parse<K extends CollectionName>(name: K, raw: string): Collections[K][] {
  const data: unknown = JSON.parse(raw);
  if (!isRecord(data) || data.version !== SCHEMA_VERSION) {
    throw new Error('Formato ou versão de esquema desconhecidos');
  }
  return parseItems(name, data.items);
}

export function createRepository(storage: KeyValueStorage) {
  const queues: Partial<Record<CollectionName, Promise<unknown>>> = {};

  async function read<K extends CollectionName>(name: K): Promise<Collections[K][]> {
    try {
      const raw = await storage.getItem(STORAGE_KEYS[name]);
      return raw === null ? [] : parse(name, raw);
    } catch (cause) {
      throw new Error(READ_ERROR, { cause });
    }
  }

  // Ler, alterar e gravar em fila: uma gravação concorrente não perde a anterior.
  // `change` devolve a própria lista quando não há o que gravar.
  function update<K extends CollectionName>(
    name: K,
    change: (list: Collections[K][]) => Collections[K][],
  ): Promise<Collections[K][]> {
    const run = async () => {
      const current = await read(name);
      const next = change(current);
      if (next !== current) {
        try {
          const data = JSON.stringify({ version: SCHEMA_VERSION, items: next });
          await storage.setItem(STORAGE_KEYS[name], data);
        } catch (cause) {
          throw new Error(WRITE_ERROR, { cause });
        }
      }
      return next;
    };
    // A falha anterior já foi entregue a quem chamou; a fila segue.
    const result = (queues[name] ?? Promise.resolve()).then(run, run);
    queues[name] = result;
    return result;
  }

  // Grava todas as coleções ou nenhuma: em falha, devolve o texto anterior de cada chave.
  function replaceAll(data: { [K in CollectionName]: Collections[K][] }): Promise<void> {
    const names = Object.keys(STORAGE_KEYS) as CollectionName[];
    const run = async () => {
      const previous: [string, string | null][] = [];
      try {
        for (const name of names) {
          const key = STORAGE_KEYS[name];
          previous.push([key, await storage.getItem(key)]);
          await storage.setItem(key, JSON.stringify({ version: SCHEMA_VERSION, items: data[name] }));
        }
      } catch (cause) {
        const empty = JSON.stringify({ version: SCHEMA_VERSION, items: [] });
        for (const [key, raw] of previous) await storage.setItem(key, raw ?? empty);
        throw new Error(WRITE_ERROR, { cause });
      }
    };
    const result = Promise.all(names.map((name) => queues[name]?.catch(() => {}))).then(run);
    for (const name of names) queues[name] = result;
    return result;
  }

  return {
    read,
    update,
    replaceAll,
    /** Insere ou substitui pelo id; `build` recebe o registro atual, se existir. */
    async upsert<K extends CollectionName>(
      name: K,
      id: string,
      build: (existing: Collections[K] | undefined) => Collections[K],
    ) {
      let previous: Collections[K] | undefined;
      const list = await update(name, (current) => {
        previous = current.find((item) => item.id === id);
        const item = build(previous);
        return previous
          ? current.map((other) => (other.id === id ? item : other))
          : [...current, item];
      });
      return { list, previous };
    },
    async remove<K extends CollectionName>(name: K, id: string) {
      let previous: Collections[K] | undefined;
      const list = await update(name, (current) => {
        previous = current.find((item) => item.id === id);
        return previous ? current.filter((item) => item.id !== id) : current;
      });
      return { list, previous };
    },
    patch<K extends CollectionName>(
      name: K,
      id: string,
      change: (item: Collections[K]) => Collections[K],
    ) {
      return update(name, (current) =>
        current.some((item) => item.id === id)
          ? current.map((item) => (item.id === id ? change(item) : item))
          : current,
      );
    },
  };
}
