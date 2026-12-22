import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { DecisionSheet } from '@/components/DecisionSheet.tsx';
import { TabBar } from '@/components/TabBar.tsx';
import { useGame } from '@/store/gameStore.ts';

export default function TabsLayout() {
  const hasLife = useGame((g) => g.life !== null);
  if (!hasLife) return <Redirect href="/new-life" />;
  return (
    <>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
        <Tabs.Screen name="index" options={{ title: 'Life' }} />
        <Tabs.Screen name="career" options={{ title: 'Career' }} />
        <Tabs.Screen name="people" options={{ title: 'People' }} />
        <Tabs.Screen name="activities" options={{ title: 'Activities' }} />
      </Tabs>
      <DecisionSheet />
    </>
  );
}
