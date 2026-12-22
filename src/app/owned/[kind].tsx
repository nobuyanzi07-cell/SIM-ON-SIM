import { Redirect, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Button, Card, Row, Screen, Section } from '@/components/ui.tsx';
import { ASSETS, assetById } from '@/engine/content/assets.ts';
import { buyAsset, resaleValue, sellAsset } from '@/engine/engine.ts';
import { assetsOf, formatMoney } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { type } from '@/theme/index.ts';

export default function AssetsScreen() {
  const params = useLocalSearchParams<{ kind: string }>();
  const kind = params.kind === 'vehicle' ? 'vehicle' : 'property';
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return <Redirect href="/new-life" />;
  const owned = assetsOf(life, kind);
  const market = ASSETS.filter((a) => a.kind === kind);

  return (
    <Screen back title={kind === 'property' ? 'Properties' : 'Vehicles'} subtitle={`${formatMoney(life.money)} in cash`}>
      <Section title="Yours">
        {owned.length === 0 ? (
          <Card><Text style={type.body}>{kind === 'property' ? 'You do not own a home yet. Owning one ends your rent.' : 'You do not own a vehicle yet.'}</Text></Card>
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {owned.map((a, i) => {
              const item = assetById(a.catalogId);
              return (
                <Row key={a.id} last={i === owned.length - 1} icon={item.icon} title={item.name} detail={`Worth ${formatMoney(a.value)}. Sells for ${formatMoney(resaleValue(a.value))}.`}>
                  <Button label="Sell" tone="danger" accessibilityLabel={`Sell ${item.name}`} disabled={!life.alive} onPress={() => act((s) => sellAsset(s, a.id))} />
                </Row>
              );
            })}
          </Card>
        )}
      </Section>
      <Section title="For sale">
        <Card style={{ paddingVertical: 4 }}>
          {market.map((a, i) => (
            <Row key={a.id} last={i === market.length - 1} icon={a.icon} title={a.name} detail={`${a.note}. ${formatMoney(a.price)}, then ${formatMoney(a.upkeep)} a year.`}>
              <Button label="Buy" accessibilityLabel={`Buy ${a.name}`} disabled={!life.alive || life.age < 18 || life.money < a.price} onPress={() => act((s) => buyAsset(s, a.id))} />
            </Row>
          ))}
        </Card>
        {life.age < 18 && <Text style={type.small}>You can buy from age 18.</Text>}
      </Section>
    </Screen>
  );
}
