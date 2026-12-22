// Your investments: shares, funds, gold, oil, bonds and crypto, with price history for charts.
import { ID, Person, Result, World, between, canPay, clamp, no, pay, rand, yes } from "./engine";
import { hasTech } from "./tech";

export type Sector = "tech" | "energy" | "finance" | "defence" | "health" | "travel" | "consumer" | "industry" | "media" | "agriculture" | "property";
export interface Listing { id: ID; name: string; ticker: string; kind: "share" | "fund" | "commodity" | "bond" | "crypto"; sector?: Sector; drift: number; wild: number; yield: number; since: number; tech?: string; about: string }
const L = (ticker: string, name: string, kind: Listing["kind"], sector: Sector | undefined, drift: number, wild: number, yield_: number, since: number, about: string, tech?: string): Listing => ({ id: ticker, ticker, name, kind, sector, drift, wild, yield: yield_, since, about, tech });
export const LISTINGS: Listing[] = [
  L("WRLD", "World Index Fund", "fund", undefined, 0.055, 0.03, 0.02, 1976, "A little of everything. Boring, on purpose."),
  L("KNGT", "Knightsbridge Steel", "share", "industry", 0.04, 0.14, 0.03, 1900, "Beams, rails and ships."),
  L("PTRL", "Meridian Petroleum", "share", "energy", 0.045, 0.16, 0.045, 1900, "Oil, and quiet dinners with ministers."),
  L("AEGS", "Aegis Defence", "share", "defence", 0.04, 0.13, 0.03, 1900, "Does well when the world doesn't."),
  L("HRTH", "Hearth & Home Foods", "share", "consumer", 0.05, 0.07, 0.03, 1900, "Soup sells in every kind of year."),
  L("BRTN", "Barton Bank", "share", "finance", 0.045, 0.15, 0.035, 1900, "Marble pillars. Hidden risks."),
  L("VITA", "Vitacore Medicines", "share", "health", 0.065, 0.13, 0.02, 1948, "One good pill pays for ninety bad ones."),
  L("SKYW", "Skyway Airlines", "share", "travel", 0.03, 0.22, 0.01, 1952, "Hope, with wings and debt."),
  L("CATH", "Cathode Broadcasting", "share", "media", 0.04, 0.15, 0.025, 1950, "Owns the box in the corner of the room."),
  L("CALC", "Calculon Machines", "share", "tech", 0.08, 0.2, 0.01, 1955, "Makes computers the size of buses, for now."),
  L("ORCH", "Orchard & Pine Computers", "share", "tech", 0.12, 0.3, 0, 1980, "Two friends, one garage, very strong opinions about fonts.", "homeComputer"),
  L("NILE", "Everything Dot Com", "share", "consumer", 0.14, 0.38, 0, 1997, "Sells books. Says it'll sell everything.", "web"),
  L("SEEK", "Lookup", "share", "tech", 0.12, 0.24, 0, 2004, "A white page with a box on it.", "web"),
  L("FRND", "Friendline", "share", "media", 0.1, 0.28, 0, 2012, "Knows your birthday, and what you'll buy for it.", "socialNetworks"),
  L("AMPR", "Ampere Motors", "share", "consumer", 0.13, 0.42, 0, 2010, "Electric cars, late deliveries, loud founder.", "electricCar"),
  L("PESA", "Pesalink", "share", "finance", 0.1, 0.2, 0.03, 2008, "Money by text. Half the country runs on it.", "mobileMoney"),
  L("NRON", "Neuronics", "share", "tech", 0.14, 0.4, 0, 2016, "Makes the chips that think.", "smartphone"),
  L("LAND", "Homestead Property Trust", "fund", "property", 0.04, 0.1, 0.045, 1961, "A thousand buildings, one line on a page."),
  L("GOLD", "Gold", "commodity", undefined, 0.02, 0.12, 0, 1900, "Does nothing. Beautifully."),
  L("OILX", "Crude oil", "commodity", "energy", 0.015, 0.22, 0, 1900, "Every war and every winter moves it."),
  L("GRAN", "Grain", "commodity", "agriculture", 0.01, 0.16, 0, 1900, "Rain, basically."),
  L("BOND", "Government bonds", "bond", undefined, 0, 0.02, 0.035, 1900, "You lend the country money. It usually pays."),
  L("BTCN", "Bitcoin", "crypto", undefined, 0.35, 0.75, 0, 2010, "Someone's going to be right about this.", "crypto"),
];
export interface Quote { price: number; history: { year: number; price: number }[]; change: number }
export interface MarketState { quotes: Record<ID, Quote>; shocks: Record<string, number>; mood: number; index: { year: number; price: number }[] }
export interface Holding { id: ID; units: number; cost: number } // cost is what you paid in total
export interface Portfolio {
  holdings: Record<ID, Holding>; value: number; monthly: { id: ID; amount: number }[];
  history: { year: number; value: number; paidIn: number }[]; trades: { year: number; id: ID; side: "buy" | "sell"; units: number; price: number; profit?: number }[];
  paidIn: number; income: number;
}
const state = (w: World) => w.market!;
export const portfolioOf = (p: Person): Portfolio => (p.portfolio ??= { holdings: {}, value: 0, monthly: [], history: [], trades: [], paidIn: 0, income: 0 });

/** The game's own companies trade here too, next to the big listed names. */
export function listingFor(w: World, id: ID): Listing | undefined {
  const known = LISTINGS.find((l) => l.id === id);
  if (known) return known;
  const c = w.companies[id];
  return c && { id, ticker: c.name.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase(), name: c.name, kind: "share", drift: 0, wild: 0, yield: 0.02, since: 0, about: `Run by ${w.people[c.ownerId].name}. Their scandals are your losses.` };
}
export const priceOf = (w: World, id: ID) => state(w).quotes[id]?.price ?? w.companies[id]?.sharePrice ?? 0;
export const onMarket = (w: World) => [...LISTINGS.filter((l) => state(w).quotes[l.id]), ...Object.keys(w.companies).map((id) => listingFor(w, id)!)];

export function buyShares(w: World, p: Person, id: ID, amount: number): Result {
  const l = listingFor(w, id), price = priceOf(w, id);
  if (!l || !price) return no("That isn't traded.");
  if (p.age < 18) return no("You need to be 18 to open an account.");
  if (!(amount > 0) || !Number.isFinite(amount) || !canPay(w, p, amount)) return no("You don't have that.");
  pay(w, p, amount);
  const f = portfolioOf(p), h = (f.holdings[id] ??= { id, units: 0, cost: 0 }), units = (amount * 0.998) / price;
  h.units += units; h.cost += amount; f.paidIn += amount;
  f.trades.push({ year: w.year, id, side: "buy", units, price }); f.trades = f.trades.slice(-60);
  value(w, p);
  return yes(`Bought ${units.toFixed(units < 10 ? 3 : 0)} ${l.ticker}.`);
}
export function sellShares(w: World, p: Person, id: ID, fraction = 1): Result {
  const f = portfolioOf(p), h = f.holdings[id], price = priceOf(w, id);
  if (!h || !(fraction > 0)) return no("You don't own any.");
  fraction = Math.min(1, fraction);
  const units = h.units * fraction, cash = units * price * 0.998, profit = cash - h.cost * fraction;
  p.cash += cash - Math.max(0, profit) * w.country.taxRate * 0.5;
  h.units -= units; h.cost *= 1 - fraction;
  if (fraction >= 0.9999) delete f.holdings[id];
  f.trades.push({ year: w.year, id, side: "sell", units, price, profit }); f.trades = f.trades.slice(-60);
  value(w, p);
  return yes(`Sold for ${Math.round(cash).toLocaleString()}, ${profit >= 0 ? "up" : "down"} ${Math.round(Math.abs(profit)).toLocaleString()}.`);
}
/** Invest the same amount every month and stop looking. */
export function setMonthly(w: World, p: Person, id: ID, amount: number): Result {
  if (!listingFor(w, id) || !(amount >= 0) || !Number.isFinite(amount)) return no("That won't work.");
  const f = portfolioOf(p);
  f.monthly = f.monthly.filter((m) => m.id !== id);
  if (amount > 0) f.monthly.push({ id, amount });
  return yes(amount ? `${Math.round(amount).toLocaleString()} a month, on its own.` : "Stopped.");
}
function value(w: World, p: Person) { const f = portfolioOf(p); f.value = Object.values(f.holdings).reduce((s, h) => s + h.units * priceOf(w, h.id), 0); return f.value; }

/** Everything the investing screen shows. */
export function investments(w: World, p: Person) {
  const f = portfolioOf(p); value(w, p);
  const rows = Object.values(f.holdings).map((h) => {
    const l = listingFor(w, h.id)!, worth = h.units * priceOf(w, h.id);
    return { ...h, name: l.name, ticker: l.ticker, worth, gain: worth - h.cost, percent: (worth / Math.max(1, h.cost) - 1) * 100, share: worth / Math.max(1, f.value), thisYear: state(w).quotes[h.id]?.change ?? 0 };
  }).sort((a, b) => b.worth - a.worth);
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  return { value: f.value, gain: f.value - cost, percent: cost ? (f.value / cost - 1) * 100 : 0, income: f.income, rows, history: f.history, trades: f.trades };
}

export function initMarket(w: World) {
  w.market = { quotes: {}, shocks: {}, mood: 0, index: [{ year: w.year, price: 1000 }] };
  for (const l of LISTINGS) if (l.since < w.year && (!l.tech || hasTech(w, l.tech))) {
    // Older companies have already done some of their growing.
    const age = Math.min(60, w.year - l.since), price = between(w, 8, 30) * Math.pow(1 + l.drift * 0.75, age);
    const history: Quote["history"] = [];
    let q = price;
    for (let y = w.year; y > w.year - Math.min(10, age + 1); y--) { history.unshift({ year: y, price: q }); q /= 1 + l.drift + between(w, -l.wild, l.wild) * 0.5; }
    w.market.quotes[l.id] = { price, history, change: 0 };
  }
}
export function tickMarketPrices(w: World) {
  const m = state(w), all = w.shock, before = m.index[m.index.length - 1].price;
  for (const l of LISTINGS) {
    let q = m.quotes[l.id];
    if (!q) {
      // New companies list on time, or early if you moved history.
      const invented = l.tech ? w.tech?.known[l.tech] : undefined;
      if ((l.tech && invented === undefined) || w.year < l.since - (l.tech && w.tech?.inventor[l.tech] ? 15 : 0)) continue;
      q = m.quotes[l.id] = { price: between(w, 4, 20), history: [], change: 0 };
    }
    const own = l.sector ? m.shocks[l.sector] ?? 0 : 0, safe = l.id === "GOLD" ? -0.7 : l.kind === "bond" ? -0.08 : l.kind === "commodity" ? 0.3 : 1;
    const cooling = l.drift > 0.07 ? Math.max(0.05, l.drift - (w.year - l.since) * 0.004) : l.drift; // giants slow down
    const move = cooling + all * safe + own + between(w, -l.wild, l.wild) + (rand(w) < 0.02 && l.kind === "share" ? -0.5 : 0);
    const old = q.price;
    q.price = Math.max(0.01, q.price * (1 + clamp(move, -0.88, 2.5)));
    q.change = (q.price / old - 1) * 100;
    q.history.push({ year: w.year, price: q.price }); q.history = q.history.slice(-60);
  }
  for (const c of Object.values(w.companies)) { const q = (m.quotes[c.id] ??= { price: c.sharePrice, history: [], change: 0 }); q.change = (c.sharePrice / q.price - 1) * 100; q.price = c.sharePrice; q.history.push({ year: w.year, price: q.price }); q.history = q.history.slice(-60); }
  const shares = LISTINGS.filter((l) => l.kind === "share" && m.quotes[l.id]?.history.length > 1), mean = shares.reduce((s, l) => s + m.quotes[l.id].change, 0) / Math.max(1, shares.length);
  m.mood = mean; m.index.push({ year: w.year, price: before * (1 + mean / 100) });
  m.shocks = {}; w.shock = 0;

  const p = w.people[w.playerId], f = p.portfolio;
  if (!f || !p.alive) return;
  f.income = 0;
  for (const h of Object.values(f.holdings)) {
    const l = listingFor(w, h.id);
    if (!l) { delete f.holdings[h.id]; continue; }
    f.income += h.units * priceOf(w, h.id) * l.yield;
  }
  p.cash += f.income * (1 - w.country.taxRate * 0.5);
  for (const x of f.monthly) if (p.cash >= x.amount * 12 && x.amount > 0) buyShares(w, p, x.id, x.amount * 12);
  f.history.push({ year: w.year, value: value(w, p), paidIn: f.paidIn }); f.history = f.history.slice(-80);
}
