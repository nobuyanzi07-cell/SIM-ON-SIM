import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@/components/ui.tsx';
import { messages } from '@/engine/family.ts';
import { followers, formatCount, money } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, font, space } from '@/theme/index.ts';
import { skyFor } from '@/theme/sky.ts';

const APPS: { name: string; icon: IconName; tint: string; href: Href }[] = [
  { name: 'Messages', icon: 'chatbubble', tint: '#177A56', href: '/phone/messages' },
  { name: 'Social', icon: 'camera', tint: '#D8415B', href: '/phone/social' },
  { name: 'Dating', icon: 'heart', tint: '#B3263A', href: '/phone/dating' },
  { name: 'Bank', icon: 'wallet', tint: '#171D3A', href: '/phone/bank' },
  { name: 'Stocks', icon: 'trending-up', tint: '#0F6E7C', href: '/market' },
  { name: 'News', icon: 'newspaper', tint: '#56607F', href: '/phone/news' },
  { name: 'Jobs', icon: 'briefcase', tint: '#2F63D9', href: '/career' },
  { name: 'Homes', icon: 'home', tint: '#A65E00', href: '/owned/property' },
  { name: 'Showroom', icon: 'car-sport', tint: '#8A4BC9', href: '/owned/vehicle' },
  { name: 'Company', icon: 'storefront', tint: '#D9481C', href: '/business' },
  { name: 'Rich list', icon: 'diamond', tint: '#8A6A00', href: '/rich' },
  { name: 'Contacts', icon: 'people', tint: '#2F63D9', href: '/people' },
];

export default function PhoneScreen() {
  const life = useGame((g) => g.life);
  const insets = useSafeAreaInsets();
  if (!life) return <Redirect href="/new-life" />;
  const unread = life.age >= 10 ? messages(life).filter((m) => !m.answered).length : 0;
  return (
    <LinearGradient colors={skyFor(life.alive ? life.age : 95)} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.xl }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={color.white} />
        </Pressable>
        <View>
          <Text accessibilityRole="header" style={styles.big}>{money(life.money)}</Text>
          <Text style={styles.line}>{life.age < 13 ? 'Your social account opens at 13' : `${formatCount(followers(life))} followers`}</Text>
        </View>
        <View style={styles.grid}>
          {APPS.map((a) => {
            const badge = a.name === 'Messages' ? unread : 0;
            return (
              <Pressable key={a.name} accessibilityRole="button" accessibilityLabel={badge ? `${a.name}, ${badge} unread` : a.name} onPress={() => router.navigate(a.href)} style={({ pressed }) => [styles.app, pressed && { opacity: 0.7 }]}>
                <View style={[styles.icon, { backgroundColor: a.tint }]}>
                  <Ionicons name={a.icon} size={30} color={color.white} />
                  {badge > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>}
                </View>
                <Text style={styles.name}>{a.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.xl, gap: space.xl, width: '100%', maxWidth: 480, alignSelf: 'center' },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF2E', alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: font.display, fontSize: 40, lineHeight: 48, color: color.white },
  line: { fontFamily: font.bodyBold, fontSize: 15, color: color.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xl },
  app: { width: '33.33%', alignItems: 'center', gap: space.s },
  icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bodyBold, fontSize: 13, color: color.white },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: color.bad, borderWidth: 2, borderColor: color.white, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: font.bodyBold, fontSize: 12, lineHeight: 15, color: color.white },
});
