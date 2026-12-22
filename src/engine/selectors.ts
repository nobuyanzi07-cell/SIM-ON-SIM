import { assetInfo, isLand } from './content/assets.ts';
import { careerById } from './content/careers.ts';
import { ROLES } from './content/world.ts';
import { COUNTRY_OF } from './content/names.ts';
import type { AssetKind, GameState, OwnedAsset, Person, Tycoon, Venture } from './types.ts';

export type LifeStage = 'Infant' | 'Child' | 'Teenager' | 'Young adult' | 'Adult' | 'Senior' | 'Elder';

export const RETIREMENT_AGE = 65;
const SHARES = 1_000_000;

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
export const country = (s: GameState) => COUNTRY_OF[s.character.city] ?? s.character.city;

export const assetsOf = (s: GameState, kind: AssetKind): OwnedAsset[] => s.assets.filter((a) => a.kind === kind);
export const assetsValue = (s: GameState, kind?: AssetKind) =>
  s.assets.filter((a) => !kind || a.kind === kind).reduce((sum, a) => sum + a.value, 0);
export const mortgagesLeft = (s: GameState) => s.assets.reduce((sum, a) => sum + (a.mortgage?.left ?? 0), 0);

export const priceOf = (s: GameState, companyId: string) => s.world.companies.find((c) => c.id === companyId)?.price ?? 0;
export const sharesValue = (s: GameState) => Math.round(s.shares.reduce((sum, h) => sum + h.shares * priceOf(s, h.companyId), 0));
export const stakeValue = (v: Venture) => Math.round(v.value * v.ownership);
export const venturesValue = (s: GameState) => s.ventures.reduce((sum, v) => sum + stakeValue(v), 0);

export const netWorth = (s: GameState) => s.money + assetsValue(s) + sharesValue(s) + venturesValue(s) - mortgagesLeft(s) - s.debt;

export function tycoonWorth(s: GameState, t: Tycoon): number {
  const company = s.world.companies.find((c) => c.ownerId === t.id);
  return Math.round(t.fortune + (company ? company.price * SHARES * 0.6 : 0));
}

export interface RichEntry { id: string; name: string; worth: number; you: boolean }
export const richList = (s: GameState): RichEntry[] =>
  [...s.world.tycoons.map((t) => ({ id: t.id, name: t.name, worth: tycoonWorth(s, t), you: false })), { id: 'you', name: fullName(s), worth: netWorth(s), you: true }].sort((a, b) => b.worth - a.worth);

export const livingPeople = (s: GameState): Person[] => s.people.filter((p) => p.alive);
export const partnerOf = (s: GameState) => s.people.find((p) => p.relation === 'partner' && p.alive);
export const childrenOf = (s: GameState) => s.people.filter((p) => p.relation === 'child' && p.alive);
export const relationLabel = (p: Person) => (p.relation === 'partner' && p.married ? 'Spouse' : p.relation[0]!.toUpperCase() + p.relation.slice(1));

export const followers = (s: GameState) => (s.age < 13 ? 0 : Math.round(120 + Math.pow(s.fame, 3.65) * 2.6));

export function occupation(s: GameState): string {
  if (!s.alive) return 'Deceased';
  if (s.office) return s.office.role === 'president' ? `President of ${country(s)}` : ROLES[s.office.role].title;
  if (s.job) return careerById(s.job.careerId).levels[s.job.level]!.title;
  if (s.universityYearsLeft > 0) return 'University student';
  if (s.ventures.length > 0) return s.holdingName ? `Chair of ${s.holdingName}` : `Owner of ${s.ventures[0]!.name}`;
  if (s.age < 6) return 'At home';
  if (s.age < 12) return 'Primary school';
  if (s.age < 18) return 'Secondary school';
  if (s.age >= RETIREMENT_AGE) return 'Retired';
  return 'Unemployed';
}

export const salary = (s: GameState) =>
  s.office ? ROLES[s.office.role].salary : s.job ? careerById(s.job.careerId).levels[s.job.level]!.salary : 0;

export const rentFor = (asset: OwnedAsset) => Math.round(asset.value * 0.055);
export const mortgagePayment = (asset: OwnedAsset, interest: number) =>
  asset.mortgage ? Math.min(asset.mortgage.left, Math.round(asset.mortgage.principal / 25)) + Math.round(asset.mortgage.left * ((interest + 1) / 100)) : 0;

export interface YearlyBudget {
  income: number;
  rentIn: number;
  dividends: number;
  sponsors: number;
  living: number;
  housing: number;
  mortgages: number;
  upkeep: number;
  wealthTax: number;
  net: number;
}

/** What this year is expected to bring in and cost, using the same numbers as the age-up step. */
export function yearlyBudget(s: GameState): YearlyBudget {
  const keep = 1 - s.world.policy.incomeTax / 100;
  const pay = salary(s);
  const adult = s.age >= 18;
  const pension = adult && !pay && s.age >= RETIREMENT_AGE ? 17000 : 0;
  const income = Math.round(pay * keep) + pension;
  const rentIn = Math.round(s.assets.filter((a) => a.rentedOut).reduce((sum, a) => sum + rentFor(a), 0) * keep);
  const dividends = Math.round(sharesValue(s) * 0.02 * keep);
  const sponsors = s.fame >= 40 && !s.office ? Math.round(s.fame * s.fame * 9 * keep) : 0;
  const atHome = s.age < 23 && !pay && s.ventures.length === 0;
  const living = !adult ? 0 : atHome ? 2500 : 4000 + Math.round(Math.min(pay, 40000) * 0.35 + Math.max(0, pay - 40000) * 0.6);
  const ownsHome = assetsOf(s, 'property').some((a) => !a.rentedOut && !isLand(a));
  const housing = !adult || atHome || ownsHome || s.office?.role === 'president' ? 0 : 5000;
  const mortgages = s.assets.reduce((sum, a) => sum + mortgagePayment(a, s.world.interest), 0);
  const upkeep = s.assets.reduce((sum, a) => sum + assetInfo(a).upkeep, 0);
  const wealthTax = s.world.policy.laws.includes('wealth') ? Math.round(Math.max(0, netWorth(s) - 10_000_000) * 0.01) : 0;
  return {
    income, rentIn, dividends, sponsors, living, housing, mortgages, upkeep, wealthTax,
    net: income + rentIn + dividends + sponsors - living - housing - mortgages - upkeep - wealthTax,
  };
}

export function formatMoney(amount: number, compact = false): string {
  const sign = amount < 0 ? '-' : '';
  const n = Math.abs(Math.round(amount));
  if (compact && n >= 999_500_000) return `${sign}$${(n / 1e9).toFixed(n >= 1e10 ? 1 : 2)}B`;
  if (compact && n >= 999_500) return `${sign}$${(n / 1e6).toFixed(n >= 99_950_000 ? 0 : n >= 1e7 ? 1 : 2)}M`;
  if (compact && n >= 10_000) return `${sign}$${(n / 1000).toFixed(n >= 99_950 ? 0 : 1).replace(/\.0$/, '')}K`;
  return `${sign}$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}
/** Short for large amounts, exact for small ones. */
export const money = (amount: number) => formatMoney(amount, Math.abs(amount) >= 1_000_000);

export function formatCount(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1000)}K`;
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
