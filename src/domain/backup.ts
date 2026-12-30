// Formato do arquivo de backup. Puro: recebe o validador de itens para rodar em `node --test`.
import { parseItems, type Collections, type CollectionName } from '../data/repository.ts';
import { parseSettings } from './reminders.ts';
import type { Settings } from './types.ts';

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 200 * 1024 * 1024;
const NAMES: CollectionName[] = ['memories', 'tasks', 'purchases', 'subscriptions'];

export type BackupData = { [K in CollectionName]: Collections[K][] };

export interface Backup {
  createdAt: number;
  data: BackupData;
  settings: Settings;
  /** caminho relativo da foto -> conteúdo em base64 */
  photos: Record<string, string>;
}

export const BACKUP_ERRORS = {
  unreadable: 'O arquivo não é um backup do Trovedo ou está corrompido.',
  newer: 'Este backup foi feito por uma versão mais nova do app. Atualize o app.',
  photo: 'O backup tem uma foto ausente ou inválida.',
  size: 'O arquivo passa de 200 MB.',
};

// nome simples dentro da pasta de fotos: sem subpasta nem ".."
const PHOTO_PATH = /^photos\/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/;
const WEB_PHOTO = /^data:image\/[a-z+.-]+;base64,/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function serializeBackup(backup: Backup): string {
  return JSON.stringify({ app: 'trovedo', version: BACKUP_VERSION, ...backup });
}

/** Valida o arquivo inteiro; lança com o motivo sem gravar nada. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(BACKUP_ERRORS.unreadable);
  }
  if (!isRecord(raw) || raw.app !== 'trovedo' || !Number.isInteger(raw.version)) {
    throw new Error(BACKUP_ERRORS.unreadable);
  }
  if ((raw.version as number) > BACKUP_VERSION) throw new Error(BACKUP_ERRORS.newer);
  const { createdAt, data, photos, settings } = raw;
  if (raw.version !== BACKUP_VERSION || !Number.isFinite(createdAt) || !isRecord(data) || !isRecord(photos)) {
    throw new Error(BACKUP_ERRORS.unreadable);
  }

  const parsed = {} as Record<CollectionName, { id: string }[]>;
  for (const name of NAMES) {
    try {
      parsed[name] = parseItems(name, data[name]);
    } catch {
      throw new Error(BACKUP_ERRORS.unreadable);
    }
    if (new Set(parsed[name].map((item) => item.id)).size !== parsed[name].length) {
      throw new Error(BACKUP_ERRORS.unreadable);
    }
  }

  const used: Record<string, string> = {};
  for (const { photo } of (parsed as unknown as BackupData).memories) {
    if (photo === null || WEB_PHOTO.test(photo)) continue;
    const content = Object.hasOwn(photos, photo) ? photos[photo] : undefined;
    if (!PHOTO_PATH.test(photo) || typeof content !== 'string' || !BASE64.test(content)) {
      throw new Error(BACKUP_ERRORS.photo);
    }
    used[photo] = content;
  }

  return {
    createdAt: createdAt as number,
    data: parsed as unknown as BackupData,
    settings: parseSettings(settings),
    photos: used,
  };
}

export const countItems = (data: BackupData) => NAMES.reduce((sum, name) => sum + data[name].length, 0);
