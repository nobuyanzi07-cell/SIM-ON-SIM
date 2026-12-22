import { Redirect } from 'expo-router';
import { Text } from 'react-native';
import { Card, LinkRow, Screen } from '@/components/ui.tsx';
import { country } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

export default function NewsScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  return (
    <Screen back title="News" subtitle={country(life)}>
      <Card style={{ gap: space.l }}>
        {life.world.news.length === 0 && <Text style={type.body}>A quiet year so far.</Text>}
        {life.world.news.map((n, i) => <Text key={i} style={i === 0 ? type.heading : type.body}>{n}</Text>)}
      </Card>
      <Card style={{ paddingVertical: 4 }}><LinkRow last icon="flag" title="Politics" detail="See the economy, or run for office" href="/politics" /></Card>
    </Screen>
  );
}
