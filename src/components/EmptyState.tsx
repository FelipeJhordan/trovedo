import { StyleSheet, Text, View } from 'react-native';

import { colors, space } from './theme';

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: space(4), paddingHorizontal: space(2), gap: space(1) },
  title: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  hint: { color: colors.muted, fontSize: 15, textAlign: 'center' },
});
