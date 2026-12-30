import { useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { House, Images, ListChecks, Plus, Wallet, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CreateSheet } from './CreateSheet';
import { PressableScale } from './motion';
import { colors, space } from './theme';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  memories: Images,
  tasks: ListChecks,
  finance: Wallet,
};

// Fica no fluxo normal (não absoluta): parece flutuante sem cobrir conteúdo.
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const [keyboard, setKeyboard] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboard) return null;

  function open(href: '/task/new' | '/memory/new' | '/purchase/new' | '/subscription/new') {
    setCreating(false);
    router.push(href);
  }

  const tabs = state.routes.map((route, index) => {
    const focused = state.index === index;
    const label = descriptors[route.key].options.title ?? route.name;
    const color = focused ? colors.primary : colors.muted;
    const Icon = ICONS[route.name];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        aria-selected={focused}
        style={styles.tab}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}>
        <Icon color={color} size={22} strokeWidth={1.75} />
        <Text numberOfLines={1} style={[styles.label, { color }]}>
          {label}
        </Text>
      </Pressable>
    );
  });

  tabs.splice(
    2,
    0,
    <PressableScale
      key="create"
      accessibilityRole="button"
      accessibilityLabel="Criar"
      onPress={() => setCreating(true)}
      style={styles.create}>
      <Plus color={colors.onPrimary} size={28} strokeWidth={2} />
    </PressableScale>,
  );

  return (
    <View style={[styles.wrap, { paddingBottom: space(1) + insets.bottom }]}>
      <View style={styles.bar}>{tabs}</View>
      <CreateSheet
        visible={creating}
        onClose={() => setCreating(false)}
        onTask={() => open('/task/new')}
        onMemory={() => open('/memory/new')}
        onPurchase={() => open('/purchase/new')}
        onSubscription={() => open('/subscription/new')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg, paddingHorizontal: space(2), paddingTop: space(1) },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 608,
    alignSelf: 'center',
    padding: space(1),
    borderRadius: 999,
    backgroundColor: colors.surfaceRaised,
  },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600' },
  create: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
});
