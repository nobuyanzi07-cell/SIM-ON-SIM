import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { HouseArt } from '@/components/art.tsx';
import { Chips, Field, Stat, Stats, Stepper, Toggles } from '@/components/forms.tsx';
import { Button, Card, Screen } from '@/components/ui.tsx';
import { isLand } from '@/engine/content/assets.ts';
import { HOUSE_EXTRAS, HOUSE_GROUPS } from '@/engine/content/builder.ts';
import { money } from '@/engine/selectors.ts';
import { buildHouse, housePrice, plotById, type Design } from '@/engine/society.ts';
import { useGame } from '@/store/gameStore.ts';
import { radius, space, type } from '@/theme/index.ts';

export default function BuildHouseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [d, setD] = useState<Design>({ name: '', size: 140, extras: [], choices: Object.fromEntries(HOUSE_GROUPS.map((g) => [g.id, g.options[0]!.id])) });
  const land = life?.assets.find((a) => a.id === id);
  const plot = land && isLand(land) ? plotById(land.catalogId) : undefined;
  if (!life || !plot) return <Redirect href="/" />;
  const size = d.size ?? 140;
  const step = size >= 1000 ? 200 : size >= 400 ? 100 : 20;
  const price = housePrice(plot.id, d);
  return (
    <Screen back title="Design your house" subtitle={`${plot.name}. You have ${money(life.money)} in cash.`} pinned={
      <>
        <View style={{ borderRadius: radius.m, overflow: 'hidden' }}><HouseArt height={170} plotId={plot.id} choices={d.choices} extras={d.extras} size={size} /></View>
        <Stats>
          <Stat label="Cost to build" value={money(price)} />
          <Stat label="Floors" value={size > 1100 ? '3' : size > 220 ? '2' : '1'} />
        </Stats>
      </>
    }>
      <Card style={{ gap: space.l }}>
        <Stepper label="Size" detail={`Up to ${plot.max} m² here`} value={size} display={`${size} m²`} step={step} min={60} max={plot.max} onChange={(n) => setD({ ...d, size: n })} />
        {HOUSE_GROUPS.map((g) => (
          <Chips key={g.id} label={g.label} value={d.choices[g.id] ?? null} onChange={(choice) => setD({ ...d, choices: { ...d.choices, [g.id]: choice } })}
            options={g.options.map((o) => ({ id: o.id, label: o.label, color: o.color, detail: o.share ? `+${Math.round(o.share * 100)}%` : 'included' }))} />
        ))}
        <Toggles label="Extras" options={HOUSE_EXTRAS.map((e) => ({ id: e.id, label: e.label, detail: `+${money(e.price)}` }))} value={d.extras} onChange={(extras) => setD({ ...d, extras })} />
        <Field label="Name the house (optional)" value={d.name} onChange={(name) => setD({ ...d, name })} />
      </Card>
      <Card style={{ gap: space.m }}>
        <Button label={life.money < price ? `You need ${money(price - life.money)} more` : `Build it for ${money(price)}`} disabled={!life.alive || life.money < price} onPress={() => { if (act((s) => buildHouse(s, land!.id, d))) router.back(); }} />
        <Text style={type.small}>You can build on each plot once.</Text>
      </Card>
    </Screen>
  );
}
