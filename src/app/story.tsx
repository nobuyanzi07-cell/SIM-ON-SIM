import { Redirect } from 'expo-router';
import { Feed } from '@/components/Feed.tsx';
import { Screen } from '@/components/ui.tsx';
import { fullName } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';

export default function StoryScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  return (
    <Screen back title="The whole story" subtitle={fullName(life)}>
      <Feed events={life.events} />
    </Screen>
  );
}
