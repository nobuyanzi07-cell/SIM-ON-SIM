import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { VehicleArt } from '@/components/art.tsx';
import { Chips, Field, Stat, Stats, Toggles } from '@/components/forms.tsx';
import { Button, Card, Screen } from '@/components/ui.tsx';
import { money } from '@/engine/selectors.ts';
import { modelById, orderVehicle, vehiclePrice, type Design } from '@/engine/society.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

export default function DesignVehicleScreen() {
  const params = useLocalSearchParams<{ model: string }>();
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const model = modelById(params.model);
  const [d, setD] = useState<Design>(() => ({ name: '', extras: [], choices: Object.fromEntries((model?.groups ?? []).map((g) => [g.id, g.options[0]!.id])) }));
  if (!life || !model) return <Redirect href="/" />;
  const price = vehiclePrice(model, d);
  return (
    <Screen back title={`${model.maker} ${model.name}`} subtitle={`You have ${money(life.money)} in cash.`} pinned={
      <>
        <View style={{ marginTop: -44 }}><VehicleArt height={140} modelId={model.id} choices={d.choices} extras={d.extras} /></View>
        <Stats>
          <Stat label="Price as built" value={money(price)} />
          <Stat label="A year to run" value={money(price * model.upkeepShare)} />
        </Stats>
      </>
    }>
      <Card style={{ gap: space.l }}>
        {model.groups.map((g) => (
          <Chips key={g.id} label={g.label} value={d.choices[g.id] ?? null} onChange={(id) => setD({ ...d, choices: { ...d.choices, [g.id]: id } })}
            options={g.options.map((o) => ({ id: o.id, label: o.label, color: o.color, detail: o.share ? `+${money(model.base * o.share)}` : 'included' }))} />
        ))}
        <Toggles label="Extras" options={model.extras.map((e) => ({ id: e.id, label: e.label, detail: `+${money(e.price)}` }))} value={d.extras} onChange={(extras) => setD({ ...d, extras })} />
        <Field label="Give it a name (optional)" value={d.name} onChange={(name) => setD({ ...d, name })} />
      </Card>
      <Card style={{ gap: space.m }}>
        <Button label={life.money < price ? `You need ${money(price - life.money)} more` : `Order it for ${money(price)}`} disabled={!life.alive || life.money < price} onPress={() => { if (act((s) => orderVehicle(s, model.id, d))) router.back(); }} />
        {price >= 150_000 && <Text style={type.small}>Something this expensive may get noticed.</Text>}
      </Card>
    </Screen>
  );
}
