import { File, FileMode, Paths, type FileHandle } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { BACKUP_ERRORS, BackupError, encodeHeader, MAX_BACKUP_BYTES, readHeader, type Backup } from '../domain/backup';
import { todayISO } from '../domain/dates';
import { shareText } from './exportReport';
import { photoSize, readPhotoBytes, removePhoto, writePhotoBytes } from './photos';
import { createRepository, READ_ERROR, WRITE_ERROR } from './repository';
import { loadSettings, storeSettings } from './settings';

type Repository = ReturnType<typeof createRepository>;

/** Backup escolhido, já validado; as fotos continuam no arquivo. */
export type PickedBackup = Backup & { file: File; offset: number };

const EXTENSION = '.trovedo';

// falhas do sistema (memória, permissão, disco) viram uma frase compreensível
async function friendly<T>(message: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (cause) {
    const known =
      cause instanceof BackupError ||
      (cause instanceof Error && (cause.message === READ_ERROR || cause.message === WRITE_ERROR));
    if (known) throw cause;
    throw new Error(message, { cause });
  }
}

async function readExactly(handle: FileHandle, length: number): Promise<Uint8Array> {
  const bytes = new Uint8Array(length);
  for (let at = 0; at < length; ) {
    const chunk = await handle.readBytes(length - at);
    if (chunk.length === 0) throw new BackupError(BACKUP_ERRORS.photo);
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return bytes;
}

async function writeAndShare(backup: Backup) {
  if (Platform.OS === 'web') {
    // na web as fotos já estão dentro do cabeçalho
    const text = new TextDecoder().decode(encodeHeader(backup));
    await shareText(`trovedo-backup-${todayISO()}${EXTENSION}`, text, 'application/octet-stream');
    return;
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Este aparelho não permite compartilhar arquivos.');
  }
  // cópias antigas ocupam espaço e guardam dados pessoais
  for (const item of Paths.cache.list()) {
    if (item instanceof File && item.name.endsWith(EXTENSION)) item.delete();
  }
  const file = new File(Paths.cache, `trovedo-backup-${todayISO()}${EXTENSION}`);
  file.create({ overwrite: true });
  const handle = file.open(FileMode.Truncate);
  try {
    await handle.writeBytes(encodeHeader(backup));
    for (const { path, size } of backup.photos) {
      const bytes = await readPhotoBytes(path);
      if (bytes.length !== size) throw new BackupError(BACKUP_ERRORS.photo);
      await handle.writeBytes(bytes);
    }
  } finally {
    handle.close();
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream' });
}

export function exportBackup(repository: Repository): Promise<void> {
  return friendly('Não foi possível exportar. Verifique o espaço livre e tente de novo.', async () => {
    const data = {
      memories: await repository.read('memories'),
      tasks: await repository.read('tasks'),
      purchases: await repository.read('purchases'),
      subscriptions: await repository.read('subscriptions'),
    };
    const paths = new Set(
      data.memories.flatMap(({ photo }) => (photo && !photo.startsWith('data:') ? [photo] : [])),
    );
    const photos = [...paths].map((path) => ({ path, size: photoSize(path) }));
    if (photos.some(({ size }) => size === 0)) {
      throw new BackupError('Uma foto de lembrança não foi encontrada no aparelho.');
    }
    const total = photos.reduce((sum, { size }) => sum + size, 0);
    if (total > MAX_BACKUP_BYTES) throw new BackupError(BACKUP_ERRORS.size);
    await writeAndShare({ createdAt: Date.now(), data, settings: await loadSettings(), photos });
  });
}

/** null se a pessoa cancelar a escolha do arquivo. */
export function pickBackup(): Promise<PickedBackup | null> {
  return friendly('Não foi possível ler o arquivo.', async () => {
    if (Platform.OS === 'web') throw new BackupError('A restauração só funciona no celular.');
    // o seletor do expo-file-system já devolve um arquivo com permissão de leitura
    const picked = await File.pickFileAsync();
    if (picked.canceled) return null;
    const file = picked.result;
    const handle = file.open(FileMode.ReadOnly);
    try {
      const { backup, offset } = await readHeader((length) => handle.readBytes(length), file.size);
      return { ...backup, file, offset };
    } finally {
      handle.close();
    }
  });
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

export function restoreBackup(repository: Repository, backup: PickedBackup): Promise<void> {
  return friendly('Não foi possível restaurar. Seus dados não foram alterados.', async () => {
    // dados atuais ilegíveis não impedem a restauração; só não há fotos antigas a apagar
    const before = await repository.read('memories').catch(() => []);
    const renamed = new Map<string, string>();
    try {
      const handle = backup.file.open(FileMode.ReadOnly);
      try {
        handle.offset = backup.offset;
        for (const { path, size } of backup.photos) {
          renamed.set(path, await writePhotoBytes(path, await readExactly(handle, size)));
        }
      } finally {
        handle.close();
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
    // os dados já foram trocados: uma falha aqui não desfaz a restauração
    await storeSettings(backup.settings).catch(() => console.warn('Ajustes do backup não foram salvos.'));
    await discard(before.flatMap(({ photo }) => (photo && !photo.startsWith('data:') ? [photo] : [])));
  });
}
