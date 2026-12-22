import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BrandMark } from '@/components/art.tsx';
import { Chips, Field, Stat, Stats } from '@/components/forms.tsx';
import { STRATEGY } from '@/components/strategy.ts';
import { Button, Card, Screen, Section } from '@/components/ui.tsx';
import { SCALES, foundCompany, setupCost, type FoundOptions } from '@/engine/business.ts';
import { BRAND_COLORS, BRAND_ICONS, SECTORS, sectorById } from '@/engine/content/sectors.ts';
import { money } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

const COLOR_NAMES = ['Ember', 'Blue', 'Forest', 'Violet', 'Ruby', 'Bronze', 'Teal', 'Midnight'];

export default function NewCompanyScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [o, setO] = useState<FoundOptions>({ name: '', sector: 'food', scale: 1, color: BRAND_COLORS[0]!, icon: BRAND_ICONS[0]!, slogan: '', quality: 2, price: 2, wage: 2, marketing: 1 });
  if (!life) return <Redirect href="/new-life" />;
  const set = (change: Partial<FoundOptions>) => setO({ ...o, ...change });
  const cost = setupCost(o.sector, o.scale);
  return (
    <Screen back title="Start a company" subtitle={`You have ${money(life.money)} in cash.`}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
        <BrandMark tint={o.color} icon={o.icon} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={type.heading}>{o.name || 'Your company'}</Text>
          <Text style={type.small}>{o.slogan || sectorById(o.sector).name}</Text>
        </View>
      </Card>
      <Section title="Brand">
        <Card style={{ gap: space.l }}>
          <Field label="Company name" value={o.name} onChange={(name) => set({ name })} />
          <Field label="Slogan" value={o.slogan} onChange={(slogan) => set({ slogan })} maxLength={60} />
          <Chips label="Colour" options={BRAND_COLORS.map((c, i) => ({ id: c, label: COLOR_NAMES[i]!, color: c }))} value={o.color} onChange={(c) => set({ color: c })} />
          <Chips label="Logo" options={BRAND_ICONS.map((i) => ({ id: i, label: i[0]!.toUpperCase() + i.slice(1) }))} value={o.icon} onChange={(icon) => set({ icon })} />
        </Card>
      </Section>
      <Section title="What it does">
        <Card style={{ gap: space.l }}>
          <Chips label="Industry" options={SECTORS.map((s) => ({ id: s.id, label: s.name, detail: `from ${money(s.setup)}` }))} value={o.sector} onChange={(sector) => set({ sector })} />
          <Chips label="Size at launch" options={SCALES.map((s) => ({ id: s.id as number, label: s.label, detail: money(setupCost(o.sector, s.id)) }))} value={o.scale} onChange={(scale) => set({ scale })} />
        </Card>
      </Section>
      <Section title="How it runs">
        <Card style={{ gap: space.l }}>
          {STRATEGY.map((g) => <Chips key={g.id} label={g.label} options={g.options} value={o[g.id]} onChange={(v) => set({ [g.id]: v })} />)}
          <Text style={type.small}>You can change all of this later, except the brand.</Text>
        </Card>
      </Section>
      <Card style={{ gap: space.m }}>
        <Stats>
          <Stat label="You put in" value={money(cost)} />
          <Stat label="Staff" value={String(sectorById(o.sector).startStaff * o.scale)} />
        </Stats>
        <Button label={life.money < cost ? `You need ${money(cost - life.money)} more` : 'Open for business'} disabled={!o.name.trim() || life.money < cost} onPress={() => { if (act((s) => foundCompany(s, o))) router.back(); }} />
      </Card>
    </Screen>
  );
}
