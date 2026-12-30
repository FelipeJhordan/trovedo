import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { confirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { colors, space } from '../../components/theme';
import { TextField } from '../../components/TextField';
import { closeForm, useForm } from '../../components/useForm';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import { CANCEL_LEADS, centsToText, DEFAULT_CANCEL_LEAD } from '../../domain/finance';
import { newId } from '../../domain/id';
import type { Cycle, Subscription, SubscriptionInput } from '../../domain/types';

const CYCLES: { value: Cycle; label: string }[] = [
  { value: 'monthly', label: 'Mensal' },
  { value: 'yearly', label: 'Anual' },
];

export default function SubscriptionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useStore();
  if (status !== 'ready') return <Screen>{null}</Screen>;
  return <SubscriptionEntry key={id} routeId={id} />;
}

function SubscriptionEntry({ routeId }: { routeId: string }) {
  const { subscriptions } = useStore();
  const isNew = routeId === 'new';
  const [id] = useState(() => (isNew ? newId() : routeId));
  const [subscription] = useState(() => subscriptions.find((item) => item.id === routeId));
  if (!isNew && !subscription) {
    return (
      <Screen>
        <EmptyState title="Assinatura não encontrada" hint="Ela pode ter sido excluída." />
        <Button title="Voltar" onPress={closeForm} />
      </Screen>
    );
  }
  return <SubscriptionForm id={id} subscription={subscription} />;
}

function SubscriptionForm({ id, subscription }: { id: string; subscription?: Subscription }) {
  const { saveSubscription, deleteSubscription, permission } = useStore();
  const { input, errors, setErrors, failure, busy, change, run } = useForm<SubscriptionInput>(() => ({
    title: subscription?.title ?? '',
    amountText: subscription ? centsToText(subscription.cents) : '',
    cycle: subscription?.cycle ?? 'monthly',
    startText: formatDateBR(subscription?.start ?? todayISO()),
    canceledText: subscription?.canceledAt ? formatDateBR(subscription.canceledAt) : '',
    cancelByText: subscription?.cancelBy ? formatDateBR(subscription.cancelBy) : '',
    cancelLead: subscription?.cancelLead ?? DEFAULT_CANCEL_LEAD,
  }));

  const save = () =>
    run(async () => {
      const result = await saveSubscription(id, input);
      if (!result.ok) setErrors(result.errors);
      return result.ok;
    });

  const remove = () =>
    run(async () => {
      if (!(await confirm('Excluir assinatura', 'Ela sai também do histórico.'))) return false;
      await deleteSubscription(id);
      return true;
    });

  const date = (label: string, key: 'startText' | 'cancelByText' | 'canceledText') => (
    <TextField
      label={label}
      value={input[key]}
      onChangeText={(text) => change({ [key]: text } as Partial<SubscriptionInput>)}
      error={errors[key]}
      placeholder="DD/MM/AAAA"
      keyboardType="numbers-and-punctuation"
      maxLength={10}
    />
  );

  return (
    <Screen>
      <View style={styles.form}>
        <TextField
          label="Nome"
          value={input.title}
          onChangeText={(title) => change({ title })}
          error={errors.title}
          autoFocus={!subscription}
        />
        <TextField
          label="Valor (R$)"
          value={input.amountText}
          onChangeText={(amountText) => change({ amountText })}
          error={errors.amountText}
          placeholder="0,00"
          keyboardType="decimal-pad"
        />
        <View style={styles.chips}>
          {CYCLES.map(({ value, label }) => (
            <Chip key={value} label={label} selected={input.cycle === value} onPress={() => change({ cycle: value })} />
          ))}
        </View>
        {date('Início', 'startText')}
        {date('Cancelar até (opcional)', 'cancelByText')}
        {input.cancelByText ? (
          <>
            <Text style={styles.label}>Avisar antes</Text>
            <View style={styles.chips}>
              {CANCEL_LEADS.map((days) => (
                <Chip
                  key={days}
                  label={days === 1 ? '1 dia' : `${days} dias`}
                  selected={input.cancelLead === days}
                  onPress={() => change({ cancelLead: days })}
                />
              ))}
            </View>
            {permission === 'denied' ? (
              <Text accessibilityRole="alert" style={styles.error}>
                Notificações bloqueadas: não poderei avisar.
              </Text>
            ) : null}
          </>
        ) : null}
        {subscription ? date('Cancelada em (opcional)', 'canceledText') : null}
        {failure ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {failure}
          </Text>
        ) : null}
        <Button title="Salvar" onPress={save} disabled={busy} />
        {subscription ? (
          <Button title="Excluir assinatura" variant="danger" onPress={remove} disabled={busy} />
        ) : null}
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
