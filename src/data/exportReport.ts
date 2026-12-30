import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareText(name: string, content: string, mimeType: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este aparelho não permite compartilhar arquivos.');
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  // sem o await o arquivo pode ser compartilhado vazio
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType });
}

export const exportReport = (name: string, content: string) => shareText(name, content, 'text/csv');
