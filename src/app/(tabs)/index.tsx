import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useIsFocused, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar.tsx';
import { Feed } from '@/components/Feed.tsx';
import { LifeSky } from '@/components/LifeSky.tsx';
import { Button, Card, IconBadge, Meter, Section } from '@/components/ui.tsx';
import { availableActivities } from '@/engine/engine.ts';
import { assetsOf, assetsValue, childrenOf, country, followers, formatCount, formatMoney, fullName, livingPeople, money, netWorth, occupation, richList, salary, sharesValue, venturesValue, yearlyBudget } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, font, radius, space, statColor, type } from '@/theme/index.ts';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Dashboard() {
  const life = useGame((g) => g.life);
  const continueFamily = useGame((g) => g.continueFamily);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  if (!life) return null;

  const people = livingPeople(life).length;
  const properties = assetsOf(life, 'property').length;
  const vehicles = assetsOf(life, 'vehicle').length;
  const activities = availableActivities(life).length;
  const budget = yearlyBudget(life);
  const heirs = life.alive ? [] : childrenOf(life);
  const rank = richList(life).findIndex((r) => r.you) + 1;
  const office = life.office;

  const tiles: { title: string; detail: string; icon: string; tint: string; href: Href }[] = [
    { title: 'Career', detail: salary(life) ? `${money(salary(life))} a year` : occupation(life), icon: 'briefcase', tint: '#2F63D9', href: '/career' },
    { title: 'Relationships', detail: people ? count(people, 'person', 'people') : 'Nobody yet', icon: 'people', tint: '#D8415B', href: '/people' },
    { title: 'Business', detail: life.ventures.length ? money(venturesValue(life)) : 'Start a company', icon: 'storefront', tint: '#D9481C', href: '/business' },
    { title: 'Stock market', detail: life.shares.length ? money(sharesValue(life)) : `${country(life)} exchange`, icon: 'trending-up', tint: '#177A56', href: '/market' },
    { title: 'Politics', detail: office ? `${office.approval}% approval` : `Growth ${life.world.growth}%`, icon: 'flag', tint: '#8A4BC9', href: '/politics' },
    { title: 'Rich list', detail: rank <= life.world.tycoons.length ? `Number ${rank}` : 'Meet them', icon: 'diamond', tint: '#A65E00', href: '/rich' },
    { title: 'Properties', detail: properties ? money(assetsValue(life, 'property')) : 'Buy or build', icon: 'home', tint: '#177A56', href: '/owned/property' },
    { title: 'Garage', detail: vehicles ? count(vehicles, 'vehicle') : 'Cars, jets, yachts', icon: 'car-sport', tint: '#0F6E7C', href: '/owned/vehicle' },
    { title: 'Smartphone', detail: life.age < 13 ? 'Mostly games' : `${formatCount(followers(life))} followers`, icon: 'phone-portrait', tint: '#171D3A', href: '/phone' },
    { title: 'Activities', detail: activities ? `${activities} to do` : 'All done', icon: 'walk', tint: '#8A4BC9', href: '/activities' },
  ];

  return (
    <View style={styles.page}>
      {focused && <StatusBar style="light" />}
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <LifeSky age={life.age} alive={life.alive} topInset={insets.top}>
          <View style={styles.top}>
            <Text style={styles.brand}>Ultimate Life Simulator</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Saved lives" onPress={() => router.push('/lives')} style={styles.topButton}>
              <Ionicons name="albums-outline" size={22} color={color.white} />
            </Pressable>
          </View>
        </LifeSky>

        <View style={styles.content}>
          <Card style={styles.profile}>
            <View style={styles.identity}>
              <Avatar life={life} />
              <View style={styles.identityText}>
                <Text accessibilityRole="header" style={type.heading}>{fullName(life)}</Text>
                <Text style={type.body}>{occupation(life)}</Text>
                <Text style={type.small}>Born in {life.character.city}{life.generation > 1 ? `, generation ${life.generation}` : ''}</Text>
              </View>
            </View>
            <View style={styles.money}>
              <View style={styles.moneyCell}>
                <Text style={type.small}>Cash</Text>
                <Text style={type.figure} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(life.money, true)}</Text>
              </View>
              <View style={styles.moneyCell}>
                <Text style={type.small}>Net worth</Text>
                <Text style={[type.figure, netWorth(life) < 0 && { color: color.bad }]} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(netWorth(life), true)}</Text>
              </View>
              {life.age >= 18 && life.alive && (
                <View style={styles.moneyCell}>
                  <Text style={type.small}>This year</Text>
                  <Text style={[type.figure, { color: budget.net < 0 ? color.bad : color.good }]} numberOfLines={1} adjustsFontSizeToFit>
                    {budget.net > 0 ? '+' : ''}{formatMoney(budget.net, true)}
                  </Text>
                </View>
              )}
            </View>
          </Card>

          {!life.alive && (
            <Card style={{ gap: space.m }}>
              <Text style={type.heading}>{life.character.firstName} lived to {life.age}</Text>
              <Text style={type.body}>
                {life.character.firstName} died of {life.causeOfDeath}, {netWorth(life) < 0 ? `owing ${formatMoney(-netWorth(life))}` : `leaving ${formatMoney(netWorth(life))}`}
                {people > 0 ? `, and is missed by ${count(people, 'person', 'people')}.` : '.'}
              </Text>
              {heirs.map((c) => <Button key={c.id} label={`Carry on as ${c.name.split(' ')[0]}, ${c.age}`} onPress={() => void continueFamily(c.id)} />)}
              <Button label="Start a new life" tone={heirs.length ? 'plain' : 'primary'} onPress={() => router.push('/new-life')} />
            </Card>
          )}

          <Card style={styles.meters}>
            <Meter label="Health" value={life.stats.health} tint={statColor.health} />
            <Meter label="Happiness" value={life.stats.happiness} tint={statColor.happiness} />
            <Meter label="Smarts" value={life.stats.smarts} tint={statColor.smarts} />
            <Meter label="Looks" value={life.stats.looks} tint={statColor.looks} />
            {life.fame > 0 && <Meter label="Fame" value={life.fame} tint={color.action} />}
            {office && <Meter label="Approval" value={office.approval} tint={color.good} />}
          </Card>

          <View style={styles.tiles}>
            {tiles.map((t) => (
              <Pressable key={t.title} accessibilityRole="button" accessibilityLabel={`${t.title}. ${t.detail}`} onPress={() => router.navigate(t.href)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.75 }]}>
                <IconBadge name={t.icon} tint={t.tint} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.tileTitle} numberOfLines={1}>{t.title}</Text>
                  <Text style={type.small} numberOfLines={1}>{t.detail}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          <Section title="Life so far">
            <Feed events={life.events} years={5} />
            <Button label="Read the whole story" tone="plain" onPress={() => router.push('/story')} />
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.l, paddingRight: space.s },
  topButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: font.displaySemi, fontSize: 15, color: color.white },
  content: { marginTop: -56, paddingHorizontal: space.l, gap: space.m, width: '100%', maxWidth: 560, alignSelf: 'center' },
  profile: { gap: space.l },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  identityText: { flex: 1 },
  money: { flexDirection: 'row', gap: space.m, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.m },
  moneyCell: { flex: 1 },
  meters: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.l },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginBottom: space.m },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.card, borderRadius: radius.l, padding: space.m, gap: 10, flexDirection: 'row', alignItems: 'center', minHeight: 72 },
  tileTitle: { fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: color.ink },
});
