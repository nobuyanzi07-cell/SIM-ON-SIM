import { StyleSheet, Text, View } from 'react-native';
import type { LifeEvent } from '@/engine/types.ts';
import { color, font, space, type } from '@/theme/index.ts';
import { Card, EffectLine } from './ui.tsx';

/** Life events grouped by age, newest year first. */
export function Feed({ events, years }: { events: LifeEvent[]; years?: number }) {
  const groups = new Map<number, LifeEvent[]>();
  for (const event of [...events].reverse()) groups.set(event.age, [...(groups.get(event.age) ?? []), event]);
  return (
    <Card style={styles.card}>
      {[...groups.entries()].slice(0, years).map(([age, items], index) => (
        <View key={age} style={[styles.year, index > 0 && styles.line]}>
          <Text style={styles.age} accessibilityLabel={`Age ${age}`}>{age}</Text>
          <View style={styles.items}>
            {items.map((event) => (
              <View key={event.seq} style={styles.item}>
                <Text style={[type.body, event.kind === 'milestone' && styles.milestone]}>{event.text}</Text>
                {event.effects ? <EffectLine effects={event.effects} /> : null}
              </View>
            ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: space.xs },
  year: { flexDirection: 'row', gap: space.m, paddingVertical: space.l },
  line: { borderTopWidth: 1, borderTopColor: color.line },
  age: { width: 34, fontFamily: font.displaySemi, fontSize: 18, lineHeight: 22, color: color.action, fontVariant: ['tabular-nums'] },
  items: { flex: 1, gap: space.m },
  item: { gap: 2 },
  milestone: { fontFamily: font.bodyBold },
});
