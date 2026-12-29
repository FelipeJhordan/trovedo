import { useNavigation } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStore } from '../data/store';
import { colors, space } from './theme';

type Props = { title?: string; scroll?: boolean; footer?: ReactNode; children?: ReactNode };

export function Screen({ title, scroll = true, footer, children }: Props) {
  const { status, errorMessage } = useStore();
  // Abas não têm header (precisam do topo); telas da Stack têm header e precisam da base.
  const inTabs = useNavigation().getState()?.type === 'tab';
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [offset, setOffset] = useState(0);

  let body = children;
  if (status === 'loading') {
    body = <ActivityIndicator accessibilityLabel="Carregando" color={colors.primary} size="large" />;
  } else if (status === 'error') {
    body = (
      <Text accessibilityRole="alert" style={styles.error}>
        {errorMessage ?? 'Não foi possível carregar os dados.'}
      </Text>
    );
  }

  return (
    <SafeAreaView edges={inTabs ? ['top', 'left', 'right'] : ['left', 'right', 'bottom']} style={styles.root}>
      {/* A posição na janela compensa o header no cálculo do teclado. */}
      <View ref={ref} style={styles.fill} onLayout={() => ref.current?.measureInWindow((_x, y) => setOffset(y))}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
          keyboardVerticalOffset={offset}
          style={styles.fill}>
          {scroll ? (
            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled">
              {title ? <Title text={title} /> : null}
              {body}
            </ScrollView>
          ) : (
            <View style={[styles.fill, styles.content]}>
              {title ? <Title text={title} /> : null}
              {body}
            </View>
          )}
          {footer && status === 'ready' ? <View style={styles.footer}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

function Title({ text }: { text: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  content: { padding: space(2), gap: space(1.5), width: '100%', maxWidth: 640, alignSelf: 'center' },
  footer: { padding: space(2), gap: space(1), width: '100%', maxWidth: 640, alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  error: { color: colors.danger, fontSize: 16 },
});
