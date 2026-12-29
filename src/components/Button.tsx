import { StyleSheet, Text } from 'react-native';

import { PressableScale } from './motion';
import { colors, radius, space } from './theme';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  /** ocupa a altura toda da célula da grade */
  fill?: boolean;
};

export function Button({ title, onPress, variant = 'primary', disabled = false, fill = false }: Props) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles[variant], disabled && styles.disabled, fill && styles.fill]}>
      <Text style={[styles.label, variant === 'secondary' && styles.secondaryLabel]}>{title}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    borderWidth: 1,
  },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  secondary: { backgroundColor: colors.surface, borderColor: colors.border },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  fill: { flexGrow: 1 },
  disabled: { opacity: 0.45 },
  label: { color: colors.onPrimary, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  secondaryLabel: { color: colors.text },
});
