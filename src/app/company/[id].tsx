import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Chart } from '@/components/art.tsx';
import { Stat, Stats } from '@/components/forms.tsx';
import { Button, Card, LinkRow, Screen, Section } from '@/components/ui.tsx';
import { trade } from '@/engine/business.ts';
import { sectorById } from '@/engine/content/sectors.ts';
import { money } from '@/engine/selectors.ts';
import { OFFERS, buyCompany, offerChance } from '@/engine/society.ts';
import { SHARES } from '@/engine/world.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

export default function ListedCompanyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const c = life?.world.companies.find((x) => x.id === id);
  if (!life || !c) return <Redirect href="/market" />;
  const held = life.shares.find((h) => h.companyId === id);
  const owner = life.world.tycoons.find((t) => t.id === c.ownerId);
  const cap = c.price * SHARES;
  const amounts = [1_000, 10_000, 100_000, 1_000_000, 10_000_000].filter((n) => n <= life.money && n >= c.price).slice(-3);
  const off = !life.alive || life.age < 18;
  const worth = held ? Math.round(held.shares * c.price) : 0;
  return (
    <Screen back title={c.name} subtitle={`${c.ticker}, ${sectorById(c.sector).name.toLowerCase()}`}>
      <Card style={{ gap: space.l }}>
        <Text style={type.title}>${c.price.toLocaleString('en-US')}</Text>
        <Chart values={c.history} tint={c.history.at(-1)! >= c.history[0]! ? color.good : color.bad} label={`Share price over ${c.history.length} years`} />
        <Stats>
          <Stat label="Whole company" value={money(cap)} />
          <Stat label="You hold" value={worth ? money(worth) : 'None'} />
          {held ? <Stat label="Gain" value={money(worth - held.cost)} tone={worth >= held.cost ? 'good' : 'bad'} /> : null}
        </Stats>
      </Card>
      <Section title="Trade shares">
        <Card style={{ gap: space.m }}>
          <Text style={type.body}>{life.age < 18 ? 'You can trade from age 18.' : `You have ${money(life.money)} in cash. Shares pay about 2% a year.`}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {amounts.map((n) => <Button key={n} label={`Buy ${money(n)}`} disabled={off} onPress={() => act((s) => trade(s, c.id, n))} />)}
            {amounts.length === 0 && !off && <Text style={type.small}>One share costs more than you can spend.</Text>}
          </View>
          {held && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              <Button label="Sell half" tone="plain" disabled={off} onPress={() => act((s) => trade(s, c.id, -worth / 2))} />
              <Button label="Sell all" tone="plain" disabled={off} onPress={() => act((s) => trade(s, c.id, -worth * 2))} />
            </View>
          )}
        </Card>
      </Section>
      <Section title="Buy the whole company">
        {owner && (
          <Card style={{ paddingVertical: 4 }}>
            <LinkRow last icon="person" title={owner.name} detail={owner.met ? `Owner. Closeness ${owner.closeness}.` : 'Owner. You have not met.'} href={{ pathname: '/tycoon/[id]', params: { id: owner.id } }} />
          </Card>
        )}
        <Card style={{ gap: space.m }}>
          <Text style={type.body}>{!life.holdingName ? 'You need a holding company to make an offer.' : owner && !owner.met ? 'Meet the owner before you make an offer.' : life.usedThisYear.includes(`offer:${c.id}`) ? 'You have made your offer this year.' : 'One offer a year. A better price or a closer friendship helps.'}</Text>
          {OFFERS.map((premium) => (
            <Button key={premium} tone="plain" label={`Offer ${money(cap * premium)}, ${Math.round(offerChance(owner?.closeness ?? 45, premium) * 100)}% chance`}
              disabled={off || !life.holdingName || (owner !== undefined && !owner.met) || life.money < cap * premium || life.usedThisYear.includes(`offer:${c.id}`)}
              onPress={() => { if (act((s) => buyCompany(s, c.id, premium)) && !useGame.getState().life?.world.companies.some((x) => x.id === c.id)) router.replace('/business'); }} />
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
