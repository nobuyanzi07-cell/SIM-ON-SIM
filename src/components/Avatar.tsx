import { StyleSheet, View } from 'react-native';
import type { GameState } from '@/engine/types.ts';

const SKIN = ['#F2CDB0', '#DDA77F', '#B97C52', '#8C5636', '#5F3823'];
const HAIR = ['#1E1715', '#3B2418', '#4A2A18', '#7A2418', '#2A2A33'];

/** A small portrait drawn from views. Hair greys with age and the mouth follows happiness. */
export function Avatar({ life, size = 72 }: { life: GameState; size?: number }) {
  const { character, age, stats } = life;
  const u = size / 72;
  const skin = SKIN[character.appearance.skin % SKIN.length];
  const hair = age >= 72 ? '#E4E6EA' : age >= 55 ? '#9A9DA6' : HAIR[character.appearance.hair % HAIR.length];
  const long = character.gender === 'female' && age >= 4;
  const mood = stats.happiness >= 60 ? 'up' : stats.happiness >= 35 ? 'flat' : 'down';
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.3 }]} accessible={false}>
      {long && <View style={{ position: 'absolute', top: 12 * u, width: 48 * u, height: 50 * u, borderRadius: 22 * u, backgroundColor: hair }} />}
      <View style={{ position: 'absolute', top: 57 * u, width: 58 * u, height: 40 * u, borderRadius: 20 * u, backgroundColor: '#2F63D9' }} />
      <View style={{ position: 'absolute', top: 44 * u, width: 14 * u, height: 18 * u, borderRadius: 6 * u, backgroundColor: skin }} />
      <View style={{ position: 'absolute', top: 15 * u, width: 36 * u, height: 40 * u, borderRadius: 18 * u, backgroundColor: skin, overflow: 'hidden', alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: 0, width: 40 * u, height: (age < 2 ? 5 : 12) * u, borderBottomLeftRadius: 14 * u, borderBottomRightRadius: 6 * u, backgroundColor: hair }} />
        <View style={{ position: 'absolute', top: 20 * u, left: 9 * u, width: 4 * u, height: 4 * u, borderRadius: 2 * u, backgroundColor: '#171D3A' }} />
        <View style={{ position: 'absolute', top: 20 * u, right: 9 * u, width: 4 * u, height: 4 * u, borderRadius: 2 * u, backgroundColor: '#171D3A' }} />
        <View
          style={{
            position: 'absolute',
            top: (mood === 'down' ? 31 : 28) * u,
            width: 12 * u,
            height: mood === 'flat' ? 2 * u : 5 * u,
            backgroundColor: '#171D3A',
            borderBottomLeftRadius: mood === 'up' ? 6 * u : 0,
            borderBottomRightRadius: mood === 'up' ? 6 * u : 0,
            borderTopLeftRadius: mood === 'down' ? 6 * u : 0,
            borderTopRightRadius: mood === 'down' ? 6 * u : 0,
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: '#FFDF9E', overflow: 'hidden', alignItems: 'center' },
});
