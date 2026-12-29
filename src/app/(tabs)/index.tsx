import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { formatDue } from '../../components/formatDue';
import { Grid } from '../../components/Grid';
import { Screen } from '../../components/Screen';
import { colors, radius, space } from '../../components/theme';
import { resolvePhoto } from '../../data/photos';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import { summarize } from '../../domain/summary';
import { isOverdue } from '../../domain/tasks';

export default function HomeScreen() {
  const router = useRouter();
  const { memories, tasks, reminderError } = useStore();
  const today = todayISO();
  const summary = summarize(memories, tasks, today);
  const firstUse = memories.length === 0 && tasks.length === 0;

  const totals = [
    { label: 'Pendentes', value: summary.pending },
    { label: 'Atrasadas', value: summary.overdue },
    { label: 'Lembranças', value: summary.memories },
    { label: 'Favoritas', value: summary.favorites },
  ];

  return (
    <Screen title="Início">
      {reminderError ? (
        <Text accessibilityRole="alert" style={styles.danger}>
          {reminderError}
        </Text>
      ) : null}

      <Grid>
        {totals.map(({ label, value }) => (
          <Card key={label} accessibilityLabel={`${label}: ${value}`}>
            <Text style={styles.total}>{value}</Text>
            <Text style={styles.muted}>{label}</Text>
          </Card>
        ))}
      </Grid>

      {firstUse && (
        <EmptyState
          title="Seu baú está vazio"
          hint="Crie sua primeira tarefa ou lembrança com os botões abaixo."
        />
      )}

      <View style={styles.section}>
        <Grid>
          <Button fill title="Nova tarefa" onPress={() => router.push('/task/new')} />
          <Button fill title="Nova lembrança" onPress={() => router.push('/memory/new')} />
        </Grid>
        <Button title="Ajustes" variant="secondary" onPress={() => router.push('/settings')} />
      </View>

      {summary.nextTasks.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">
            Próximas tarefas
          </Text>
          {summary.nextTasks.map((task) => {
            const overdue = isOverdue(task, today);
            const due = task.due === null ? 'Sem prazo' : formatDue(task.due, task.dueTime);
            return (
              <Card
                key={task.id}
                onPress={() => router.push(`/task/${task.id}`)}
                accessibilityLabel={`Tarefa ${task.title}, ${due}${overdue ? ', atrasada' : ''}`}>
                <Text style={styles.title} numberOfLines={2}>
                  {task.title}
                </Text>
                <Text style={overdue ? styles.danger : styles.muted}>
                  {overdue ? `Atrasada: ${due}` : due}
                </Text>
              </Card>
            );
          })}
        </View>
      )}

      {summary.recentMemories.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">
            Lembranças recentes
          </Text>
          <Grid>
            {summary.recentMemories.map((memory) => (
              <Card
                key={memory.id}
                onPress={() => router.push(`/memory/${memory.id}`)}
                accessibilityLabel={`Lembrança ${memory.title}, ${formatDateBR(memory.date)}`}>
                {memory.photo !== null && (
                  <Image source={{ uri: resolvePhoto(memory.photo) }} style={styles.photo} />
                )}
                <Text style={styles.title} numberOfLines={2}>
                  {memory.title}
                </Text>
                <Text style={styles.muted}>{formatDateBR(memory.date)}</Text>
              </Card>
            ))}
          </Grid>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space(2), gap: space(1) },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  total: { fontSize: 28, fontWeight: '700', color: colors.primary },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { color: colors.muted },
  danger: { color: colors.danger },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius, marginBottom: space(1) },
});
