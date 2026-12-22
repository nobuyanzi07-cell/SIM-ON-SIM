import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BrandMark } from '@/components/art.tsx';
import { Field } from '@/components/forms.tsx';
import { Button, Card, Screen, Section } from '@/components/ui.tsx';
import { HOLDING_COST, createHolding } from '@/engine/business.ts';
import { sectorById } from '@/engine/content/sectors.ts';
import { money, venturesValue } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

export default function BusinessScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [name, setName] = useState('');
  if (!life) return <Redirect href="/new-life" />;
  return (
    <Screen back title={life.holdingName ?? 'Business'} subtitle={life.ventures.length ? `Your companies are worth ${money(venturesValue(life))} to you.` : 'Nobody promotes the owner.'}>
      {life.ventures.map((v) => (
        <Pressable key={v.id} accessibilityRole="button" accessibilityLabel={`Open ${v.name}`} onPress={() => router.push({ pathname: '/business/[id]', params: { id: v.id } })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <BrandMark tint={v.color} icon={v.icon} />
            <View style={{ flex: 1 }}>
              <Text style={type.item}>{v.name}</Text>
              <Text style={type.small}>{sectorById(v.sector).name}, {v.staff.toLocaleString('en-US')} people{v.ticker ? `, listed as ${v.ticker}` : ''}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={type.item}>{money(v.value)}</Text>
              <Text style={[type.small, { color: v.profit < 0 ? color.bad : color.good }]}>{v.age === 0 ? 'New' : `${money(v.profit)} profit`}</Text>
            </View>
          </Card>
        </Pressable>
      ))}
      <Button label="Start a company" disabled={!life.alive || life.age < 18} onPress={() => router.push('/business/new')} />
      {life.age < 18 && <Text style={type.small}>You can start a company from age 18.</Text>}

      {!life.holdingName && life.ventures.length > 0 && (
        <Section title="Holding company">
          <Card style={{ gap: space.m }}>
            <Text style={type.body}>One company to own the others. It cuts tax on payouts from 15% to 5%, and lets you buy companies from the rich list.</Text>
            <Field label="Holding company name" value={name} onChange={setName} placeholder={`${life.character.lastName} Holdings`} />
            <Button label={`Set it up for ${money(HOLDING_COST)}`} disabled={!life.alive || life.money < HOLDING_COST} onPress={() => act((s) => createHolding(s, name || `${life.character.lastName} Holdings`))} />
          </Card>
        </Section>
      )}
    </Screen>
  );
}
