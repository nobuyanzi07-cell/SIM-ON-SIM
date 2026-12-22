import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Row, Screen, Section } from '@/components/ui.tsx';
import { assetsValue, formatMoney, livingPeople, netWorth, yearlyBudget } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

function Line({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  return (
    <View style={[styles.line, strong && styles.total]}>
      <Text style={strong ? type.item : type.body}>{label}</Text>
      <Text style={[strong ? type.item : type.body, { fontVariant: ['tabular-nums'] }, amount < 0 && { color: color.bad }]}>{formatMoney(amount)}</Text>
    </View>
  );
}

export default function PhoneScreen() {
  const life = useGame((g) => g.life);
  if (!life) return <Redirect href="/new-life" />;
  const b = yearlyBudget(life);
  const contacts = [...livingPeople(life)].sort((x, y) => y.closeness - x.closeness);
  return (
    <Screen back title="Smartphone">
      <Section title="Bank">
        <Card>
          <Line label="Cash" amount={life.money} />
          <Line label="Property and vehicles" amount={assetsValue(life)} />
          <Line label="Debt" amount={-life.debt} />
          <Line strong label="Net worth" amount={netWorth(life)} />
        </Card>
        {life.age >= 18 && life.alive && (
          <Card>
            <Line label="Income after tax" amount={b.income} />
            <Line label="Living costs" amount={-b.living} />
            <Line label="Rent" amount={-b.housing} />
            <Line label="Upkeep" amount={-b.upkeep} />
            <Line strong label="This year" amount={b.net} />
          </Card>
        )}
      </Section>
      <Section title="Contacts">
        <Card style={{ paddingVertical: 4 }}>
          {contacts.length === 0 && <Text style={[type.body, { paddingVertical: 12 }]}>No contacts yet.</Text>}
          {contacts.map((p, i) => <Row key={p.id} last={i === contacts.length - 1} icon="person" title={p.name} detail={`${p.relation[0]!.toUpperCase()}${p.relation.slice(1)}, ${p.age}. Closeness ${p.closeness}.`} />)}
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  total: { borderTopWidth: 1, borderTopColor: color.line, marginTop: 6, paddingTop: space.m },
});
