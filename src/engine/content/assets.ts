import type { AssetKind } from '../types.ts';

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

export const ASSETS: CatalogAsset[] = [
  { id: 'studio', kind: 'property', name: 'City studio', note: 'One room, third floor, good light', icon: 'business', price: 48000, upkeep: 900, growth: 0.03, happiness: 4 },
  { id: 'terrace', kind: 'property', name: 'Terraced house', note: 'Two bedrooms and a small yard', icon: 'home', price: 135000, upkeep: 2200, growth: 0.032, happiness: 7 },
  { id: 'family', kind: 'property', name: 'Family home', note: 'Four bedrooms near a school', icon: 'home', price: 290000, upkeep: 4800, growth: 0.034, happiness: 10 },
  { id: 'villa', kind: 'property', name: 'Hillside villa', note: 'Pool, view, a long driveway', icon: 'diamond', price: 980000, upkeep: 19000, growth: 0.04, happiness: 15 },
  { id: 'scooter', kind: 'vehicle', name: 'Used scooter', note: 'Loud, cheap, always starts', icon: 'bicycle', price: 1400, upkeep: 200, growth: -0.12, happiness: 2 },
  { id: 'hatchback', kind: 'vehicle', name: 'Second-hand hatchback', note: 'High mileage, honest seller', icon: 'car', price: 7500, upkeep: 900, growth: -0.13, happiness: 4 },
  { id: 'suv', kind: 'vehicle', name: 'New SUV', note: 'Seven seats and a warranty', icon: 'car-sport', price: 42000, upkeep: 2100, growth: -0.14, happiness: 7 },
  { id: 'coupe', kind: 'vehicle', name: 'Sports coupé', note: 'Two seats, no excuses', icon: 'speedometer', price: 118000, upkeep: 5200, growth: -0.1, happiness: 12 },
];

export const assetById = (id: string): CatalogAsset => {
  const asset = ASSETS.find((a) => a.id === id);
  if (!asset) throw new Error(`Unknown asset: ${id}`);
  return asset;
};
