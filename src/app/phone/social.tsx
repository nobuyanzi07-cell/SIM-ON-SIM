import { Redirect } from 'expo-router';
import { Text } from 'react-native';
import { Feed } from '@/components/Feed.tsx';
import { Stat, Stats } from '@/components/forms.tsx';
import { Button, Card, Meter, Screen, Section } from '@/components/ui.tsx';
import { followers, formatCount, money, netWorth, yearlyBudget } from '@/engine/selectors.ts';
import { POSTS, post } from '@/engine/society.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

export default function SocialScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return <Redirect href="/new-life" />;
  if (life.age < 13) return <Screen back title="Social"><Card><Text style={type.body}>Accounts open at 13.</Text></Card></Screen>;
  const famous = life.events.filter((e) => e.kind === 'fame');
  const sponsors = yearlyBudget(life).sponsors;
  return (
    <Screen back title="Social" subtitle={`@${life.character.firstName.toLowerCase().replace(/[^a-z]/g, '')}${life.character.lastName.toLowerCase().replace(/[^a-z]/g, '')}`}>
      <Card style={{ gap: space.l }}>
        <Stats>
          <Stat label="Followers" value={formatCount(followers(life))} />
          <Stat label="Sponsorships" value={sponsors ? `${money(sponsors)} a year` : life.office ? 'Not in office' : 'From 40 fame'} />
        </Stats>
        <Meter label="Fame" value={life.fame} tint={color.action} />
      </Card>
      <Section title="Post something">
        <Card style={{ gap: space.s }}>
          {POSTS.map((p) => {
            const done = life.usedThisYear.includes(`post:${p.id}`);
            const poor = netWorth(life) < p.minWorth || (p.id === 'give' && life.money < 50_000);
            return <Button key={p.id} label={done ? `${p.label} (done this year)` : p.label} tone="plain" disabled={!life.alive || done || poor} onPress={() => act((s) => post(s, p.id))} />;
          })}
          <Text style={type.small}>Showing off and giving money away open up as you get richer. Strong opinions can go wrong.</Text>
        </Card>
      </Section>
      {famous.length > 0 && <Section title="People are talking"><Feed events={famous} years={5} /></Section>}
    </Screen>
  );
}
