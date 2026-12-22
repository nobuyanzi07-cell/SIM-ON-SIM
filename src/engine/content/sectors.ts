import type { SectorId } from '../types.ts';

export interface Sector {
  id: SectorId;
  name: string;
  icon: string;
  setup: number;
  startStaff: number;
  /** Yearly sales one person can bring in when demand is full. */
  sales: number;
  wage: number;
  maxStaff: number;
  /** How strongly the economy moves this sector. */
  beta: number;
}

export const SECTORS: Sector[] = [
  { id: 'food', name: 'Food', icon: 'restaurant', setup: 35000, startStaff: 4, sales: 72000, wage: 26000, maxStaff: 12000, beta: 0.8 },
  { id: 'fashion', name: 'Fashion', icon: 'shirt', setup: 45000, startStaff: 4, sales: 84000, wage: 29500, maxStaff: 9000, beta: 1.1 },
  { id: 'media', name: 'Media', icon: 'film', setup: 60000, startStaff: 5, sales: 98000, wage: 38000, maxStaff: 6000, beta: 1 },
  { id: 'software', name: 'Software', icon: 'code-slash', setup: 90000, startStaff: 5, sales: 175000, wage: 72000, maxStaff: 15000, beta: 1.3 },
  { id: 'transport', name: 'Transport', icon: 'bus', setup: 160000, startStaff: 8, sales: 96000, wage: 36000, maxStaff: 15000, beta: 1 },
  { id: 'construction', name: 'Construction', icon: 'construct', setup: 180000, startStaff: 10, sales: 108000, wage: 40000, maxStaff: 15000, beta: 1.4 },
  { id: 'finance', name: 'Finance', icon: 'cash', setup: 1500000, startStaff: 20, sales: 230000, wage: 92000, maxStaff: 10000, beta: 1.5 },
  { id: 'energy', name: 'Energy', icon: 'flash', setup: 6000000, startStaff: 40, sales: 300000, wage: 110000, maxStaff: 12000, beta: 0.7 },
];

export const sectorById = (id: SectorId): Sector => SECTORS.find((s) => s.id === id)!;

export const BRAND_COLORS = ['#D9481C', '#2F63D9', '#177A56', '#8A4BC9', '#B3263A', '#A65E00', '#0F6E7C', '#171D3A'];
export const BRAND_ICONS = ['leaf', 'flame', 'diamond', 'rocket', 'planet', 'paw', 'boat', 'star', 'cube', 'heart', 'moon', 'flash'];
