// People over time: what they remember, who they marry, leave and lose, how you change, and what you leave behind.
import { Asset, ID, Person, Result, World, adults, between, childrenOf, clamp, hooks, living, netWorth, no, parentsOf, pick, rand, report, yes } from "./engine";

export interface Memory { about: ID; text: string; weight: number; year: number }
export interface Habits { exercise: boolean; reading: boolean; meditation: boolean; earlyNights: boolean; drinking: boolean; smoking: boolean; kindness: boolean; saving: boolean }
/** People don't forget how you made them feel. */
export function remember(w: World, who: Person, about: Person, text: string, weight: number) {
  if (who.id === w.playerId || who.id === about.id) return;
  const m = (who.memories ??= []);
  m.push({ about: about.id, text, weight, year: w.year });
  if (m.length > 8) m.splice(m.indexOf([...m].sort((a, b) => Math.abs(a.weight) - Math.abs(b.weight))[0]), 1);
}
export const memoriesOf = (who: Person, about: ID) => (who.memories ?? []).filter((m) => m.about === about).sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };

// ---------- Inheritance ----------

export type Law = "freeWill" | "forcedShare" | "faithShares" | "equalShares";
/** Broad outlines only. Real succession law has far more to it. `tax` is the top rate a child might meet, `free` is what passes untaxed. */
export const ESTATE: Record<string, { law: Law; tax: number; free: number }> = {
  gb: { law: "freeWill", tax: 0.4, free: 420_000 }, us: { law: "freeWill", tax: 0.4, free: 14_000_000 }, au: { law: "freeWill", tax: 0, free: 0 }, ca: { law: "freeWill", tax: 0, free: 0 }, ke: { law: "freeWill", tax: 0, free: 0 }, tz: { law: "freeWill", tax: 0, free: 0 }, ng: { law: "freeWill", tax: 0, free: 0 }, gh: { law: "freeWill", tax: 0, free: 0 }, za: { law: "freeWill", tax: 0.2, free: 190_000 }, in: { law: "freeWill", tax: 0, free: 0 }, th: { law: "freeWill", tax: 0.05, free: 2_800_000 }, mx: { law: "freeWill", tax: 0, free: 0 }, za1: { law: "freeWill", tax: 0.15, free: 200_000 },
  fr: { law: "forcedShare", tax: 0.45, free: 110_000 }, de: { law: "forcedShare", tax: 0.3, free: 430_000 }, es: { law: "forcedShare", tax: 0.34, free: 17_000 }, nl: { law: "forcedShare", tax: 0.2, free: 26_000 }, se: { law: "forcedShare", tax: 0, free: 0 }, dk: { law: "forcedShare", tax: 0.15, free: 48_000 }, jp: { law: "forcedShare", tax: 0.55, free: 250_000 }, kr: { law: "forcedShare", tax: 0.5, free: 360_000 }, br: { law: "forcedShare", tax: 0.08, free: 0 },
  sa: { law: "faithShares", tax: 0, free: 0 }, jo: { law: "faithShares", tax: 0, free: 0 }, eg: { law: "faithShares", tax: 0, free: 0 }, ma: { law: "faithShares", tax: 0, free: 0 },
};
export const LAWS: Record<Law, string> = {
  freeWill: "Leave it to anyone you like. Without a will, it goes to your partner and children.", forcedShare: "Your children are owed at least half, whatever your will says.",
  faithShares: "Fixed shares under religious law: a son's share is twice a daughter's, a partner has a set share, and a will can only cover a third.", equalShares: "Split evenly between partner and children.",
};
export const estateLaw = (w: World) => ESTATE[w.country.code] ?? { law: "equalShares" as Law, tax: 0, free: 0 };
/** Percentages by person. They need to add up to 100. */
export function writeWill(w: World, p: Person, will: Record<ID, number>): Result {
  const all = Object.entries(will).filter(([id, n]) => w.people[id]?.alive && id !== p.id && n > 0), sum = all.reduce((s, [, n]) => s + n, 0);
  if (p.age < 18) return no("You own a bicycle and a jar of coins. It can wait.");
  if (!all.length || Math.abs(sum - 100) > 0.5) return no("The shares have to add up to a hundred.");
  p.will = Object.fromEntries(all);
  return yes(`Signed and witnessed. ${LAWS[estateLaw(w).law]}`);
}
export function sharesOf(w: World, p: Person): Record<ID, number> {
  const kids = childrenOf(w, p).filter((c) => c.alive), mate = p.partnerId && w.people[p.partnerId]?.alive ? w.people[p.partnerId] : undefined, { law } = estateLaw(w), out: Record<ID, number> = {};
  const add = (id: ID, n: number) => { if (n > 0) out[id] = (out[id] ?? 0) + n; }, wish = Object.entries(p.will ?? {}).filter(([id]) => w.people[id]?.alive), wished = wish.reduce((s, [, n]) => s + n, 0) || 1;
  const byLaw = (part: number) => {
    if (!kids.length && !mate) { const near = [...parentsOf(w, p), ...living(w).filter((o) => o.parentIds.some((x) => p.parentIds.includes(x)))].filter((o) => o.alive && o.id !== p.id); (near.length ? near : [pick(w, adults(w).filter((o) => o.id !== p.id))]).forEach((o, _i, a) => o && add(o.id, part / a.length)); return; }
    if (law === "faithShares") { const m = mate ? (kids.length ? (mate.sex === "f" ? 1 / 8 : 1 / 4) : mate.sex === "f" ? 1 / 4 : 1 / 2) : 0; if (mate) add(mate.id, kids.length ? part * m : part); const units = kids.reduce((s, k) => s + (k.sex === "m" ? 2 : 1), 0); for (const k of kids) add(k.id, (part * (1 - m) * (k.sex === "m" ? 2 : 1)) / units); return; }
    if (mate) add(mate.id, kids.length ? part * 0.4 : part); for (const k of kids) add(k.id, (part * (mate ? 0.6 : 1)) / kids.length);
  };
  const free = !wish.length ? 0 : law === "freeWill" ? 1 : law === "faithShares" ? 1 / 3 : kids.length ? 0.5 : 1;
  for (const [id, n] of wish) add(id, (n / wished) * free);
  if (law === "forcedShare" && kids.length && wish.length) for (const k of kids) add(k.id, 0.5 / kids.length); else if (free < 1) byLaw(1 - free);
  return out;
}
function settle(w: World, p: Person) {
  const shares = Object.entries(sharesOf(w, p)), b = p.bank, { tax, free } = estateLaw(w);
  const mate = p.partnerId ? w.people[p.partnerId] : undefined; if (mate) { mate.partnerId = undefined; if (mate.id === w.playerId) mate.happiness = clamp(mate.happiness - 30); }
  if (!shares.length) return;
  const debts = (b ? b.loans.reduce((s, l) => s + l.left, 0) + b.card.owed + b.arrears : 0) + p.education.debt * 0, life = b?.cover.includes("life") ? 250_000 * Math.max(0.3, w.country.income) : 0;
  let cash = Math.max(0, p.cash + (b ? b.savings + b.mobile + b.wallet + b.offshore + b.trust : 0) + p.pension.pot * 0.5 - debts) + life;
  const whole = cash + p.assets.reduce((s, a) => s + a.value, 0) + (p.portfolio?.value ?? 0), due = p.id === w.playerId || shares.some(([id]) => id === w.playerId) ? Math.max(0, whole - free) * tax : 0;
  cash -= due;
  const things: Asset[] = [...p.assets].sort((a, x) => a.value - x.value);
  while (cash < 0 && things.length) cash += things.pop()!.value * 0.9; // the house goes to pay the tax on the house
  cash = Math.max(0, cash);
  const order = shares.sort((a, x) => x[1] - a[1]), heir = (i: number) => w.people[order[i % order.length][0]];
  for (const [id, part] of shares) {
    const h = w.people[id], n = cash * part;
    if (h.age < 18) { const hb = (h.bank ??= blank()); hb.trust += n; } else h.cash += n;
    if (p.portfolio && part > 0) { const f = (h.portfolio ??= { holdings: {}, value: 0, monthly: [], history: [], trades: [], paidIn: 0, income: 0 }); for (const x of Object.values(p.portfolio.holdings)) { const y = (f.holdings[x.id] ??= { id: x.id, units: 0, cost: 0 }); y.units += x.units * part; y.cost += x.cost * part; } f.value += p.portfolio.value * part; }
    if (id === w.playerId && whole > 100) report(w, `${h.name} inherits ${Math.round(whole * part - due * part).toLocaleString()} from ${p.name}`, [h.id], "family", 60);
  }
  things.forEach((a, i) => heir(i).assets.push(a));
  if (p.things?.length) (heir(0).things ??= []).push(...p.things.slice(-20));
  Object.values(w.companies).filter((c) => c.ownerId === p.id).forEach((c, i) => { c.ownerId = heir(i).id; });
  for (const f of Object.values(w.firms?.firms ?? {})) if (f.ownerId === p.id) f.ownerId = heir(0).id;
  for (const c of Object.values(w.sports?.clubs ?? {})) if (c.ownerId === p.id) c.ownerId = heir(0).id;
  if (w.empire) for (const h of Object.values(w.empire.holdings)) if (h.ownerId === p.id) h.ownerId = heir(0).id;
  p.cash = 0; p.assets = []; p.things = []; p.portfolio = undefined; p.pension.pot = 0; p.bank = undefined;
}
const blank = (): NonNullable<Person["bank"]> => ({ savings: 0, mobile: 0, wallet: 0, offshore: 0, trust: 0, loans: [], card: { on: false, limit: 0, owed: 0 }, score: 560, cover: [], lifestyle: "normal", arrears: 0, lateMonths: 0, bankruptUntil: 0, side: {}, lastSide: {}, statement: [], autoSave: 0 });
hooks.inherit = settle;

// ---------- Splitting up ----------

export function divorce(w: World, p: Person): Result {
  const o = p.partnerId ? w.people[p.partnerId] : undefined;
  if (!o) return no("You're not married.");
  const royal = w.royal?.members.includes(p.id), mine = netWorth(w, p), theirs = netWorth(w, o), gap = p.prenup ? 0 : clamp((mine - theirs) * 0.5, -1e12, 1e12), give = gap > 0 ? Math.min(p.cash + (p.bank?.savings ?? 0), gap) : -Math.min(o.cash, -gap);
  let left = give; if (give > 0) { const c = Math.min(p.cash, left); p.cash -= c; left -= c; if (p.bank) p.bank.savings = Math.max(0, p.bank.savings - left); } else p.cash -= give;
  o.cash = Math.max(0, o.cash + give);
  p.partnerId = undefined; o.partnerId = undefined; p.prenup = undefined; (w.life?.exes ?? []).push(o.id);
  like(o, p, -45); like(p, o, -20); remember(w, o, p, "The day it ended", -20); p.happiness = clamp(p.happiness - 14);
  if (royal && w.royal) w.royal.popularity = clamp(w.royal.popularity - 5);
  report(w, `${p.name} and ${o.name} divorce`, [p.id, o.id], "family", 25);
  return yes(p.prenup ? "Clean, quick, cold." : give > 0 ? `You sign over ${Math.round(give).toLocaleString()}. Then you divide the spoons.` : "Boxes in the hall. Yours have your handwriting on them.");
}

// ---------- Growing as a person ----------

export const HABITS: Record<keyof Habits, { name: string; say: string }> = {
  exercise: { name: "Exercise most days", say: "Shoes by the door, so there's no excuse." }, reading: { name: "Read before bed", say: "Ten pages. It becomes forty." }, meditation: { name: "Meditate", say: "You sit. Your mind makes a shopping list. You sit." }, earlyNights: { name: "Early nights", say: "In bed by ten. You've become your father." },
  drinking: { name: "Drink most evenings", say: "Just the one. It's never just the one." }, smoking: { name: "Smoke", say: "You cough, and look cool for four seconds." }, kindness: { name: "Do one kind thing a day", say: "You carry someone's bags. They tell you about their hip." }, saving: { name: "Track every coin", say: "A little notebook. Your future self wants to hug you." },
};
export function toggleHabit(w: World, p: Person, k: keyof Habits): Result {
  const h = (p.habits ??= { exercise: false, reading: false, meditation: false, earlyNights: false, drinking: false, smoking: false, kindness: false, saving: false });
  if (!HABITS[k]) return no("Which habit?");
  if (["drinking", "smoking"].includes(k) && p.age < 18) return no("No. Absolutely not.");
  if (h[k] && ["drinking", "smoking"].includes(k) && rand(w) < 0.45) return no("You last nine days. It's harder than you thought. Try again, or get help.");
  h[k] = !h[k]; return yes(h[k] ? HABITS[k].say : "You stop. It's strange how quiet that is.");
}
export function getHelp(w: World, p: Person): Result {
  const h = p.habits;
  if (!h || (!h.drinking && !h.smoking)) return no("You walk past the building. You don't need it.");
  p.energy = Math.max(0, p.energy - 30);
  if (rand(w) < 0.82) { h.drinking = false; h.smoking = false; p.health = clamp(p.health + 6); p.happiness = clamp(p.happiness + 8); return yes("A circle of chairs, bad coffee, true stories. Ninety days later they give you a coin, and you keep it in your pocket forever."); }
  return no("You leave halfway through. They tell you the chair's still yours.");
}

// ---------- Everyone else's life goes on ----------

export function tickSociety(w: World) {
  const me = w.people[w.playerId], h = me.habits;
  if (me.alive) {
    const up = (k: keyof Person["apt"], n: number) => { me.apt[k] = clamp(me.apt[k] + n * (1 - me.apt[k] / 118)); };
    if (h?.exercise) { up("fitness", 2.4); me.health = clamp(me.health + 1.8); } else if (me.age > 30) me.apt.fitness = clamp(me.apt.fitness - 0.6);
    if (h?.reading) up("brains", 1.6); if (h?.meditation) { me.happiness = clamp(me.happiness + 3); up("leadership", 0.5); } if (h?.earlyNights) me.health = clamp(me.health + 1); if (h?.kindness) { me.reputation.trust = clamp(me.reputation.trust + 1.5); me.happiness = clamp(me.happiness + 1.5); }
    if (h?.saving && me.bank) me.bank.score = clamp(me.bank.score + 6, 300, 850); if (h?.drinking) { me.health = clamp(me.health - 3); me.happiness = clamp(me.happiness - 1); } if (h?.smoking) me.health = clamp(me.health - 3.5);
    me.health = clamp(me.health + (me.age < 40 ? 1.2 : 0) + (w.country.quality.health - 45) * 0.012); if (me.happiness < 20) me.energy = me.energy * 0.8;
  }
  const near = (p: Person) => (me.relationships[p.id] ?? 0) > 15 || (p.relationships[me.id] ?? 0) > 15 || p.reputation.fame > 55 || me.job?.colleagues.includes(p.id);
  const tell = (p: Person, text: string, others: ID[] = [], q = 50) => { if (near(p) || others.some((id) => near(w.people[id]))) report(w, text, [p.id, ...others], "family", q); };
  for (const p of adults(w)) {
    if (p.id === me.id) continue;
    // Strong memories pull feelings back towards them, for better or worse.
    const m = memoriesOf(p, me.id).reduce((s, x) => s + x.weight, 0), r = p.relationships[me.id] ?? 0;
    if (r) p.relationships[me.id] = clamp(r + (m ? (clamp(m * 1.4, -80, 80) - r) * 0.06 : -r * 0.025), -100, 100);
    if (p.jail || w.royal?.members.includes(p.id)) continue;
    const mate = p.partnerId ? w.people[p.partnerId] : undefined;
    if (!mate && p.age < 60 && rand(w) < 0.05) { const o = pick(w, adults(w).filter((x) => x.id !== me.id && x.id !== p.id && !x.partnerId && !x.jail && x.sex !== p.sex && Math.abs(x.age - p.age) < 10 && !x.parentIds.some((k) => p.parentIds.includes(k)) && !x.parentIds.includes(p.id) && !p.parentIds.includes(x.id) && !w.royal?.members.includes(x.id))); if (o) { p.partnerId = o.id; o.partnerId = p.id; tell(p, `${p.name} and ${o.name} get married`, [o.id], 70); } }
    else if (mate && mate.id !== me.id && p.id < mate.id && rand(w) < 0.014 + (p.reputation.heat > 40 ? 0.05 : 0)) { p.partnerId = undefined; mate.partnerId = undefined; like(p, mate, -40); like(mate, p, -40); tell(p, `${p.name} and ${mate.name} split up`, [mate.id], 30); }
    if (p.job && rand(w) < 0.018 + (w.country.growth < 0 ? 0.04 : 0)) { p.job = undefined; p.salary *= 0.6; tell(p, `${p.name} loses their job`, [], 25); }
    if (!p.movedAway && !p.career && near(p) && !me.parentIds.includes(p.id) && !me.childIds.includes(p.id) && me.partnerId !== p.id && rand(w) < 0.02) { p.movedAway = pick(w, ["the coast", "the capital", "Canada", "Dubai", "a village near the border", "Lisbon", "her sister's farm", "Singapore"].filter((x) => p.sex === "f" || !x.startsWith("her"))); like(p, me, -6); report(w, `${p.name} moves away to ${p.movedAway}`, [p.id], "family", 35); }
    else if (p.movedAway && rand(w) < 0.12) { report(w, `${p.name} is back from ${p.movedAway}`, [p.id], "family", 60); p.movedAway = undefined; }
    p.happiness = clamp(p.happiness + between(w, -4, 4) + (52 - p.happiness) * 0.05);
  }
}
