import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '../domain/id';

export type PickResult = { kind: 'picked'; uri: string } | { kind: 'denied' } | { kind: 'cancelled' };

const FOLDER = 'photos';

export async function pickPhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { kind: 'denied' };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
  });
  return result.canceled ? { kind: 'cancelled' } : { kind: 'picked', uri: result.assets[0].uri };
}

/** Copia para os documentos do app e devolve o caminho relativo (o absoluto muda no iOS). */
export async function savePhoto(uri: string): Promise<string> {
  const extension = /\.[a-z0-9]+$/i.exec(uri)?.[0].toLowerCase() ?? '.jpg';
  const name = `${newId()}${extension}`;
  try {
    new Directory(Paths.document, FOLDER).create({ intermediates: true, idempotent: true });
    await new File(uri).copy(new File(Paths.document, FOLDER, name));
  } catch (cause) {
    throw new Error('Não foi possível salvar a foto. Tente novamente.', { cause });
  }
  return `${FOLDER}/${name}`;
}

export function resolvePhoto(photo: string): string {
  return new File(Paths.document, photo).uri;
}

export async function removePhoto(photo: string): Promise<void> {
  const file = new File(Paths.document, photo);
  if (file.exists) file.delete();
}

export function photoSize(photo: string): number {
  return new File(Paths.document, photo).size;
}

export async function readPhotoBytes(photo: string): Promise<Uint8Array> {
  return new File(Paths.document, photo).bytes();
}

/** Grava uma foto restaurada com nome novo e devolve o caminho relativo. */
export async function writePhotoBytes(original: string, bytes: Uint8Array): Promise<string> {
  const extension = /\.[a-z0-9]+$/i.exec(original)?.[0].toLowerCase() ?? '.jpg';
  const name = `${newId()}${extension}`;
  new Directory(Paths.document, FOLDER).create({ intermediates: true, idempotent: true });
  await new File(Paths.document, FOLDER, name).write(bytes);
  return `${FOLDER}/${name}`;
}
