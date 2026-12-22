import type { AssetKind, OwnedAsset } from '../types.ts';
import { MODELS, PLOTS } from './builder.ts';

export interface CatalogAsset {
  id: string;
  kind: AssetKind;
  name: string;
  note: string;
  icon: string;
  price: number;
  /** Yearly running cost. */
  upkeep: number;
  /** Average yearly change in value: 0.03 is +3%. */
  growth: number;
  happiness: number;
}

/** Things bought as they are. Land and optioned vehicles are in builder.ts. */
export const ASSETS: CatalogAsset[] = [
  { id: 'studio', kind: 'property', name: 'City studio', note: 'One room, third floor, good light', icon: 'business', price: 48000, upkeep: 900, growth: 0.03, happiness: 4 },
  { id: 'terrace', kind: 'property', name: 'Terraced house', note: 'Two bedrooms and a small yard', icon: 'home', price: 135000, upkeep: 2200, growth: 0.032, happiness: 7 },
  { id: 'family', kind: 'property', name: 'Family home', note: 'Four bedrooms near a school', icon: 'home', price: 290000, upkeep: 4800, growth: 0.034, happiness: 10 },
  { id: 'villa', kind: 'property', name: 'Hillside villa', note: 'Pool, view, a long driveway', icon: 'home', price: 980000, upkeep: 19000, growth: 0.04, happiness: 15 },
  { id: 'scooter', kind: 'vehicle', name: 'Used scooter', note: 'Loud, cheap, always starts', icon: 'bicycle', price: 1400, upkeep: 200, growth: -0.12, happiness: 2 },
  { id: 'hatchback', kind: 'vehicle', name: 'Second-hand hatchback', note: 'High mileage, honest seller', icon: 'car', price: 7500, upkeep: 900, growth: -0.13, happiness: 4 },
];

const LAND: CatalogAsset[] = PLOTS.map((p) => ({
  id: p.id, kind: 'property', name: p.name, note: p.note, icon: 'map', price: p.price, upkeep: Math.round(p.price * 0.003), growth: 0.035, happiness: 2,
}));
const VEHICLES: CatalogAsset[] = MODELS.map((m) => ({
  id: m.id, kind: m.kind, name: `${m.maker} ${m.name}`, note: m.maker, icon: m.icon, price: m.base, upkeep: Math.round(m.base * m.upkeepShare), growth: m.growth, happiness: m.happiness,
}));
/** Kept so that vehicles in old saves still load. */
const RETIRED: CatalogAsset[] = [
  { id: 'suv', kind: 'vehicle', name: 'New SUV', note: '', icon: 'car-sport', price: 42000, upkeep: 2100, growth: -0.14, happiness: 7 },
  { id: 'coupe', kind: 'vehicle', name: 'Sports coupé', note: '', icon: 'speedometer', price: 118000, upkeep: 5200, growth: -0.1, happiness: 12 },
];
const ALL = [...ASSETS, ...LAND, ...VEHICLES, ...RETIRED];

export const assetById = (id: string): CatalogAsset => {
  const asset = ALL.find((a) => a.id === id);
  if (!asset) throw new Error(`Unknown asset: ${id}`);
  return asset;
};

export const isLand = (asset: OwnedAsset) => asset.catalogId.startsWith('plot-') && !asset.custom;

/** Name, icon and running cost of something owned, using the player's own design when there is one. */
export function assetInfo(asset: OwnedAsset) {
  const base = assetById(asset.catalogId);
  if (!asset.custom) return base;
  return { ...base, name: asset.custom.name, icon: asset.kind === 'property' ? 'home' : base.icon, upkeep: asset.custom.upkeep, happiness: asset.custom.happiness };
}
