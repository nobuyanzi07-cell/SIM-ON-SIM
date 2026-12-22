import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eventById } from '@/engine/content/events.ts';
import { resolveChoice } from '@/engine/engine.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, radius, space, type } from '@/theme/index.ts';
import { Button } from './ui.tsx';

/** Opens by itself whenever the current life is waiting on a decision. */
export function DecisionSheet() {
  const pending = useGame((g) => g.life?.pendingEventId ?? null);
  const age = useGame((g) => g.life?.age ?? 0);
  const act = useGame((g) => g.act);
  const insets = useSafeAreaInsets();
  if (!pending) return null;
  const event = eventById(pending);
  return (
    <Modal transparent visible animationType="slide" onRequestClose={() => undefined}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.xl }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={type.small}>Age {age}</Text>
            <Text accessibilityRole="header" style={type.title}>{event.title}</Text>
            <Text style={type.body}>{event.text}</Text>
            <View style={styles.choices}>
              {event.choices?.map((choice, index) => (
                <Button key={choice.label} label={choice.label} tone="plain" onPress={() => act((s) => resolveChoice(s, index))} />
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#171D3A99', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '85%', backgroundColor: color.card, borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l },
  content: { padding: space.xl, gap: space.s },
  choices: { gap: space.m, marginTop: space.l },
});
