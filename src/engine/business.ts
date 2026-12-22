/** Founding, running, listing and buying companies, and trading shares. */
import { sectorById } from './content/sectors.ts';
import { blocked, clamp, clone, done, fail, log, record, within } from './core.ts';
import type { Rng } from './rng.ts';
import { money, priceOf } from './selectors.ts';
import type { ActionResult, GameState, SectorId, Venture, World } from './types.ts';
import { SHARES, addNews, playerGoverns, roundPrice } from './world.ts';

export const SCALES = [
  { id: 1, label: 'Small', note: 'One site' },
  { id: 3, label: 'Medium', note: 'Three sites' },
  { id: 10, label: 'Large', note: 'A national launch' },
] as const;
export const HOLDING_COST = 25_000;
export const IPO_VALUE = 3_000_000;
export const hireCost = (v: Venture) => Math.round(sectorById(v.sector).wage * 0.35);
export const setupCost = (sector: SectorId, scale: number) => sectorById(sector).setup * scale;
const WAGES = { 1: 0.82, 2: 1, 3: 1.25 } as const;
const PRICES = { 1: 0.86, 2: 1, 3: 1.22 } as const;

export type Strategy = Pick<Venture, 'quality' | 'price' | 'wage' | 'marketing'>;

/** How much of its capacity a company sells, from its reputation, choices and the economy. */
export function demandFor(v: Venture, w: World): number {
  return within(
    // Every tenfold growth makes the next customer harder to find.
    0.55 - Math.log10(Math.max(1, v.staff / sectorById(v.sector).startStaff)) * 0.08 + v.reputation / 180 + v.marketing * 0.07 + (v.quality - 2) * 0.1 - (v.price - 2) * 0.17 + (w.growth - 2.5) * 0.035 * sectorById(v.sector).beta,
    0.08, 1,
  );
}

export function forecast(v: Venture, w: World, luck = 0) {
  const sector = sectorById(v.sector);
  const demand = within(demandFor(v, w) + luck, 0.05, 1);
  const revenue = v.staff * sector.sales * demand * PRICES[v.price];
  const costs = v.staff * sector.wage * WAGES[v.wage] + revenue * (0.2 + v.quality * 0.05 + v.marketing * 0.035) + v.staff * sector.sales * 0.08;
  const before = revenue - costs;
  const profit = before > 0 ? before * (1 - w.policy.companyTax / 100) : before;
  return { demand, revenue: Math.round(revenue), costs: Math.round(costs), profit: Math.round(profit) };
}

export function valueOf(v: Venture): number {
  const sector = sectorById(v.sector);
  return Math.max(0, Math.round(v.cash + v.staff * sector.wage * 0.35 + Math.max(0, v.profit) * (4 + v.reputation / 20)));
}

function syncListing(s: GameState, v: Venture) {
  const listed = s.world.companies.find((c) => c.id === v.id);
  if (listed) listed.price = roundPrice(v.value / SHARES);
}

const ventureAction = (state: GameState, id: string, run: (s: GameState, v: Venture) => ActionResult): ActionResult => {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const s = clone(state);
  const v = s.ventures.find((x) => x.id === id);
  if (!v) return fail('You do not own that company.');
  const result = run(s, v);
  v.value = valueOf(v);
  syncListing(s, v);
  return result;
};

export interface FoundOptions extends Strategy {
  name: string;
  sector: SectorId;
  scale: number;
  color: string;
  icon: string;
  slogan: string;
}

export function foundCompany(state: GameState, o: FoundOptions): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const name = o.name.trim().slice(0, 28);
  if (state.age < 18) return fail('You need to be 18.');
  if (!name) return fail('Give the company a name.');
  if ([...state.ventures, ...state.world.companies].some((c) => c.name.toLowerCase() === name.toLowerCase())) return fail('That name is taken.');
  const cost = setupCost(o.sector, o.scale);
  if (state.money < cost) return fail(`You need ${money(cost - state.money)} more.`);
  const s = clone(state);
  s.money -= cost;
  const v: Venture = {
    id: `v${s.nextId++}`, name, sector: o.sector, color: o.color, icon: o.icon, slogan: o.slogan.trim().slice(0, 60),
    age: 0, staff: sectorById(o.sector).startStaff * o.scale, quality: o.quality, price: o.price, wage: o.wage, marketing: o.marketing,
    reputation: 42, cash: Math.round(cost * 0.6), revenue: 0, profit: 0, value: 0, history: [], ownership: 1, ticker: null,
  };
  v.value = valueOf(v);
  s.ventures.push(v);
  const message = `You founded ${name} with ${money(cost)}.`;
  record(s, 'business', message, { happiness: 5 });
  return done(s, message);
}

export const setStrategy = (state: GameState, id: string, change: Partial<Strategy>) =>
  ventureAction(state, id, (s, v) => {
    Object.assign(v, change);
    return done(s, `${v.name} updated.`);
  });

/** Most a company can grow in one go: half its size again, plus six. */
export const hireLimit = (v: Venture) => Math.min(sectorById(v.sector).maxStaff - v.staff, Math.floor(v.staff / 2) + 6, Math.floor(v.cash / hireCost(v)));

export const changeStaff = (state: GameState, id: string, amount: number) =>
  ventureAction(state, id, (s, v) => {
    if (amount > 0) {
      const key = `hire:${id}`;
      if (s.usedThisYear.includes(key)) return fail('One round of hiring a year. Age up to hire again.');
      const hired = Math.min(amount, hireLimit(v));
      if (hired <= 0) return fail(`${v.name} needs ${money(hireCost(v))} in its account for each hire.`);
      s.usedThisYear.push(key);
      v.cash -= hired * hireCost(v);
      v.staff += hired;
      return done(s, `${v.name} hired ${hired.toLocaleString('en-US')} people.`);
    }
    const cut = Math.min(-amount, v.staff - 1);
    if (cut <= 0) return fail('Somebody has to stay.');
    v.staff -= cut;
    v.reputation = clamp(v.reputation - 5 - (cut / (v.staff + cut)) * 15);
    return done(s, `${v.name} let ${cut.toLocaleString('en-US')} people go. Its reputation fell.`);
  });

export const invest = (state: GameState, id: string, amount: number) =>
  ventureAction(state, id, (s, v) => {
    if (v.ticker) return fail('A listed company raises money from the market, not from you.');
    if (amount <= 0 || s.money < amount) return fail('You do not have that much cash.');
    s.money -= amount;
    v.cash += amount;
    return done(s, `You put ${money(amount)} into ${v.name}.`);
  });

export const dividendTax = (s: GameState) => (s.holdingName ? 5 : 15);

export const takeDividend = (state: GameState, id: string, amount: number) =>
  ventureAction(state, id, (s, v) => {
    if (playerGoverns(s)) return fail('Your companies are in a blind trust while you are president.');
    if (amount <= 0 || v.cash < amount) return fail(`${v.name} does not have that much cash.`);
    v.cash -= amount;
    const yours = Math.round(amount * v.ownership * (1 - dividendTax(s) / 100));
    s.money += yours;
    return done(s, `${v.name} paid out ${money(amount)}. You received ${money(yours)} after tax.`);
  });

export function createHolding(state: GameState, name: string): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const clean = name.trim().slice(0, 28);
  if (!clean) return fail('Give the holding company a name.');
  if (state.holdingName) return fail('You already have a holding company.');
  if (state.ventures.length === 0) return fail('Own a company first.');
  if (state.money < HOLDING_COST) return fail(`You need ${money(HOLDING_COST)}.`);
  const s = clone(state);
  s.money -= HOLDING_COST;
  s.holdingName = clean;
  const message = `You set up ${clean} to own your companies.`;
  record(s, 'business', message, { fame: 1 });
  return done(s, message);
}

function tickerFor(s: GameState, name: string): string {
  const letters = `${name.toUpperCase().replace(/[^A-Z]/g, '')}XXX`;
  const taken = new Set(s.world.companies.map((c) => c.ticker));
  for (let i = 1; i < letters.length - 1; i++) {
    const t = letters[0]! + letters[i]! + letters[i + 1]!;
    if (!taken.has(t)) return t;
  }
  return `Z${s.nextId}`;
}

export const ipoBlock = (s: GameState, v: Venture): string | null =>
  v.ticker ? 'Already listed.' : v.age < 2 ? 'Needs two years of trading.' : v.value < IPO_VALUE ? `Needs to be worth ${money(IPO_VALUE)}.` : v.profit <= 0 ? 'Needs to be making a profit.' : playerGoverns(s) ? 'Not while you are president.' : null;

export const goPublic = (state: GameState, id: string) =>
  ventureAction(state, id, (s, v) => {
    const reason = ipoBlock(s, v);
    if (reason) return fail(reason);
    const raised = Math.round(v.value * 0.25);
    v.ticker = tickerFor(s, v.name);
    v.cash += raised;
    v.ownership = Math.round(v.ownership * 0.8 * 1000) / 1000;
    v.value = valueOf(v);
    s.world.companies.push({ id: v.id, name: v.name, ticker: v.ticker, sector: v.sector, price: roundPrice(v.value / SHARES), history: [roundPrice(v.value / SHARES)], volatility: 0, ownerId: null });
    const message = `${v.name} listed on the stock market as ${v.ticker} and raised ${money(raised)}.`;
    record(s, 'business', message, { fame: 8, happiness: 10 });
    addNews(s.world, message);
    return done(s, message);
  });

/** Sells five points of a listed company to the market. */
export const sellStake = (state: GameState, id: string) =>
  ventureAction(state, id, (s, v) => {
    if (!v.ticker) return fail('List the company first.');
    if (playerGoverns(s)) return fail('Your companies are in a blind trust while you are president.');
    if (v.ownership < 0.15) return fail('Any less and it would not be your company.');
    v.ownership = Math.round((v.ownership - 0.05) * 1000) / 1000;
    const proceeds = Math.round(v.value * 0.05 * 0.98);
    s.money += proceeds;
    return done(s, `You sold 5% of ${v.name} for ${money(proceeds)}.`);
  });

export function sellCompany(state: GameState, id: string): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  if (playerGoverns(state)) return fail('Your companies are in a blind trust while you are president.');
  const s = clone(state);
  const v = s.ventures.find((x) => x.id === id);
  if (!v) return fail('You do not own that company.');
  const price = Math.round(v.value * v.ownership * 0.93);
  s.money += price;
  s.ventures = s.ventures.filter((x) => x.id !== id);
  const listed = s.world.companies.find((c) => c.id === id);
  if (listed) listed.volatility = 0.16;
  const message = `You sold ${v.name} for ${money(price)}.`;
  record(s, 'business', message, { money: 0, happiness: 3 });
  return done(s, message);
}

/** Turns a listed company the player has bought outright into one they run. */
export function takeOver(s: GameState, companyId: string): Venture {
  const c = s.world.companies.find((x) => x.id === companyId)!;
  const cap = c.price * SHARES;
  const sector = sectorById(c.sector);
  const v: Venture = {
    id: `v${s.nextId++}`, name: c.name, sector: c.sector, color: '#171D3A', icon: sector.icon, slogan: '', age: 20, staff: 100,
    quality: 2, price: 2, wage: 2, marketing: 1, reputation: 64, cash: 0, revenue: 0, profit: 0, value: 0, history: [], ownership: 1, ticker: null,
  };
  // Find the size at which this company is worth what was paid for it.
  for (let i = 0; i < 12; i++) {
    v.profit = Math.max(0, forecast(v, { ...s.world, growth: 2.5 }).profit);
    v.staff = Math.round(within((v.staff * cap) / Math.max(1, valueOf(v)), 5, sector.maxStaff));
  }
  const real = forecast(v, { ...s.world, growth: 2.5 });
  v.revenue = real.revenue;
  v.profit = Math.max(0, real.profit);
  v.value = valueOf(v);
  // Whatever staff alone cannot explain is held as cash.
  if (v.value < cap) v.cash = Math.round(cap - v.value);
  v.value = valueOf(v);
  v.history = [v.value];
  s.ventures.push(v);
  s.world.companies = s.world.companies.filter((x) => x.id !== companyId);
  const held = s.shares.find((h) => h.companyId === companyId);
  if (held) {
    s.money += Math.round(held.shares * c.price);
    s.shares = s.shares.filter((h) => h.companyId !== companyId);
  }
  return v;
}

export function trade(state: GameState, companyId: string, dollars: number): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  if (state.age < 18) return fail('You need to be 18.');
  if (playerGoverns(state)) return fail('Presidents cannot trade shares. Yours are in a blind trust.');
  if (state.ventures.some((v) => v.id === companyId)) return fail('You run this company. Manage your stake from its page.');
  const price = priceOf(state, companyId);
  if (!price) return fail('That company is no longer listed.');
  const s = clone(state);
  const company = s.world.companies.find((c) => c.id === companyId)!;
  let held = s.shares.find((h) => h.companyId === companyId);
  if (dollars > 0) {
    const room = SHARES * 0.3 - (held?.shares ?? 0);
    const count = Math.min(Math.floor(Math.min(dollars, s.money) / price), room);
    if (room <= 0) return fail('You hold 30%, the most you can without buying the company.');
    if (count <= 0) return fail(`One share costs $${price.toLocaleString('en-US')}.`);
    const cost = Math.ceil(count * price);
    if (cost > s.money) return fail('You do not have that much cash.');
    if (!held) {
      held = { companyId, shares: 0, cost: 0 };
      s.shares.push(held);
    }
    held.shares += count;
    held.cost += cost;
    s.money -= cost;
    return done(s, `You bought ${count.toLocaleString('en-US')} ${company.ticker} for ${money(cost)}.`);
  }
  if (!held) return fail('You do not own any.');
  const count = Math.min(held.shares, Math.max(1, Math.round(-dollars / price)));
  const proceeds = Math.floor(count * price);
  held.cost = Math.round(held.cost * (1 - count / held.shares));
  held.shares -= count;
  s.money += proceeds;
  s.shares = s.shares.filter((h) => h.shares > 0);
  return done(s, `You sold ${count.toLocaleString('en-US')} ${company.ticker} for ${money(proceeds)}.`);
}

export function advanceVentures(s: GameState, rng: Rng) {
  const failed: string[] = [];
  for (const v of s.ventures) {
    const f = forecast(v, s.world, (rng.next() - 0.5) * 0.16);
    v.age += 1;
    v.revenue = f.revenue;
    v.profit = f.profit;
    v.cash += f.profit;
    const target = 50 + (v.quality - 2) * 20 - (v.price - 2) * 9 + (v.wage - 2) * 9 + v.marketing * 5;
    v.reputation = clamp(v.reputation + (target - v.reputation) * 0.2 + rng.int(-3, 3));
    if (f.profit < 0 && v.staff > sectorById(v.sector).startStaff) {
      // Managers cut back in a losing year instead of running until the money is gone.
      const cut = Math.ceil(v.staff * 0.12);
      v.staff -= cut;
      v.reputation = clamp(v.reputation - 2);
      log(s, 'business', `${v.name} lost ${money(-f.profit)} and cut ${cut.toLocaleString('en-US')} jobs.`);
    }
    v.value = valueOf(v);
    v.history = [...v.history, v.value].slice(-24);
    const listed = s.world.companies.find((c) => c.id === v.id);
    if (listed) {
      listed.price = roundPrice(v.value / SHARES);
      listed.history = [...listed.history, listed.price].slice(-24);
    }
    if (v.cash < -v.revenue * 0.2) {
      // Banks allow an overdraft of a fifth of sales. Past that the owner pays, or the company ends.
      if (s.money >= -v.cash) {
        const gap = -v.cash;
        s.money -= gap;
        v.cash = 0;
        log(s, 'business', `${v.name} ran out of money and you covered ${money(gap)}.`, { money: -gap });
      } else failed.push(v.id);
    }
  }
  for (const id of failed) {
    const v = s.ventures.find((x) => x.id === id)!;
    s.ventures = s.ventures.filter((x) => x.id !== id);
    s.world.companies = s.world.companies.filter((c) => c.id !== id);
    record(s, 'business', `${v.name} could not pay its bills and closed.`, { happiness: -12 });
    addNews(s.world, `${v.name} has gone out of business.`);
  }
}

