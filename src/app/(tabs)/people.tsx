import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, LinkRow, Meter, Row, Screen, Section } from '@/components/ui.tsx';
import { makeFriend, spendTime } from '@/engine/engine.ts';
import { WEDDINGS, childBlock, haveChild, marry, separate } from '@/engine/family.ts';
import { money, partnerOf, relationLabel } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, statColor, type } from '@/theme/index.ts';

export default function PeopleScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [ending, setEnding] = useState(false);
  if (!life) return null;
  const living = life.people.filter((p) => p.alive);
  const gone = life.people.filter((p) => !p.alive);
  const partner = partnerOf(life);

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
                    <Text style={type.small}>{relationLabel(p)}, {p.age}</Text>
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

      {partner && (
        <Section title={`You and ${partner.name.split(' ')[0]}`}>
          <Card style={{ gap: space.m }}>
            {!partner.married && WEDDINGS.map((w) => (
              <Button key={w.id} label={`Propose: ${w.label.toLowerCase()}, ${money(w.cost)}`} tone="plain" disabled={!life.alive || life.money < w.cost || life.usedThisYear.includes('propose')} onPress={() => act((s) => marry(s, w.id))} />
            ))}
            {!partner.married && <Text style={type.small}>The closer you are, the likelier the yes.</Text>}
            {ending ? (
              <>
                <Text style={type.body}>{partner.married ? 'A divorce costs 35% of your cash. Go ahead?' : 'End it with them?'}</Text>
                <Button label={partner.married ? 'Divorce' : 'Break up'} tone="danger" onPress={() => { setEnding(false); act(separate); }} />
                <Button label="Stay together" tone="plain" onPress={() => setEnding(false)} />
              </>
            ) : (
              <Button label={partner.married ? 'Divorce' : 'Break up'} tone="danger" disabled={!life.alive} onPress={() => setEnding(true)} />
            )}
          </Card>
        </Section>
      )}

      <Section title="Grow your circle">
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="happy" title="Make a friend" detail={life.age < 5 ? 'Opens at age 5' : 'Once a year'}>
            <Button label="Go" accessibilityLabel="Make a friend" disabled={!life.alive || life.age < 5 || life.usedThisYear.includes('meet:friend')} onPress={() => act(makeFriend)} />
          </Row>
          {!partner && <LinkRow icon="heart" title="Find a partner" detail={life.age < 18 ? 'Opens at age 18' : 'On your phone'} href="/phone/dating" />}
          <Row icon="body" title="Have a baby" detail={childBlock(life, false) ?? 'Try once a year'}>
            {!childBlock(life, false) && <Button label="Try" accessibilityLabel="Try for a baby" disabled={!life.alive || life.usedThisYear.includes('child')} onPress={() => act((s) => haveChild(s, false))} />}
          </Row>
          <Row last icon="home" title="Adopt a child" detail={childBlock(life, true) ?? `${money(8000)} in fees`}>
            {!childBlock(life, true) && <Button label="Adopt" disabled={!life.alive || life.usedThisYear.includes('child')} onPress={() => act((s) => haveChild(s, true))} />}
          </Row>
        </Card>
      </Section>

      {gone.length > 0 && (
        <Section title="Remembered">
          <Card style={{ gap: space.s }}>
            {gone.map((p) => <Text key={p.id} style={type.body}>{p.name}, {relationLabel(p).toLowerCase()}, lived to {p.age}</Text>)}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
