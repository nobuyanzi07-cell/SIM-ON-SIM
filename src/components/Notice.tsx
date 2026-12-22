import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '@/store/gameStore.ts';
import { color, font, radius, space } from '@/theme/index.ts';

export function Notice() {
  const notice = useGame((g) => g.notice);
  const dismiss = useGame((g) => g.dismissNotice);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, 3500);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);
  if (!notice) return null;
  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      onPress={dismiss}
      style={[styles.notice, { top: insets.top + space.s, backgroundColor: notice.tone === 'bad' ? color.bad : color.ink }]}
    >
      <Text style={styles.text}>{notice.text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  notice: { position: 'absolute', left: 76, right: space.l, maxWidth: 480, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m },
  text: { fontFamily: font.bodyBold, fontSize: 15, lineHeight: 21, color: color.white },
});
