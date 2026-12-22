// Living rich: staff, toys, parties, auctions, private clubs, takeovers and people who want your money.
import {
  Asset, ID, Person, Result, World, adults, between, buyAsset, canPay, childrenOf, clamp, living, netWorth,
  newId, no, parentsOf, pay, pick, rand, report, richList, shadyDeal, spendEnergy, willingness, yes,
} from "./engine";

// ---------- State ----------

export type Role = "assistant" | "chef" | "driver" | "bodyguards" | "publicist" | "lawyer" | "pilot" | "houseManager";
export interface Staff { id: ID; role: Role; name: string; pay: number; loyalty: number }
export interface Lot { name: string; category: string; estimate: number; yearly: number; appeal: number }
export interface Auction { lot: Lot; price: number; leaderId?: ID; limits: Record<ID, number>; over: boolean }
export type MomentKind =
  | "familyLoan" | "startupPitch" | "earlyAccess" | "rivalToy" | "campaign" | "staffStory" | "refusedTable" | "oldFriend";
export interface Moment { id: ID; kind: MomentKind; text: string; options: string[]; personId?: ID; amount: number; staffId?: ID }
export interface RichState {
  auction?: Auction; moments: Moment[]; clubs: string[]; blackballed: Record<string, number>;
  investments: { personId: ID; amount: number; ready: number }[];
}

const state = (w: World) => w.rich!;
const money = (n: number) => n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.round(n).toLocaleString();
const like = (a: Person, b: Person, by: number) => { // how a feels about b
  a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100);
};

export type Status = "broke" | "getting by" | "comfortable" | "rich" | "ultra rich" | "billionaire";
export function statusOf(w: World, p: Person): Status {
  const n = netWorth(w, p);
  return n >= 1e9 ? "billionaire" : n >= 5e7 ? "ultra rich" : n >= 3e6 ? "rich" : n >= 3e5 ? "comfortable" : n >= 1e4 ? "getting by" : "broke";
}

// ---------- Staff ----------

export const ROLES: Record<Role, { market: number; perk: string }> = {
  assistant: { market: 60_000, perk: "20 more energy a year" },
  chef: { market: 90_000, perk: "8 more energy and better parties" },
  driver: { market: 45_000, perk: "5 more energy" },
  bodyguards: { market: 220_000, perk: "secrets leak less, people fear you more" },
  publicist: { market: 150_000, perk: "scandals cool down faster" },
  lawyer: { market: 300_000, perk: "secrets leak much less" },
  pilot: { market: 180_000, perk: "needed to fly your own jet" },
  houseManager: { market: 80_000, perk: "keeps other staff loyal" },
};
const STAFF_NAMES = ["Beatrix", "Mr Osei", "Colette", "Winston", "Farida", "Lars", "Ms Adler", "Juma", "Ines", "Percy"];
export const hasStaff = (p: Person, role: Role) => p.staff.some((s) => s.role === role);

export function hire(w: World, p: Person, role: Role, salary = ROLES[role].market): Result {
  if (hasStaff(p, role)) return no("You already have one.");
  if (salary < ROLES[role].market * 0.6) return no("Nobody good works for that.");
  if (!canPay(w, p, salary)) return no("You can't cover a year of their pay.");
  const s: Staff = { id: newId(w, "e"), role, name: pick(w, STAFF_NAMES.filter((n) => !p.staff.some((x) => x.name === n))), pay: salary, loyalty: clamp(50 + (salary / ROLES[role].market - 1) * 60) };
  p.staff.push(s);
  applyPerks(p);
  return yes(`${s.name} starts Monday: ${ROLES[role].perk}.`);
}
export function setPay(p: Person, staffId: ID, salary: number): Result {
  const s = p.staff.find((x) => x.id === staffId);
  if (!s || salary <= 0) return no("They don't work for you.");
  s.loyalty = clamp(s.loyalty + clamp((salary / s.pay - 1) * 50, -40, 25));
  s.pay = salary;
  return yes(`${s.name} now earns ${money(salary)}.`);
}
export function fire(w: World, p: Person, staffId: ID, payoff = 0): Result {
  const s = p.staff.find((x) => x.id === staffId);
  if (!s || payoff < 0 || !canPay(w, p, payoff)) return no("You can't do that.");
  pay(w, p, payoff);
  p.staff = p.staff.filter((x) => x !== s);
  applyPerks(p);
  // People you treat badly know things.
  if (s.loyalty + (payoff / s.pay) * 80 < 45 && rand(w) < 0.5) return yes(tellAll(w, p, s));
  return yes(`${s.name} leaves quietly.`);
}
function tellAll(w: World, p: Person, s: Staff): string {
  const secret = Object.values(w.secrets).find((x) => x.ownerId === p.id && !x.exposed);
  if (secret) { secret.evidence = clamp(secret.evidence + 35); }
  p.reputation.trust = clamp(p.reputation.trust - 6);
  report(w, `${p.name}'s former ${s.role} tells all`, [p.id], "lifestyle", 25);
  return `${s.name} sold their story${secret ? ", and they know about your secret" : ""}.`;
}
function applyPerks(p: Person) {
  const has = (r: Role) => hasStaff(p, r);
  const jet = p.assets.some((a) => a.kind === "jet") && has("pilot");
  p.extraEnergy = (has("assistant") ? 20 : 0) + (has("chef") ? 8 : 0) + (has("driver") ? 5 : 0) + (jet ? 15 : 0);
  p.shield = (has("bodyguards") ? 0.8 : 1) * (has("lawyer") ? 0.55 : 1);
}

// ---------- Yachts and jets ----------

export const YACHT_EXTRAS = { helipad: 4e6, beachClub: 3e6, submarine: 6e6, cinema: 1e6, glassPool: 2.5e6, nightclub: 2e6, spa: 1.5e6, iceClassHull: 8e6 } as const;
export const YACHT_STYLE = { classic: 1, modern: 1.1, explorer: 1.15, militaryChic: 1.2 } as const;
export interface YachtPlan { name: string; metres: number; style: keyof typeof YACHT_STYLE; extras: (keyof typeof YACHT_EXTRAS)[] }
export function quoteYacht(plan: YachtPlan) {
  const extras = [...new Set(plan.extras)];
  const cost = Math.round(Math.pow(plan.metres, 2.3) * 5_500 * YACHT_STYLE[plan.style] + extras.reduce((s, e) => s + YACHT_EXTRAS[e], 0));
  const problem = plan.metres < 15 || plan.metres > 180 ? "Yachts run from 15 to 180 metres." :
    extras.includes("helipad") && plan.metres < 50 ? "A helipad needs at least 50 metres." :
    extras.length > plan.metres / 10 ? "There's no room for all that." : undefined;
  return { cost, crewAndFuel: Math.round(cost * 0.08), appeal: clamp(30 + plan.metres * 0.35 + extras.length * 5), problem };
}
export function buyYacht(w: World, p: Person, plan: YachtPlan): Result {
  const q = quoteYacht(plan);
  if (q.problem) return no(q.problem);
  if (!buyAsset(w, p, plan.name, q.cost, { kind: "yacht", yearly: 0.92, appeal: q.appeal, spec: { ...plan, extras: [...new Set(plan.extras)], upkeep: q.crewAndFuel } })) return no(`It costs ${money(q.cost)}.`);
  report(w, `${p.name} launches ${plan.metres}-metre yacht ${plan.name}`, [p.id], "lifestyle", q.appeal);
  // Whoever had the biggest boat takes it personally.
  for (const o of richList(w, 5)) if (o.id !== p.id && o.traits.ambition > 60) like(o, p, -8);
  return yes(`${plan.name} is in the water. Crew and fuel cost ${money(q.crewAndFuel)} a year.`);
}

export const JETS = {
  light: { name: "Skylark 4", price: 6e6, wow: 45 }, midsize: { name: "Meridian 600", price: 22e6, wow: 58 },
  longRange: { name: "Altair Global", price: 68e6, wow: 75 }, airliner: { name: "Private airliner", price: 240e6, wow: 92 },
} as const;
export const JET_CABINS = { standard: { cost: 0, wow: 0 }, bedroom: { cost: 0.08, wow: 6 }, boardroom: { cost: 0.06, wow: 3 }, goldEverything: { cost: 0.2, wow: -8 }, quietLuxury: { cost: 0.15, wow: 10 } } as const;
export function buyJet(w: World, p: Person, model: keyof typeof JETS, cabin: keyof typeof JET_CABINS, tailName: string): Result {
  const j = JETS[model], c = JET_CABINS[cabin];
  const cost = Math.round(j.price * (1 + c.cost));
  const appeal = clamp(j.wow + c.wow);
  if (!buyAsset(w, p, `${j.name} "${tailName}"`, cost, { kind: "jet", yearly: 0.93, appeal, spec: { model, cabin, upkeep: Math.round(cost * 0.07) } })) return no(`It costs ${money(cost)}.`);
  applyPerks(p);
  report(w, `${p.name} takes delivery of a private jet`, [p.id], "lifestyle", appeal);
  return yes(hasStaff(p, "pilot") ? "Wheels up whenever you like." : "Beautiful. Now hire a pilot.");
}

// ---------- Parties ----------

export const THEMES = ["black tie", "masquerade", "beach rave", "old Hollywood", "all white", "jungle", "casino night"] as const;
export interface PartyPlan { theme: (typeof THEMES)[number]; venueId?: ID; guests: ID[]; perGuest: number; headlinerId?: ID }
export interface PartyResult extends Result { came: ID[]; snubbed: ID[]; story: string[]; score: number }

export function headlinerFee(w: World, artistId: ID): number {
  return Math.round(20_000 + (w.music?.artists[artistId]?.fans ?? 0) * 0.15);
}

/** Guests are real characters. They decide whether you're worth an evening. */
export function throwParty(w: World, p: Person, plan: PartyPlan): PartyResult {
  const fail = (message: string): PartyResult => ({ ...no(message), came: [], snubbed: [], story: [], score: 0 });
  const venue = plan.venueId ? p.assets.find((a) => a.id === plan.venueId && (a.kind === "house" || a.kind === "yacht") && a.readyYear <= w.year) : undefined;
  if (plan.venueId && !venue) return fail("You can't host it there.");
  const guests = [...new Set(plan.guests)].map((id) => w.people[id]).filter((g) => g?.alive && g.age >= 18 && g.id !== p.id);
  if (!guests.length) return fail("Invite someone.");
  if (plan.perGuest < 0) return fail("That budget doesn't work.");
  const act = plan.headlinerId ? w.music?.artists[plan.headlinerId] : undefined;
  if (plan.headlinerId && (!act || !w.people[act.id].alive || act.id === p.id)) return fail("They can't perform.");
  if (act && willingness(p, w.people[act.id]) < -15) return fail(`${act.stageName} won't be seen with you.`);
  const crowd = guests.length * 8; // everyone brings people
  const cost = crowd * plan.perGuest + (venue ? 0 : 60_000) + (act ? headlinerFee(w, act.id) : 0);
  if (!canPay(w, p, cost)) return fail(`It costs ${money(cost)}.`);
  if (!spendEnergy(w, p, 12)) return fail("You're too tired to host this year.");
  pay(w, p, cost);

  const draw = (venue ? venue.appeal * 0.25 : 4) + Math.min(18, Math.log10(1 + plan.perGuest) * 5) + (act ? 14 : 0) + (hasStaff(p, "chef") ? 4 : 0);
  const came: Person[] = [], snubbed: Person[] = [];
  for (const g of guests) (willingness(p, g) + draw + between(w, -20, 20) > 25 + g.reputation.fame * 0.3 ? came : snubbed).push(g);
  const score = clamp(draw * 1.1 + (came.length / guests.length) * 35 + Math.max(0, ...came.map((g) => g.reputation.fame)) * 0.2);
  for (const g of came) { like(g, p, 4 + score * 0.12); like(p, g, 4); }
  p.connections = clamp(p.connections + came.reduce((s, g) => s + g.connections, 0) / 150);
  p.reputation.fame = clamp(p.reputation.fame + score * 0.05);

  const story: string[] = [];
  const where = venue ? venue.model : "a rented hall";
  story.push(`${came.length} of ${guests.length} people you invited show up at ${where} for ${plan.theme}.`);
  if (snubbed.length) story.push(`${snubbed[0].name} said they were busy. They were posting from dinner.`);
  if (act) story.push(`${act.stageName} plays until four in the morning.`);
  const a = came.length > 1 ? pick(w, came) : undefined;
  const b = a && pick(w, came.filter((g) => g !== a));
  if (a && b) {
    const feud = (a.relationships[b.id] ?? 0) < -10 || rand(w) < 0.2;
    if (feud) {
      like(a, b, -20); like(b, a, -20);
      story.push(`${a.name} throws a drink at ${b.name}. Everyone films it.`);
      report(w, `Drinks fly at ${p.name}'s party`, [p.id, a.id, b.id], "lifestyle", 55);
    } else { like(a, b, 15); like(b, a, 15); story.push(`${a.name} and ${b.name} spend the night plotting something together. They owe you.`); }
  }
  const tycoon = came.find((g) => netWorth(w, g) > 5e7);
  if (tycoon) { like(tycoon, p, 8); story.push(`${tycoon.name} walks you outside and says, "Call me before you sell anything."`); }
  report(w, came.length < guests.length * 0.3 ? `Nobody turns up to ${p.name}'s ${plan.theme} party` : `Inside ${p.name}'s ${plan.theme} party`, [p.id], "lifestyle", came.length < guests.length * 0.3 ? 10 : score);
  return { ...yes(story.join(" ")), came: came.map((g) => g.id), snubbed: snubbed.map((g) => g.id), story, score };
}

// ---------- Auctions ----------

const LOTS: Lot[] = [
  { name: "a lost Baroque portrait", category: "art", estimate: 18e6, yearly: 1.06, appeal: 80 },
  { name: "a huge abstract canvas nobody understands", category: "art", estimate: 40e6, yearly: 1.07, appeal: 72 },
  { name: "a complete tyrannosaur skeleton", category: "curiosity", estimate: 25e6, yearly: 1.04, appeal: 92 },
  { name: "a one-of-one perpetual calendar watch", category: "watch", estimate: 4e6, yearly: 1.05, appeal: 74 },
  { name: "a 1962 Scorvani racing car", category: "car", estimate: 32e6, yearly: 1.06, appeal: 95 },
  { name: "a 60-carat blue diamond", category: "jewel", estimate: 28e6, yearly: 1.03, appeal: 85 },
  { name: "a cellar of 200-year-old wine", category: "wine", estimate: 1.5e6, yearly: 1.03, appeal: 60 },
  { name: "a sculpture made of melted trophies", category: "art", estimate: 900_000, yearly: 1.02, appeal: 50 },
];

export function openAuction(w: World, p: Person): Result {
  if (state(w).auction && !state(w).auction!.over) return no("One auction at a time.");
  if (netWorth(w, p) < 3e6) return no("They don't let you past the door.");
  if (!spendEnergy(w, p, 6)) return no("You're too tired to go.");
  const lot = { ...pick(w, LOTS) };
  const limits: Record<ID, number> = {};
  for (const r of richList(w, 12)) {
    if (r.id === p.id || r.cash < lot.estimate * 0.5) continue;
    // Someone who dislikes you will overpay just to beat you.
    const spite = Math.max(0, -(r.relationships[p.id] ?? 0)) / 150;
    limits[r.id] = Math.min(r.cash * 0.6, lot.estimate * (between(w, 0.6, 1.3) + spite));
  }
  state(w).auction = { lot, price: Math.round(lot.estimate * 0.5), limits, over: false };
  return yes(`The room goes quiet for ${lot.name}. Estimate ${money(lot.estimate)}, bidding opens at ${money(lot.estimate * 0.5)}.`);
}

/** Bid, and see who raises a paddle against you. */
export function bid(w: World, p: Person, amount: number): Result {
  const a = state(w).auction;
  if (!a || a.over) return no("There's nothing under the hammer.");
  if (amount < a.price * (a.leaderId ? 1.05 : 1)) return no(`The next bid is at least ${money(a.price * (a.leaderId ? 1.05 : 1))}.`);
  if (!canPay(w, p, amount)) return no("You don't have that. The room can tell.");
  a.price = amount;
  a.leaderId = p.id;
  // A huge jump scares off anyone near their limit.
  const next = amount * 1.05;
  const rivals = Object.entries(a.limits).filter(([id, max]) => w.people[id].alive && max >= next).map(([id]) => w.people[id]);
  if (rivals.length) {
    const r = pick(w, rivals);
    a.price = Math.round(next);
    a.leaderId = r.id;
    return yes(`${r.name} raises a hand without looking at you. ${money(a.price)}.`);
  }
  a.over = true;
  buyAsset(w, p, a.lot.name, amount, { kind: "collectible", value: Math.max(amount * 0.7, a.lot.estimate), yearly: a.lot.yearly, appeal: a.lot.appeal, spec: { category: a.lot.category } });
  report(w, `${p.name} pays ${money(amount)} for ${a.lot.name}`, [p.id], "lifestyle", a.lot.appeal);
  return yes(`Sold. ${a.lot.name} is yours for ${money(amount)}.`);
}
export function walkAway(w: World, p: Person): Result {
  const a = state(w).auction;
  if (!a || a.over) return no("There's no auction on.");
  a.over = true;
  const winner = a.leaderId && a.leaderId !== p.id ? w.people[a.leaderId] : undefined;
  if (!winner) return yes("You leave. Nobody else bids either.");
  buyAsset(w, winner, a.lot.name, a.price, { kind: "collectible", value: a.lot.estimate, yearly: a.lot.yearly, appeal: a.lot.appeal });
  report(w, `${winner.name} pays ${money(a.price)} for ${a.lot.name}`, [winner.id], "lifestyle", a.lot.appeal);
  return yes(`${winner.name} wins it, and nods at you on the way out.`);
}

// ---------- Private clubs ----------

export const PRIVATE_CLUBS = {
  "The Copper Room": { fee: 40_000, worth: 1e6, minTrust: 25, minConnections: 20, likes: "fame" },
  "Orchid House": { fee: 250_000, worth: 2e7, minTrust: 40, minConnections: 45, likes: "taste" },
  "The Ninth Table": { fee: 2_000_000, worth: 3e8, minTrust: 0, minConnections: 65, likes: "power" },
  "St Aldric's": { fee: 500_000, worth: 5e7, minTrust: 60, minConnections: 75, likes: "old money" },
} as const;
export type PrivateClub = keyof typeof PRIVATE_CLUBS;

export function applyToClub(w: World, p: Person, club: PrivateClub): Result {
  const c = PRIVATE_CLUBS[club], s = state(w);
  if (s.clubs.includes(club)) return no("You're already a member.");
  if ((s.blackballed[club] ?? 0) > w.year) return no("They haven't forgotten your last application.");
  if (!canPay(w, p, c.fee)) return no(`Joining costs ${money(c.fee)}.`);
  const reject = (why: string) => { s.blackballed[club] = w.year + 3; return no(`${club} regrets to inform you. ${why}`); };
  if (netWorth(w, p) < c.worth) return reject("You simply aren't rich enough.");
  if (p.reputation.trust < c.minTrust) return reject("Members raised concerns about your reputation.");
  if (club === "The Copper Room" && p.reputation.fame < 25) return reject("Nobody on the door knew who you were.");
  if (club === "Orchid House" && !p.assets.some((a) => a.appeal > 70)) return reject("The committee questioned your taste.");
  if (club === "St Aldric's" && p.background !== "rich" && p.connections < 90) return reject("New money. They didn't say it, but they said it.");
  if (p.connections < c.minConnections) return reject("No member would vouch for you.");
  pay(w, p, c.fee);
  s.clubs.push(club);
  p.connections = clamp(p.connections + 10);
  return yes(`A handwritten card arrives. Welcome to ${club}.`);
}

/** Members introduce you to people you could never reach otherwise. */
export function clubNight(w: World, p: Person, club: PrivateClub): Result {
  if (!state(w).clubs.includes(club)) return no("You're not a member.");
  if (!spendEnergy(w, p, 8)) return no("You're too tired tonight.");
  const pool = richList(w, 10).filter((o) => o.id !== p.id);
  if (club === "The Ninth Table") pool.push(w.people[w.country.leaderId]);
  const other = pick(w, pool.filter((o) => o.alive && o.id !== p.id));
  if (!other) return no("It's dead tonight.");
  like(other, p, between(w, 8, 20));
  return yes(`You end up by the fire with ${other.name}, who is ${other.id === w.country.leaderId ? "the president" : `worth ${money(netWorth(w, other))}`}. By midnight you're on first-name terms.`);
}

// ---------- Power moves ----------

export function takeoverPrice(w: World, p: Person, companyId: ID): number {
  const c = w.companies[companyId];
  const dislike = Math.max(0, -(w.people[c.ownerId].relationships[p.id] ?? 0)) / 100;
  return Math.round(c.sharePrice * c.shares * (1.2 + dislike * 0.6));
}
export function buyCompany(w: World, p: Person, companyId: ID, rename?: string): Result {
  const c = w.companies[companyId];
  if (!c || c.ownerId === p.id) return no("That's not possible.");
  const price = takeoverPrice(w, p, companyId);
  if (!canPay(w, p, price)) return no(`It would take ${money(price)}.`);
  const old = w.people[c.ownerId];
  pay(w, p, price);
  old.cash += price;
  c.ownerId = p.id;
  if (rename) c.name = rename;
  p.reputation.fear = clamp(p.reputation.fear + 8);
  like(old, p, -15);
  report(w, `${p.name} buys ${c.name} from ${old.name} for ${money(price)}`, [p.id, old.id], "business");
  return yes(`${c.name} is yours. ${old.name} clears their desk.`);
}
/** Own a media company and bad stories about you can quietly disappear. */
export function killStory(w: World, p: Person, secretId: ID): Result {
  const s = w.secrets[secretId];
  if (!s || s.ownerId !== p.id || s.exposed) return no("There's nothing to bury.");
  if (!Object.values(w.companies).some((c) => c.industry === "Media" && c.ownerId === p.id)) return no("You'd need to own the paper.");
  if (!spendEnergy(w, p, 10)) return no("You've made enough calls this year.");
  s.evidence = clamp(s.evidence - 45);
  shadyDeal(w, p, "killing a news story", 0, 45);
  return yes("The editor understands completely.");
}
export const CAUSES = { schools: 1e6, hospitalWing: 2e7, cleanWater: 5e6, artMuseum: 6e7, scholarshipFund: 3e6 } as const;
export function donate(w: World, p: Person, cause: keyof typeof CAUSES, named: boolean): Result {
  const cost = CAUSES[cause];
  if (!canPay(w, p, cost)) return no(`That takes ${money(cost)}.`);
  pay(w, p, cost);
  const good = 4 + Math.log10(cost / 1e6) * 6;
  p.reputation.trust = clamp(p.reputation.trust + (named ? good : good * 1.3)); // quiet giving gets found out, and respected
  p.reputation.heat = clamp(p.reputation.heat - good);
  if (named) p.reputation.fame = clamp(p.reputation.fame + good * 0.6);
  report(w, named ? `${p.name} puts their name on a ${money(cost)} gift` : `${p.name} revealed as secret donor behind ${money(cost)} gift`, [p.id], "lifestyle", named ? 65 : 85);
  return yes(named ? "Your name goes up in brass letters." : "You told nobody. It got out anyway.");
}
export const TRIPS = { "Monaco": 180_000, "Lamu": 60_000, "Aspen": 140_000, "Tokyo": 110_000, "Maldives": 160_000, "Antarctica": 600_000 } as const;
export function takeTrip(w: World, p: Person, place: keyof typeof TRIPS, companionId?: ID): Result {
  const jet = p.assets.find((a) => a.kind === "jet");
  const flying = jet && hasStaff(p, "pilot");
  const friend = companionId ? w.people[companionId] : undefined;
  if (friend && (!friend.alive || friend.id === p.id || friend.age < 18 && !p.childIds.includes(friend.id))) return no("They can't come.");
  if (friend && willingness(p, friend) + (flying ? 15 : 0) < -5) return no(`${friend.name} makes an excuse.`);
  if (!canPay(w, p, TRIPS[place])) return no(`A proper week there costs ${money(TRIPS[place])}.`);
  if (!spendEnergy(w, p, flying ? 3 : 8)) return no("You can't get away this year.");
  pay(w, p, TRIPS[place]);
  if (friend) { like(friend, p, 22); like(p, friend, 22); }
  return yes(`${flying ? `${jet.model} is waiting on the tarmac, engines running` : "First class, front row"}. A week in ${place}${friend ? ` with ${friend.name}. You come back closer` : ", phone off"}.`);
}

// ---------- Moments: life coming at you because you're rich ----------

function addMoment(w: World, kind: MomentKind, text: string, options: string[], extra: Partial<Moment> = {}) {
  state(w).moments.push({ id: newId(w, "q"), kind, text, options, amount: 0, ...extra });
}

function makeMoments(w: World, p: Person) {
  const s = state(w);
  s.moments = [];
  const worth = netWorth(w, p);
  if (worth < 1e6) return;
  const chance = (n: number) => rand(w) < n;
  const others = adults(w).filter((o) => o.id !== p.id);
  const family = [...parentsOf(w, p), ...childrenOf(w, p), ...living(w).filter((o) => o.parentIds.some((x) => p.parentIds.includes(x)))]
    .filter((o) => o.alive && o.id !== p.id && o.age >= 18 && netWorth(w, o) < worth * 0.1);
  if (family.length && chance(0.35)) {
    const o = pick(w, family), amount = Math.round(between(w, 0.002, 0.02) * worth);
    addMoment(w, "familyLoan", `${o.name} calls. Small talk for ten minutes, then: "I hate to ask, but could you lend me ${money(amount)}?"`, ["Send it", "Send half", "Say no"], { personId: o.id, amount });
  }
  const poor = others.filter((o) => netWorth(w, o) < 200_000);
  if (poor.length && chance(0.25)) {
    const o = pick(w, poor);
    addMoment(w, "oldFriend", `${o.name} from the old days turns up at your gate. "You've changed," they say, looking at the driveway.`, ["Invite them in", "Have someone deal with it"], { personId: o.id });
  }
  if (worth > 5e6 && chance(0.35)) {
    const o = pick(w, others.filter((x) => x.age < 45)) ?? pick(w, others), amount = Math.round(between(w, 0.01, 0.05) * Math.min(worth, 5e8));
    addMoment(w, "startupPitch", `${o.name} has ninety seconds and a nervous smile. They want ${money(amount)} for a third of an idea.`, ["Write the cheque", "Pass"], { personId: o.id, amount });
  }
  const cars = p.assets.filter((a) => a.kind === "car" && a.value > 150_000).length;
  if (cars && chance(0.4)) {
    const amount = Math.round(between(w, 1.5e6, 5e6));
    addMoment(w, "earlyAccess", `Your dealer calls, whispering. "There are nine being made. Eight are gone. ${money(amount)}, and I need an answer tonight."`, ["I'll take it", "Not this one"], { amount });
  }
  const rival = richList(w, 6).find((o) => o.id !== p.id && o.traits.ambition > 50);
  const yacht = p.assets.find((a) => a.kind === "yacht");
  if (rival && yacht && chance(0.4)) {
    const amount = Math.round(yacht.value * 0.25);
    addMoment(w, "rivalToy", `${rival.name} parks a yacht next to ${yacht.model}. It's exactly two metres longer.`, [`Extend yours for ${money(amount)}`, "Send champagne over", "Post about it"], { personId: rival.id, amount });
  }
  if (worth > 5e7 && w.country.leaderId !== p.id && chance(0.35)) {
    const amount = Math.round(between(w, 1e6, 8e6)), o = w.people[w.country.leaderId];
    addMoment(w, "campaign", `President ${o.name} invites you to breakfast. Just you two. The campaign could use ${money(amount)}.`, ["Donate openly", "Donate quietly, and ask for a favour", "Enjoy the breakfast, give nothing"], { personId: o.id, amount });
  }
  const unhappy = p.staff.find((x) => x.loyalty < 35);
  if (unhappy && chance(0.6)) addMoment(w, "staffStory", `${unhappy.name}, your ${unhappy.role}, has been seen having coffee with a journalist.`, [`Double their pay`, "Fire them now", "Ignore it"], { staffId: unhappy.id, amount: unhappy.pay });
  if (worth > 1e7 && chance(0.2)) {
    const amount = Math.round(between(w, 2e6, 6e6));
    addMoment(w, "refusedTable", `The best restaurant in town says there's no table for you tonight. You can see three empty ones.`, [`Buy the restaurant for ${money(amount)}`, "Leave quietly", "Post about it"], { amount });
  }
}

export function answerMoment(w: World, p: Person, momentId: ID, choice: number): Result {
  const s = state(w), m = s.moments.find((x) => x.id === momentId);
  if (!m || !m.options[choice]) return no("That moment has passed.");
  const o = m.personId ? w.people[m.personId] : undefined;
  const done = (text: string) => { s.moments = s.moments.filter((x) => x !== m); return yes(text); };
  const afford = (n: number) => canPay(w, p, n);
  const broke = no("You don't have the cash free for that.");
  const said = (text: string, quality: number) => report(w, text, [p.id], "lifestyle", quality);

  switch (m.kind) {
    case "familyLoan": {
      const give = [m.amount, m.amount / 2, 0][choice];
      if (!afford(give)) return broke;
      pay(w, p, give); o!.cash += give;
      like(o!, p, [15, 3, -20][choice]);
      return done(["\"You're the best of us.\" You will not see that money again.", "\"Half. Right. No, thank you.\"", "The line goes quiet. Christmas will be interesting."][choice]);
    }
    case "oldFriend":
      like(o!, p, choice === 0 ? 30 : -30);
      p.reputation.trust = clamp(p.reputation.trust + (choice === 0 ? 2 : -3));
      return done(choice === 0 ? `You talk until two in the morning. ${o!.name} is the only person this year who didn't want anything.` : `${o!.name} watches the gate close, and tells everyone.`);
    case "startupPitch":
      if (choice === 1) return done(`${o!.name} thanks you for your time. You'll wonder about this one.`);
      if (!afford(m.amount)) return broke;
      pay(w, p, m.amount); like(o!, p, 25);
      s.investments.push({ personId: o!.id, amount: m.amount, ready: w.year + 3 });
      return done("You shake on it. Three years, then you'll know.");
    case "earlyAccess":
      if (choice === 1) return done("Someone else says yes in four minutes.");
      if (!buyAsset(w, p, "Scorvani Nove, one of nine", m.amount, { kind: "car", yearly: 1.08, appeal: 94, spec: { modelId: "tempest", engineId: "v12", gearbox: "manual" } })) return broke;
      said(`${p.name} gets one of only nine Scorvani Noves`, 94);
      return done("It arrives at night, under a cover. The neighbours are at their windows.");
    case "rivalToy": {
      const yacht = p.assets.find((a) => a.kind === "yacht");
      if (choice === 0) {
        if (!yacht || !afford(m.amount)) return broke;
        pay(w, p, m.amount); yacht.value += m.amount * 0.7; yacht.appeal = clamp(yacht.appeal + 8);
        yacht.spec.metres = Number(yacht.spec.metres ?? 40) + 12;
        like(o!, p, -12); said(`${p.name} extends yacht to beat ${o!.name}`, 60);
        return done(`Yours is now ten metres longer. ${o!.name} stops waving.`);
      }
      like(o!, p, choice === 1 ? 18 : -15);
      if (choice === 2) said(`${p.name} mocks ${o!.name}'s yacht`, 50);
      return done(choice === 1 ? `${o!.name} comes aboard with the empty bottle and a business idea.` : "The internet picks sides.");
    }
    case "campaign":
      if (choice === 2) { like(o!, p, -8); return done("The eggs were excellent. The goodbye was cold."); }
      if (!afford(m.amount)) return broke;
      pay(w, p, m.amount); like(o!, p, 30);
      w.country.approval = clamp(w.country.approval + 2);
      if (choice === 0) { said(`${p.name} backs President ${o!.name}`, 50); return done("Your photo together is on every front page."); }
      shadyDeal(w, p, "buying political favours", 0, 65);
      for (const c of Object.values(w.companies)) if (c.ownerId === p.id) c.sharePrice *= 1.12;
      p.reputation.heat = clamp(p.reputation.heat - 20);
      return done("No receipt. By summer, a law you disliked is gone and your companies are up.");
    case "staffStory": {
      const st = p.staff.find((x) => x.id === m.staffId);
      if (!st) return done("They already left.");
      if (choice === 0) { setPay(p, st.id, m.amount * 2); st.loyalty = clamp(st.loyalty + 30); return done(`${st.name} cancels the next coffee.`); }
      if (choice === 1) return done(fire(w, p, st.id).message);
      return done(rand(w) < 0.6 ? tellAll(w, p, st) : "It was just coffee.");
    }
    case "refusedTable":
      if (choice === 0) {
        if (!buyAsset(w, p, "The restaurant that said no", m.amount, { kind: "other", yearly: 1.02, appeal: 80 })) return broke;
        p.reputation.fear = clamp(p.reputation.fear + 5); said(`${p.name} buys restaurant that refused them a table`, 82);
        return done("The manager seats you personally. The soup is on the house, because it's your house.");
      }
      if (choice === 2) { p.reputation.trust = clamp(p.reputation.trust - 3); said(`${p.name} rages at restaurant online`, 25); return done("You sound exactly as rich as you are."); }
      return done("You eat street food in a suit. Best meal of the month.");
  }
}

// ---------- A day in your life ----------

/** The home screen text. It's built from what you own and who you know, so it changes as you do. */
export function dayInTheLife(w: World, p: Person): string[] {
  const best = (kind: Asset["kind"]) => p.assets.filter((a) => a.kind === kind && a.readyYear <= w.year).sort((a, b) => b.value - a.value)[0];
  const staff = (r: Role) => p.staff.find((s) => s.role === r)?.name;
  const house = best("house"), car = best("car"), yacht = best("yacht"), jet = best("jet"), art = best("collectible");
  const extras = (house?.spec.extras as string[]) ?? [];
  const lines: string[] = [];
  lines.push(house ? `You wake up at ${house.model}${extras.includes("infinityPool") ? ". The pool runs straight into the horizon" : ""}.` :
    netWorth(w, p) < 10_000 ? "Your alarm goes off at 5:40. The neighbour's music never stopped." : "You wake up in your rented flat.");
  if (staff("chef")) lines.push(`${staff("chef")} has breakfast ready before you've decided you're hungry.`);
  else if (p.cash < 1_000) lines.push("Breakfast is tea. The bread is for tomorrow.");
  if (art) lines.push(`You drink your coffee next to ${art.model}, as one does.`);
  if (staff("assistant")) lines.push(`${staff("assistant")} has already said no to eleven people on your behalf.`);
  if (car) lines.push(staff("driver") ? `${staff("driver")} brings the ${car.model} round to the front.` : `You take the ${car.model}. ${car.appeal > 65 ? "Phones come out at every traffic light." : "It starts on the second try."}`);
  else if (p.cash < 5_000) lines.push("You stand the whole way on the bus.");
  if (jet && staff("pilot")) lines.push(`Lunch is in another country. ${staff("pilot")} files the flight plan while you find your shoes.`);
  if (yacht) lines.push(`${yacht.model} is anchored in the bay with the lights on, waiting for a reason.`);
  if (p.reputation.fame > 50) lines.push("Two photographers are pretending to be tourists across the street.");
  if (p.reputation.heat > 40) lines.push("The same grey car has been parked outside since Tuesday.");
  const friends = Object.entries(p.relationships).filter(([id, v]) => v > 40 && w.people[id]?.alive).length;
  if (netWorth(w, p) > 5e7 && friends < 2) lines.push("The house is very quiet at night.");
  return lines;
}

// ---------- World ----------

export function initRich(w: World) {
  w.rich = { moments: [], clubs: [], blackballed: {}, investments: [] };
}

export function tickRich(w: World) {
  const s = state(w), p = w.people[w.playerId];
  if (!p.alive) { s.moments = []; s.auction = undefined; return; }

  // Running costs are the part of being rich nobody warns you about.
  for (const a of p.assets) {
    const upkeep = Number(a.spec.upkeep ?? 0) + (a.kind === "house" ? a.value * 0.01 : 0);
    if (canPay(w, p, upkeep)) pay(w, p, upkeep);
    else { p.cash = Math.max(0, p.cash * 0.5); a.value *= 0.85; a.appeal = clamp(a.appeal - 10); } // it falls into disrepair
  }
  for (const e of [...p.staff]) {
    if (!canPay(w, p, e.pay)) {
      p.staff = p.staff.filter((x) => x !== e);
      report(w, `${p.name} can't pay the staff`, [p.id], "lifestyle", 15);
      continue;
    }
    pay(w, p, e.pay);
    e.loyalty = clamp(e.loyalty + (e.pay / ROLES[e.role].market - 1) * 12 + (hasStaff(p, "houseManager") ? 4 : -2));
  }
  applyPerks(p);
  if (hasStaff(p, "publicist")) p.reputation.heat = clamp(p.reputation.heat * 0.75);
  if (hasStaff(p, "bodyguards")) p.reputation.fear = clamp(p.reputation.fear + 1);
  if (s.clubs.length) p.connections = clamp(p.connections + s.clubs.length * 1.5);

  s.investments = s.investments.filter((i) => {
    if (i.ready > w.year) return true;
    const founder = w.people[i.personId];
    const skill = (founder.talent + founder.traits.ambition) / 200;
    const roll = rand(w) + skill * 0.35;
    const multiple = !founder.alive || roll < 0.75 ? 0 : roll < 1.1 ? between(w, 1.2, 3) : between(w, 6, 25);
    p.cash += i.amount * multiple;
    if (multiple === 0) report(w, `${founder.name}'s startup collapses, ${p.name} loses ${money(i.amount)}`, [p.id], "business");
    else if (multiple > 5) report(w, `${p.name} makes ${Math.round(multiple)} times their money on ${founder.name}'s startup`, [p.id], "business");
    return false;
  });
  if (s.auction?.over) s.auction = undefined;
  makeMoments(w, p);
}
