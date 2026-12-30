import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { BACKUP_ERRORS, MAX_BACKUP_BYTES, parseBackup, serializeBackup, type Backup } from '../domain/backup';
import { todayISO } from '../domain/dates';
import { shareText } from './exportReport';
import { readPhotoBase64, removePhoto, writePhotoBase64 } from './photos';
import { createRepository } from './repository';
import { loadSettings, storeSettings } from './settings';

type Repository = ReturnType<typeof createRepository>;

export async function exportBackup(repository: Repository): Promise<void> {
  const data = {
    memories: await repository.read('memories'),
    tasks: await repository.read('tasks'),
    purchases: await repository.read('purchases'),
    subscriptions: await repository.read('subscriptions'),
  };
  const photos: Record<string, string> = {};
  for (const { photo } of data.memories) {
    if (photo !== null && !photo.startsWith('data:')) photos[photo] = await readPhotoBase64(photo);
  }
  const content = serializeBackup({ createdAt: Date.now(), data, settings: await loadSettings(), photos });
  if (content.length > MAX_BACKUP_BYTES) throw new Error(BACKUP_ERRORS.size);
  await shareText(`trovedo-backup-${todayISO()}.json`, content, 'application/json');
}

/** null se a pessoa cancelar a escolha do arquivo. */
export async function pickBackup(): Promise<Backup | null> {
  if (Platform.OS === 'web') throw new Error('A restauração só funciona no celular.');
  // o seletor do expo-file-system já devolve um arquivo com permissão de leitura
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  if (picked.result.size > MAX_BACKUP_BYTES) throw new Error(BACKUP_ERRORS.size);
  return parseBackup(await picked.result.text());
}

async function discard(photos: string[]) {
  for (const photo of photos) {
    try {
      await removePhoto(photo);
    } catch {
      console.warn('Não foi possível apagar um arquivo de foto sem uso.');
    }
  }
}

export async function restoreBackup(repository: Repository, backup: Backup): Promise<void> {
  // dados atuais ilegíveis não impedem a restauração; só não há fotos antigas a apagar
  const before = await repository.read('memories').catch(() => []);
  const renamed = new Map<string, string>();
  try {
    for (const [photo, content] of Object.entries(backup.photos)) {
      renamed.set(photo, await writePhotoBase64(photo, content));
    }
    const memories = backup.data.memories.map((memory) => ({
      ...memory,
      photo: memory.photo === null ? null : (renamed.get(memory.photo) ?? memory.photo),
    }));
    await repository.replaceAll({ ...backup.data, memories });
  } catch (error) {
    await discard([...renamed.values()]);
    throw error;
  }
  await storeSettings(backup.settings);
  await discard(before.flatMap(({ photo }) => (photo && !photo.startsWith('data:') ? [photo] : [])));
}
