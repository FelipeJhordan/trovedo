import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { pickBackup } from '../data/backup';
import { useStore } from '../data/store';
import { countItems } from '../domain/backup';
import { formatDateBR, todayISO } from '../domain/dates';
import { Button } from './Button';
import { confirm } from './confirm';
import { colors, space } from './theme';

export function BackupSection() {
  const { exportData, restoreData } = useStore();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function run(action: () => Promise<string | null>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Não foi possível concluir o backup.');
    }
    lock.current = false;
    setBusy(false);
  }

  const exportFile = () =>
    run(async () => {
      const accepted = await confirm(
        'Exportar backup',
        'O arquivo não tem senha e contém seus dados pessoais e financeiros. Guarde em lugar seguro.',
      );
      if (accepted) await exportData();
      return null;
    });

  const restore = () =>
    run(async () => {
      const backup = await pickBackup();
      if (!backup) return null;
      const date = formatDateBR(todayISO(new Date(backup.createdAt)));
      const accepted = await confirm(
        'Restaurar backup',
        `Backup de ${date} com ${countItems(backup.data)} itens. Os dados atuais serão substituídos.`,
      );
      if (!accepted) return null;
      await restoreData(backup);
      return 'Backup restaurado.';
    });

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        Backup
      </Text>
      <Button title="Exportar backup" variant="secondary" onPress={exportFile} disabled={busy} />
      <Button title="Restaurar backup" variant="secondary" onPress={restore} disabled={busy} />
      {message ? (
        <Text accessibilityRole="alert" style={styles.message}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space(1), marginTop: space(2) },
  heading: { color: colors.text, fontSize: 18, fontWeight: '700' },
  message: { color: colors.text },
});
