import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BrandMark, Chart } from '@/components/art.tsx';
import { Chips, Stat, Stats } from '@/components/forms.tsx';
import { STRATEGY } from '@/components/strategy.ts';
import { Button, Card, Meter, Screen, Section } from '@/components/ui.tsx';
import { changeStaff, dividendTax, forecast, goPublic, hireCost, hireLimit, invest, ipoBlock, sellCompany, sellStake, setStrategy, takeDividend } from '@/engine/business.ts';
import { sectorById } from '@/engine/content/sectors.ts';
import { money } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, statColor, type } from '@/theme/index.ts';

export default function CompanyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [selling, setSelling] = useState(false);
  const v = life?.ventures.find((x) => x.id === id);
  if (!life || !v) return <Redirect href="/business" />;
  const f = forecast(v, life.world);
  const limit = Math.max(0, hireLimit(v));
  const hired = life.usedThisYear.includes(`hire:${id}`);
  const hires = [...new Set([1, Math.ceil(limit / 4), Math.ceil(limit / 2), limit])].filter((n) => n > 0 && n <= limit);
  const payouts = [0.25, 0.5, 1].map((share) => Math.floor(v.cash * share)).filter((n) => n > 0);
  const deposits = [10_000, 100_000, 1_000_000].filter((n) => n <= life.money);
  const reason = ipoBlock(life, v);
  const off = !life.alive;

  return (
    <Screen back title={v.name} subtitle={v.slogan || sectorById(v.sector).name}>
      <Card style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
          <BrandMark tint={v.color} icon={v.icon} size={60} />
          <View style={{ flex: 1 }}>
            <Text style={type.small}>Company value</Text>
            <Text style={type.title}>{money(v.value)}</Text>
            <Text style={type.small}>You own {Math.round(v.ownership * 1000) / 10}%{v.ticker ? `, listed as ${v.ticker}` : ''}</Text>
          </View>
        </View>
        {v.history.length > 1 && <Chart values={v.history} tint={v.color} label={`${v.name} value over ${v.history.length} years`} />}
        <Stats>
          <Stat label="Sales last year" value={money(v.revenue)} />
          <Stat label="Profit last year" value={money(v.profit)} tone={v.profit < 0 ? 'bad' : 'good'} />
          <Stat label="In its account" value={money(v.cash)} tone={v.cash < 0 ? 'bad' : undefined} />
        </Stats>
        <Meter label="Reputation" value={v.reputation} tint={statColor.happiness} />
      </Card>

      <Section title="This year’s plan">
        <Card style={{ gap: space.l }}>
          <Stats>
            <Stat label="Expected demand" value={`${Math.round(f.demand * 100)}%`} />
            <Stat label="Expected sales" value={money(f.revenue)} />
            <Stat label="Expected profit" value={money(f.profit)} tone={f.profit < 0 ? 'bad' : 'good'} />
          </Stats>
          {STRATEGY.map((g) => <Chips key={g.id} label={g.label} options={g.options} value={v[g.id]} disabled={off} onChange={(n) => act((s) => setStrategy(s, v.id, { [g.id]: n }), { quiet: true })} />)}
          <Text style={type.small}>Company tax is {life.world.policy.companyTax}%, and the economy is {life.world.growth < 0 ? 'shrinking' : 'growing'} {Math.abs(life.world.growth)}%.</Text>
        </Card>
      </Section>

      <Section title={`Staff: ${v.staff.toLocaleString('en-US')}`}>
        <Card style={{ gap: space.m }}>
          <Text style={type.body}>{hired ? 'You have hired this year.' : limit > 0 ? `Each hire costs ${money(hireCost(v))} from the company account.` : `The company needs ${money(hireCost(v))} in its account to hire.`}</Text>
          {!hired && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {hires.map((n) => <Button key={n} label={`Hire ${n.toLocaleString('en-US')}`} tone="plain" disabled={off} onPress={() => act((s) => changeStaff(s, v.id, n))} />)}
            </View>
          )}
          {v.staff > 4 && <Button label={`Let ${Math.ceil(v.staff / 5).toLocaleString('en-US')} people go`} tone="danger" disabled={off} onPress={() => act((s) => changeStaff(s, v.id, -Math.ceil(v.staff / 5)))} />}
        </Card>
      </Section>

      <Section title="Money">
        <Card style={{ gap: space.m }}>
          <Text style={type.body}>Payouts are taxed at {dividendTax(life)}%{life.holdingName ? ` through ${life.holdingName}` : ''}. Leave enough to cover a bad year.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {payouts.map((n, i) => <Button key={i} label={`Pay out ${money(n)}`} tone="plain" disabled={off} onPress={() => act((s) => takeDividend(s, v.id, n))} />)}
            {!v.ticker && deposits.map((n) => <Button key={`in${n}`} label={`Put in ${money(n)}`} tone="plain" disabled={off} onPress={() => act((s) => invest(s, v.id, n))} />)}
          </View>
        </Card>
      </Section>

      <Section title="Stock market">
        <Card style={{ gap: space.m }}>
          {v.ticker ? (
            <>
              <Text style={type.body}>{v.name} trades as {v.ticker}. Sell part of your stake whenever you need cash.</Text>
              <Button label={`Sell 5% for about ${money(v.value * 0.049)}`} tone="plain" disabled={off || v.ownership < 0.15} onPress={() => act((s) => sellStake(s, v.id))} />
            </>
          ) : (
            <>
              <Text style={type.body}>Listing raises about {money(v.value * 0.25)} for the company and leaves you with {Math.round(v.ownership * 80)}%.</Text>
              <Button label={reason ?? 'List on the stock market'} disabled={off || reason !== null} onPress={() => act((s) => goPublic(s, v.id))} />
            </>
          )}
        </Card>
      </Section>

      <Card style={{ gap: space.m }}>
        {selling ? (
          <>
            <Text style={type.body}>Sell {v.name} for {money(v.value * v.ownership * 0.93)}? You will not get it back.</Text>
            <Button label="Sell the company" tone="danger" onPress={() => { if (act((s) => sellCompany(s, v.id))) router.back(); }} />
            <Button label="Keep it" tone="plain" onPress={() => setSelling(false)} />
          </>
        ) : (
          <Button label={`Sell ${v.name}`} tone="danger" disabled={off} onPress={() => setSelling(true)} />
        )}
      </Card>
      <View style={{ height: 1, backgroundColor: color.page }} />
    </Screen>
  );
}
