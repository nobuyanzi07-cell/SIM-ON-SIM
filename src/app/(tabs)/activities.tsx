import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, EffectLine, IconBadge, Screen } from '@/components/ui.tsx';
import { ACTIVITIES } from '@/engine/content/activities.ts';
import { doActivity } from '@/engine/engine.ts';
import { formatMoney } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

export default function ActivitiesScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return null;
  return (
    <Screen title="Activities" subtitle="Each one can be done once a year.">
      <Card style={{ paddingVertical: 4 }}>
        {ACTIVITIES.map((a, i) => {
          const locked = life.age < a.minAge;
          const done = life.usedThisYear.includes(`activity:${a.id}`);
          const poor = life.money < a.cost;
          return (
            <View key={a.id} style={[styles.row, i < ACTIVITIES.length - 1 && styles.line]}>
              <IconBadge name={a.icon} />
              <View style={{ flex: 1 }}>
                <Text style={type.item}>{a.name}</Text>
                <Text style={type.small}>{locked ? `Opens at age ${a.minAge}` : `${a.note}${a.cost ? `, ${formatMoney(a.cost)}` : ''}`}</Text>
                {!locked && <EffectLine effects={a.effects} />}
              </View>
              {!locked && <Button label={done ? 'Done' : 'Do it'} accessibilityLabel={`${a.name}: ${done ? 'done this year' : 'do it'}`} disabled={done || poor || !life.alive} onPress={() => act((s) => doActivity(s, a.id))} />}
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.m },
  line: { borderBottomWidth: 1, borderBottomColor: color.line },
});
