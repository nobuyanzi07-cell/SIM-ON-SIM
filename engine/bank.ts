// Real money life: accounts, mobile money, pay day, bills, loans, mortgages, cards, insurance, tax and going broke.
import { Asset, ID, Person, Result, World, between, clamp, hooks, isGod, newId, no, rand, report, shadyDeal, wealth, yes } from "./engine";
import { hasTech } from "./tech";
import { areaOf, decide, email, homeAsset, homesForSale, rentIn, spend } from "./town";

export interface Loan { id: ID; kind: "personal" | "mortgage" | "car" | "loanShark"; left: number; rate: number; monthly: number; assetId?: ID; missed: number }
export type Cover = "health" | "car" | "home" | "life" | "travel" | "business";
export type Lifestyle = "frugal" | "normal" | "comfortable" | "lavish";
export interface Bank {
  savings: number; mobile: number; wallet: number; offshore: number; trust: number; // trust is money held until you're 18
  loans: Loan[]; card: { on: boolean; limit: number; owed: number }; score: number; cover: Cover[]; lifestyle: Lifestyle;
  arrears: number; lateMonths: number; bankruptUntil: number; side: Record<string, number>; lastSide: Record<string, number>; statement: { year: number; month: number; text: string; amount: number }[]; autoSave: number;
}
const money = (n: number) => Math.round(n).toLocaleString();
export const bankOf = (p: Person): Bank => (p.bank ??= { savings: 0, mobile: 0, wallet: 0, offshore: 0, trust: 0, loans: [], card: { on: false, limit: 0, owed: 0 }, score: 560, cover: [], lifestyle: "normal", arrears: 0, lateMonths: 0, bankruptUntil: 0, side: {}, lastSide: {}, statement: [], autoSave: 0 });
const line = (w: World, p: Person, text: string, amount: number) => { const b = bankOf(p); b.statement.unshift({ year: w.year, month: w.town?.clock.month ?? 1, text, amount: Math.round(amount) }); b.statement = b.statement.slice(0, 80); };
/** Money from outside your job. The tax office will ask about it in spring. */
export function sideIncome(w: World, p: Person, from: string, n: number) { p.cash += n; if (p.id === w.playerId) { const b = bankOf(p); b.side[from] = (b.side[from] ?? 0) + n; line(w, p, from, n); } }

export type Pot = "savings" | "mobile" | "wallet" | "offshore";
export function move(w: World, p: Person, pot: Pot, amount: number): Result {
  const b = bankOf(p), out = amount > 0, n = Math.abs(amount);
  if (!Number.isFinite(amount) || !n) return no("How much?");
  if (pot === "mobile" && !hasTech(w, "mobileMoney")) return no("Nobody's invented sending money by phone yet.");
  if (pot === "offshore" && out && n < 50_000 && !b.offshore) return no("The man in the linen suit wants at least 50,000 to open an account.");
  if (out ? p.cash < n : b[pot] < n) return no("There isn't that much in there.");
  const fee = pot === "mobile" ? Math.min(3, n * 0.01) : pot === "offshore" ? n * 0.015 : 0;
  p.cash -= amount; b[pot] += amount; if (out) b[pot] -= fee; else p.cash -= fee;
  if (pot === "offshore" && out) shadyDeal(w, p, "hiding money offshore", 0, clamp(35 + Math.log10(n / 50_000) * 14));
  return yes({ savings: out ? `${money(n)} put away. Don't touch it.` : "Back in your account.", mobile: `Ping. ${money(n)} ${out ? "on your phone" : "to your bank"}.`, wallet: out ? "Cash. It feels heavier than numbers." : "The teller counts it twice.", offshore: out ? "It lands on an island you'll never visit, under a name that isn't yours." : "It comes home through three companies." }[pot]);
}
/** Send money to anyone. */
export function sendMoney(w: World, p: Person, toId: ID, n: number): Result {
  const o = w.people[toId];
  if (!o?.alive || o.id === p.id || !(n > 0) || !spend(w, p, n)) return no("That didn't go through.");
  o.cash += n; const g = clamp((n / (o.salary * 0.05 + 50)) * 6, 1, 22);
  o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + g, -100, 100); line(w, p, `Sent to ${o.name}`, -n);
  return yes(`${o.name.split(" ")[0]} has it. "${g > 14 ? "Are you serious? Thank you." : "Received, asante."}"`);
}

// ---------- Borrowing ----------

export const borrowLimit = (w: World, p: Person) => Math.max(0, Math.round((p.salary * 1.4 + p.assets.reduce((s, a) => s + a.value, 0) * 0.2 + 400 * wealth(w)) * clamp((bankOf(p).score - 380) / 260, 0, 1.5) - bankOf(p).loans.filter((l) => l.kind !== "mortgage").reduce((s, l) => s + l.left, 0)));
export const rateFor = (p: Person) => clamp(0.19 - (bankOf(p).score - 450) * 0.0004, 0.045, 0.28);
const addLoan = (w: World, p: Person, kind: Loan["kind"], n: number, rate: number, years: number, assetId?: ID) => { const r = rate / 12, m = years * 12; bankOf(p).loans.push({ id: newId(w, "ln"), kind, left: n, rate, monthly: (n * r) / (1 - Math.pow(1 + r, -m)), assetId, missed: 0 }); };
export function takeLoan(w: World, p: Person, n: number): Result {
  if (p.age < 18) return no("Banks don't lend to children.");
  if (bankOf(p).bankruptUntil > w.year) return no("Not while you're bankrupt.");
  if (!(n > 0) || n > borrowLimit(w, p)) return no(`The most they'll lend you is ${money(borrowLimit(w, p))}.`);
  addLoan(w, p, "personal", n, rateFor(p), 4); p.cash += n; bankOf(p).score = clamp(bankOf(p).score - 8, 300, 850);
  return yes(`${money(n)}, at ${(rateFor(p) * 100).toFixed(1)}%. They smile the whole time.`);
}
export function loanShark(w: World, p: Person, n: number): Result {
  if (p.age < 18 || !(n > 0) || n > 60_000) return no("He laughs, and orders another drink.");
  addLoan(w, p, "loanShark", n, 1.1, 1); p.cash += n;
  return yes("No forms. No questions. He knows where your mother lives, and mentions it twice.");
}
export function repay(w: World, p: Person, loanId: ID, n: number): Result {
  const b = bankOf(p), l = b.loans.find((x) => x.id === loanId);
  if (loanId === "card") { const x = Math.min(n, b.card.owed); if (!(x > 0) || p.cash < x) return no("Nothing to pay, or nothing to pay it with."); p.cash -= x; b.card.owed -= x; b.score = clamp(b.score + 4, 300, 850); return yes(`${money(x)} off the card.`); }
  if (!l) return no("That loan's gone.");
  const x = Math.min(n, l.left); if (!(x > 0) || p.cash < x) return no("You don't have it.");
  p.cash -= x; l.left -= x; if (l.left < 1) { b.loans = b.loans.filter((q) => q !== l); b.score = clamp(b.score + 25, 300, 850); return yes("Paid off. You frame the letter, then feel silly, then leave it up."); }
  return yes(`${money(l.left)} to go.`);
}
export function applyCard(w: World, p: Person): Result {
  const b = bankOf(p);
  if (w.year < 1958) return no("Shops still write what you owe in a book.");
  if (p.age < 18 || b.score < 520 || p.salary < 4_000 * wealth(w)) return no("Declined, by letter, in a very cheerful font.");
  b.card = { on: true, limit: Math.round(p.salary * clamp((b.score - 450) / 700, 0.08, 0.6)), owed: b.card.owed };
  return yes(`Approved for ${money(b.card.limit)}. It isn't your money. Say it out loud.`);
}
/** Buy a real home in a real neighbourhood, with a deposit and a mortgage, or in cash. */
export function buyHome(w: World, p: Person, areaId: string, size: "small" | "family" | "grand", deposit = 1): Result & { asset?: Asset } {
  const h = homesForSale(w).find((x) => x.areaId === areaId && x.size === size), b = bankOf(p);
  if (!h || p.age < 18 || p.jail) return no("You can't buy that.");
  deposit = clamp(deposit, 0.1, 1);
  const down = h.price * deposit, owe = h.price - down;
  if (owe > 0) {
    if (b.bankruptUntil > w.year || b.score < 500) return no("Mortgage refused. Your credit isn't there yet.");
    if (owe > p.salary * 4.5) return no(`They'll lend you four and a half times your pay: ${money(p.salary * 4.5)}.`);
  }
  if (!spend(w, p, down)) return no(`You need ${money(down)} down.`);
  const a = homeAsset(w, areaId, size, h.price); p.assets.push(a);
  if (owe > 0) addLoan(w, p, "mortgage", owe, Math.max(0.035, rateFor(p) - 0.04), 25, a.id);
  report(w, `${p.name} buys a home in ${h.area}`, [p.id], "house", 65);
  return { ...yes(`${owe ? "Twenty-five years of payments, one very small key." : "Paid in full. The agent checks twice."}`), asset: a };
}
export function letHome(w: World, p: Person, assetId: ID): Result {
  const a = p.assets.find((x) => x.id === assetId && x.kind === "house");
  if (!a || p.home?.assetId === assetId) return no("You live there.");
  if (a.spec.let) { delete a.spec.let; return yes("The tenants leave. They've painted the bathroom orange."); }
  a.spec.let = Math.round(a.value * between(w, 0.045, 0.07));
  return yes(`Rented at ${money(Number(a.spec.let))} a year. Nice couple. One dog, they said.`);
}

// ---------- Insurance and bills ----------

export const COVERS: Record<Cover, { name: string; price: (w: World, p: Person) => number }> = {
  health: { name: "Health", price: (w, p) => (900 + p.age * 22) * wealth(w) }, car: { name: "Car", price: (_w, p) => p.assets.filter((a) => a.kind === "car").reduce((s, a) => s + a.value, 0) * (0.035 + (p.driving?.points ?? 0) * 0.004) },
  home: { name: "Home and contents", price: (_w, p) => p.assets.filter((a) => a.kind === "house").reduce((s, a) => s + a.value, 0) * 0.003 + (p.things ?? []).reduce((s, t) => s + t.value, 0) * 0.02 + 60 }, life: { name: "Life", price: (_w, p) => 80 + Math.pow(Math.max(0, p.age - 20), 1.8) * 2.4 },
  travel: { name: "Travel", price: () => 90 }, business: { name: "Business", price: (w, p) => Object.values(w.firms?.firms ?? {}).filter((f) => f.ownerId === p.id).reduce((s, f) => s + f.value, 0) * 0.006 + 200 },
};
export function insure(w: World, p: Person, c: Cover): Result {
  const b = bankOf(p);
  if (!COVERS[c]) return no("They don't cover that.");
  if (b.cover.includes(c)) { b.cover = b.cover.filter((x) => x !== c); return yes("Cancelled. Fingers crossed."); }
  b.cover.push(c); return yes(`${COVERS[c].name} cover, ${money(COVERS[c].price(w, p) / 12)} a month. Read page nine. Nobody reads page nine.`);
}
const STYLE: Record<Lifestyle, number> = { frugal: 0.55, normal: 1, comfortable: 2, lavish: 6 };
export function setLifestyle(p: Person, l: Lifestyle): Result { if (!STYLE[l]) return no("Live how?"); bankOf(p).lifestyle = l; return yes({ frugal: "Rice, beans, and walking.", normal: "Enough, and a bit for Friday.", comfortable: "You stop checking prices on small things.", lavish: "You stop checking prices." }[l]); }
/** Every regular cost, by the month. */
export function monthlyBills(w: World, p: Person): [string, number][] {
  const b = bankOf(p), k = wealth(w), s = STYLE[b.lifestyle], family = p.home?.kind === "family", kids = p.childIds.filter((id) => w.people[id].alive && w.people[id].age < 18).length;
  if (p.age < 18) return [];
  if (p.jail) return b.loans.map((l) => [l.kind === "mortgage" ? "Mortgage" : "Loan", l.monthly]);
  return ([
    ["Rent", (p.home?.kind === "rent" ? p.home.rent : 0) / 12], ["Food and home", ((family ? 2_600 : 5_200) * s * k) / 12], ["Power and water", ((family || p.home?.kind === "street" ? 300 : 1_900) * Math.sqrt(s) * k) / 12], [hasTech(w, "mobilePhone") ? "Phone and internet" : "Telephone", (620 * k) / 12],
    ["Getting about", ((p.assets.some((a) => a.kind === "car") ? 3_800 : 1_300) * k) / 12], ["Children", (kids * 3_900 * Math.max(1, s * 0.8) * k) / 12], ["Pets", ((w.life?.pets.length ?? 0) * 280 * k) / 12],
    ...b.cover.map((c) => [`${COVERS[c].name} insurance`, COVERS[c].price(w, p) / 12] as [string, number]), ...b.loans.map((l) => [{ mortgage: "Mortgage", personal: "Loan", car: "Car loan", loanShark: "The man in the bar" }[l.kind], l.monthly] as [string, number]), ["Family and friends", p.home?.kind === "street" ? 0 : (p.salary * 0.09) / 12], ["Card, minimum", b.card.owed * 0.04],
  ] as [string, number][]).filter(([, n]) => n > 0.01);
}
/** Where your money comes from, over a year. */
export function incomeStreams(w: World, p: Person): [string, number][] {
  const b = bankOf(p);
  return ([["Pay", p.jail ? 0 : p.salary], ["Dividends and interest", p.portfolio?.income ?? 0], ["Rent from tenants", p.assets.reduce((s, a) => s + Number(a.spec.let ?? 0), 0)], ["Your companies' profit", Object.values(w.firms?.firms ?? {}).filter((f) => f.ownerId === p.id).reduce((s, f) => s + f.lastProfit, 0)], ["Savings interest", b.savings * 0.03], ["Sponsors", p.sponsors.reduce((s, x) => s + x.yearlyFee, 0)], ["Patents", (w.tech?.patents ?? []).filter((x) => x.ownerId === p.id).length * 1], ...Object.entries(b.lastSide)] as [string, number][]).filter(([, n]) => Math.abs(n) >= 1);
}

function monthly(w: World) {
  const p = w.people[w.playerId];
  if (!p.alive) return;
  const b = bankOf(p), t = w.town!, god = isGod(w, p) && w.god.infiniteMoney;
  if (p.age < 18) { const kind = p.parentIds.map((id) => w.people[id]).find((o) => o.alive); if (kind && p.age > 5) { const n = Math.min(kind.cash * 0.0004, 60) * (0.3 + p.age / 20); p.cash += n; } return; }
  if (b.trust > 0) { p.cash += b.trust; email(w, "Barton Bank", "Your trust fund", `You're of age. ${money(b.trust)} has moved to your account.`); b.trust = 0; }
  const pay_ = p.jail ? 0 : (p.salary / 12) * (1 - w.country.taxRate);
  if (pay_ > 0) { p.cash += pay_; line(w, p, "Pay", pay_); }
  const rents = p.assets.reduce((s, a) => s + Number(a.spec.let ?? 0), 0) / 12;
  if (rents) { sideIncome(w, p, "Rent from tenants", rents); if (rand(w) < 0.03) decide(w, "tenant", "Your tenant hasn't paid for two months. \"Things are hard right now,\" the message says. There's a photo of the baby.", ["Give them time", "Evict them", "Send someone round"]); }
  b.savings *= 1.0025; if (b.autoSave > 0 && p.cash > b.autoSave * 1.5) { p.cash -= b.autoSave; b.savings += b.autoSave; }

  let missed = 0;
  const bills = monthlyBills(w, p);
  for (const [, n] of bills) if (!spend(w, p, n)) { if (b.savings >= n) b.savings -= n; else missed += n; }
  const total = bills.reduce((s, [, n]) => s + n, 0);
  if (total) line(w, p, missed ? "Bills, not all of them" : "Bills", -(total - missed));
  for (const l of [...b.loans]) { l.left += (l.left * l.rate) / 12; if (missed && !god) l.missed++; else { l.left -= l.monthly; l.missed = 0; } if (l.left <= 1) b.loans = b.loans.filter((x) => x !== l); }
  if (b.card.owed) b.card.owed = b.card.owed * (1 + 0.24 / 12) - (missed ? 0 : Math.min(b.card.owed, b.card.owed * 0.04));

  if (missed > 1 && !god) {
    b.arrears += missed; b.lateMonths++; b.score = clamp(b.score - 16, 300, 850); p.happiness = clamp(p.happiness - 3);
    if (b.lateMonths === 2) email(w, "Final notice", "Overdue", `You owe ${money(b.arrears)}. This is the red one.`);
    if (b.lateMonths >= 4) {
      const m = b.loans.find((l) => l.missed >= 4 && l.assetId), shark = b.loans.find((l) => l.kind === "loanShark" && l.missed >= 2);
      if (shark) { p.health = clamp(p.health - 18); p.happiness = clamp(p.happiness - 12); shark.missed = 0; report(w, `${p.name} is beaten over a debt`, [p.id], "scandal"); }
      if (m) { p.assets = p.assets.filter((a) => a.id !== m.assetId); b.loans = b.loans.filter((l) => l !== m); report(w, `The bank takes back ${p.name}'s home`, [p.id], "house", 10); if (p.home?.assetId === m.assetId) p.home = { areaId: "estate", kind: "street", rent: 0, roomQuality: 0 }; }
      else if (p.home?.kind === "rent" && !p.jail) { p.home = { areaId: p.home.areaId, kind: "street", rent: 0, roomQuality: 0 }; p.happiness = clamp(p.happiness - 15); report(w, `${p.name} is evicted`, [p.id], "lifestyle", 10); }
      b.lateMonths = 2;
    }
  } else { b.lateMonths = 0; if (b.arrears && p.cash > b.arrears * 1.3) { p.cash -= b.arrears; b.arrears = 0; } b.score = clamp(b.score + 0.9 + (b.card.on && b.card.owed < b.card.limit * 0.3 ? 0.6 : 0), 300, 850); }
  if (p.home?.kind === "street") { p.health = clamp(p.health - 1.2); p.happiness = clamp(p.happiness - 2); }
  p.happiness = clamp(p.happiness + (({ frugal: -0.25, normal: 0, comfortable: 0.35, lavish: 0.6 } as const)[b.lifestyle]) + (52 - p.happiness) * 0.02);
  mishap(w, p);

  if (t.clock.month === 4) {
    const other = Object.values(b.side).reduce((s, n) => s + n, 0);
    b.lastSide = b.side; b.side = {};
    if (other > 2_000) decide(w, "tax", `The tax return. You made ${money(other)} outside your job last year. They want ${money(other * w.country.taxRate * 0.8)}.`, ["Declare all of it", "Declare half", "Declare nothing"], { other });
  }
}
/** Life happens, with or without cover. */
function mishap(w: World, p: Person) {
  const b = bankOf(p), k = wealth(w), has = (c: Cover) => b.cover.includes(c), hit = (text: string, cost: number, cover: Cover) => { const mine = has(cover) ? cost * 0.1 : cost; if (!spend(w, p, mine)) b.arrears += mine; email(w, has(cover) ? "Your insurer" : "Bad luck", text, has(cover) ? `Covered. You pay ${money(mine)} of ${money(cost)}.` : `It costs you ${money(cost)}. You had no cover.`); };
  if (p.jail) return;
  const r = rand(w), area = p.home ? areaOf(w, p.home.areaId) : undefined;
  if (r < 0.006 + (100 - p.health) * 0.00018 + Math.max(0, p.age - 50) * 0.0002) { p.health = clamp(p.health - between(w, 5, 16)); hit("You spend a week in hospital", between(w, 1_500, 14_000) * Math.max(0.4, k) * (1.3 - w.country.quality.health / 100), "health"); }
  else if (area && r < 0.018 && rand(w) < (100 - area.safety) / 100) { const t = (p.things ?? []).sort((a, x) => x.value - a.value)[0]; if (t) p.things = p.things!.filter((x) => x !== t); hit(t ? `Burgled. They took the ${t.name.toLowerCase()}` : "Someone broke your door down, and found nothing worth taking", t ? t.value : 200, "home"); p.happiness = clamp(p.happiness - 5); }
  else if (r < 0.026 && p.assets.some((a) => a.kind === "car")) { const c = p.assets.find((a) => a.kind === "car")!, worn = 100 - Number(c.spec.condition ?? 80); hit(`Your ${c.model} breaks down in the rain`, c.value * (0.02 + worn * 0.0012), "car"); }
  for (const c of p.assets) if (c.kind === "car") c.spec.condition = Math.max(0, Number(c.spec.condition ?? 100) - 1.1);
}
/** Clear the debts and start again, at a price. */
export function goBankrupt(w: World, p: Person): Result {
  const b = bankOf(p), debt = b.loans.reduce((s, l) => s + l.left, 0) + b.card.owed + b.arrears;
  if (debt < 1_000 || debt < p.cash + b.savings) return no("You're not broke enough. The judge says it kindly.");
  const keep = p.assets.filter((a) => a.value < 4_000), lost = p.assets.length - keep.length;
  p.assets = keep; p.cash = Math.min(p.cash, 1_500 * wealth(w)); b.savings = 0; b.loans = b.loans.filter((l) => l.kind === "loanShark"); b.card = { on: false, limit: 0, owed: 0 }; b.arrears = 0; b.lateMonths = 0; b.score = 320; b.bankruptUntil = w.year + 5;
  if (p.home?.kind === "own") p.home = { areaId: "estate", kind: "rent", rent: rentIn(w, areaOf(w, "estate")), roomQuality: 25 };
  p.reputation.trust = clamp(p.reputation.trust - 10); p.happiness = clamp(p.happiness - 6);
  report(w, `${p.name} is declared bankrupt`, [p.id], "business", 12);
  return yes(`Gavel. ${money(debt)} of debt is gone${lost ? ", and so is almost everything else" : ""}. Five years. You sleep properly for the first time in months.`);
}
export function answerMoney(w: World, p: Person, kind: string, choice: number, data: Record<string, string | number>): Result | undefined {
  if (kind === "tax") {
    const other = Number(data.other), due = other * w.country.taxRate * 0.8, paid = due * [1, 0.5, 0][choice];
    if (!spend(w, p, paid)) bankOf(p).arrears += paid;
    if (!choice) { p.reputation.trust = clamp(p.reputation.trust + 1); return yes("Paid. It hurts, and then it's over."); }
    shadyDeal(w, p, "tax fraud", 0, choice === 2 ? 62 : 38);
    return yes(choice === 2 ? "\"Other income: none.\" You press send, and stare at the ceiling." : "You round down. A lot.");
  }
  if (kind === "tenant") {
    if (choice === 0) { p.reputation.trust = clamp(p.reputation.trust + 3); return yes("They pay in full by Christmas, with a cake."); }
    if (choice === 1) { p.reputation.trust = clamp(p.reputation.trust - 2); return yes("The van's gone by noon. There's a drawing left on the wall."); }
    shadyDeal(w, p, "threatening a tenant", 0, 45); p.reputation.fear = clamp(p.reputation.fear + 4); return yes("They pay that night, in cash. They don't look up.");
  }
}
hooks.month.push(monthly);
