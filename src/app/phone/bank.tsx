import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Screen } from '@/components/ui.tsx';
import { assetsValue, money, mortgagesLeft, netWorth, sharesValue, venturesValue, yearlyBudget, type YearlyBudget } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

const LINES: [keyof YearlyBudget, string][] = [
  ['income', 'Pay after tax'], ['rentIn', 'Rent from tenants'], ['dividends', 'Share dividends'], ['sponsors', 'Sponsorships'],
  ['living', 'Living costs'], ['housing', 'Rent'], ['mortgages', 'Mortgage payments'], ['upkeep', 'Upkeep'], ['wealthTax', 'Wealth tax'],
];
const COSTS = new Set<keyof YearlyBudget>(['living', 'housing', 'mortgages', 'upkeep', 'wealthTax']);

function Line({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  return (
    <View style={[styles.line, strong && styles.total]}>
      <Text style={strong ? type.item : type.body}>{label}</Text>
      <Text style={[strong ? type.item : type.body, { fontVariant: ['tabular-nums'] }, amount < 0 && { color: color.bad }]}>{money(amount)}</Text>
    </View>
  );
}

export default function BankScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  const b = yearlyBudget(life);
  return (
    <Screen back title="Bank" subtitle={`Loans cost ${Math.round((life.world.interest + 1) * 10) / 10}% this year.`}>
      <Card>
        <Line label="Cash" amount={life.money} />
        <Line label="Property and vehicles" amount={assetsValue(life)} />
        <Line label="Shares" amount={sharesValue(life)} />
        <Line label="Your companies" amount={venturesValue(life)} />
        <Line label="Mortgages" amount={-mortgagesLeft(life)} />
        <Line label="Other debt" amount={-life.debt} />
        <Line strong label="Net worth" amount={netWorth(life)} />
      </Card>
      {life.alive && (
        <Card>
          {LINES.map(([key, label]) => (b[key] ? <Line key={key} label={label} amount={COSTS.has(key) ? -b[key] : b[key]} /> : null))}
          <Line strong label="This year" amount={b.net} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  total: { borderTopWidth: 1, borderTopColor: color.line, marginTop: 6, paddingTop: space.m },
});
