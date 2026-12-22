import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card } from '@/components/ui.tsx';
import { CITIES } from '@/engine/content/names.ts';
import { randomIdentity } from '@/engine/engine.ts';
import type { Gender } from '@/engine/types.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, font, radius, space, type } from '@/theme/index.ts';
import { skyFor } from '@/theme/sky.ts';

const roll = () => randomIdentity(Math.floor(Math.random() * 0x7fffffff));

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.choice, selected && styles.choiceOn]}>
      <Text style={[styles.choiceText, selected && { color: color.white }]}>{label}</Text>
    </Pressable>
  );
}

export default function NewLifeScreen() {
  const [who, setWho] = useState(roll);
  const [busy, setBusy] = useState(false);
  const newLife = useGame((g) => g.newLife);
  const hasSaves = useGame((g) => g.lives.length > 0);
  const insets = useSafeAreaInsets();
  const ready = who.firstName.trim() !== '' && who.lastName.trim() !== '';

  const begin = async () => {
    setBusy(true);
    const created = await newLife(who);
    setBusy(false);
    if (created) router.dismissTo('/');
  };

  return (
    <LinearGradient colors={skyFor(0)} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
          <View style={{ gap: space.s }}>
            <Text accessibilityRole="header" style={styles.title}>Ultimate Life Simulator</Text>
            <Text style={styles.lead}>One life, one day of sky. Choose who wakes up.</Text>
          </View>
          <Card style={{ gap: space.l }}>
            <View style={styles.field}>
              <Text style={type.small}>First name</Text>
              <TextInput accessibilityLabel="First name" value={who.firstName} maxLength={20} onChangeText={(firstName) => setWho({ ...who, firstName })} style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={type.small}>Last name</Text>
              <TextInput accessibilityLabel="Last name" value={who.lastName} maxLength={20} onChangeText={(lastName) => setWho({ ...who, lastName })} style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={type.small}>Sex</Text>
              <View style={styles.choices}>
                {(['female', 'male'] as Gender[]).map((g) => <Choice key={g} label={g === 'female' ? 'Female' : 'Male'} selected={who.gender === g} onPress={() => setWho({ ...who, gender: g })} />)}
              </View>
            </View>
            <View style={styles.field}>
              <Text style={type.small}>Born in</Text>
              <View style={styles.choices}>
                {CITIES.map((city) => <Choice key={city} label={city} selected={who.city === city} onPress={() => setWho({ ...who, city })} />)}
              </View>
            </View>
            <Button label="Surprise me" tone="plain" onPress={() => setWho(roll())} />
            <Button label={busy ? 'Starting…' : 'Be born'} disabled={!ready || busy} onPress={() => void begin()} />
          </Card>
          {hasSaves && <Button label="Saved lives" tone="plain" onPress={() => router.push('/lives')} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.l, gap: space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontFamily: font.display, fontSize: 36, lineHeight: 42, color: color.white },
  lead: { fontFamily: font.body, fontSize: 16, lineHeight: 23, color: color.white },
  field: { gap: 6 },
  input: { minHeight: 48, borderRadius: radius.s, backgroundColor: color.sunk, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.m, fontFamily: font.bodyBold, fontSize: 16, color: color.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  choice: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: color.sunk, justifyContent: 'center' },
  choiceOn: { backgroundColor: color.ink },
  choiceText: { fontFamily: font.bodyBold, fontSize: 14, color: color.ink },
});
