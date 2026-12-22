import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money } from '@/engine/selectors.ts';
import type { Effects } from '@/engine/types.ts';
import { color, font, radius, space, type } from '@/theme/index.ts';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function IconBadge({ name, tint = color.ink }: { name: string; tint?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: `${tint}14` }]}>
      <Ionicons name={name as IconName} size={20} color={tint} />
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
}

export function Button({ label, onPress, tone = 'primary', disabled = false, accessibilityLabel }: ButtonProps) {
  const text = disabled ? color.inkSoft : tone === 'primary' ? color.white : tone === 'danger' ? color.bad : color.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: disabled ? color.sunk : tone === 'primary' ? color.action : color.sunk },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, { color: text }]}>{label}</Text>
    </Pressable>
  );
}

export function Meter({ label, value, tint }: { label: string; value: number; tint: string }) {
  const width = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    const animation = Animated.timing(width, { toValue: value, duration: 450, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [value, width]);
  return (
    <View accessible accessibilityLabel={`${label} ${value} out of 100`} style={styles.meter}>
      <View style={styles.meterTop}>
        <Text style={type.small}>{label}</Text>
        <Text style={styles.meterValue}>{value}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View
          style={[styles.fill, { backgroundColor: tint, width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}
        />
      </View>
    </View>
  );
}

/** One row in a list: icon, two lines of text and an optional action. */
export function Row({ icon, tint, title, detail, children, last }: { icon: string; tint?: string; title: string; detail: string; children?: ReactNode; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      <IconBadge name={icon} tint={tint} />
      <View style={styles.rowText}>
        <Text style={type.item}>{title}</Text>
        <Text style={type.small}>{detail}</Text>
      </View>
      {children}
    </View>
  );
}

const EFFECT_LABEL = { health: 'Health', happiness: 'Happiness', smarts: 'Smarts', looks: 'Looks' } as const;

export function effectList(effects: Effects): { text: string; good: boolean }[] {
  const items: { text: string; good: boolean }[] = [];
  for (const key of ['health', 'happiness', 'smarts', 'looks'] as const) {
    const n = effects[key];
    if (n) items.push({ text: `${EFFECT_LABEL[key]} ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  if (effects.money) items.push({ text: `${effects.money > 0 ? '+' : ''}${money(effects.money)}`, good: effects.money > 0 });
  if (effects.fame) items.push({ text: `Fame ${effects.fame > 0 ? '+' : ''}${effects.fame}`, good: effects.fame > 0 });
  if (effects.approval) items.push({ text: `Approval ${effects.approval > 0 ? '+' : ''}${effects.approval}`, good: effects.approval > 0 });
  if (effects.growth) items.push({ text: `Growth ${effects.growth > 0 ? '+' : ''}${effects.growth}%`, good: effects.growth > 0 });
  if (effects.countryDebt) items.push({ text: `National debt ${effects.countryDebt > 0 ? '+' : ''}${effects.countryDebt}%`, good: effects.countryDebt < 0 });
  return items;
}

export function EffectLine({ effects }: { effects: Effects }) {
  return (
    <View style={styles.effects}>
      {effectList(effects).map((e) => (
        <Text key={e.text} style={[styles.effect, { color: e.good ? color.good : color.bad }]}>{e.text}</Text>
      ))}
    </View>
  );
}

/** A row that opens another screen. */
export function LinkRow({ icon, tint, title, detail, href, last, trailing }: { icon: string; tint?: string; title: string; detail: string; href: Href; last?: boolean; trailing?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={() => router.push(href)} style={({ pressed }) => pressed && styles.pressed}>
      <Row icon={icon} tint={tint} title={title} detail={detail} last={last}>
        {trailing}
        <Ionicons name="chevron-forward" size={18} color={color.inkSoft} />
      </Row>
    </Pressable>
  );
}

/** `pinned` stays in view above the scrolling part, for previews that change as options are picked. */
export function Screen({ title, subtitle, back, pinned, children }: { title: string; subtitle?: string; back?: boolean; pinned?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const scroll = (
    <ScrollView
      style={styles.page}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.pageContent, { paddingTop: pinned ? space.l : insets.top + space.l, paddingBottom: (back ? insets.bottom : 0) + 32 }]}
    >
      {back && !pinned && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={22} color={color.ink} />
        </Pressable>
      )}
      <View style={styles.header}>
        <Text accessibilityRole="header" style={type.title}>{title}</Text>
        {subtitle ? <Text style={[type.body, { color: color.inkSoft }]}>{subtitle}</Text> : null}
      </View>
      {children}
    </ScrollView>
  );
  if (!pinned) return scroll;
  return (
    <View style={styles.page}>
      <View style={[styles.pinned, { paddingTop: insets.top + space.s }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={[styles.back, { backgroundColor: color.sunk, zIndex: 1 }]}>
          <Ionicons name="arrow-back" size={22} color={color.ink} />
        </Pressable>
        {pinned}
      </View>
      {scroll}
    </View>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={type.heading}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  pageContent: { paddingHorizontal: space.l, gap: space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { gap: space.xs },
  pinned: { backgroundColor: color.card, paddingHorizontal: space.l, paddingBottom: space.m, gap: space.s, borderBottomLeftRadius: radius.l, borderBottomRightRadius: radius.l, width: '100%', maxWidth: 560, alignSelf: 'center' },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space.m },
  card: { backgroundColor: color.card, borderRadius: radius.l, padding: space.l },
  badge: { width: 40, height: 40, borderRadius: radius.m, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, paddingHorizontal: space.l, borderRadius: radius.m, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: font.bodyBold, fontSize: 15 },
  pressed: { opacity: 0.7 },
  meter: { gap: 6, flexGrow: 1, flexBasis: '44%' },
  meterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  meterValue: { fontFamily: font.displaySemi, fontSize: 15, color: color.ink, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: color.page, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.m },
  rowLine: { borderBottomWidth: 1, borderBottomColor: color.line },
  rowText: { flex: 1, gap: 2 },
  effects: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.m, rowGap: 2 },
  effect: { fontFamily: font.bodyBold, fontSize: 13, lineHeight: 18 },
});
