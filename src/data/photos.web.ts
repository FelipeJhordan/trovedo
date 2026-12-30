// Web (só verificação): não há diretório de documentos, a foto vira data URI no próprio registro.
import * as ImagePicker from 'expo-image-picker';

import type { PickResult } from './photos';

export async function pickPhoto(): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    base64: true,
  });
  if (result.canceled) return { kind: 'cancelled' };
  const asset = result.assets[0];
  if (!asset.base64) throw new Error('Não foi possível ler a foto escolhida.');
  URL.revokeObjectURL(asset.uri);
  return { kind: 'picked', uri: `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` };
}

export async function savePhoto(uri: string): Promise<string> {
  return uri;
}

export function resolvePhoto(photo: string): string {
  return photo;
}

// A data URI some junto com o registro.
export async function removePhoto(_photo: string): Promise<void> {}

// Na web a foto já é um data URI dentro do registro: não há arquivo separado.
export function photoSize(_photo: string): number {
  return 0;
}

export async function readPhotoBytes(_photo: string): Promise<Uint8Array> {
  throw new Error('Foto sem arquivo na web.');
}

export async function writePhotoBytes(_original: string, _bytes: Uint8Array): Promise<string> {
  throw new Error('Foto sem arquivo na web.');
}
