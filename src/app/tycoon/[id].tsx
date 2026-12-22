import { Redirect, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Stat, Stats } from '@/components/forms.tsx';
import { Button, Card, LinkRow, Meter, Screen, Section } from '@/components/ui.tsx';
import { TOPICS } from '@/engine/content/world.ts';
import { money, tycoonWorth } from '@/engine/selectors.ts';
import { canMeet, meetTycoon, pitchTycoon, talkToTycoon } from '@/engine/society.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, statColor, type } from '@/theme/index.ts';

export default function TycoonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const t = life?.world.tycoons.find((x) => x.id === id);
  if (!life || !t) return <Redirect href="/rich" />;
  const company = life.world.companies.find((c) => c.ownerId === t.id);
  const talked = life.usedThisYear.includes(`tycoon:${t.id}`);
  const pitched = life.usedThisYear.includes(`pitch:${t.id}`);
  const startups = life.ventures.filter((v) => !v.ticker && v.ownership >= 0.4);
  return (
    <Screen back title={t.name} subtitle={t.bio}>
      <Card style={{ gap: space.l }}>
        <Stats><Stat label="Worth" value={money(tycoonWorth(life, t))} /></Stats>
        {t.met ? <Meter label="Closeness" value={t.closeness} tint={statColor.health} /> : null}
        {!t.met && (
          <>
            <Text style={type.body}>{canMeet(life) ? 'A mutual friend can seat you together.' : 'Their office will not reply until you are worth $1M, reach 25 fame, or win office.'}</Text>
            <Button label="Arrange a dinner" disabled={!life.alive || life.age < 18 || !canMeet(life)} onPress={() => act((s) => meetTycoon(s, t.id))} />
          </>
        )}
      </Card>
      {t.met && (
        <Section title="Talk">
          <Card style={{ gap: space.s }}>
            <Text style={type.body}>{talked ? 'You have caught up this year.' : 'Everyone on this list has one subject they love. Find it.'}</Text>
            {TOPICS.map((x) => <Button key={x.id} label={x.label} tone="plain" disabled={!life.alive || talked} onPress={() => act((s) => talkToTycoon(s, t.id, x.id))} />)}
          </Card>
        </Section>
      )}
      {t.met && startups.length > 0 && (
        <Section title="Ask for investment">
          <Card style={{ gap: space.s }}>
            <Text style={type.body}>{pitched ? 'You have pitched to them this year.' : 'They would take 15% of the company.'}</Text>
            {startups.map((v) => <Button key={v.id} label={`Pitch ${v.name}`} tone="plain" disabled={!life.alive || pitched} onPress={() => act((s) => pitchTycoon(s, t.id, v.id))} />)}
          </Card>
        </Section>
      )}
      {company && (
        <Section title="Their company">
          <Card style={{ paddingVertical: 4 }}>
            <LinkRow last icon="business" title={company.name} detail={`Worth ${money(company.price * 1_000_000)}. Buy shares, or all of it.`} href={{ pathname: '/company/[id]', params: { id: company.id } }} />
          </Card>
        </Section>
      )}
    </Screen>
  );
}
