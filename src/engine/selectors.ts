import { assetById } from './content/assets.ts';
import { careerById } from './content/careers.ts';
import type { AssetKind, GameState, OwnedAsset, Person } from './types.ts';

export type LifeStage = 'Infant' | 'Child' | 'Teenager' | 'Young adult' | 'Adult' | 'Senior' | 'Elder';

export const RETIREMENT_AGE = 65;

export function lifeStage(age: number): LifeStage {
  if (age < 4) return 'Infant';
  if (age < 13) return 'Child';
  if (age < 18) return 'Teenager';
  if (age < 30) return 'Young adult';
  if (age < 65) return 'Adult';
  if (age < 80) return 'Senior';
  return 'Elder';
}

export const fullName = (s: GameState) => `${s.character.firstName} ${s.character.lastName}`;

export const assetsOf = (s: GameState, kind: AssetKind): OwnedAsset[] => s.assets.filter((a) => a.kind === kind);

export const assetsValue = (s: GameState, kind?: AssetKind) =>
  s.assets.filter((a) => !kind || a.kind === kind).reduce((sum, a) => sum + a.value, 0);

export const netWorth = (s: GameState) => s.money + assetsValue(s) - s.debt;

export const livingPeople = (s: GameState): Person[] => s.people.filter((p) => p.alive);

export function occupation(s: GameState): string {
  if (!s.alive) return 'Deceased';
  if (s.job) return careerById(s.job.careerId).levels[s.job.level]!.title;
  if (s.universityYearsLeft > 0) return 'University student';
  if (s.age < 6) return 'At home';
  if (s.age < 12) return 'Primary school';
  if (s.age < 18) return 'Secondary school';
  if (s.age >= RETIREMENT_AGE) return 'Retired';
  return 'Unemployed';
}

export const salary = (s: GameState) => (s.job ? careerById(s.job.careerId).levels[s.job.level]!.salary : 0);

export interface YearlyBudget {
  income: number;
  living: number;
  housing: number;
  upkeep: number;
  net: number;
}

/** What next year is expected to cost, using the same numbers as the age-up step. */
export function yearlyBudget(s: GameState): YearlyBudget {
  if (s.age < 18) return { income: Math.round(salary(s) * 0.8), living: 0, housing: 0, upkeep: 0, net: Math.round(salary(s) * 0.8) };
  const pension = !s.job && s.age >= RETIREMENT_AGE ? 17000 : 0;
  const income = Math.round(salary(s) * 0.8) + pension;
  const pay = salary(s);
  const atHome = s.age < 23 && !s.job;
  const living = atHome ? 2500 : 4000 + Math.round(Math.min(pay, 40000) * 0.35 + Math.max(0, pay - 40000) * 0.6);
  const housing = atHome || assetsOf(s, 'property').length > 0 ? 0 : 5000;
  const upkeep = s.assets.reduce((sum, a) => sum + assetById(a.catalogId).upkeep, 0);
  return { income, living, housing, upkeep, net: income - living - housing - upkeep };
}

export function formatMoney(amount: number, compact = false): string {
  const sign = amount < 0 ? '-' : '';
  const n = Math.abs(Math.round(amount));
  if (compact && n >= 1_000_000) return `${sign}$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
  if (compact && n >= 999_500) return `${sign}$1.00M`;
  if (compact && n >= 10_000) return `${sign}$${(n / 1000).toFixed(n >= 99_950 ? 0 : 1).replace(/\.0$/, '')}K`;
  return `${sign}$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}
