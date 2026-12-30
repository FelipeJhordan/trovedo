// Formato do arquivo de backup. Puro: recebe o validador de itens para rodar em `node --test`.
import { parseItems, type Collections, type CollectionName } from '../data/repository.ts';
import { parseSettings } from './reminders.ts';
import type { Settings } from './types.ts';

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 50 * 1024 * 1024;
const MAX_HEADER_BYTES = 10 * 1024 * 1024;
const NAMES: CollectionName[] = ['memories', 'tasks', 'purchases', 'subscriptions'];

export type BackupData = { [K in CollectionName]: Collections[K][] };

export interface Backup {
  createdAt: number;
  data: BackupData;
  settings: Settings;
  /** fotos na ordem em que aparecem depois do cabeçalho */
  photos: { path: string; size: number }[];
}

export const BACKUP_ERRORS = {
  unreadable: 'O arquivo não é um backup do Trovedo ou está corrompido.',
  newer: 'Este backup foi feito por uma versão mais nova do app. Atualize o app.',
  photo: 'O backup tem uma foto ausente ou inválida.',
  size: 'O backup passa do limite de tamanho.',
};

/** Erro com mensagem que pode ser mostrada à pessoa. */
export class BackupError extends Error {}

// nome simples dentro da pasta de fotos: sem subpasta nem ".."
const PHOTO_PATH = /^photos\/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/;
const WEB_PHOTO = /^data:image\/[a-z+.-]+;base64,/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** O arquivo é este cabeçalho (uma linha de JSON) seguido dos bytes de cada foto. */
export function encodeHeader(backup: Backup): Uint8Array {
  const line = JSON.stringify({ app: 'trovedo', version: BACKUP_VERSION, ...backup });
  const bytes = new TextEncoder().encode(`${line}\n`);
  if (bytes.length > MAX_HEADER_BYTES) throw new BackupError(BACKUP_ERRORS.size);
  return bytes;
}

/**
 * Lê e valida o cabeçalho de um arquivo de `fileSize` bytes; `read` avança a cada chamada.
 * Devolve também onde a primeira foto começa.
 */
export async function readHeader(
  read: (length: number) => Promise<Uint8Array>,
  fileSize: number,
): Promise<{ backup: Backup; offset: number }> {
  if (fileSize > MAX_BACKUP_BYTES) throw new BackupError(BACKUP_ERRORS.size);
  const chunks: Uint8Array[] = [];
  let length = 0;
  let end = -1;
  while (end < 0) {
    const chunk = await read(Math.min(64 * 1024, fileSize - length));
    if (chunk.length === 0) throw new BackupError(BACKUP_ERRORS.unreadable);
    const newline = chunk.indexOf(10);
    if (newline >= 0) end = length + newline;
    chunks.push(chunk);
    length += chunk.length;
    if (length > MAX_HEADER_BYTES && end < 0) throw new BackupError(BACKUP_ERRORS.unreadable);
  }
  const bytes = new Uint8Array(end);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk.subarray(0, end - at), at);
    at += Math.min(chunk.length, end - at);
  }
  const backup = parseHeader(new TextDecoder().decode(bytes));
  const offset = end + 1;
  // arquivo cortado ou com sobra não é restaurado
  if (backup.photos.reduce((sum, photo) => sum + photo.size, offset) !== fileSize) {
    throw new BackupError(BACKUP_ERRORS.photo);
  }
  return { backup, offset };
}

/** Valida os registros e a lista de fotos; lança com o motivo sem gravar nada. */
export function parseHeader(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError(BACKUP_ERRORS.unreadable);
  }
  if (!isRecord(raw) || raw.app !== 'trovedo' || !Number.isInteger(raw.version)) {
    throw new BackupError(BACKUP_ERRORS.unreadable);
  }
  if ((raw.version as number) > BACKUP_VERSION) throw new BackupError(BACKUP_ERRORS.newer);
  const { createdAt, data, photos, settings } = raw;
  if (raw.version !== BACKUP_VERSION || !Number.isFinite(createdAt) || !isRecord(data) || !Array.isArray(photos)) {
    throw new BackupError(BACKUP_ERRORS.unreadable);
  }

  const parsed = {} as Record<CollectionName, { id: string }[]>;
  for (const name of NAMES) {
    try {
      parsed[name] = parseItems(name, data[name]);
    } catch {
      throw new BackupError(BACKUP_ERRORS.unreadable);
    }
    if (new Set(parsed[name].map((item) => item.id)).size !== parsed[name].length) {
      throw new BackupError(BACKUP_ERRORS.unreadable);
    }
  }

  const listed = new Set<string>();
  for (const entry of photos as unknown[]) {
    const { path, size } = isRecord(entry) ? entry : ({} as Record<string, unknown>);
    if (
      typeof path !== 'string' ||
      !PHOTO_PATH.test(path) ||
      listed.has(path) ||
      !Number.isInteger(size) ||
      (size as number) <= 0 ||
      (size as number) > MAX_PHOTO_BYTES
    ) {
      throw new BackupError(BACKUP_ERRORS.photo);
    }
    listed.add(path);
  }
  for (const { photo } of (parsed as unknown as BackupData).memories) {
    if (photo !== null && !WEB_PHOTO.test(photo) && !listed.has(photo)) {
      throw new BackupError(BACKUP_ERRORS.photo);
    }
  }

  return {
    createdAt: createdAt as number,
    data: parsed as unknown as BackupData,
    settings: parseSettings(settings),
    photos: photos as Backup['photos'],
  };
}

export const countItems = (data: BackupData) => NAMES.reduce((sum, name) => sum + data[name].length, 0);
