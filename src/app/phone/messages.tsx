import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Screen } from '@/components/ui.tsx';
import { messages, reply } from '@/engine/family.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

export default function MessagesScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return <Redirect href="/new-life" />;
  const list = life.age >= 10 ? messages(life) : [];
  return (
    <Screen back title="Messages">
      {list.length === 0 && <Card><Text style={type.body}>{life.age < 10 ? 'You are too young for messages. Try again at 10.' : 'No messages. Spend time with people and they will write.'}</Text></Card>}
      {list.map((m) => (
        <Card key={m.personId} style={{ gap: space.m }}>
          <Text style={type.item}>{m.name}</Text>
          <View style={styles.bubble}><Text style={type.body}>{m.text}</Text></View>
          {m.answered ? <Text style={type.small}>Answered this year</Text> : (
            <View style={{ flexDirection: 'row', gap: space.s }}>
              <Button label="Reply warmly" accessibilityLabel={`Reply warmly to ${m.name}`} tone="plain" disabled={!life.alive} onPress={() => act((s) => reply(s, m.personId, true))} />
              <Button label="“k”" accessibilityLabel={`Reply k to ${m.name}`} tone="plain" disabled={!life.alive} onPress={() => act((s) => reply(s, m.personId, false))} />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ bubble: { alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: color.sunk, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10 } });
