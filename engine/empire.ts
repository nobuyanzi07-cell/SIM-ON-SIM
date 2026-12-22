// Empire building: managers and CEOs, stock, rivals, customers, new cities, takeovers and a holding company.
import { ID, Person, Result, World, adults, between, clamp, newId, no, pick, rand, report, spendEnergy, wealth, willingness, yes } from "./engine";
import { FIRMS, Firm, FirmTypeId, GRADES, firmsOf, kitQuality, launchProduct, quoteProduct } from "./firms";
import { remember } from "./society";
import { areaOf } from "./town";
import { sued } from "./justice";

export interface Rival { id: ID; type: string; name: string; size: number; quality: number; price: number; cash: number; founded: number; bossId?: ID; mood: number }
export interface Holding { id: ID; name: string; ownerId: ID; cash: number; firmIds: ID[]; founded: number }
export interface EmpireState { rivals: Record<ID, Rival>; holdings: Record<ID, Holding> }
const state = (w: World) => (w.empire ??= { rivals: {}, holdings: {} });
const money = (n: number) => Math.round(n).toLocaleString();
const mine = (w: World, p: Person, id: ID): Firm | undefined => { const f = w.firms!.firms[id]; return f?.ownerId === p.id ? f : undefined; };
const NOT = no("That's not your business.");
const WORDS = ["Prime", "Union", "Kestrel", "Golden", "Northgate", "Swift", "Royal", "Anchor", "Bluebird", "Summit", "Pioneer", "Crown"];

// ---------- Someone to run it ----------

export const BOSS_STYLE = { careful: "Never loses money. Never makes much, either.", bold: "Expands fast. Sometimes off a cliff.", kind: "Staff would walk through walls for them.", ruthless: "Profits up. Morale, less so." } as const;
export function bossCandidates(w: World, f: Firm) {
  const k = wealth(w), seed = f.founded * 7 + w.year, n = [...w.country.names.f, ...w.country.names.m], t = FIRMS[f.type], base = Math.max(t.wage * 0.3, Math.min(t.wage * 1.1, t.setup * 0.25 * f.branches, f.cash * 0.12 + Math.max(0, f.lastProfit) * 0.25));
  return [0, 1, 2, 3].map((i) => { const skill = 38 + ((seed * (i + 3) * 13) % 55); return { name: `${n[(seed * (i + 2)) % n.length]} ${w.country.names.last[(seed + i * 5) % w.country.names.last.length]}`, skill, style: (Object.keys(BOSS_STYLE) as (keyof typeof BOSS_STYLE)[])[(seed + i) % 4], pay: Math.round(base * (0.6 + Math.pow(skill / 60, 2)) * Math.max(0.35, k)) }; });
}
export function appointBoss(w: World, p: Person, firmId: ID, i: number, role: "manager" | "ceo"): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT;
  const c = bossCandidates(w, f)[i];
  if (!c) return no("They've taken another job.");
  if (f.cash < c.pay * 0.3) return no("The business can't cover the first few months of their pay.");
  f.boss = { name: c.name, role, skill: c.skill, pay: Math.round(c.pay * (role === "ceo" ? 1.4 : 1)), style: c.style, loyalty: 60, since: w.year };
  report(w, `${c.name} takes charge at ${f.name}`, [p.id], "business");
  return yes(`${c.name} asks for the numbers before the coffee. ${role === "ceo" ? "You can stop running this one. Really. Let go." : "You'll still make the big calls."}`);
}
export function appointFamily(w: World, p: Person, firmId: ID, personId: ID): Result {
  const f = mine(w, p, firmId), o = w.people[personId];
  if (!f) return NOT;
  if (!o?.alive || o.age < 18 || o.jail || o.career || willingness(p, o) < 0) return no("They say no, nicely.");
  o.job = undefined; o.salary = 0; o.career = "employee";
  f.boss = { name: o.name, role: "ceo", skill: clamp(o.talent * 0.45 + o.apt.leadership * 0.45 + 5), pay: Math.round(FIRMS[f.type].wage * 2 * Math.max(0.35, wealth(w))), style: o.traits.morals > 60 ? "kind" : o.traits.ambition > 65 ? "bold" : "careful", loyalty: 85, since: w.year, personId: o.id };
  o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + 20, -100, 100); remember(w, o, p, `You trusted me with ${f.name}`, 18);
  return yes(`${o.name.split(" ")[0]} sits in your chair, and spins it once when they think you've gone.`);
}
export function dismissBoss(w: World, p: Person, firmId: ID): Result {
  const f = mine(w, p, firmId), b = f?.boss;
  if (!f || !b) return NOT;
  if (b.personId) { const o = w.people[b.personId]; if (o.career === "employee") o.career = undefined; o.salary = b.pay * 0.5; o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) - 45, -100, 100); remember(w, o, p, "You fired me", -22); }
  f.cash -= Math.min(f.cash, b.pay * 0.5); f.boss = undefined;
  if (rand(w) < 0.3) sued(w, b.name, "unfair dismissal", b.pay * between(w, 0.5, 1.5), between(w, 20, 70), b.personId);
  return yes("Two security guards and a cardboard box. The office is very quiet.");
}

// ---------- Stock ----------

export const unitCost = (w: World, f: Firm) => FIRMS[f.type].fee * 0.52 * (0.6 + wealth(w) * 0.4);
export function orderStock(w: World, p: Person, firmId: ID, units: number): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT;
  if (!FIRMS[f.type].sells) return no("This business doesn't keep stock.");
  units = Math.round(units); const bulk = units > 20_000 ? 0.86 : units > 5_000 ? 0.92 : 1, cost = units * unitCost(w, f) * bulk;
  if (!(units > 0) || f.cash < cost) return no(`That order costs ${money(cost)}.`);
  f.cash -= cost; f.stock = { units: (f.stock?.units ?? 0) + units, auto: false };
  return yes(`${money(units)} units, stacked to the roof. ${bulk < 1 ? "Bulk discount." : "The driver wants a signature."}`);
}
export function autoStock(w: World, p: Person, firmId: ID): Result { const f = mine(w, p, firmId); if (!f || !FIRMS[f.type].sells) return NOT; f.stock = { units: f.stock?.units ?? 0, auto: !(f.stock?.auto ?? true) }; return yes(f.stock.auto ? "Your supplier fills the shelves by themselves. It costs a bit more." : "You order the stock yourself now. Run out, and you sell nothing."); }

// ---------- Rivals ----------

export const rivalsOf = (w: World, f: Firm) => Object.values(state(w).rivals).filter((r) => r.type === f.type).sort((a, b) => b.size - a.size);
export const shareOf = (w: World, f: Firm) => { const me = f.branches * (0.4 + f.reputation / 60), all = rivalsOf(w, f).reduce((s, r) => s + r.size * (0.4 + r.quality / 60), 0) + me; return me / all; };
function newRival(w: World, type: string, size?: number): Rival {
  const boss = rand(w) < 0.5 ? pick(w, adults(w).filter((p) => p.id !== w.playerId && !p.jail)) : undefined;
  const r: Rival = { id: newId(w, "rv"), type, name: `${boss && rand(w) < 0.6 ? boss.name.split(" ").pop() : pick(w, WORDS)} ${FIRMS[type].name.split(" ").pop()}`, size: size ?? Math.ceil(Math.pow(rand(w), 2.4) * 9), quality: between(w, 25, 80), price: between(w, 0.8, 1.35), cash: 0, founded: w.year, bossId: boss?.id, mood: 0 };
  r.cash = FIRMS[type].setup * r.size * between(w, 0.3, 1.4);
  return (state(w).rivals[r.id] = r);
}
export const rivalPrice = (w: World, r: Rival) => Math.round(FIRMS[r.type].setup * r.size * (1.3 + r.quality / 50) * Math.max(0.35, wealth(w)) + r.cash);
export type Move = "priceWar" | "poach" | "rumour" | "truce" | "buyOut" | "spy";
export function against(w: World, p: Person, firmId: ID, rivalId: ID, move: Move): Result {
  const f = mine(w, p, firmId), r = state(w).rivals[rivalId];
  if (!f || !r || r.type !== f.type) return NOT;
  const boss = r.bossId ? w.people[r.bossId] : undefined, sour = (n: number) => { r.mood -= n; if (boss) { boss.relationships[p.id] = clamp((boss.relationships[p.id] ?? 0) - n, -100, 100); if (n > 15) remember(w, boss, p, `What you did to ${r.name}`, -n * 0.7); } };
  if (move !== "buyOut" && !spendEnergy(w, p, 7)) return no("You've fought enough for one year.");
  switch (move) {
    case "priceWar": { const cost = FIRMS[f.type].setup * 0.25 * f.branches; if (f.cash < cost) return no(`A price war burns about ${money(cost)}.`); f.cash -= cost; f.edge = (f.edge ?? 1) * 1.22; r.cash -= cost * 1.3; r.size *= 0.93; sour(18); return yes("Half price, big red signs. Their shop's empty by Thursday. So are both your tills."); }
    case "poach": { const pay = FIRMS[f.type].wage * 1.3; if (f.cash < pay * 0.3) return no("You can't afford their best."); f.staff.push({ id: newId(w, "e"), name: `${pick(w, [...w.country.names.f, ...w.country.names.m])} ${pick(w, w.country.names.last)}`, role: FIRMS[f.type].roles[0], skill: clamp(r.quality + between(w, 5, 20)), pay: Math.round(pay), morale: 75 }); r.quality = clamp(r.quality - 7); sour(22); return yes(`Their best person starts with you on Monday. ${r.name} changes the locks.`); }
    case "rumour": if (w.life) w.life.karma = clamp(w.life.karma - 6); sour(28); if (rand(w) < 0.35) { sued(w, r.name, "slander", FIRMS[f.type].setup * between(w, 0.3, 1), between(w, 45, 85), r.bossId); f.reputation = clamp(f.reputation - 8); return no("It's traced back to your office printer. Their lawyer's very happy."); } r.quality = clamp(r.quality - 12); return yes("Something about rats. By Friday it's something about bigger rats.");
    case "truce": if (r.mood < -30) return no("They hang up."); r.mood += 25; f.edge = (f.edge ?? 1) * 1.06; if (boss) boss.relationships[p.id] = clamp((boss.relationships[p.id] ?? 0) + 14, -100, 100); return yes("A long lunch. You each get a side of town. Nobody writes it down, because it isn't legal.");
    case "spy": if (rand(w) < 0.25) { sour(30); return no("Your spy likes it better there."); } f.reputation = clamp(f.reputation + 4); return yes(`${r.name}: about ${money(r.cash)} in the bank, quality ${Math.round(r.quality)}, and a landlord who hates them.`);
    case "buyOut": {
      const price = rivalPrice(w, r) * (r.mood < -30 ? 1.4 : 1), h = f.holdingId ? state(w).holdings[f.holdingId] : undefined, pot = f.cash + (h?.cash ?? 0) + p.cash;
      if (pot < price) return no(`They want ${money(price)}. You can reach ${money(pot)}.`);
      let left = price; const take = (n: number) => { const x = Math.min(n, left); left -= x; return x; }; f.cash -= take(f.cash * 0.95); if (h) h.cash -= take(h.cash); p.cash -= take(p.cash);
      f.branches += Math.max(1, Math.round(r.size)); f.reputation = clamp((f.reputation * 2 + r.quality) / 3); for (const e of f.equipment) e.worth *= 1.4;
      delete state(w).rivals[r.id]; if (boss) { boss.cash += price * 0.8; }
      report(w, `${f.name} swallows ${r.name} for ${money(price)}`, [p.id], "business", 72);
      return yes(`You own ${r.name}. Their sign comes down on a Tuesday, in the rain.`);
    }
  }
}

// ---------- Growing ----------

export const CITIES = ["the capital", "the coast", "the lakeside", "the highlands", "the border town", "the port"];
export function enterCity(w: World, p: Person, firmId: ID, city: string): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT;
  if (!CITIES.includes(city) || f.cities?.includes(city)) return no("You're already there.");
  const cost = FIRMS[f.type].setup * (1.4 + (f.cities?.length ?? 0) * 0.5) * Math.max(0.35, wealth(w));
  if (f.cash < cost) return no(`Opening in ${city} costs ${money(cost)}.`);
  f.cash -= cost; (f.cities ??= []).push(city); f.branches += 1; f.buzz = clamp(f.buzz + 15);
  report(w, `${f.name} arrives in ${city}`, [p.id], "business", 65);
  return yes(`Different accent, same sign over the door.`);
}
export function basedIn(w: World, p: Person, firmId: ID, areaId: string): Result {
  const f = mine(w, p, firmId), a = w.town?.areas.find((x) => x.id === areaId);
  if (!f || !a) return NOT;
  f.areaId = areaId; f.reputation = clamp(f.reputation + (a.develop - 50) * 0.04);
  return yes(`Head office: ${a.name}. ${a.develop < 35 ? "The first real jobs this place has had in years." : "The rent's a crime. The view's not bad."}`);
}
/** One company to own the others. Lower tax, one pot of money. */
export function createHolding(w: World, p: Person, name: string, firmIds: ID[]): Result {
  const list = firmIds.map((id) => mine(w, p, id)).filter((f): f is Firm => !!f && !f.holdingId);
  if (list.length < 2) return no("A holding company needs at least two businesses to hold.");
  if (Object.values(state(w).holdings).some((h) => h.ownerId === p.id)) return no("You already have one. Add the others to it.");
  const cost = 25_000 * Math.max(0.3, wealth(w)); if (p.cash < cost) return no(`Lawyers want ${money(cost)}.`); p.cash -= cost;
  const h: Holding = { id: newId(w, "hc"), name, ownerId: p.id, cash: 0, firmIds: list.map((f) => f.id), founded: w.year }; state(w).holdings[h.id] = h; for (const f of list) f.holdingId = h.id;
  report(w, `${p.name} brings it all together as ${name}`, [p.id], "business", 75);
  return yes(`${name}. A brass plate, a quiet floor, and nobody who can tell you what it does.`);
}
export const holdingOf = (w: World, p: Person) => Object.values(state(w).holdings).find((h) => h.ownerId === p.id);
export function holdingMove(w: World, p: Person, what: "add" | "sweep" | "fund" | "payMe", firmId?: ID, amount = 0): Result {
  const h = holdingOf(w, p), f = firmId ? mine(w, p, firmId) : undefined;
  if (!h) return no("You don't have a holding company.");
  if (what === "add") { if (!f || f.holdingId) return NOT; f.holdingId = h.id; h.firmIds.push(f.id); return yes(`${f.name} joins the group.`); }
  if (what === "sweep") { let n = 0; for (const id of h.firmIds) { const x = w.firms!.firms[id]; if (!x) continue; const spare = Math.max(0, x.cash - FIRMS[x.type].setup * 0.4 * x.branches); x.cash -= spare; n += spare; } h.cash += n; return n ? yes(`${money(n)} moves up to the top floor.`) : no("Nobody has anything spare."); }
  if (!(amount > 0) || h.cash < amount) return no(`${h.name} holds ${money(h.cash)}.`);
  h.cash -= amount; if (what === "fund") { if (!f) { h.cash += amount; return NOT; } f.cash += amount; return yes(`${money(amount)} for ${f.name}.`); }
  p.cash += amount * (1 - w.country.taxRate * 0.45); return yes("A dividend. You sign it to yourself.");
}

// ---------- Each year ----------

export function initEmpire(w: World) { w.empire = { rivals: {}, holdings: {} }; for (const t of Object.keys(FIRMS)) if (t !== "charity") for (let i = 0; i < 2 + Math.floor(rand(w) * 2); i++) newRival(w, t); }
/** Runs before the books are done, so the boss's choices count this year. */
export function tickEmpire(w: World) {
  const s = state(w), me = w.people[w.playerId];
  for (const h of Object.values(s.holdings)) { h.firmIds = h.firmIds.filter((id) => w.firms!.firms[id]); if (!w.people[h.ownerId].alive || !h.firmIds.length) { if (w.people[h.ownerId].alive) w.people[h.ownerId].cash += h.cash; delete s.holdings[h.id]; } }
  for (const f of Object.values(w.firms!.firms)) {
    const t = FIRMS[f.type], b = f.boss;
    if (b?.personId && !w.people[b.personId].alive) f.boss = undefined;
    else if (b) run(w, f);
    const share = shareOf(w, f), prices = rivalsOf(w, f), avg = prices.length ? prices.reduce((a, r) => a + r.price, 0) / prices.length : 1;
    // How you stack up against a fair slice of the market. Last year's fights fade.
    f.edge = clamp((1 + ((f.edge ?? 1) - 1) * 0.35) * clamp(0.78 + share * (prices.length + 1) * 0.24, 0.7, 1.35) * clamp(avg / f.fees, 0.75, 1.25), 0.5, 1.7);
    if (f.areaId) { const a = w.town?.areas.find((x) => x.id === f.areaId); if (a) f.edge *= clamp(0.8 + a.develop / 260, 0.8, 1.15); }
    if (f.holdingId && f.lastProfit > 0) f.cash += f.lastProfit * w.country.taxRate * 0.18;
    // Real customers, with opinions.
    const q = f.reputation * 0.6 + kitQuality(f) * 0.25 + between(w, -10, 14);
    f.reviews = adults(w).filter((o) => o.id !== f.ownerId && !o.jail).sort(() => rand(w) - 0.5).slice(0, 3).map((o) => { const stars = Math.round(clamp(q + between(w, -18, 18) + (o.relationships[f.ownerId] ?? 0) * 0.15, 5, 99) / 20 + 0.4); return { by: o.id, stars: Math.max(1, Math.min(5, stars)), text: ["Never again. I want my afternoon back.", "It was fine until it wasn't.", "Does the job.", "Really good. Told my sister.", "I'd live here if they let me."][Math.max(1, Math.min(5, stars)) - 1] }; });
    if (f.ownerId === me.id && rand(w) < 0.07 && f.staff.length > 2) sued(w, pick(w, f.staff).name, pick(w, ["an injury at work", "unpaid overtime", "unfair treatment"]), t.wage * between(w, 0.3, 1.6) * Math.max(0.35, wealth(w)), between(w, 20, 75));
    if (f.ownerId === me.id && f.areaId) for (const o of adults(w).slice(0, 2)) if (areaOf(w, f.areaId).develop < 35) o.relationships[me.id] = clamp((o.relationships[me.id] ?? 0) + 1, -100, 100);
  }
  for (const r of Object.values(s.rivals)) {
    if (r.bossId && !w.people[r.bossId]?.alive) r.bossId = undefined;
    r.quality = clamp(r.quality + between(w, -5, 5.5)); r.price = clamp(r.price + between(w, -0.08, 0.08), 0.6, 1.8);
    const fight = Object.values(w.firms!.firms).filter((f) => f.type === r.type).reduce((a, f) => a + shareOf(w, f), 0);
    r.cash += FIRMS[r.type].setup * r.size * (0.1 + (r.quality - 45) / 260 - fight * 0.22 + w.country.growth * 2 + between(w, -0.14, 0.14));
    if (r.cash > FIRMS[r.type].setup * 1.6 && rand(w) < 0.4) { r.size += 1; r.cash -= FIRMS[r.type].setup; }
    if (r.cash < -FIRMS[r.type].setup * 0.4 * r.size) { delete s.rivals[r.id]; if (firmsOf(w, me).some((f) => f.type === r.type)) report(w, `${r.name} shuts its doors for good`, [], "business", 55); }
  }
  for (const t of Object.keys(FIRMS)) if (t !== "charity" && Object.values(s.rivals).filter((r) => r.type === t).length < 2 && rand(w) < 0.5) { const r = newRival(w, t, 1); if (firmsOf(w, me).some((f) => f.type === t)) report(w, `A new rival opens across the road: ${r.name}`, r.bossId ? [r.bossId] : [], "business", 45); }
}
/** What a manager does so you don't have to. */
function run(w: World, f: Firm) {
  const b = f.boss!, t = FIRMS[f.type], good = b.skill / 100, spare = () => f.cash - t.setup * (b.style === "bold" ? 0.12 : b.style === "careful" ? 0.55 : 0.3) * f.branches;
  for (const e of f.equipment) if (e.condition < 80 && spare() > 0) { const c = e.worth * (100 - e.condition) * 0.0016; f.cash -= c; e.condition = 100; }
  const want = Math.min(24 * f.branches, Math.ceil(f.branches * (1.6 + good * 2.6)));
  for (let i = f.staff.length; i < want && (i < 2 ? f.cash > t.wage * 0.7 : spare() > t.wage * 1.1); i++) { const skill = clamp(between(w, 30, 60) + good * 30); f.staff.push({ id: newId(w, "e"), name: `${pick(w, [...w.country.names.f, ...w.country.names.m])} ${pick(w, w.country.names.last)}`, role: t.roles[i % t.roles.length], skill, pay: Math.round(t.wage * (0.55 + skill / 110)), morale: 65 }); f.cash -= t.wage * 0.15; }
  for (const [name, price] of t.kit) { const have = f.equipment.find((e) => e.name === name), g = b.skill > 72 ? "new" : "used"; if (!have && spare() > price * GRADES[g].price * f.branches * 1.4 && f.cash - price * GRADES[g].price * f.branches > t.wage * 1.5) { const c = price * GRADES[g].price * f.branches; f.cash -= c; f.equipment.push({ id: newId(w, "e"), name, grade: g, condition: g === "used" ? 65 : 100, worth: c * 0.8 }); } else if (!have && f.debt < t.setup * 1.5 + f.lastRevenue * 0.4) { const c = price * GRADES.used.price * f.branches; f.debt += c; f.equipment.push({ id: newId(w, "e"), name, grade: "used", condition: 65, worth: c * 0.8 }); } }
  if (f.lastProfit < 0 && f.staff.length > 3 * f.branches && b.style !== "kind") f.staff.splice(f.staff.indexOf([...f.staff].sort((a, x) => a.skill - x.skill)[0]), 1);
  for (const e of f.staff) { e.skill = clamp(e.skill + good); e.pay = Math.round(e.pay + Math.max(0, t.wage * (0.55 + e.skill / 110) - e.pay) * 0.4); e.morale = clamp(e.morale + ({ kind: 7, careful: 1, bold: 0, ruthless: -6 } as const)[b.style]); }
  if (spare() > t.setup * 0.2) { const n = spare() * (b.style === "bold" ? 0.25 : 0.1); f.cash -= n; f.buzz = clamp(f.buzz + Math.sqrt(n / (t.setup * 0.2)) * 12 * (0.6 + good * 0.6)); }
  if (b.role === "ceo" && f.lastProfit > t.setup * 0.15 * f.branches && spare() > t.setup * (1 + f.branches) * (b.style === "bold" ? 1.1 : 2) && rand(w) < 0.25 + good * 0.3) { f.cash -= t.setup * (1 + f.branches); f.branches++; report(w, `${b.name} opens branch ${f.branches} of ${f.name}`, [f.ownerId], "business", 60); }
  if (t.products && b.role === "ceo" && f.cash > t.setup * 0.4 && !f.products.some((x) => w.year - x.launched < 3)) { // someone has to have ideas
    const owner = w.people[f.ownerId], plan = { name: pick(w, WORDS), category: t.name, look: "minimal" as const, material: "standard" as const, colour: "midnight", features: ["smart" as const], price: 1, research: f.cash * 0.12, launchBudget: f.cash * 0.08 }, tired = owner.energy;
    owner.energy = 100; launchProduct(w, owner, f.id, { ...plan, price: quoteProduct(w, f, plan).fairPrice }); owner.energy = tired;
    if (f.products.length > 5) f.products.shift();
  }
  if (t.sells && !f.stock?.auto && f.stock) f.stock.auto = true;
  f.reputation = clamp(f.reputation + (good - 0.45) * 5); b.loyalty = clamp(b.loyalty + between(w, -7, 6)); b.skill = clamp(b.skill + 0.6);
  if (b.style === "ruthless" && rand(w) < 0.12) { const n = f.cash * 0.12; f.cash -= n; report(w, `${b.name} vanishes from ${f.name} with ${money(n)}`, [f.ownerId], "business", 12); f.boss = undefined; }
  else if (b.loyalty < 20 && rand(w) < 0.4) { report(w, `${b.name} leaves ${f.name} for a rival`, [f.ownerId], "business", 28); f.boss = undefined; }
}
export const canFound = (id: string): id is FirmTypeId => id in FIRMS;
