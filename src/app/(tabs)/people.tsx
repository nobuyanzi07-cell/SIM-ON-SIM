import { Text, View } from 'react-native';
import { Button, Card, Meter, Row, Screen, Section } from '@/components/ui.tsx';
import { meetSomeone, spendTime } from '@/engine/engine.ts';
import type { Relation } from '@/engine/types.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, statColor, type } from '@/theme/index.ts';

const LABEL: Record<Relation, string> = { mother: 'Mother', father: 'Father', sibling: 'Sibling', friend: 'Friend', partner: 'Partner' };

export default function PeopleScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return null;
  const living = life.people.filter((p) => p.alive);
  const gone = life.people.filter((p) => !p.alive);
  const hasPartner = living.some((p) => p.relation === 'partner');

  return (
    <Screen title="People" subtitle="Closeness fades when you do not make time.">
      {living.length > 0 ? (
        <View style={{ gap: space.m }}>
          {living.map((p) => {
            const done = life.usedThisYear.includes(`time:${p.id}`);
            return (
              <Card key={p.id} style={{ gap: space.m }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                  <View style={{ flex: 1 }}>
                    <Text style={type.item}>{p.name}</Text>
                    <Text style={type.small}>{LABEL[p.relation]}, {p.age}</Text>
                  </View>
                  <Button label={done ? 'Done this year' : 'Spend time'} tone="plain" accessibilityLabel={`Spend time with ${p.name}`} disabled={done || !life.alive || life.age < 3} onPress={() => act((s) => spendTime(s, p.id))} />
                </View>
                <Meter label="Closeness" value={p.closeness} tint={statColor.health} />
              </Card>
            );
          })}
        </View>
      ) : (
        <Card><Text style={type.body}>There is nobody in your life right now. Meet someone below.</Text></Card>
      )}

      <Section title="Meet someone">
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="happy" title="Make a friend" detail={life.age < 5 ? 'Opens at age 5' : 'Once a year'}>
            <Button label="Go" accessibilityLabel="Make a friend" disabled={!life.alive || life.age < 5 || life.usedThisYear.includes('meet:friend')} onPress={() => act((s) => meetSomeone(s, 'friend'))} />
          </Row>
          <Row last icon="heart" title="Look for a partner" detail={hasPartner ? 'You have a partner' : life.age < 18 ? 'Opens at age 18' : 'Once a year'}>
            <Button label="Go" accessibilityLabel="Look for a partner" disabled={!life.alive || life.age < 18 || hasPartner || life.usedThisYear.includes('meet:partner')} onPress={() => act((s) => meetSomeone(s, 'partner'))} />
          </Row>
        </Card>
      </Section>

      {gone.length > 0 && (
        <Section title="Remembered">
          <Card style={{ gap: space.s }}>
            {gone.map((p) => <Text key={p.id} style={type.body}>{p.name}, {LABEL[p.relation].toLowerCase()}, lived to {p.age}</Text>)}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
