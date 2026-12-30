import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { Grid } from '../../components/Grid';
import { Screen } from '../../components/Screen';
import { colors, space } from '../../components/theme';
import { exportReport } from '../../data/exportReport';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import {
  cancelStatus,
  financeTotals,
  formatBRL,
  isActive,
  monthRange,
  reportRows,
  shiftMonth,
  sumCents,
  toCSV,
} from '../../domain/finance';
import type { Subscription } from '../../domain/types';

function subscriptionNote(sub: Subscription, today: string): { text: string; alert: boolean } {
  if (!isActive(sub, today)) return { text: `Cancelada em ${formatDateBR(sub.canceledAt!)}`, alert: false };
  const status = cancelStatus(sub, today);
  if (status === 'none') return { text: sub.cycle === 'monthly' ? 'Mensal' : 'Anual', alert: false };
  const date = formatDateBR(sub.cancelBy!);
  if (status === 'late') return { text: `Prazo para cancelar passou em ${date}`, alert: true };
  return { text: `${status === 'near' ? 'Prazo próximo: c' : 'C'}ancele até ${date}`, alert: status === 'near' };
}

export default function FinanceScreen() {
  const { purchases, subscriptions } = useStore();
  const today = todayISO();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [message, setMessage] = useState<string | null>(null);
  const exporting = useRef(false);

  const totals = financeTotals(purchases, subscriptions, today);
  const { from, to } = monthRange(month);
  const rows = reportRows(purchases, subscriptions, from, to);
  const [year, number] = month.split('-');
  const sortedPurchases = [...purchases].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  // ativas primeiro; entre elas, as com prazo de cancelamento mais próximo
  const sortedSubscriptions = [...subscriptions].sort(
    (a, b) =>
      Number(isActive(b, today)) - Number(isActive(a, today)) ||
      (a.cancelBy ?? '9999').localeCompare(b.cancelBy ?? '9999') ||
      a.title.localeCompare(b.title),
  );

  function move(step: number) {
    setMessage(null);
    setMonth((current) => shiftMonth(current, step));
  }

  async function share() {
    if (exporting.current) return;
    if (rows.length === 0) {
      setMessage('Não há registros nesse mês.');
      return;
    }
    exporting.current = true;
    setMessage(null);
    try {
      await exportReport(`trovedo-${month}.csv`, toCSV(rows));
    } catch {
      setMessage('Não foi possível exportar o relatório.');
    }
    exporting.current = false;
  }

  return (
    <Screen title="Finanças">
      <Grid>
        <Card accessibilityLabel={`Gasto no mês: ${formatBRL(totals.spent)}`}>
          <Text style={styles.total}>{formatBRL(totals.spent)}</Text>
          <Text style={styles.muted}>Gasto no mês</Text>
        </Card>
        <Card accessibilityLabel={`Assinaturas por mês: ${formatBRL(totals.monthly)}`}>
          <Text style={styles.total}>{formatBRL(totals.monthly)}</Text>
          <Text style={styles.muted}>Assinaturas por mês</Text>
        </Card>
      </Grid>

      <Card>
        <Text style={styles.heading}>Relatório</Text>
        <View style={styles.stepper}>
          <Chip label="‹" onPress={() => move(-1)} />
          <Text style={styles.title} accessibilityLiveRegion="polite">
            {number}/{year} · {formatBRL(sumCents(rows))}
          </Text>
          <Chip label="›" onPress={() => move(1)} />
        </View>
        <Button title="Exportar CSV" variant="secondary" onPress={share} />
        {message ? (
          <Text accessibilityRole="alert" style={styles.muted}>
            {message}
          </Text>
        ) : null}
      </Card>

      {purchases.length === 0 && subscriptions.length === 0 ? (
        <EmptyState title="Nada registrado ainda" hint="Toque no + para anotar uma compra ou assinatura." />
      ) : null}

      {sortedSubscriptions.length > 0 ? (
        <Text style={styles.heading} accessibilityRole="header">
          Assinaturas
        </Text>
      ) : null}
      {sortedSubscriptions.map((sub) => {
        const note = subscriptionNote(sub, today);
        return (
          <Card
            key={sub.id}
            onPress={() => router.push({ pathname: '/subscription/[id]', params: { id: sub.id } })}
            accessibilityLabel={`Assinatura ${sub.title}, ${formatBRL(sub.cents)}, ${note.text}`}>
            <View style={styles.row}>
              <Text style={[styles.title, styles.grow]} numberOfLines={2}>
                {sub.title}
              </Text>
              <Text style={styles.title}>{formatBRL(sub.cents)}</Text>
            </View>
            <Text style={note.alert ? styles.alert : styles.muted}>{note.text}</Text>
          </Card>
        );
      })}

      {sortedPurchases.length > 0 ? (
        <Text style={styles.heading} accessibilityRole="header">
          Compras
        </Text>
      ) : null}
      {sortedPurchases.map((purchase) => (
        <Card
          key={purchase.id}
          onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: purchase.id } })}
          accessibilityLabel={`Compra ${purchase.title}, ${formatBRL(purchase.cents)}, ${formatDateBR(purchase.date)}`}>
          <View style={styles.row}>
            <Text style={[styles.title, styles.grow]} numberOfLines={2}>
              {purchase.title}
            </Text>
            <Text style={styles.title}>{formatBRL(purchase.cents)}</Text>
          </View>
          <Text style={styles.muted}>{formatDateBR(purchase.date)}</Text>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 22, fontWeight: '700', color: colors.primary, fontVariant: ['tabular-nums'] },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  row: { flexDirection: 'row', gap: space(1) },
  grow: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  muted: { color: colors.muted },
  alert: { color: colors.danger },
});
