import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Screen } from '@/components/ui.tsx';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

export default function LivesScreen() {
  const { lives, life, openLife, deleteLife, refreshLives } = useGame();
  const [confirming, setConfirming] = useState<string | null>(null);
  useEffect(() => {
    void refreshLives();
  }, [refreshLives]);

  return (
    <Screen back title="Saved lives" subtitle="The game saves after everything you do.">
      <Button label="Start a new life" onPress={() => router.push('/new-life')} />
      <View style={{ gap: space.m }}>
        {lives.map((l) => (
          <Card key={l.id} style={{ gap: space.m }}>
            <View>
              <Text style={type.item}>{l.name}</Text>
              <Text style={type.small}>{l.alive ? `Age ${l.age}` : `Lived to ${l.age}`}{l.id === life?.id ? ', playing now' : ''}</Text>
            </View>
            {confirming === l.id ? (
              <View style={{ gap: space.s }}>
                <Text style={type.body}>Delete this life? It cannot be brought back.</Text>
                <View style={styles.actions}>
                  <Button label="Delete life" tone="danger" onPress={() => { setConfirming(null); void deleteLife(l.id); }} />
                  <Button label="Keep it" tone="plain" onPress={() => setConfirming(null)} />
                </View>
              </View>
            ) : (
              <View style={styles.actions}>
                <Button label={l.id === life?.id ? 'Continue' : 'Open'} tone="plain" accessibilityLabel={`Open ${l.name}`} onPress={async () => { if (l.id === life?.id || (await openLife(l.id))) router.dismissTo('/'); }} />
                <Button label="Delete" tone="danger" accessibilityLabel={`Delete ${l.name}`} onPress={() => setConfirming(l.id)} />
              </View>
            )}
          </Card>
        ))}
        {lives.length === 0 && <Text style={type.body}>No saved lives yet.</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { flexDirection: 'row', gap: space.s } });
