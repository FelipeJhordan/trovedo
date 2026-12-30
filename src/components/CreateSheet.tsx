import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { Appear } from './motion';
import { cardRadius, colors, space } from './theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  onTask: () => void;
  onMemory: () => void;
  onPurchase: () => void;
  onSubscription: () => void;
};

export function CreateSheet({ visible, onClose, onTask, onMemory, onPurchase, onSubscription }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Cancelar criação" style={styles.backdrop} onPress={onClose} />
      <Appear distance={200}>
        <View style={[styles.sheet, { paddingBottom: space(2) + insets.bottom }]}>
          <Button title="Nova tarefa" onPress={onTask} />
          <Button title="Nova lembrança" onPress={onMemory} />
          <Button title="Nova compra" onPress={onPurchase} />
          <Button title="Nova assinatura" onPress={onSubscription} />
          <Button title="Cancelar" variant="secondary" onPress={onClose} />
        </View>
      </Appear>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    padding: space(2),
    gap: space(1),
    backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: cardRadius,
    borderTopRightRadius: cardRadius,
  },
});
