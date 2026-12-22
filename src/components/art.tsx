import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Polyline, Rect, Stop } from 'react-native-svg';
import { HOUSE_GROUPS, MODELS, type OptionGroup, type Shape } from '@/engine/content/builder.ts';
import { color } from '@/theme/index.ts';
import type { IconName } from './ui.tsx';

export function Chart({ values, height = 72, tint = color.ink, label }: { values: number[]; height?: number; tint?: string; label: string }) {
  const points = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const low = Math.min(...points);
  const high = Math.max(...points);
  const span = high - low || 1;
  const at = points.map((v, i) => `${(i / (points.length - 1)) * 300},${66 - ((v - low) / span) * 58}`);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width="100%" height={height} viewBox="0 0 300 72" preserveAspectRatio="none">
        <Polygon points={`0,72 ${at.join(' ')} 300,72`} fill={tint} opacity={0.12} />
        <Polyline points={at.join(' ')} fill="none" stroke={tint} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </Svg>
    </View>
  );
}

export function BrandMark({ tint, icon, size = 48 }: { tint: string; icon: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon as IconName} size={size * 0.52} color={color.white} />
    </View>
  );
}

const tintOf = (groups: OptionGroup[], group: string, choice: string | undefined, fallback: string) => {
  const options = groups.find((g) => g.id === group)?.options;
  return (options?.find((o) => o.id === choice) ?? options?.[0])?.color ?? fallback;
};

function Wheel({ x, r, kind }: { x: number; r: number; kind: string }) {
  const rim = kind === 'gold' ? '#D9A93C' : '#C9D0DC';
  const spokes = kind === 'turbine' ? 9 : 5;
  return (
    <G>
      <Circle cx={x} cy={128} r={r} fill="#14182B" />
      <Circle cx={x} cy={128} r={r * 0.66} fill={rim} />
      {Array.from({ length: spokes }, (_, i) => {
        const a = (i / spokes) * Math.PI * 2;
        return <Path key={i} d={`M${x} 128 L${x + Math.cos(a) * r * 0.62} ${128 + Math.sin(a) * r * 0.62}`} stroke="#14182B" strokeWidth={spokes > 5 ? 1.6 : 2.6} />;
      })}
      <Circle cx={x} cy={128} r={r * 0.16} fill={rim} />
    </G>
  );
}

const CARS: Partial<Record<Shape, { body: string; glass: string; wheels: [number, number]; r: number; pillar: number; roof: number }>> = {
  hatch: { body: 'M62 128 Q56 108 66 100 L98 94 Q116 66 142 64 L196 64 Q222 66 236 94 L250 100 Q260 108 256 128 Z', glass: 'M110 93 Q124 73 142 72 L194 72 Q212 74 224 93 Z', wheels: [98, 218], r: 17, pillar: 168, roof: 70 },
  suv: { body: 'M48 126 Q42 98 54 90 L88 84 L112 56 Q116 52 124 52 L226 52 Q240 52 246 64 L256 86 Q270 92 270 126 Z', glass: 'M100 83 L118 62 L224 62 Q234 62 238 70 L243 83 Z', wheels: [94, 224], r: 20, pillar: 172, roof: 60 },
  coupe: { body: 'M40 128 Q34 108 50 100 L104 92 Q132 70 170 68 Q214 68 238 92 L268 98 Q280 106 276 128 Z', glass: 'M118 91 Q142 76 170 75 Q200 76 220 91 Z', wheels: [84, 236], r: 18, pillar: 172, roof: 75 },
  hyper: { body: 'M28 130 Q28 114 46 108 L112 94 Q140 76 168 76 Q204 78 226 94 L274 92 L292 84 L290 98 Q296 116 288 130 Z', glass: 'M120 95 Q144 82 168 82 Q190 84 206 96 Z', wheels: [80, 246], r: 19, pillar: 160, roof: 81 },
};

/** A side view that follows the paint, wheels and extras chosen in the configurator. */
export function VehicleArt({ modelId, choices, extras, height = 170 }: { modelId: string; choices: Record<string, string>; extras: string[]; height?: number }) {
  const model = MODELS.find((m) => m.id === modelId);
  if (!model) return null;
  const paint = tintOf(model.groups, 'paint', choices.paint, '#E9E6DC');
  const car = CARS[model.shape];
  const glass = '#22304F';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${model.maker} ${model.name} in your chosen paint`}>
      <Svg width="100%" height={height} viewBox="0 0 320 170">
        {model.shape === 'yacht' ? <Path d="M0 132 Q40 126 80 132 T160 132 T240 132 T320 132 V170 H0 Z" fill="#5FA8C9" /> : model.shape === 'jet' ? <Rect x={0} y={146} width={320} height={24} fill="#C7D0DE" /> : <Ellipse cx={160} cy={147} rx={132} ry={7} fill="#171D3A" opacity={0.18} />}
        {car && (
          <G>
            <Path d={car.body} fill={paint} stroke="#171D3A" strokeOpacity={0.25} />
            <Path d={car.glass} fill={extras.includes('roof') ? '#4C7FA8' : glass} />
            <Path d={`M${car.pillar} ${car.roof} L${car.pillar + 2} 95`} stroke={paint} strokeWidth={5} />
            <Path d={`M${car.pillar + 2} 96 L${car.pillar + 4} 124`} stroke="#171D3A" strokeOpacity={0.3} strokeWidth={1.5} />
            <Path d={`M${car.wheels[0] + 26} 118 L${car.wheels[1] - 26} 116`} stroke="#171D3A" strokeOpacity={0.25} strokeWidth={2} />
            <Rect x={model.shape === 'hyper' ? 40 : model.shape === 'suv' ? 50 : model.shape === 'coupe' ? 46 : 64} y={model.shape === 'suv' ? 96 : 107} width={16} height={5} rx={2.5} fill="#FFF3C4" />
            <Rect x={model.shape === 'hyper' ? 272 : model.shape === 'suv' ? 258 : model.shape === 'coupe' ? 264 : 244} y={model.shape === 'suv' ? 94 : 105} width={13} height={5} rx={2.5} fill="#D8415B" />
            {choices.motor === 'max' && model.shape !== 'hyper' ? <Path d="M232 84 L266 80 L266 85 L236 90 Z" fill="#171D3A" /> : null}
            <Wheel x={car.wheels[0]} r={car.r} kind={choices.wheels ?? 'five'} />
            <Wheel x={car.wheels[1]} r={car.r} kind={choices.wheels ?? 'five'} />
          </G>
        )}
        {model.shape === 'jet' && (
          <G>
            <Path d="M22 104 Q42 78 92 76 L248 76 L278 34 L300 34 L288 80 Q300 92 280 98 L236 116 L70 118 Q30 116 22 104 Z" fill={paint} stroke="#171D3A" strokeOpacity={0.25} />
            <Path d="M34 96 Q46 84 62 82 L66 92 Z" fill={glass} />
            {Array.from({ length: modelId === 'meridian' ? 11 : 6 }, (_, i) => <Rect key={i} x={86 + i * (modelId === 'meridian' ? 13 : 22)} y={88} width={7} height={9} rx={3} fill={glass} />)}
            <Path d="M136 106 L214 106 L186 140 L168 140 Z" fill="#8F9BB0" />
            <Rect x={212} y={62} width={40} height={16} rx={8} fill="#8F9BB0" />
            {extras.includes('tail') ? <Circle cx={284} cy={52} r={6} fill={color.sun} /> : null}
            <Path d="M80 118 V140 M200 118 V140" stroke="#5C6784" strokeWidth={3} />
            <Circle cx={80} cy={142} r={5} fill="#14182B" />
            <Circle cx={200} cy={142} r={5} fill="#14182B" />
          </G>
        )}
        {model.shape === 'yacht' && (
          <G>
            <Path d="M18 100 L300 92 Q292 128 262 138 L62 138 Q34 124 18 100 Z" fill={paint} stroke="#171D3A" strokeOpacity={0.25} />
            <Path d="M96 97 L112 74 L250 74 L262 93 Z" fill="#F7F8FB" />
            <Path d="M128 74 L142 54 L214 54 L228 74 Z" fill="#E7EBF2" />
            <Rect x={116} y={80} width={130} height={8} rx={4} fill={glass} />
            <Rect x={144} y={60} width={68} height={7} rx={3} fill={glass} />
            <Path d="M176 54 V34 M168 40 H186" stroke="#5C6784" strokeWidth={2.5} />
            {extras.includes('helipad') ? <Ellipse cx={62} cy={95} rx={24} ry={4} fill={color.sun} /> : null}
            {extras.includes('pool') ? <Rect x={264} y={88} width={24} height={5} rx={2} fill="#4CB7DB" /> : null}
            {extras.includes('tender') ? <Path d="M278 134 L314 132 L306 142 L284 142 Z" fill={paint} stroke="#171D3A" strokeOpacity={0.4} /> : null}
          </G>
        )}
      </Svg>
    </View>
  );
}

const SCENES: Record<string, { sky: [string, string]; ground: string }> = {
  'plot-suburb': { sky: ['#8EC6E8', '#E8F3F8'], ground: '#8DB06B' },
  'plot-city': { sky: ['#9AB2D6', '#E9EDF5'], ground: '#A9B0BC' },
  'plot-coast': { sky: ['#6FC0DC', '#F8E9CF'], ground: '#E4CD98' },
  'plot-hill': { sky: ['#7FA9D8', '#F3E3CB'], ground: '#7C9A5E' },
  'plot-island': { sky: ['#58B5D6', '#FBE6C4'], ground: '#EAD6A2' },
};

/** The house as designed so far. Size sets its width and floors; choices set everything else. */
export function HouseArt({ plotId, choices, extras, size, height = 190 }: { plotId: string; choices: Record<string, string>; extras: string[]; size: number | null; height?: number }) {
  const scene = SCENES[plotId] ?? SCENES['plot-suburb']!;
  const walls = tintOf(HOUSE_GROUPS, 'walls', choices.walls, '#F3EFE4');
  const roof = tintOf(HOUSE_GROUPS, 'roof', choices.roof, '#B4552F');
  const style = choices.style ?? 'modern';
  const area = size ?? 0;
  const floors = area > 1100 ? 3 : area > 220 ? 2 : 1;
  const w = Math.min(196, 64 + Math.sqrt(area) * 4.6);
  const h = 34 * floors;
  const x = 160 - w / 2;
  const base = 148;
  const top = base - h;
  const columns = Math.max(2, Math.floor(w / 30));
  const fancy = choices.finish === 'lavish';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={size ? 'Your house as designed' : 'An empty plot'}>
      <Svg width="100%" height={height} viewBox="0 0 320 190" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={scene.sky[0]} /><Stop offset="1" stopColor={scene.sky[1]} /></LinearGradient>
        </Defs>
        <Rect width={320} height={190} fill="url(#sky)" />
        <Circle cx={266} cy={36} r={13} fill={color.sun} />
        {plotId === 'plot-city' ? [14, 44, 70, 246, 274, 298].map((bx, i) => <Rect key={bx} x={bx} y={78 - (i % 3) * 18} width={22} height={90} fill="#B7C2D6" />) : null}
        {plotId === 'plot-hill' ? <Path d="M0 130 Q80 70 170 118 T320 100 V190 H0 Z" fill="#A6BD88" /> : null}
        {plotId === 'plot-coast' || plotId === 'plot-island' ? <Rect y={126} width={320} height={30} fill="#3E9DBF" /> : null}
        <Path d={plotId === 'plot-island' ? 'M10 190 Q30 142 160 142 T310 190 Z' : `M0 ${base - 2} H320 V190 H0 Z`} fill={scene.ground} />
        {area > 0 ? (
          <G>
            {extras.includes('garage') ? <G><Rect x={x + w - 2} y={base - 28} width={46} height={28} fill={walls} /><Rect x={x + w + 5} y={base - 21} width={33} height={21} fill="#5C6784" /></G> : null}
            <Rect x={x} y={top} width={w} height={h} fill={walls} />
            {style === 'modern' ? <Rect x={x - 8} y={top - 8} width={w + 16} height={9} fill={roof} />
              : style === 'courtyard' ? <G><Rect x={x - 3} y={top - 10} width={w + 6} height={11} fill={walls} />{Array.from({ length: Math.floor(w / 12) }, (_, i) => <Path key={i} d={`M${x + i * 12} ${top - 10} l6 -8 l6 8 Z`} fill={roof} />)}</G>
              : <Polygon points={`${x - 10},${top} ${160},${top - 36} ${x + w + 10},${top}`} fill={roof} />}
            {extras.includes('solar') ? <Rect x={150 - w / 5} y={style === 'classic' ? top - 14 : top - 13} width={w / 4} height={style === 'classic' ? 9 : 5} fill="#24407A" /> : null}
            {Array.from({ length: floors }, (_, f) => Array.from({ length: columns }, (_, c) => {
              const door = f === 0 && c === Math.floor(columns / 2);
              const wx = x + (w / columns) * (c + 0.5) - 8;
              const wy = base - 34 * (f + 1) + 8;
              if (door) return <G key={`${f}${c}`}>{style === 'courtyard' ? <Path d={`M${wx} ${base} V${wy + 6} Q${wx + 8} ${wy - 6} ${wx + 16} ${wy + 6} V${base} Z`} fill="#5C3A24" /> : <Rect x={wx} y={wy} width={16} height={26} fill={fancy ? '#C6952F' : '#5C3A24'} />}</G>;
              return <Rect key={`${f}${c}`} x={style === 'modern' ? wx - 3 : wx} y={wy} width={style === 'modern' ? 22 : 16} height={16} fill="#FFE7A8" stroke={fancy ? '#C6952F' : '#171D3A'} strokeOpacity={fancy ? 1 : 0.35} strokeWidth={1.5} />;
            }))}
            {extras.includes('helipad') ? <G><Ellipse cx={34} cy={base + 14} rx={24} ry={7} fill="#5C6784" /><Path d={`M28 ${base + 10} v8 M40 ${base + 10} v8 M28 ${base + 14} h12`} stroke="#FFFFFF" strokeWidth={2} /></G> : null}
            {extras.includes('pool') ? <Ellipse cx={206} cy={base + 24} rx={48} ry={9} fill="#4CB7DB" stroke="#FFFFFF" strokeWidth={3} /> : null}
            {extras.includes('garden') ? [x - 26, x - 12, x + w + (extras.includes('garage') ? 56 : 12)].map((tx, i) => <G key={tx}><Rect x={tx - 1.5} y={base - 12} width={3} height={14} fill="#6B4A2C" /><Circle cx={tx} cy={base - 20} r={i === 1 ? 9 : 12} fill="#3F7A48" /></G>) : null}
          </G>
        ) : (
          <G><Path d="M150 148 V118" stroke="#6B4A2C" strokeWidth={4} /><Rect x={130} y={100} width={44} height={22} rx={3} fill="#FFFFFF" /><Path d="M138 108 H166 M138 114 H158" stroke={color.action} strokeWidth={2.5} /></G>
        )}
      </Svg>
    </View>
  );
}
