import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { Chart } from '@/components/art.tsx';
import { Stat, Stats } from '@/components/forms.tsx';
import { Card, LinkRow, Screen, Section } from '@/components/ui.tsx';
import { sectorById } from '@/engine/content/sectors.ts';
import { country, money, priceOf, sharesValue } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

const share = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 })}`;

export default function MarketScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  const w = life.world;
  const companies = [...w.companies].sort((a, b) => b.price - a.price);
  const change = (h: number[]) => (h.length > 1 ? Math.round((h.at(-1)! / h.at(-2)! - 1) * 1000) / 10 : 0);
  const mine = sharesValue(life);
  const paid = life.shares.reduce((sum, h) => sum + h.cost, 0);
  return (
    <Screen back title="Stock market" subtitle={`${country(life)} exchange`}>
      <Card style={{ gap: space.l }}>
        <View>
          <Text style={type.small}>All companies, 100 when you were born</Text>
          <Text style={type.title}>{w.index.at(-1)!.toFixed(1)}</Text>
        </View>
        <Chart values={w.index} tint={color.good} label={`Share index over ${w.index.length} years`} />
        <Stats>
          <Stat label="Growth" value={`${w.growth}%`} tone={w.growth < 0 ? 'bad' : 'good'} />
          <Stat label="Interest" value={`${w.interest}%`} />
          <Stat label="Company tax" value={`${w.policy.companyTax}%`} />
        </Stats>
      </Card>
      {life.shares.length > 0 && (
        <Section title="Your shares">
          <Card style={{ gap: space.m }}>
            <Stats>
              <Stat label="Worth" value={money(mine)} />
              <Stat label="Gain" value={`${mine >= paid ? '+' : ''}${money(mine - paid)}`} tone={mine >= paid ? 'good' : 'bad'} />
            </Stats>
            {life.shares.map((h) => (
              <Text key={h.companyId} style={type.body}>{w.companies.find((c) => c.id === h.companyId)?.name}: {h.shares.toLocaleString('en-US')} shares, {money(h.shares * priceOf(life, h.companyId))}</Text>
            ))}
          </Card>
        </Section>
      )}
      <Section title="Companies">
        <Card style={{ paddingVertical: 4 }}>
          {companies.map((c, i) => {
            const own = life.ventures.some((v) => v.id === c.id);
            const move = change(c.history);
            return (
              <LinkRow key={c.id} last={i === companies.length - 1} icon={sectorById(c.sector).icon} tint={own ? color.action : undefined} title={c.name} detail={`${c.ticker}${own ? ', yours' : ''}`}
                href={own ? { pathname: '/business/[id]', params: { id: c.id } } : { pathname: '/company/[id]', params: { id: c.id } }}
                trailing={<View style={{ alignItems: 'flex-end' }}><Text style={type.item}>{share(c.price)}</Text><Text style={[type.small, { color: move < 0 ? color.bad : color.good }]}>{move > 0 ? '+' : ''}{move}%</Text></View>} />
            );
          })}
        </Card>
      </Section>
    </Screen>
  );
}
