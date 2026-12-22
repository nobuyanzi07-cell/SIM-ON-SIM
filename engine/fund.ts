// Hedge funds: other people's money, real positions in the game's own stock market.
import { ID, Person, Result, World, adults, clamp, earn, newId, no, report, shadyDeal, spendEnergy, willingness, yes } from "./engine";
import { hasLicence } from "./education";

export interface Position { companyId: ID; side: "long" | "short"; weight: number; entry: number }
export interface Fund {
  id: ID; name: string; ownerId: ID; assets: number; leverage: number; positions: Position[];
  investors: ID[]; high: number; returns: number[]; tips: { companyId: ID; move: number }[];
}
const money = (n: number) => Math.round(n).toLocaleString();
export const fundOf = (w: World, p: Person) => Object.values(w.funds ?? {}).find((f) => f.ownerId === p.id);

export function openFund(w: World, p: Person, name: string, own: number): Result {
  if (fundOf(w, p)) return no("You already run one.");
  if (!hasLicence(p, "finance")) return no("You need a securities licence.");
  if ((p.experience.finance ?? 0) < 4 && p.cash < 5_000_000) return no("Investors want four years in finance, or five million of your own.");
  if (!(own >= 100_000) || p.cash < own) return no("Put in at least 100,000 of your own. They'll ask.");
  p.cash -= own;
  const f: Fund = { id: newId(w, "h"), name, ownerId: p.id, assets: own, leverage: 1, positions: [], investors: [], high: own, returns: [], tips: [] };
  (w.funds ??= {})[f.id] = f;
  report(w, `${p.name} launches hedge fund ${name}`, [p.id], "business");
  return yes(`${name} opens with ${money(own)}, three screens and no windows.`);
}
/** Pitch a real character for their money. */
export function pitchInvestor(w: World, p: Person, personId: ID): Result {
  const f = fundOf(w, p), o = w.people[personId];
  if (!f || !o?.alive || o.id === p.id || f.investors.includes(personId)) return no("There's nothing to pitch.");
  if (!spendEnergy(w, p, 7)) return no("You've pitched enough this year.");
  const record = f.returns.slice(-3).reduce((s, r) => s + r, 0) * 60;
  if (o.cash < 50_000) return no(`${o.name} has less money than their watch suggests.`);
  if (willingness(p, o) + record + (p.standing.finance ?? 0) * 0.3 < 12) return no(`${o.name}: "Come back when you've lost someone else's money and made it back."`);
  const amount = o.cash * 0.3;
  o.cash -= amount; f.assets += amount; f.high += amount; f.investors.push(o.id);
  return yes(`${o.name} wires ${money(amount)}. "Don't call me unless it's good."`);
}
/** Weights are shares of the fund. They can add up to 1 before leverage. */
export function setPositions(w: World, p: Person, positions: { companyId: ID; side: "long" | "short"; weight: number }[], leverage: number): Result {
  const f = fundOf(w, p);
  if (!f) return no("You don't run a fund.");
  const good = positions.filter((x) => w.companies[x.companyId] && x.weight > 0);
  if (good.reduce((s, x) => s + x.weight, 0) > 1.0001) return no("That's more than all of it.");
  if (!spendEnergy(w, p, 8)) return no("Your eyes have stopped focusing on the charts.");
  f.leverage = clamp(leverage || 1, 1, 6);
  f.positions = good.map((x) => ({ ...x, entry: w.companies[x.companyId].sharePrice }));
  return yes(`Set. ${f.leverage > 3 ? "One bad week and you're finished." : "Now you wait."}`);
}
/** Buy a tip you shouldn't have. It's accurate, and it's a crime. */
export function buyTip(w: World, p: Person, companyId: ID): Result {
  const f = fundOf(w, p), c = w.companies[companyId];
  if (!f || !c || p.cash < 50_000) return no("The man in the car park wants 50,000.");
  p.cash -= 50_000;
  const up = w.people[c.ownerId].reputation.heat < 25;
  f.tips.push({ companyId, move: up ? 0.35 : -0.35 });
  shadyDeal(w, p, "insider trading", 0, 75);
  return yes(`"${c.name}. ${up ? "Buy before the results." : "Get out, or bet against it."} We never met."`);
}
export function tickFunds(w: World) {
  for (const f of Object.values(w.funds ?? {})) {
    const p = w.people[f.ownerId];
    if (!p.alive) { delete w.funds![f.id]; continue; }
    for (const t of f.tips) { const c = w.companies[t.companyId]; if (c) c.sharePrice *= 1 + t.move; }
    f.tips = [];
    let r = 0;
    for (const x of f.positions) {
      const c = w.companies[x.companyId];
      if (!c) continue;
      r += x.weight * (c.sharePrice / x.entry - 1) * (x.side === "long" ? 1 : -1);
      x.entry = c.sharePrice;
    }
    r = r * f.leverage - (f.leverage - 1) * 0.04;
    f.assets *= Math.max(0, 1 + r);
    f.returns.push(r); f.returns = f.returns.slice(-10);
    p.standing.finance = clamp((p.standing.finance ?? 0) + r * 25);
    p.experience.finance = (p.experience.finance ?? 0) + 1;
    if (f.assets < f.high * 0.35) {
      for (const id of f.investors) { const o = w.people[id]; if (o.alive) { o.cash += f.assets * 0.8 / f.investors.length; o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) - 45, -100, 100); } }
      delete w.funds![f.id];
      p.reputation.trust = clamp(p.reputation.trust - 14);
      report(w, `${f.name} collapses`, [p.id], "business", 5);
      continue;
    }
    // Two and twenty, but only on new highs.
    const fee = f.assets * 0.02 + Math.max(0, f.assets - f.high) * 0.2;
    f.assets -= fee; f.high = Math.max(f.high, f.assets);
    earn(w, p, fee);
    if (r > 0.4) { p.reputation.fame = clamp(p.reputation.fame + 4); report(w, `${f.name} returns ${Math.round(r * 100)}% in a year`, [p.id], "business", 80); }
  }
}
export function closeFund(w: World, p: Person): Result {
  const f = fundOf(w, p);
  if (!f) return no("You don't run a fund.");
  const living = f.investors.filter((id) => adults(w).some((o) => o.id === id));
  const theirs = living.length ? f.assets * 0.6 : 0;
  for (const id of living) w.people[id].cash += theirs / living.length;
  p.cash += f.assets - theirs;
  delete w.funds![f.id];
  return yes(`Closed. You keep ${money(f.assets - theirs)}.`);
}
