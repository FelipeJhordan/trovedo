import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from './theme';

export function Grid({ columns = 2, children }: { columns?: number; children?: ReactNode }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));

  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {/* Células vazias completam a última linha para manter a largura. */}
          {Array.from({ length: columns }, (_, c) => (
            <View key={c} style={styles.cell}>
              {row[c]}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: space(1.5) },
  row: { flexDirection: 'row', gap: space(1.5) },
  cell: { flex: 1, minWidth: 0 },
});
