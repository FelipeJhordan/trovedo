import { useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Card } from '../components/Card';
import { BackupSection } from '../components/BackupSection';
import { Chip } from '../components/Chip';
import { GoogleSyncSection } from '../components/GoogleSyncSection';
import { Screen } from '../components/Screen';
import { colors, space } from '../components/theme';
import { remindersSupported } from '../data/reminders';
import { useStore } from '../data/store';
import { LEAD_OPTIONS } from '../domain/reminders';
import type { Settings } from '../domain/types';

function leadLabel(minutes: number): string {
  if (minutes >= 1440) return '1 dia';
  return minutes >= 60 ? `${minutes / 60} h` : `${minutes} min`;
}

// sem title no Screen: tela da Stack, o título vem do header
export default function SettingsScreen() {
  const { settings, saveSettings, permission, reminderError } = useStore();
  const [failure, setFailure] = useState<string | null>(null);
  // o ref evita que um segundo toque salve por cima com os ajustes antigos
  const lock = useRef(false);

  if (!remindersSupported) {
    return (
      <Screen>
        <Text style={styles.text}>Os lembretes só funcionam no celular.</Text>
        <BackupSection />
      </Screen>
    );
  }

  async function save(patch: Partial<Settings>) {
    if (lock.current) return;
    lock.current = true;
    setFailure(null);
    try {
      await saveSettings({ ...settings, ...patch });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível salvar os ajustes.');
    } finally {
      lock.current = false;
    }
  }

  const error = failure ?? reminderError;

  return (
    <Screen>
      <View style={styles.row}>
        <Text style={[styles.text, styles.rowLabel]}>Lembretes de tarefas</Text>
        <Switch
          accessibilityLabel="Lembretes de tarefas"
          value={settings.remindersEnabled}
          onValueChange={(remindersEnabled) => save({ remindersEnabled })}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.text}
        />
      </View>

      {settings.remindersEnabled && permission === 'denied' ? (
        <Card>
          <Text accessibilityRole="alert" style={styles.error}>
            As notificações estão bloqueadas.
          </Text>
          <Text style={styles.text}>
            Para liberar, abra os ajustes do celular, entre em Apps, escolha o Trovedo (ou o Expo Go, se estiver
            testando por ele), toque em Notificações e ative.
          </Text>
        </Card>
      ) : null}

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {settings.remindersEnabled ? (
        <>
          <Text style={styles.label} accessibilityRole="header">
            Avisar com antecedência de
          </Text>
          <View style={styles.chips}>
            {LEAD_OPTIONS.map((minutes) => (
              <Chip
                key={minutes}
                label={leadLabel(minutes)}
                selected={settings.leadMinutes === minutes}
                onPress={() => save({ leadMinutes: minutes })}
              />
            ))}
          </View>
          <Text style={styles.muted}>Vale para todas as tarefas com prazo. Sem horário, o prazo conta como 09:00.</Text>
        </>
      ) : null}

      <GoogleSyncSection />
      <BackupSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: 48 },
  rowLabel: { flex: 1, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  text: { color: colors.text, fontSize: 16 },
  label: { color: colors.text, fontWeight: '600' },
  muted: { color: colors.muted },
  error: { color: colors.danger, fontSize: 16 },
});
