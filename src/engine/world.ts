/**
 * The country's economy and its stock market. One set of numbers drives everything:
 * tax and spending move growth, and growth moves share prices, house prices and sales.
 * It is a game model with simple cause and effect, not a forecast.
 */
import { LAWS, START_COMPANIES, START_TYCOONS } from './content/world.ts';
import { sectorById } from './content/sectors.ts';
import { within } from './core.ts';
import type { Rng } from './rng.ts';
import type { GameState, Policy, World } from './types.ts';

export const SHARES = 1_000_000;
const HISTORY = 24;
export const DEFAULT_POLICY: Policy = { incomeTax: 20, companyTax: 20, health: 5, education: 5, roads: 4, laws: [] };

const round1 = (n: number) => Math.round(n * 10) / 10;
export const roundPrice = (n: number) => Math.max(0.05, Math.round(n * 100) / 100);

export function createWorld(yearsToElection = 5): World {
  return {
    policy: { ...DEFAULT_POLICY, laws: [] },
    growth: 2.5, inflation: 3, interest: 4, unemployment: 6, countryDebt: 60, yearsToElection,
    index: [100],
    companies: START_COMPANIES.map((c) => ({ ...c, history: [c.price] })),
    tycoons: START_TYCOONS.map((t) => ({ ...t, closeness: 0, met: false })),
    news: [],
  };
}

const lawsOf = (p: Policy) => LAWS.filter((l) => p.laws.includes(l.id));

/** Yearly budget as a share of the economy. A positive balance pays debt down. */
export function countryBudget(w: World, p: Policy = w.policy) {
  const income = p.incomeTax * 0.55 + p.companyTax * 0.25 + 6;
  const services = p.health + p.education + p.roads + 7.2;
  const laws = lawsOf(p).reduce((sum, l) => sum + l.cost, 0);
  const interest = w.countryDebt * 0.04;
  return { income: round1(income), spending: round1(services + laws + interest), balance: round1(income - services - laws - interest) };
}

/** Where growth settles if nothing else happens. */
export function growthTarget(w: World, p: Policy = w.policy): number {
  const laws = lawsOf(p).reduce((sum, l) => sum + l.growth, 0);
  const tax = -(p.incomeTax - 20) * 0.05 - (p.companyTax - 20) * 0.06;
  const services = (p.roads - 4) * 0.15 + (p.education - 5) * 0.12 + (p.health - 5) * 0.06;
  const debt = -Math.max(0, w.countryDebt - 90) * 0.03;
  return round1(2.5 + tax + services + laws + debt);
}

export function approvalTarget(w: World, p: Policy = w.policy): number {
  const laws = lawsOf(p).reduce((sum, l) => sum + l.approval, 0);
  return within(
    50 + (w.growth - 2.5) * 4 - (w.unemployment - 6) * 3 - Math.max(0, w.inflation - 4) * 3 +
      (p.health - 5) * 4 + (p.education - 5) * 3 + (p.roads - 4) * 1.5 - (p.incomeTax - 20) * 0.9 - (p.companyTax - 20) * 0.2 - Math.max(0, w.countryDebt - 100) * 0.15 + laws,
    3, 97,
  );
}

/** How far share prices jump the day a new budget is announced. */
export const marketReaction = (from: Policy, to: Policy) =>
  Math.exp((from.companyTax - to.companyTax) * 0.012 + (from.incomeTax - to.incomeTax) * 0.004) *
  (from.laws.includes('wealth') === to.laws.includes('wealth') ? 1 : to.laws.includes('wealth') ? 0.96 : 1 / 0.96);

export function movePrices(w: World, factor: number) {
  for (const c of w.companies) c.price = roundPrice(c.price * factor);
  w.index[w.index.length - 1] = round1(w.index[w.index.length - 1]! * factor);
}

export function addNews(w: World, text: string) {
  w.news = [text, ...w.news].slice(0, 12);
}

export const playerGoverns = (s: GameState) => s.office?.role === 'president';

export function advanceWorld(s: GameState, rng: Rng) {
  const w = s.world;
  const budget = countryBudget(w);
  const noise = (size: number) => (rng.next() + rng.next() - 1) * size;
  let growth = w.growth * 0.4 + growthTarget(w) * 0.6 + noise(1.6);
  if (rng.chance(0.06)) {
    growth -= rng.int(3, 6);
    addNews(w, 'A global downturn has hit trade.');
  }
  w.growth = round1(within(growth, -8, 9));
  w.countryDebt = round1(within(w.countryDebt - budget.balance - w.growth * 0.5 + 1.1, 5, 250));
  w.inflation = round1(within(w.inflation * 0.5 + (3 + (w.growth - 2.5) * 0.4 - budget.balance * 0.15) * 0.5 + noise(0.8), -1, 25));
  w.interest = round1(within(w.interest * 0.5 + (w.inflation + 1) * 0.5, 0.5, 25));
  const lawJobs = lawsOf(w.policy).reduce((sum, l) => sum + l.unemployment, 0);
  w.unemployment = round1(within(w.unemployment * 0.5 + (6 - (w.growth - 2.5) * 0.9 + lawJobs) * 0.5, 1.5, 30));

  // The whole market shares one mood each year, and every company adds its own luck.
  const mood = 0.045 + (w.growth - 2.5) * 0.028 - (w.interest - 4) * 0.008 + noise(0.09);
  for (const c of w.companies) {
    if (s.ventures.some((v) => v.id === c.id)) continue;
    const change = within(mood * sectorById(c.sector).beta + noise(c.volatility * 1.5), -0.65, 1.2);
    c.price = roundPrice(c.price * (1 + change));
    c.history = [...c.history, c.price].slice(-HISTORY);
  }
  w.index = [...w.index, round1(w.index[w.index.length - 1]! * (1 + within(mood, -0.5, 0.6)))].slice(-HISTORY);
  for (const t of w.tycoons) {
    t.fortune = Math.round(t.fortune * (1 + mood * 0.6));
    if (t.met) t.closeness = Math.max(0, t.closeness - rng.int(0, 3));
  }
  addNews(w, `The economy ${w.growth < 0 ? 'shrank' : 'grew'} ${Math.abs(w.growth)}%. Unemployment is ${w.unemployment}%.`);

  w.yearsToElection -= 1;
  if (w.yearsToElection <= 0) {
    w.yearsToElection = 5;
    if (!playerGoverns(s)) {
      const before = { ...w.policy };
      w.policy = { ...before, incomeTax: within(before.incomeTax + rng.int(-4, 4), 12, 34), companyTax: within(before.companyTax + rng.int(-4, 4), 10, 34), laws: before.laws };
      movePrices(w, marketReaction(before, w.policy));
      addNews(w, `A new government set income tax at ${w.policy.incomeTax}% and company tax at ${w.policy.companyTax}%.`);
    }
  }
}

/** Yearly change in house prices on top of each home's own growth. */
export const housingMood = (w: World) => within((w.growth - 2.5) * 0.008 - (w.interest - 4) * 0.005, -0.12, 0.08);
