import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { useStore } from '../data/store';
import { Button } from './Button';
import { confirm } from './confirm';
import { colors, space } from './theme';

export function GoogleSyncSection() {
  const { google } = useStore();
  const { available, connected, busy, needsReconnect, message } = google.status;
  const [failure, setFailure] = useState<string | null>(null);

  if (Platform.OS !== 'android') return null;

  const run = (action: () => Promise<void>) => async () => {
    setFailure(null);
    try {
      await action();
    } catch (e) {
      // no Android a mensagem traz só o código do erro
      setFailure(e instanceof Error ? e.message : 'Não foi possível falar com o Google.');
    }
  };

  const connect = run(async () => {
    const accepted = await confirm(
      'Conectar ao Google Tarefas',
      'As tarefas pendentes dos dois lados serão copiadas. Excluir uma tarefa sincronizada em um lado exclui no outro.',
    );
    if (accepted) await google.connect();
  });

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        Google Tarefas
      </Text>
      {!available ? (
        <Text style={styles.muted}>Disponível no app instalado pelo APK.</Text>
      ) : !connected ? (
        <Button title="Conectar ao Google" variant="secondary" onPress={connect} />
      ) : (
        <>
          {needsReconnect ? (
            <Button title="Reconectar" onPress={run(google.connect)} />
          ) : (
            <Button title="Sincronizar agora" variant="secondary" onPress={google.syncNow} disabled={busy} />
          )}
          <Button title="Desconectar" variant="secondary" onPress={run(google.disconnect)} disabled={busy} />
        </>
      )}
      {failure ?? message ? (
        <Text accessibilityRole="alert" style={styles.message}>
          {failure ?? message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space(1), marginTop: space(2) },
  heading: { color: colors.text, fontSize: 18, fontWeight: '700' },
  message: { color: colors.text },
  muted: { color: colors.muted },
});
