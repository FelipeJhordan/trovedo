import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const useNativeDriver = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// null enquanto o sistema não respondeu
function useReduceMotion() {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => active && setReduce(value))
      .catch(() => active && setReduce(true));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}

/** Pressable que encolhe de leve ao toque. */
export function PressableScale({ style, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);

  function press(down: boolean) {
    setPressed(down);
    if (reduce !== false) return;
    Animated.spring(scale, { toValue: down ? 0.96 : 1, speed: 40, bounciness: 6, useNativeDriver }).start();
  }

  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => press(true)}
      onPressOut={() => press(false)}
      style={[style, pressed && { opacity: 0.8 }, { transform: [{ scale }] }]}
    />
  );
}

/** Entrada com esmaecimento e leve subida; `order` escalona os itens. */
export function Appear({ order = 0, distance = 16, children }: { order?: number; distance?: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduce === null) return;
    if (reduce) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, { toValue: 1, duration: 260, delay: order * 60, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [reduce, order, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={{ opacity: progress, transform: [{ translateY }] }}>{children}</Animated.View>;
}
