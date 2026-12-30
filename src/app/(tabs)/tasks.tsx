import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { formatDue } from '../../components/formatDue';
import { Grid } from '../../components/Grid';
import { Screen } from '../../components/Screen';
import { colors, space } from '../../components/theme';
import { useStore } from '../../data/store';
import { todayISO } from '../../domain/dates';
import { REPEAT_LABELS } from '../../domain/recurrence';
import { filterTasks, isOverdue } from '../../domain/tasks';
import type { Priority, TaskFilter } from '../../domain/types';

const FILTERS: { value: TaskFilter; label: string }[] = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'done', label: 'Concluídas' },
  { value: 'all', label: 'Todas' },
];

const PRIORITY_LABELS: Record<Priority, string> = { low: 'Baixa', medium: 'Média', high: 'Alta' };

const EMPTY_TITLES: Record<TaskFilter, string> = {
  pending: 'Nenhuma tarefa pendente',
  done: 'Nenhuma tarefa concluída',
  all: 'Nenhuma tarefa ainda',
};

export default function TasksScreen() {
  const { tasks, toggleTask, reminderError } = useStore();
  const [filter, setFilter] = useState<TaskFilter>('pending');
  const [error, setError] = useState<string | null>(null);
  // evita que um toque duplo conclua e reabra em seguida
  const toggling = useRef(new Set<string>());
  const today = todayISO();
  const visible = filterTasks(tasks, filter);

  async function toggle(id: string) {
    if (toggling.current.has(id)) return;
    toggling.current.add(id);
    setError(null);
    try {
      await toggleTask(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a tarefa.');
    } finally {
      // quem se repete continua na lista: a pausa impede que o toque duplo avance duas vezes
      setTimeout(() => toggling.current.delete(id), 800);
    }
  }

  return (
    <Screen title="Tarefas" footer={<Button title="Nova tarefa" onPress={() => router.push('/task/new')} />}>
      <View style={styles.filters}>
        {FILTERS.map(({ value, label }) => (
          <Chip key={value} label={label} selected={filter === value} onPress={() => setFilter(value)} />
        ))}
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {reminderError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {reminderError}
        </Text>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState title={EMPTY_TITLES[filter]} />
      ) : (
        <Grid>
          {visible.map((task) => {
            const overdue = isOverdue(task, today);
            return (
              // Card sem onPress: abrir e concluir são botões irmãos (botão aninhado quebra na web)
              <Card key={task.id} style={overdue ? styles.overdueCard : undefined}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir tarefa ${task.title}${overdue ? ', atrasada' : ''}`}
                  onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
                  style={styles.body}
                >
                  {overdue ? <Text style={styles.overdue}>Atrasada</Text> : null}
                  <Text numberOfLines={3} style={[styles.title, task.done && styles.done]}>
                    {task.title}
                  </Text>
                  <Text style={styles.meta}>{task.due ? formatDue(task.due, task.dueTime) : 'Sem prazo'}</Text>
                  {task.repeat !== 'none' ? (
                    <Text style={styles.meta}>Repete: {REPEAT_LABELS[task.repeat].toLowerCase()}</Text>
                  ) : null}
                  <Text style={[styles.meta, task.priority === 'high' && styles.high]}>
                    Prioridade: {PRIORITY_LABELS[task.priority]}
                  </Text>
                </Pressable>
                <Button title={task.done ? 'Reabrir' : 'Concluir'} variant="secondary" onPress={() => toggle(task.id)} />
              </Card>
            );
          })}
        </Grid>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1), marginBottom: space(2) },
  body: { flexGrow: 1, gap: space(0.5), marginBottom: space(1) },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
  meta: { color: colors.muted, fontSize: 13 },
  high: { color: colors.text, fontWeight: '700' },
  overdueCard: { borderColor: colors.danger, borderWidth: 1 },
  overdue: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  error: { color: colors.danger, marginBottom: space(2) },
});
