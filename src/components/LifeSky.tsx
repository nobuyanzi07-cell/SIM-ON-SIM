import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { lifeStage } from '@/engine/selectors.ts';
import { color, font } from '@/theme/index.ts';
import { skyFor } from '@/theme/sky.ts';

const DOTS = 25;
const FULL_LIFE = 100;
const ARC_HEIGHT = 116;

/** The sun crosses the sky once per life. Its position is the character's age. */
export function LifeSky({ age, alive, topInset, children }: { age: number; alive: boolean; topInset: number; children?: React.ReactNode }) {
  const [width, setWidth] = useState(0);
  const point = (t: number) => {
    const radiusX = Math.min(width - 72, 420) / 2;
    const angle = Math.PI * (1 - t);
    return { x: width / 2 + Math.cos(angle) * radiusX, y: ARC_HEIGHT - Math.sin(angle) * (ARC_HEIGHT - 14) };
  };
  const progress = Math.min(age / FULL_LIFE, 1);
  const sun = point(progress);
  const night = age >= 85 || !alive;
  return (
    <LinearGradient colors={skyFor(alive ? age : 95)} style={[styles.sky, { paddingTop: topInset }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {children}
      <View style={styles.arc}>
        {width > 0 && (
          <>
            {Array.from({ length: DOTS }, (_, i) => {
              const t = i / (DOTS - 1);
              const p = point(t);
              return <View key={i} style={[styles.dot, { left: p.x - 2, top: p.y - 2, opacity: t <= progress ? 0.95 : 0.35 }]} />;
            })}
            <View style={[styles.glow, { left: sun.x - 22, top: sun.y - 22 }]} />
            <View style={[styles.sun, { left: sun.x - 12, top: sun.y - 12, backgroundColor: night ? '#F3F0DF' : color.sun }]} />
          </>
        )}
        <View style={styles.ageBlock} accessible accessibilityLabel={alive ? `Age ${age}, ${lifeStage(age)}` : `Lived to ${age}`}>
          <Text style={styles.age}>{age}</Text>
          <Text style={styles.stage}>{alive ? lifeStage(age) : 'years lived'}</Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  sky: { paddingBottom: 72 },
  arc: { height: ARC_HEIGHT + 26 },
  dot: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: color.white },
  glow: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF33' },
  sun: { position: 'absolute', width: 24, height: 24, borderRadius: 12 },
  ageBlock: { position: 'absolute', left: 0, right: 0, top: 34, alignItems: 'center' },
  age: { fontFamily: font.display, fontSize: 68, lineHeight: 76, color: color.white, fontVariant: ['tabular-nums'], includeFontPadding: false },
  stage: { fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: color.white },
});
