import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { HouseArt, VehicleArt } from '@/components/art.tsx';
import { Button, Card, IconBadge, Row, Screen, Section } from '@/components/ui.tsx';
import { ASSETS, assetInfo, isLand } from '@/engine/content/assets.ts';
import { MODELS, PLOTS } from '@/engine/content/builder.ts';
import { DEPOSIT, buyAsset, mortgageBlock, resaleValue, sellAsset, toggleRent } from '@/engine/engine.ts';
import { assetsOf, money, rentFor } from '@/engine/selectors.ts';
import type { GameState, OwnedAsset } from '@/engine/types.ts';
import { useGame } from '@/store/gameStore.ts';
import { radius, space, type } from '@/theme/index.ts';

function Owned({ asset, life }: { asset: OwnedAsset; life: GameState }) {
  const act = useGame((g) => g.act);
  const info = assetInfo(asset);
  const land = isLand(asset);
  const plot = asset.catalogId.startsWith('plot-');
  const model = MODELS.some((m) => m.id === asset.catalogId) && asset.custom;
  return (
    <Card style={{ gap: space.m, overflow: 'hidden' }}>
      {plot && <View style={{ borderRadius: radius.m, overflow: 'hidden' }}><HouseArt height={150} plotId={asset.catalogId} choices={asset.custom?.choices ?? {}} extras={asset.custom?.extras ?? []} size={asset.custom?.size ?? null} /></View>}
      {model && <VehicleArt height={130} modelId={asset.catalogId} choices={asset.custom!.choices} extras={asset.custom!.extras} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        {!plot && !model && <IconBadge name={info.icon} />}
        <View style={{ flex: 1 }}>
          <Text style={type.item}>{info.name}</Text>
          <Text style={type.small}>Worth {money(asset.value)}, {money(info.upkeep)} a year to run</Text>
          {asset.mortgage && <Text style={type.small}>{money(asset.mortgage.left)} left on the mortgage</Text>}
          {asset.rentedOut && <Text style={type.small}>Rented out for {money(rentFor(asset))} a year</Text>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {land && <Button label="Design a house" disabled={!life.alive} onPress={() => router.push({ pathname: '/build/[id]', params: { id: asset.id } })} />}
        {asset.kind === 'property' && !land && <Button label={asset.rentedOut ? 'End the tenancy' : `Rent out for ${money(rentFor(asset))}`} tone="plain" disabled={!life.alive} onPress={() => act((s) => toggleRent(s, asset.id))} />}
        <Button label={`Sell for ${money(resaleValue(asset.value))}`} tone="danger" accessibilityLabel={`Sell ${info.name}`} disabled={!life.alive} onPress={() => act((s) => sellAsset(s, asset.id))} />
      </View>
    </Card>
  );
}

export default function AssetsScreen() {
  const params = useLocalSearchParams<{ kind: string }>();
  const kind = params.kind === 'vehicle' ? 'vehicle' : 'property';
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return <Redirect href="/new-life" />;
  const owned = assetsOf(life, kind);
  const ready = ASSETS.filter((a) => a.kind === kind);
  const off = !life.alive || life.age < 18;

  return (
    <Screen back title={kind === 'property' ? 'Properties' : 'Garage'} subtitle={`${money(life.money)} in cash${life.age < 18 ? '. You can buy from age 18.' : ''}`}>
      {owned.map((a) => <Owned key={a.id} asset={a} life={life} />)}

      {kind === 'property' ? (
        <>
          <Section title="Land to build on">
            <Card style={{ paddingVertical: 4 }}>
              {PLOTS.map((p, i) => (
                <Row key={p.id} last={i === PLOTS.length - 1} icon="map" tint="#177A56" title={p.name} detail={`${p.note}. ${money(p.price)}.`}>
                  <Button label="Buy" accessibilityLabel={`Buy ${p.name}`} disabled={off || life.money < p.price} onPress={() => act((s) => buyAsset(s, p.id))} />
                </Row>
              ))}
            </Card>
          </Section>
          <Section title="Homes for sale">
            {ready.map((a) => {
              const refusal = mortgageBlock(life, a.price);
              return (
                <Card key={a.id} style={{ gap: space.m }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                    <IconBadge name={a.icon} />
                    <View style={{ flex: 1 }}>
                      <Text style={type.item}>{a.name}, {money(a.price)}</Text>
                      <Text style={type.small}>{a.note}. {money(a.upkeep)} a year to run.</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
                    <Button label="Pay in full" accessibilityLabel={`Buy ${a.name} in full`} disabled={off || life.money < a.price} onPress={() => act((s) => buyAsset(s, a.id))} />
                    <Button label={`Mortgage, ${money(a.price * DEPOSIT)} down`} tone="plain" disabled={off || refusal !== null} onPress={() => act((s) => buyAsset(s, a.id, true))} />
                  </View>
                  {!off && refusal && <Text style={type.small}>Mortgage: {refusal[0]!.toLowerCase() + refusal.slice(1)}.</Text>}
                </Card>
              );
            })}
          </Section>
        </>
      ) : (
        <>
          <Section title="Showroom">
            {MODELS.map((m) => (
              <Card key={m.id} style={{ gap: space.s }}>
                <VehicleArt height={120} modelId={m.id} choices={{ paint: m.shape === 'hatch' ? 'lagoon' : m.shape === 'suv' ? 'fern' : m.shape === 'coupe' ? 'clay' : m.shape === 'hyper' ? 'savanna' : 'chalk' }} extras={[]} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                  <View style={{ flex: 1 }}>
                    <Text style={type.item}>{m.maker} {m.name}</Text>
                    <Text style={type.small}>From {money(m.base)}</Text>
                  </View>
                  <Button label="Customise" accessibilityLabel={`Customise ${m.name}`} disabled={off} onPress={() => router.push({ pathname: '/design/[model]', params: { model: m.id } })} />
                </View>
              </Card>
            ))}
          </Section>
          <Section title="Second-hand">
            <Card style={{ paddingVertical: 4 }}>
              {ready.map((a, i) => (
                <Row key={a.id} last={i === ready.length - 1} icon={a.icon} title={a.name} detail={`${a.note}. ${money(a.price)}.`}>
                  <Button label="Buy" accessibilityLabel={`Buy ${a.name}`} disabled={off || life.money < a.price} onPress={() => act((s) => buyAsset(s, a.id))} />
                </Row>
              ))}
            </Card>
          </Section>
        </>
      )}
    </Screen>
  );
}
