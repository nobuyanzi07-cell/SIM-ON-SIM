import { Redirect } from 'expo-router';
import { Text } from 'react-native';
import { Button, Card, Screen } from '@/components/ui.tsx';
import { datingProfiles, like } from '@/engine/family.ts';
import { partnerOf } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

export default function DatingScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return <Redirect href="/new-life" />;
  const partner = partnerOf(life);
  const tried = life.usedThisYear.includes('meet:partner');
  const note = life.age < 18 ? 'This app is for adults. It opens at 18.' : partner ? `You are with ${partner.name}. The app has closed your account.` : tried ? 'You have had your chance this year. New people appear after your birthday.' : null;
  return (
    <Screen back title="Dating" subtitle={note ? undefined : 'You can like one person a year.'}>
      {note ? <Card><Text style={type.body}>{note}</Text></Card> : datingProfiles(life).map((p, i) => (
        <Card key={p.name} style={{ gap: space.s }}>
          <Text style={type.heading}>{p.name.split(' ')[0]}, {p.age}</Text>
          <Text style={type.small}>{p.job[0]!.toUpperCase() + p.job.slice(1)}</Text>
          <Text style={type.body}>{p.line}</Text>
          <Button label={`Like, ${Math.round(p.chance * 100)}% chance`} accessibilityLabel={`Like ${p.name}`} disabled={!life.alive} onPress={() => act((s) => like(s, i))} />
        </Card>
      ))}
    </Screen>
  );
}
