import type { AssetKind } from '../types.ts';

export interface Option {
  id: string;
  label: string;
  /** Added to the price as a share of the base price. */
  share: number;
  color?: string;
}
export interface OptionGroup {
  id: string;
  label: string;
  options: Option[];
}
export interface Extra {
  id: string;
  label: string;
  price: number;
}

export type Shape = 'hatch' | 'suv' | 'coupe' | 'hyper' | 'jet' | 'yacht' | 'house';

export interface Model {
  id: string;
  kind: AssetKind;
  shape: Shape;
  name: string;
  maker: string;
  icon: string;
  base: number;
  upkeepShare: number;
  growth: number;
  happiness: number;
  groups: OptionGroup[];
  extras: Extra[];
}

const paint = (share: number): OptionGroup => ({
  id: 'paint', label: 'Paint', options: [
    { id: 'chalk', label: 'Chalk', share: 0, color: '#E9E6DC' },
    { id: 'ink', label: 'Ink', share: 0, color: '#1D2340' },
    { id: 'savanna', label: 'Savanna', share, color: '#D79A3A' },
    { id: 'clay', label: 'Clay red', share, color: '#B23A24' },
    { id: 'lagoon', label: 'Lagoon', share, color: '#1F7F8C' },
    { id: 'fern', label: 'Fern', share, color: '#2F6B45' },
    { id: 'lilac', label: 'Lilac', share: share * 2, color: '#9A86C8' },
  ],
});
const wheels: OptionGroup = { id: 'wheels', label: 'Wheels', options: [
  { id: 'five', label: 'Five-spoke', share: 0 }, { id: 'turbine', label: 'Turbine', share: 0.03 }, { id: 'gold', label: 'Forged gold', share: 0.07 },
] };
const cabin: OptionGroup = { id: 'cabin', label: 'Interior', options: [
  { id: 'cloth', label: 'Woven cloth', share: 0 }, { id: 'leather', label: 'Tan leather', share: 0.06 }, { id: 'bespoke', label: 'Hand-stitched', share: 0.16 },
] };
const motor: OptionGroup = { id: 'motor', label: 'Power', options: [
  { id: 'standard', label: 'Standard', share: 0 }, { id: 'sport', label: 'Sport', share: 0.12 }, { id: 'max', label: 'Maximum', share: 0.28 },
] };
const carExtras = (base: number): Extra[] => [
  { id: 'sound', label: 'Studio sound', price: Math.round(base * 0.03) },
  { id: 'roof', label: 'Glass roof', price: Math.round(base * 0.04) },
  { id: 'plate', label: 'Private number plate', price: 2500 },
];
const travel = (labels: [string, string, string]): OptionGroup => ({ id: 'cabin', label: 'Cabin', options: [
  { id: 'club', label: labels[0], share: 0 }, { id: 'lounge', label: labels[1], share: 0.08 }, { id: 'suite', label: labels[2], share: 0.18 },
] });

const car = (id: string, shape: Shape, name: string, maker: string, base: number, happiness: number, growth: number): Model => ({
  id, kind: 'vehicle', shape, name, maker, icon: 'car-sport', base, happiness, growth, upkeepShare: 0.04,
  groups: [paint(0.02), wheels, cabin, motor], extras: carExtras(base),
});

export const MODELS: Model[] = [
  car('pebble', 'hatch', 'Pebble', 'Tamarind Motors', 24000, 5, -0.13),
  car('ridge', 'suv', 'Ridge 7', 'Tamarind Motors', 68000, 8, -0.13),
  car('aria', 'coupe', 'Aria GT', 'Falconet', 165000, 12, -0.09),
  car('vanta', 'hyper', 'Volant One', 'Falconet', 2_100_000, 18, 0.02),
  { id: 'swift', kind: 'vehicle', shape: 'jet', name: 'Swift 6', maker: 'Alder Air', icon: 'airplane', base: 5_200_000, upkeepShare: 0.07, growth: -0.06, happiness: 16,
    groups: [paint(0.01), travel(['Club seats', 'Lounge', 'Lounge and bed'])],
    extras: [{ id: 'wifi', label: 'Satellite internet', price: 180000 }, { id: 'shower', label: 'Shower', price: 350000 }, { id: 'tail', label: 'Your initials on the tail', price: 20000 }] },
  { id: 'meridian', kind: 'vehicle', shape: 'jet', name: 'Meridian', maker: 'Alder Air', icon: 'airplane', base: 58_000_000, upkeepShare: 0.06, growth: -0.05, happiness: 20,
    groups: [paint(0.01), travel(['Boardroom', 'Lounge and suite', 'Full apartment'])],
    extras: [{ id: 'wifi', label: 'Satellite internet', price: 400000 }, { id: 'cinema', label: 'Cinema', price: 900000 }, { id: 'tail', label: 'Your initials on the tail', price: 20000 }] },
  { id: 'sable', kind: 'vehicle', shape: 'yacht', name: 'Sable 40', maker: 'Lantern Yachts', icon: 'boat', base: 14_000_000, upkeepShare: 0.09, growth: -0.07, happiness: 18,
    groups: [paint(0.01), travel(['Four cabins', 'Six cabins', 'Owner\u2019s deck'])],
    extras: [{ id: 'pool', label: 'Deck pool', price: 600000 }, { id: 'tender', label: 'Matching speedboat', price: 280000 }, { id: 'helipad', label: 'Helipad', price: 1_100_000 }] },
];

export const PLOTS = [
  { id: 'plot-suburb', name: 'Suburban plot', note: 'Quarter acre, quiet road', price: 42000, max: 350, factor: 1 },
  { id: 'plot-city', name: 'City corner plot', note: 'Tight, central, expensive', price: 190000, max: 500, factor: 1.15 },
  { id: 'plot-coast', name: 'Coastal plot', note: 'Sea on one side', price: 620000, max: 900, factor: 1.25 },
  { id: 'plot-hill', name: 'Hill estate', note: 'Twenty acres and a gate', price: 1_800_000, max: 2000, factor: 1.3 },
  { id: 'plot-island', name: 'Private island', note: 'Bring your own boat', price: 16_000_000, max: 4000, factor: 1.45 },
] as const;

export const HOUSE_GROUPS: OptionGroup[] = [
  { id: 'style', label: 'Style', options: [
    { id: 'modern', label: 'Modern', share: 0.08 }, { id: 'courtyard', label: 'Coastal courtyard', share: 0.05 }, { id: 'classic', label: 'Classic gable', share: 0 },
  ] },
  { id: 'walls', label: 'Walls', options: [
    { id: 'lime', label: 'White lime', share: 0, color: '#F3EFE4' }, { id: 'coral', label: 'Coral stone', share: 0.04, color: '#E3B79A' },
    { id: 'brick', label: 'Red brick', share: 0.03, color: '#A9553B' }, { id: 'timber', label: 'Dark timber', share: 0.05, color: '#5C4433' }, { id: 'sage', label: 'Sage', share: 0.01, color: '#9DB09A' },
  ] },
  { id: 'roof', label: 'Roof', options: [
    { id: 'tile', label: 'Clay tile', share: 0, color: '#B4552F' }, { id: 'slate', label: 'Slate', share: 0.03, color: '#434B60' }, { id: 'thatch', label: 'Thatch', share: 0.02, color: '#B08D4F' }, { id: 'copper', label: 'Copper', share: 0.09, color: '#4F9A86' },
  ] },
  { id: 'finish', label: 'Finish', options: [
    { id: 'simple', label: 'Simple', share: 0 }, { id: 'fine', label: 'Fine', share: 0.6 }, { id: 'lavish', label: 'Lavish', share: 2 },
  ] },
];
export const HOUSE_EXTRAS: Extra[] = [
  { id: 'pool', label: 'Swimming pool', price: 45000 },
  { id: 'garden', label: 'Landscaped garden', price: 22000 },
  { id: 'garage', label: 'Six-car garage', price: 60000 },
  { id: 'solar', label: 'Solar roof', price: 18000 },
  { id: 'gym', label: 'Home gym', price: 30000 },
  { id: 'cinema', label: 'Cinema', price: 75000 },
  { id: 'helipad', label: 'Helipad', price: 400000 },
];
export const COST_PER_M2 = 850;
