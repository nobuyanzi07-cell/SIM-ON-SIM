import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Screen } from '@/components/ui.tsx';
import { money, richList } from '@/engine/selectors.ts';
import { canMeet } from '@/engine/society.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, font, space, type } from '@/theme/index.ts';

export default function RichListScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  const list = richList(life);
  return (
    <Screen back title="Rich list" subtitle={canMeet(life) ? 'They will take your call.' : 'Be worth $1M, reach 25 fame, or win office, and they will take your call.'}>
      <Card style={{ paddingVertical: 4 }}>
        {list.map((r, i) => {
          const t = life.world.tycoons.find((x) => x.id === r.id);
          const company = life.world.companies.find((c) => c.ownerId === r.id);
          return (
            <Pressable key={r.id} disabled={r.you} accessibilityRole="button" accessibilityLabel={`${i + 1}, ${r.name}, ${money(r.worth)}`} onPress={() => router.push({ pathname: '/tycoon/[id]', params: { id: r.id } })} style={[styles.row, i < list.length - 1 && styles.line]}>
              <Text style={[styles.rank, i === 0 && { color: color.action }]}>{r.you && i === list.length - 1 ? '–' : i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[type.item, r.you && { color: color.action }]}>{r.you ? `${r.name} (you)` : r.name}</Text>
                <Text style={type.small}>{r.you ? (i === list.length - 1 ? 'Not on the list yet' : 'On the list') : `${company?.name ?? 'Private money'}${t?.met ? `, closeness ${t.closeness}` : ''}`}</Text>
              </View>
              <Text style={type.item}>{money(r.worth)}</Text>
            </Pressable>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64, paddingVertical: space.s },
  line: { borderBottomWidth: 1, borderBottomColor: color.line },
  rank: { width: 26, fontFamily: font.display, fontSize: 20, color: color.inkSoft, fontVariant: ['tabular-nums'] },
});
