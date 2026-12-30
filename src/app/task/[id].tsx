import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { confirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { colors, space } from '../../components/theme';
import { TextField } from '../../components/TextField';
import { useStore } from '../../data/store';
import { addDaysISO, formatDateBR, todayISO } from '../../domain/dates';
import { newId } from '../../domain/id';
import { REPEAT_LABELS, REPEATS } from '../../domain/recurrence';
import type { FieldErrors, Priority, Task, TaskInput } from '../../domain/types';

const QUICK_DUE: { label: string; days: number | null }[] = [
  { label: 'Hoje', days: 0 },
  { label: 'Amanhã', days: 1 },
  { label: 'Em 7 dias', days: 7 },
  { label: 'Sem prazo', days: null },
];

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
];

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/tasks');
}

export default function TaskRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TaskLoader key={id} routeId={id} />;
}

function TaskLoader({ routeId }: { routeId: string }) {
  const { status } = useStore();

  // o Screen mostra os estados de carregamento e erro
  if (status !== 'ready') return <Screen>{null}</Screen>;

  return <TaskEntry routeId={routeId} />;
}

function TaskEntry({ routeId }: { routeId: string }) {
  const { tasks } = useStore();
  const isNew = routeId === 'new';
  const [id] = useState(() => (isNew ? newId() : routeId));
  // capturada na montagem: a tela não vira "não encontrada" durante a exclusão
  const [task] = useState(() => tasks.find((item) => item.id === routeId));

  if (!isNew && !task) {
    return (
      <Screen>
        <EmptyState title="Tarefa não encontrada" hint="Ela pode ter sido excluída." />
        <Button title="Voltar" onPress={close} />
      </Screen>
    );
  }

  return <TaskForm id={id} task={task} />;
}

function TaskForm({ id, task }: { id: string; task?: Task }) {
  const { saveTask, deleteTask } = useStore();
  const [input, setInput] = useState<TaskInput>(() => ({
    title: task?.title ?? '',
    notes: task?.notes ?? '',
    dueText: task?.due ? formatDateBR(task.due) : '',
    priority: task?.priority ?? 'medium',
    timeText: task?.dueTime ?? '',
    repeat: task?.repeat ?? 'none',
  }));
  const [errors, setErrors] = useState<FieldErrors<TaskInput>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // o ref trava o segundo toque antes mesmo de a tela redesenhar
  const lock = useRef(false);

  function change(patch: Partial<TaskInput>) {
    setInput((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof TaskInput)[]) delete next[key];
      return next;
    });
  }

  // a ação devolve true quando a tela deve fechar
  async function run(action: () => Promise<boolean>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    try {
      if (await action()) {
        close();
        return;
      }
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível salvar a alteração.');
    }
    lock.current = false;
    setBusy(false);
  }

  const save = () =>
    run(async () => {
      const result = await saveTask(id, input);
      if (!result.ok) setErrors(result.errors);
      return result.ok;
    });

  const remove = () =>
    run(async () => {
      if (!(await confirm('Excluir tarefa', 'Essa ação não pode ser desfeita.'))) return false;
      await deleteTask(id);
      return true;
    });

  return (
    <Screen>
      <View style={styles.form}>
        <TextField
          label="Título"
          value={input.title}
          onChangeText={(title) => change({ title })}
          error={errors.title}
          autoFocus={!task}
        />
        <TextField
          label="Notas"
          value={input.notes}
          onChangeText={(notes) => change({ notes })}
          error={errors.notes}
          multiline
        />
        <TextField
          label="Prazo"
          value={input.dueText}
          onChangeText={(dueText) => change({ dueText })}
          error={errors.dueText}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <View style={styles.chips}>
          {QUICK_DUE.map(({ label, days }) => {
            const dueText = days === null ? '' : formatDateBR(addDaysISO(todayISO(), days));
            return (
              <Chip
                key={label}
                label={label}
                selected={input.dueText === dueText}
                // tirar o prazo também tira o horário, que não existe sem data
                onPress={() => change(days === null ? { dueText, timeText: '' } : { dueText })}
              />
            );
          })}
        </View>
        <TextField
          label="Horário (opcional)"
          value={input.timeText}
          onChangeText={(timeText) => change({ timeText })}
          error={errors.timeText}
          placeholder="HH:MM"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
        />

        <Text style={styles.label}>Repetir</Text>
        <View style={styles.chips}>
          {REPEATS.map((repeat) => (
            <Chip
              key={repeat}
              label={REPEAT_LABELS[repeat]}
              selected={input.repeat === repeat}
              onPress={() => {
                change({ repeat });
                setErrors((current) => ({ ...current, dueText: undefined }));
              }}
            />
          ))}
        </View>

        <Text style={styles.label}>Prioridade</Text>
        <View style={styles.chips}>
          {PRIORITIES.map(({ value, label }) => (
            <Chip key={value} label={label} selected={input.priority === value} onPress={() => change({ priority: value })} />
          ))}
        </View>
        {errors.priority ? <Text style={styles.error}>{errors.priority}</Text> : null}

        {failure ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {failure}
          </Text>
        ) : null}
        <Button title="Salvar" onPress={save} disabled={busy} />
        {task ? <Button title="Excluir tarefa" variant="danger" onPress={remove} disabled={busy} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: space(2) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  label: { color: colors.text, fontWeight: '600' },
  error: { color: colors.danger },
});
