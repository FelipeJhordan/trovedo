import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { confirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { colors, space } from '../../components/theme';
import { TextField } from '../../components/TextField';
import { closeForm, useForm } from '../../components/useForm';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import { centsToText } from '../../domain/finance';
import { newId } from '../../domain/id';
import type { Purchase, PurchaseInput } from '../../domain/types';

export default function PurchaseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useStore();
  if (status !== 'ready') return <Screen>{null}</Screen>;
  return <PurchaseEntry key={id} routeId={id} />;
}

function PurchaseEntry({ routeId }: { routeId: string }) {
  const { purchases } = useStore();
  const isNew = routeId === 'new';
  const [id] = useState(() => (isNew ? newId() : routeId));
  const [purchase] = useState(() => purchases.find((item) => item.id === routeId));
  if (!isNew && !purchase) {
    return (
      <Screen>
        <EmptyState title="Compra não encontrada" hint="Ela pode ter sido excluída." />
        <Button title="Voltar" onPress={closeForm} />
      </Screen>
    );
  }
  return <PurchaseForm id={id} purchase={purchase} />;
}

function PurchaseForm({ id, purchase }: { id: string; purchase?: Purchase }) {
  const { savePurchase, deletePurchase } = useStore();
  const { input, errors, setErrors, failure, busy, change, run } = useForm<PurchaseInput>(() => ({
    title: purchase?.title ?? '',
    amountText: purchase ? centsToText(purchase.cents) : '',
    dateText: formatDateBR(purchase?.date ?? todayISO()),
  }));

  const save = () =>
    run(async () => {
      const result = await savePurchase(id, input);
      if (!result.ok) setErrors(result.errors);
      return result.ok;
    });

  const remove = () =>
    run(async () => {
      if (!(await confirm('Excluir compra', 'Essa ação não pode ser desfeita.'))) return false;
      await deletePurchase(id);
      return true;
    });

  return (
    <Screen>
      <View style={styles.form}>
        <TextField
          label="Descrição"
          value={input.title}
          onChangeText={(title) => change({ title })}
          error={errors.title}
          autoFocus={!purchase}
        />
        <TextField
          label="Valor (R$)"
          value={input.amountText}
          onChangeText={(amountText) => change({ amountText })}
          error={errors.amountText}
          placeholder="0,00"
          keyboardType="decimal-pad"
        />
        <TextField
          label="Data"
          value={input.dateText}
          onChangeText={(dateText) => change({ dateText })}
          error={errors.dateText}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        {failure ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {failure}
          </Text>
        ) : null}
        <Button title="Salvar" onPress={save} disabled={busy} />
        {purchase ? <Button title="Excluir compra" variant="danger" onPress={remove} disabled={busy} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: space(2) },
  error: { color: colors.danger },
});
