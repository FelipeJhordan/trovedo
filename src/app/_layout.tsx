import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, space } from '../components/theme';
import { StoreProvider } from '../data/store';

function CloseButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Fechar"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={styles.close}>
      <Text style={styles.closeLabel}>Fechar</Text>
    </Pressable>
  );
}

const modal = { presentation: 'modal', headerRight: () => <CloseButton /> } as const;

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.bg },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="memory/[id]" options={{ ...modal, title: 'Lembrança' }} />
          <Stack.Screen name="task/[id]" options={{ ...modal, title: 'Tarefa' }} />
          <Stack.Screen name="purchase/[id]" options={{ ...modal, title: 'Compra' }} />
          <Stack.Screen name="subscription/[id]" options={{ ...modal, title: 'Assinatura' }} />
          <Stack.Screen name="settings" options={{ title: 'Ajustes' }} />
        </Stack>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  close: { minWidth: 44, minHeight: 44, paddingHorizontal: space(1), alignItems: 'center', justifyContent: 'center' },
  closeLabel: { color: colors.primary, fontSize: 16, fontWeight: '600' },
});
