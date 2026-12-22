import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { color, font, radius, space, type } from '@/theme/index.ts';

export function Field({ label, value, onChange, placeholder, maxLength = 28 }: { label: string; value: string; onChange: (text: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.small}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={color.inkSoft} maxLength={maxLength} style={styles.input} />
    </View>
  );
}

export interface ChipOption<T> { id: T; label: string; detail?: string; color?: string; disabled?: boolean }

export function Chips<T extends string | number>({ label, options, value, onChange, disabled = false }: { label: string; options: ChipOption<T>[]; value: T | null; onChange: (id: T) => void; disabled?: boolean }) {
  return (
    <View style={{ gap: space.s }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={type.small}>{label}</Text>
      <View style={styles.wrap}>
        {options.map((o) => {
          const on = o.id === value;
          const off = disabled || o.disabled;
          return (
            <Pressable key={String(o.id)} accessibilityRole="radio" accessibilityLabel={o.detail ? `${o.label}, ${o.detail}` : o.label} accessibilityState={{ checked: on, disabled: off }} disabled={off} onPress={() => onChange(o.id)} style={[styles.chip, on && styles.chipOn, off && !on && { opacity: 0.5 }]}>
              {o.color ? <View style={[styles.swatch, { backgroundColor: o.color }]} /> : null}
              <View>
                <Text style={[styles.chipText, on && { color: color.white }]}>{o.label}</Text>
                {o.detail ? <Text style={[styles.chipDetail, on && { color: color.white }]}>{o.detail}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Toggles({ label, options, value, onChange }: { label: string; options: ChipOption<string>[]; value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <View style={{ gap: space.s }}>
      <Text style={type.small}>{label}</Text>
      <View style={styles.wrap}>
        {options.map((o) => {
          const on = value.includes(o.id);
          return (
            <Pressable key={o.id} accessibilityRole="checkbox" accessibilityLabel={o.detail ? `${o.label}, ${o.detail}` : o.label} accessibilityState={{ checked: on }} onPress={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])} style={[styles.chip, on && styles.chipOn]}>
              <Ionicons name={on ? 'checkmark' : 'add'} size={16} color={on ? color.white : color.ink} />
              <View>
                <Text style={[styles.chipText, on && { color: color.white }]}>{o.label}</Text>
                {o.detail ? <Text style={[styles.chipDetail, on && { color: color.white }]}>{o.detail}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Stepper({ label, value, display, step, min, max, onChange, detail, disabled }: { label: string; value: number; display: string; step: number; min: number; max: number; onChange: (n: number) => void; detail?: string; disabled?: boolean }) {
  const move = (by: number) => onChange(Math.max(min, Math.min(max, value + by)));
  const knob = (by: number, name: 'remove' | 'add', words: string) => {
    const off = disabled || (by < 0 ? value <= min : value >= max);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${words} ${label}`} accessibilityState={{ disabled: off }} disabled={off} onPress={() => move(by)} style={({ pressed }) => [styles.knob, off && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}>
        <Ionicons name={name} size={20} color={color.ink} />
      </Pressable>
    );
  };
  return (
    <View style={styles.stepper}>
      <View style={{ flex: 1 }}>
        <Text style={type.item}>{label}</Text>
        {detail ? <Text style={type.small}>{detail}</Text> : null}
      </View>
      {knob(-step, 'remove', 'Lower')}
      <Text style={styles.value} accessibilityLabel={`${label} ${display}`}>{display}</Text>
      {knob(step, 'add', 'Raise')}
    </View>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <View style={styles.stat}>
      <Text style={type.small}>{label}</Text>
      <Text style={[styles.statValue, tone && { color: color[tone] }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}
export function Stats({ children }: { children: React.ReactNode }) {
  return <View style={styles.stats}>{children}</View>;
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.s, backgroundColor: color.sunk, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.m, fontFamily: font.bodyBold, fontSize: 16, color: color.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.m, backgroundColor: color.sunk },
  chipOn: { backgroundColor: color.ink },
  chipText: { fontFamily: font.bodyBold, fontSize: 14, lineHeight: 19, color: color.ink },
  chipDetail: { fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.inkSoft },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#00000022' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 60 },
  knob: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.sunk, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 62, textAlign: 'center', fontFamily: font.displaySemi, fontSize: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.m, rowGap: space.m },
  stat: { flexGrow: 1, flexBasis: '28%', minWidth: 84 },
  statValue: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 25, color: color.ink, fontVariant: ['tabular-nums'] },
});
