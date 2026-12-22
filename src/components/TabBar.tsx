import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ageUp } from '@/engine/engine.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, font } from '@/theme/index.ts';
import type { IconName } from './ui.tsx';

const TABS: Record<string, { label: string; icon: IconName; active: IconName }> = {
  index: { label: 'Life', icon: 'sunny-outline', active: 'sunny' },
  career: { label: 'Career', icon: 'briefcase-outline', active: 'briefcase' },
  people: { label: 'People', icon: 'people-outline', active: 'people' },
  activities: { label: 'Activities', icon: 'walk-outline', active: 'walk' },
};

/** Four tabs around the age-up button, so a year can be passed from any of them. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const alive = useGame((g) => g.life?.alive ?? false);
  const act = useGame((g) => g.act);

  const onAge = () => {
    if (!alive) {
      router.push('/new-life');
      return;
    }
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    act(ageUp, { quiet: true });
    const home = state.routes.find((route) => route.name === 'index');
    if (home) navigateToTab(home.key);
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = state.index === index;
        return (
          <Fragment key={route.key}>
            {index === 2 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={alive ? 'Age up one year' : 'Start a new life'}
                onPress={onAge}
                style={({ pressed }) => [styles.age, pressed && { transform: [{ scale: 0.94 }] }]}
              >
                <Ionicons name={alive ? 'add' : 'refresh'} size={28} color={color.white} />
                <Text style={styles.ageText}>{alive ? 'Age' : 'New life'}</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.tab}
            >
              <Ionicons name={focused ? tab.active : tab.icon} size={23} color={focused ? color.action : color.inkSoft} />
              <Text style={[styles.label, focused && { color: color.action }]}>{tab.label}</Text>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', backgroundColor: color.card, paddingTop: 8, paddingHorizontal: 4 },
  tab: { flex: 1, maxWidth: 110, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: font.bodyBold, fontSize: 12, color: color.inkSoft },
  age: { width: 74, height: 74, borderRadius: 37, marginTop: -30, marginHorizontal: 4, backgroundColor: color.action, borderWidth: 5, borderColor: color.card, alignItems: 'center', justifyContent: 'center' },
  ageText: { fontFamily: font.bodyBold, fontSize: 12, lineHeight: 14, marginTop: -3, color: color.white },
});
