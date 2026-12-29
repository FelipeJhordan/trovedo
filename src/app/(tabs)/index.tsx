import { useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { formatDue } from '../../components/formatDue';
import { Grid } from '../../components/Grid';
import { Appear } from '../../components/motion';
import { Screen } from '../../components/Screen';
import { cardRadius, colors, radius, space } from '../../components/theme';
import { resolvePhoto } from '../../data/photos';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import { summarize } from '../../domain/summary';
import { isOverdue } from '../../domain/tasks';
import type { Task } from '../../domain/types';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function dueLabel(task: Task, today: string) {
  if (task.due === null) return 'Sem prazo';
  const due = formatDue(task.due, task.dueTime);
  return isOverdue(task, today) ? `Atrasada: ${due}` : due;
}

export default function HomeScreen() {
  const router = useRouter();
  const { memories, tasks, reminderError } = useStore();
  const today = todayISO();
  const summary = summarize(memories, tasks, today);
  const firstUse = memories.length === 0 && tasks.length === 0;
  const [featured, ...following] = summary.nextTasks;
  const now = new Date();

  const header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <Text style={styles.muted}>
          {WEEKDAYS[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          onPress={() => router.push('/settings')}
          style={styles.settings}>
          <Settings size={22} color={colors.muted} strokeWidth={1.75} />
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.hero}>
        Seu dia,{'\n'}
        <Text style={styles.accent}>
          {summary.dueToday === 0 ? 'está livre.' : `${summary.dueToday} ${summary.dueToday === 1 ? 'coisa' : 'coisas'}.`}
        </Text>
      </Text>
    </View>
  );

  return (
    <Screen header={header}>
      {reminderError ? (
        <Text accessibilityRole="alert" style={styles.danger}>
          {reminderError}
        </Text>
      ) : null}

      {firstUse && <EmptyState title="Seu baú está vazio" hint="Toque no + para criar uma tarefa ou lembrança." />}

      {featured && (
        <Appear key={featured.id}>
          <Card
            style={styles.featured}
            onPress={() => router.push(`/task/${featured.id}`)}
            accessibilityLabel={`Próxima tarefa ${featured.title}, ${dueLabel(featured, today)}`}>
            <Text style={styles.featuredMeta}>Próxima · {dueLabel(featured, today)}</Text>
            <Text style={styles.featuredTitle} numberOfLines={2}>
              {featured.title}
            </Text>
          </Card>
        </Appear>
      )}

      {following.map((task, index) => (
        <Appear key={task.id} order={index + 1}>
          <Card
            style={styles.item}
            onPress={() => router.push(`/task/${task.id}`)}
            accessibilityLabel={`Tarefa ${task.title}, ${dueLabel(task, today)}`}>
            <Text style={styles.title} numberOfLines={2}>
              {task.title}
            </Text>
            <Text style={isOverdue(task, today) ? styles.danger : styles.muted}>{dueLabel(task, today)}</Text>
          </Card>
        </Appear>
      ))}

      {summary.recentMemories.length > 0 && (
        <Appear order={4}>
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
        </Appear>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space(0.5) },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settings: { width: 48, height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  hero: { fontSize: 36, lineHeight: 42, fontWeight: '700', letterSpacing: -1, color: colors.text },
  accent: { color: colors.primary },
  featured: { backgroundColor: colors.primary, borderColor: colors.primary, padding: space(2.5), borderRadius: cardRadius },
  featuredMeta: { color: colors.onPrimary, fontSize: 13, fontWeight: '600' },
  featuredTitle: { color: colors.onPrimary, fontSize: 22, fontWeight: '700' },
  item: { borderRadius: radius },
  section: { marginTop: space(1), gap: space(1) },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { color: colors.muted },
  danger: { color: colors.danger },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius, marginBottom: space(1) },
});
