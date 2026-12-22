// Life sim core engine: one country, no careers, no UI.
import type { Education } from "./education";
import type { FirmState } from "./firms";
import type { Job, JobState } from "./jobs";
import type { Fund } from "./fund";
import type { PhoneState } from "./phone";
import type { HistoryState } from "./history";
import type { MarketState, Portfolio } from "./invest";
import type { Bank } from "./bank";
import type { EmpireState } from "./empire";
import type { Jail, JusticeState, Driving } from "./justice";
import type { LifeState } from "./life";
import type { Memory, Habits } from "./society";
import type { Home, Thing, TownState } from "./town";
import type { Government } from "./nations";
import type { RoyalState } from "./royalty";
import type { TechState } from "./tech";
import type { GlobeState } from "./globe";
import type { MusicState } from "./music";
import type { PoliticsState } from "./politics";
import type { ShowbizState } from "./showbiz";
import type { SpaceState } from "./space";
import type { RichState, Staff } from "./rich";
import type { SportsState } from "./sports";
import type { Sponsorship } from "./sponsors";

export type ID = string;
export interface Result { ok: boolean; message: string }
export const yes = (message: string): Result => ({ ok: true, message });
export const no = (message: string): Result => ({ ok: false, message });

export interface Asset {
  id: ID; kind: "house" | "car" | "yacht" | "jet" | "collectible" | "other"; model: string; value: number;
  yearly: number; // value multiplier each year, below 1 loses value
  appeal: number; // 0 to 100, how impressed people are
  spec: Record<string, string | number | string[]>;
  readyYear: number;
}

export type Service = "schools" | "police" | "health";

export interface Country {
  id: ID; name: string; leaderId: ID;
  taxRate: number; growth: number; corruption: number; approval: number;
  anchor: number; term: number; limit: number | null; normalTax: number; baseCorruption: number;
  gdp: number; debt: number;
  code: string; flag: string; government: Government;
  baseGdp: number; income: number; // income is pay compared with a rich country today
  population: number; military: number; stability: number; freedom: number; crownPower: number;
  names: { f: string[]; m: string[]; last: string[] };
  budget: Record<Service, number>;  // share of GDP spent on each service
  quality: Record<Service, number>; // 0 to 100, 50 is normal
}
export interface Company {
  id: ID; name: string; industry: string; ownerId: ID;
  sharePrice: number; shares: number;
}
export type Aptitude = "brains" | "people" | "craft" | "creativity" | "fitness" | "leadership";
export type Background = "poor" | "middle" | "rich";

export type Sex = "f" | "m";
export interface Person {
  sex: Sex; citizenOf: string[];
  health: number; happiness: number;
  bank?: Bank; home?: Home; things?: Thing[]; driving?: Driving; jail?: Jail; record?: { crime: string; year: number; years: number }[];
  memories?: Memory[]; // how you've treated them
  habits?: Habits; will?: Record<ID, number>; prenup?: boolean; movedAway?: string;
  portfolio?: Portfolio;
  id: ID; name: string; age: number; alive: boolean;
  cash: number; salary: number;
  assets: Asset[];
  career?: string; energy: number; // energy limits how much you can do in a year
  apt: Record<Aptitude, number>;
  education: Education;
  job?: Job;
  experience: Record<string, number>; // years worked in each field
  standing: Record<string, number>; // professional reputation in each field, 0 to 100
  pension: { pot: number; rate: number; retired: boolean };
  sponsors: Sponsorship[];
  staff: Staff[];
  shield: number; // multiplies leak risk, lower is safer
  extraEnergy: number; // time that money buys back
  reputation: { fame: number; trust: number; fear: number; heat: number };
  traits: { morals: number; ambition: number };
  relationships: Record<ID, number>; // -100 to 100
  background: Background;
  talent: number; connections: number; // 0 to 100
  level: number; // career breaks so far
  parentIds: ID[]; childIds: ID[]; partnerId?: ID;
  social: { handle: string; followers: number; following: ID[]; postsThisYear: number };
}
export interface Secret {
  id: ID; ownerId: ID; act: string;
  severity: number; evidence: number; exposed: boolean;
}
export type NewsKind =
  | "general" | "scandal" | "purchase" | "death" | "politics" | "market" | "paparazzi" | "break" | "family" |
  "music" | "sport" | "house" | "car" | "business" | "lifestyle" | "career" | "screen";
export interface NewsItem { year: number; headline: string; involved: ID[]; kind: NewsKind; quality?: number }

export type PostKind = "life" | "flex" | "diss" | "shoutout" | "support" | "protest" | "apology" | "reaction";
export interface Post {
  id: ID; year: number; authorId: ID; kind: PostKind; text: string;
  aboutId?: ID; replyTo?: ID; likes: number; viral: boolean;
}
export interface GodMode {
  enabled: boolean;
  everUsed: boolean; // lets the game mark the save, e.g. to turn off achievements
  infiniteMoney: boolean; immortal: boolean; untouchable: boolean; infiniteEnergy: boolean;
}
export interface World {
  seed: number; year: number; nextId: number; playerId: ID;
  country: Country;
  companies: Record<ID, Company>;
  people: Record<ID, Person>;
  secrets: Record<ID, Secret>;
  news: NewsItem[];
  newsSeen: number; // how much of the news social media has reacted to
  posts: Post[];
  trending: { personId: ID; name: string; posts: number }[];
  god: GodMode;
  music?: MusicState;
  sports?: SportsState;
  rich?: RichState;
  jobs?: JobState;
  firms?: FirmState;
  politics?: PoliticsState;
  showbiz?: ShowbizState;
  space?: SpaceState;
  funds?: Record<ID, Fund>;
  phone?: PhoneState;
  history?: HistoryState;
  market?: MarketState;
  royal?: RoyalState;
  tech?: TechState;
  globe?: GlobeState;
  town?: TownState;
  justice?: JusticeState;
  empire?: EmpireState;
  life?: LifeState;
  shock: number; // what world events do to this year's markets
}

const SERVICES: Service[] = ["schools", "police", "health"];
export const NORMAL_BUDGET: Record<Service, number> = { schools: 0.08, police: 0.05, health: 0.09 };
export const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

// Seeded, and the seed lives in the world, so saves replay identically.
export function rand(w: World): number {
  w.seed = (w.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(w.seed ^ (w.seed >>> 15), 1 | w.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (w: World, lo: number, hi: number) => lo + rand(w) * (hi - lo);
export const pick = <T,>(w: World, xs: T[]): T => xs[Math.floor(rand(w) * xs.length)];
export const newId = (w: World, prefix: string) => `${prefix}${w.nextId++}`;
export const report = (w: World, headline: string, involved: ID[] = [], kind: NewsKind = "general", quality?: number) =>
  w.news.push({ year: w.year, headline, involved, kind, quality });

export const living = (w: World) => Object.values(w.people).filter((p) => p.alive);
/** Everyday pay in this country and era, against the game's baseline. All money is in today's value. */
export const wealth = (w: World) => (w.country.gdp / w.country.baseGdp) * w.country.income;
export const adults = (w: World) => living(w).filter((p) => p.age >= 18);
export const isGod = (w: World, p: Person) => w.god.enabled && p.id === w.playerId;
export const canPay = (w: World, p: Person, cost: number) =>
  p.cash >= cost || (isGod(w, p) && w.god.infiniteMoney);
export const pay = (w: World, p: Person, cost: number) => {
  if (!(isGod(w, p) && w.god.infiniteMoney)) p.cash -= cost;
};
/** Later modules plug in here, so the engine never needs to know about them. */
export const hooks: {
  inherit?: (w: World, p: Person) => void; exposed?: (w: World, s: Secret) => void; month: ((w: World) => void)[]; year?: (w: World) => void;
} = { month: [] };
export function spendEnergy(w: World, p: Person, n: number): boolean {
  if (p.jail) return false; // life outside is on hold
  if (isGod(w, p) && w.god.infiniteEnergy) return true;
  if (p.energy < n) return false;
  p.energy -= n;
  return true;
}
/** Career income after tax and living costs. */
export const earn = (w: World, p: Person, gross: number) => {
  p.cash += gross * (1 - w.country.taxRate) * 0.8;
};
export function quitJob(p: Person): Result {
  if (p.career) return no("Leave your career first.");
  p.salary = 0;
  p.energy += 40;
  return yes("You quit. More time, no safety net.");
}
export const marketIndex = (w: World) => {
  const cs = Object.values(w.companies);
  return cs.reduce((sum, c) => sum + c.sharePrice, 0) / cs.length;
};
export const netWorth = (w: World, p: Person) =>
  p.cash +
  p.assets.reduce((sum, a) => sum + a.value, 0) +
  Object.values(w.companies)
    .filter((c) => c.ownerId === p.id)
    .reduce((sum, c) => sum + c.sharePrice * c.shares, 0) +
  Object.values(w.sports?.clubs ?? {})
    .filter((c) => c.ownerId === p.id)
    .reduce((sum, c) => sum + c.value, 0) +
  Object.values(w.firms?.firms ?? {})
    .filter((f) => f.ownerId === p.id)
    .reduce((sum, f) => sum + f.value, 0) +
  p.pension.pot - p.education.debt + (p.portfolio?.value ?? 0) + (p.bank ? p.bank.savings + p.bank.mobile + p.bank.wallet + p.bank.offshore + p.bank.trust - p.bank.loans.reduce((s, l) => s + l.left, 0) - p.bank.card.owed : 0) + (p.things ?? []).reduce((s, t) => s + t.value, 0);
export const richList = (w: World, n = 10) =>
  living(w).sort((a, b) => netWorth(w, b) - netWorth(w, a)).slice(0, n);

// ---------- Actions ----------

export function setTax(w: World, rate: number) {
  const old = w.country.taxRate;
  w.country.taxRate = clamp(rate, 0, 0.9);
  w.country.approval = clamp(w.country.approval - (w.country.taxRate - old) * 100);
  if (Math.abs(w.country.taxRate - old) < 0.005) return;
  const verb = rate > old ? "raises" : "cuts";
  report(w, `${w.people[w.country.leaderId].name} ${verb} taxes to ${Math.round(w.country.taxRate * 100)}%`, [w.country.leaderId], "politics");
}

export function setBudget(w: World, service: Service, share: number) {
  const c = w.country;
  const old = c.budget[service];
  c.budget[service] = clamp(share, 0, 0.5);
  const now = c.budget[service];
  if (Math.abs(now - old) < 0.005) return;
  report(w, `${w.people[c.leaderId].name} ${now > old ? "boosts" : "cuts"} ${service} funding`, [c.leaderId], "politics");
}

export function buyAsset(w: World, p: Person, model: string, value: number, extra: Partial<Asset> = {}): boolean {
  if (!canPay(w, p, value)) return false;
  pay(w, p, value);
  p.assets.push({ id: newId(w, "a"), kind: "other", model, value, yearly: 0.93, appeal: 60, spec: {}, readyYear: w.year, ...extra });
  const buzz = clamp(value / 1_000_000, 0, 20);
  p.reputation.fame = clamp(p.reputation.fame + buzz);
  if (buzz >= 1 && !extra.kind) report(w, `${p.name} buys a ${model}`, [p.id], "purchase");
  return true;
}

export function shadyDeal(w: World, p: Person, act: string, payout: number, severity: number) {
  p.cash += payout;
  const id = newId(w, "s");
  w.secrets[id] = { id, ownerId: p.id, act, severity, evidence: between(w, 10, 40), exposed: false };
}

export function bribe(w: World, p: Person, secretId: ID, cost: number): boolean {
  const s = w.secrets[secretId];
  if (!s || s.exposed || !canPay(w, p, cost)) return false;
  pay(w, p, cost);
  s.evidence = clamp(s.evidence - 30);
  shadyDeal(w, p, "bribing officials", 0, 30);
  return true;
}

// How willing `other` is to deal with `p`. Below 0 means they refuse.
export function willingness(p: Person, other: Person): number {
  const { fame, trust, fear, heat } = p.reputation;
  const morals = other.traits.morals;
  const care = morals / 100;
  const shadyAppeal = morals < 35 ? (100 - trust) * 0.5 : 0;
  return (trust - 50) * care - heat * care * 0.8 + fame * 0.2 + fear * 0.1 +
    shadyAppeal + (other.relationships[p.id] ?? 0) * 0.5;
}

// ---------- Family ----------

/** Rich and poor are relative to everyone else, so the class gap never disappears. */
export function classOf(w: World, p: Person): Background {
  const worths = adults(w).map((o) => netWorth(w, o)).sort((a, b) => a - b);
  const rank = worths.filter((n) => n < netWorth(w, p)).length / worths.length;
  return rank < 0.4 ? "poor" : rank < 0.88 ? "middle" : "rich";
}

const START = {
  poor: { cash: [0, 500], salary: [5_000, 10_000], connections: [0, 12] },
  middle: { cash: [2_000, 15_000], salary: [9_000, 18_000], connections: [20, 40] },
  rich: { cash: [100_000, 1_000_000], salary: [60_000, 150_000], connections: [60, 90] },
} as const;

function startAdultLife(w: World, p: Person) {
  const s = START[p.background];
  const rich = wealth(w);
  p.cash += between(w, s.cash[0], s.cash[1]) * rich;
  if (!p.job && !p.career) p.salary = between(w, s.salary[0], s.salary[1]) * rich;
  p.connections = between(w, s.connections[0], s.connections[1]);
}

function linkChild(w: World, child: Person, parents: Person[]) {
  for (const p of parents) {
    child.parentIds.push(p.id);
    p.childIds.push(child.id);
    p.relationships[child.id] = child.relationships[p.id] = between(w, 40, 90);
  }
  const richest = [...parents].sort((a, b) => netWorth(w, b) - netWorth(w, a))[0];
  child.background = classOf(w, richest);
  child.talent = clamp(between(w, 0, 80) + richest.talent * 0.2); // money doesn't buy talent
  // but it does buy tutors
  child.education.grade = clamp(child.talent * 0.5 + between(w, 20, 42) + { poor: -5, middle: 3, rich: 14 }[child.background]);
}

export const parentsOf = (w: World, p: Person) => p.parentIds.map((id) => w.people[id]);
export const childrenOf = (w: World, p: Person) => p.childIds.map((id) => w.people[id]);

/** A nepo baby has a parent who is famous or in the top class. */
export const isNepoBaby = (w: World, p: Person) =>
  p.background === "rich" || parentsOf(w, p).some((x) => x.reputation.fame > 50);

const related = (a: Person, b: Person) =>
  a.parentIds.includes(b.id) || b.parentIds.includes(a.id) ||
  a.parentIds.some((id) => b.parentIds.includes(id));

export function marry(w: World, a: Person, b: Person): boolean {
  if (a.id === b.id || a.age < 18 || b.age < 18 || !a.alive || !b.alive) return false;
  if (a.partnerId || b.partnerId || related(a, b)) return false;
  if ((b.relationships[a.id] ?? 0) < 40 || willingness(a, b) < 0) return false;
  a.partnerId = b.id;
  b.partnerId = a.id;
  a.connections = b.connections = Math.max(a.connections, b.connections); // marrying up works
  report(w, `${a.name} marries ${b.name}`, [a.id, b.id], "family");
  for (const x of [a, b]) for (const c of w.people[x.id === a.id ? b.id : a.id].citizenOf) if (!x.citizenOf.includes(c) && c !== w.country.code) x.citizenOf.push(c);
  return true;
}

/** Time spent together. The way to build any relationship. */
export function spendTime(w: World, a: Person, b: Person): number {
  if (a.id === w.playerId && !spendEnergy(w, a, 5)) return 0;
  const gain = clamp(willingness(a, b) * 0.3 + 12, -10, 25);
  b.relationships[a.id] = clamp((b.relationships[a.id] ?? 0) + gain, -100, 100);
  a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + Math.max(gain, 0), -100, 100);
  return gain;
}

export function haveChild(w: World, p: Person, firstName: string): Person | null {
  const partner = p.partnerId ? w.people[p.partnerId] : undefined;
  if (p.age < 18 || !partner?.alive) return null;
  const child = addPerson(w, newId(w, "p"), `${firstName} ${p.name.split(" ").pop()}`, 0);
  child.cash = child.salary = child.connections = 0;
  linkChild(w, child, [p, partner]);
  report(w, `${p.name} and ${partner.name} welcome baby ${firstName}`, [p.id, partner.id], "family");
  return child;
}

/** A 20 year old from an existing family steps into the world. */
function comeOfAge(w: World) {
  const parents = adults(w).filter((p) => p.id !== w.playerId && p.age >= 38 && p.age <= 65);
  if (!parents.length) return void addPerson(w, newId(w, "p"), freshName(w), 20);
  const parent = pick(w, parents);
  const child = addPerson(w, newId(w, "p"), freshName(w, parent.name.split(" ").pop()), 20);
  child.cash = 0;
  linkChild(w, child, [parent]);
  startAdultLife(w, child);
}

function inherit(w: World, p: Person) {
  let heirs = childrenOf(w, p).filter((c) => c.alive);
  const partner = p.partnerId ? w.people[p.partnerId] : undefined;
  if (partner) partner.partnerId = undefined;
  if (!heirs.length && partner?.alive) heirs = [partner];
  if (!heirs.length) {
    const others = adults(w).filter((o) => o.id !== w.playerId);
    if (!others.length) return;
    heirs = [pick(w, others)];
  }
  for (const h of heirs) h.cash += p.cash / heirs.length;
  p.assets.forEach((a, i) => heirs[i % heirs.length].assets.push(a));
  Object.values(w.companies)
    .filter((c) => c.ownerId === p.id)
    .forEach((c, i) => { c.ownerId = heirs[i % heirs.length].id; });
  p.cash = 0;
  p.assets = [];
}

/** When the player dies, carry on the bloodline as one of their children. */
export function continueAs(w: World, childId: ID): boolean {
  const me = w.people[w.playerId];
  if (me.alive || !me.childIds.includes(childId) || !w.people[childId].alive) return false;
  w.playerId = childId;
  w.people[childId].jail = undefined;
  return true;
}
export const isGameOver = (w: World) => !w.people[w.playerId].alive;

function tickFamily(w: World) {
  for (const p of adults(w)) {
    if (p.age > 25) continue;
    for (const parent of parentsOf(w, p)) {
      if (!parent.alive || parent.cash < 1_000_000) continue;
      if ((parent.relationships[p.id] ?? 0) < 0) continue; // cut off
      const allowance = Math.min(parent.cash * 0.02, 2_000_000);
      parent.cash -= allowance;
      p.cash += allowance;
    }
  }
}

// ---------- Getting a break ----------

/** Yearly chance of a career break. Talent helps, but who you know helps more. */
export function breakChance(p: Person): number {
  const chance = 0.005 + (p.talent / 100) * 0.04 + (p.connections / 100) * 0.13 + p.reputation.fame * 0.0005;
  return (chance / (1 + p.level * 0.4)) * (p.reputation.trust < 20 ? 0.5 : 1);
}

function tickBreaks(w: World) {
  for (const p of adults(w)) {
    if (p.age > 65 || p.career || (p.job && p.id === w.playerId) || rand(w) > breakChance(p)) continue;
    p.level++;
    // Jobs top out. Real fortunes come from owning things.
    p.salary = Math.min(p.salary * between(w, 1.5, 3), 20_000_000 * wealth(w));
    p.connections = clamp(p.connections + 10);
    p.reputation.fame = clamp(p.reputation.fame + between(w, 2, 8));
    if (p.level !== 2) continue; // the second break is when the public notices
    if (isNepoBaby(w, p)) {
      p.reputation.trust = clamp(p.reputation.trust - 8);
      report(w, `${p.name} lands a huge job, critics cry nepo baby`, [p.id], "break");
    } else if (p.background === "poor") {
      p.reputation.trust = clamp(p.reputation.trust + 12);
      p.reputation.fame = clamp(p.reputation.fame + 8);
      report(w, `From nothing to something: ${p.name} makes it big`, [p.id], "break");
    }
  }
}

// ---------- Social media ----------

export const AUDIENCE = 40_000_000;

const LINES: Record<PostKind, string[]> = {
  life: ["Slow Sunday. Needed this.", "New year, same grind.", "Whoever invented mornings owes me money.", "Proud of how far I've come."],
  flex: ["Work hard, park harder.", "They said I couldn't. Look now.", "Another one for the garage."],
  diss: ["{x} is the most overrated person in this country.", "Someone tell {x} the cameras are off.", "Never trusted {x}. Never will."],
  shoutout: ["Big love to {x}. Real one.", "{x} deserves all of it."],
  support: ["{x} is doing a good job running this country.", "Four more years of {x}, please."],
  protest: ["{x} is ruining this country.", "My rent doubled. Thanks, {x}."],
  apology: ["I let people down. I'm sorry, and I'll do better."],
  reaction: [],
};
const REACT: Partial<Record<NewsKind, { good: string[]; bad: string[] }>> = {
  scandal: { good: ["Leave {x} alone, everyone does it.", "Still riding with {x}."], bad: ["{x} is finished.", "I KNEW IT. {x} was always shady."] },
  purchase: { good: ["{x} living the dream.", "Goals. Go {x}."], bad: ["Must be nice, {x}.", "Tax {x}. Immediately."] },
  death: { good: ["Rest easy, {x}.", "Can't believe {x} is gone."], bad: ["Complicated legacy, but rest in peace, {x}."] },
  politics: { good: ["Finally some leadership from {x}."], bad: ["{x} has no idea what they're doing."] },
  break: { good: ["{x} earned this.", "So happy for {x}!"], bad: ["Who does {x} know to get that?", "Industry plant. {x} is an industry plant."] },
  family: { good: ["Congrats {x}!"], bad: ["Give it a year, {x}."] },
  music: { good: ["{x} did NOT miss. On repeat.", "This {x} record is a classic, I said it."], bad: ["{x} should give the studio a rest.", "Is {x} okay? Because that music isn't."] },
  sport: { good: ["{x} is HIM.", "What a season from {x}."], bad: ["{x} is stealing a living.", "{x} out. Now."] },
  house: { good: ["Oh my god, {x}'s house.", "{x}'s house is my new personality.", "Whoever designed {x}'s place needs a raise."], bad: ["All that money and {x} built THAT?", "{x}'s house looks like a dentist's office."] },
  car: { good: ["The spec on {x}'s new car is perfect.", "{x}'s car sounds like a thunderstorm. Need it."], bad: ["{x} ruined a good car with that spec.", "{x} bought the brochure cover. Yawn."] },
  business: { good: ["Smart move by {x}."], bad: ["{x} is just in it for the money."] },
  career: { good: ["{x} worked for this. Respect.", "Knew {x} would get there."], bad: ["Have you ever worked with {x}? Exactly.", "{x} got there on vibes and contacts."] },
  screen: { good: ["{x} ate and left no crumbs.", "Give {x} every award."], bad: ["{x} acts like they're reading a menu.", "I want my ticket money back, {x}."] },
  lifestyle: { good: ["I need one night in {x}'s life. One.", "{x} understands being rich better than anyone."], bad: ["Eat the rich. Start with {x}.", "{x} has more money than taste."] },
  paparazzi: { good: ["Let {x} breathe, please."], bad: ["{x} definitely called those cameras."] },
};

export function publish(w: World, p: Person, kind: PostKind, text: string, about?: Person, replyTo?: ID): Post {
  const fatigue = 1 / (1 + p.social.postsThisYear * 0.5); // spamming stops working
  p.social.postsThisYear++;
  const spice = kind === "diss" ? 0.06 : kind === "flex" ? 0.03 : kind === "reaction" ? 0.01 : 0.02;
  const viral = rand(w) < (spice + p.talent * 0.0002) * fatigue;
  const reach = viral ? Math.max(p.social.followers * 3, between(w, 50_000, 1_000_000)) : p.social.followers;
  const post: Post = {
    id: newId(w, "t"), year: w.year, authorId: p.id, kind, text, aboutId: about?.id, replyTo, viral,
    likes: Math.round(reach * between(w, 0.02, 0.1) * fatigue),
  };
  w.posts.push(post);
  if (viral) {
    p.social.followers += Math.round(reach * between(w, 0.05, 0.2));
    p.reputation.fame = clamp(p.reputation.fame + between(w, 2, 6));
  }
  return post;
}

/** Post as anyone. `custom` is the player's own words. */
export function post(w: World, p: Person, kind: PostKind, target?: Person, custom?: string): Post | null {
  if (p.age < 18 || !p.alive) return null;
  if (kind === "support" || kind === "protest") target = w.people[w.country.leaderId];
  if (kind === "diss" || kind === "shoutout") {
    if (!target || target.id === p.id || target.age < 18) return null;
  }
  const fatigue = 1 / (1 + p.social.postsThisYear * 0.5);
  const text = custom ?? (LINES[kind].length ? pick(w, LINES[kind]) : "").replace("{x}", target ? `@${target.social.handle}` : "");
  const result = publish(w, p, kind, text, target);
  const r = p.reputation;
  const sway = p.social.followers / AUDIENCE;

  if (kind === "flex") r.trust = clamp(r.trust - 1);
  if (kind === "apology" && r.heat > 10) {
    r.trust = clamp(r.trust + 6 * fatigue);
    r.heat = clamp(r.heat - 6 * fatigue);
  }
  if (kind === "support") w.country.approval = clamp(w.country.approval + sway * 5 * fatigue);
  if (kind === "protest") w.country.approval = clamp(w.country.approval - sway * 5 * fatigue);
  if (kind === "shoutout" && target)
    target.relationships[p.id] = clamp((target.relationships[p.id] ?? 0) + 8 * fatigue, -100, 100);
  if (kind === "diss" && target) {
    target.relationships[p.id] = clamp((target.relationships[p.id] ?? 0) - 25, -100, 100);
    target.reputation.trust = clamp(target.reputation.trust - sway * 20 * fatigue);
    r.fame = clamp(r.fame + target.reputation.fame * 0.04 * fatigue); // punching up pays
    if (target.id !== w.playerId && target.alive && rand(w) < 0.6)
      publish(w, target, "diss", `@${p.social.handle} who even are you?`, p, result.id);
  }
  return result;
}

export function follow(w: World, p: Person, target: Person) {
  if (p.id !== target.id && !p.social.following.includes(target.id)) p.social.following.push(target.id);
}

/** What someone sees when they open the app: people they follow, plus anything viral. */
export function feed(w: World, p: Person, n = 20): Post[] {
  return w.posts
    .filter((t) => t.year >= w.year - 1 && t.authorId !== p.id &&
      (p.social.following.includes(t.authorId) || t.viral || t.aboutId === p.id))
    .sort((a, b) => b.year - a.year || b.likes - a.likes)
    .slice(0, n);
}

function tickSocial(w: World) {
  const people = adults(w);
  const npcs = people.filter((p) => p.id !== w.playerId);
  for (const p of people) p.social.postsThisYear = 0;

  // Fame turns into followers fast, and followers fade slowly.
  for (const p of people) {
    const target = AUDIENCE * 0.6 * Math.pow(p.reputation.fame / 100, 2.2) + 300;
    p.social.followers = Math.round(p.social.followers +
      (target - p.social.followers) * (target > p.social.followers ? 0.4 : 0.06));
    if (p.reputation.trust > 30) p.cash += p.social.followers * 0.05; // brand deals
  }

  for (const p of npcs) {
    const stranger = pick(w, people);
    if (stranger.reputation.fame + (p.relationships[stranger.id] ?? 0) > 20) follow(w, p, stranger);
    if (rand(w) > 0.5) continue;
    const feelings = Object.entries(p.relationships)
      .map(([id, v]) => [w.people[id], v] as const)
      .filter(([o]) => o?.alive && o.age >= 18)
      .sort((a, b) => a[1] - b[1]);
    const enemy = feelings[0], friend = feelings[feelings.length - 1];
    const roll = rand(w);
    if (enemy && enemy[1] < -20 && roll < 0.35) post(w, p, "diss", enemy[0]);
    else if (friend && friend[1] > 40 && roll < 0.25) post(w, p, "shoutout", friend[0]);
    else if (roll < 0.5 && p.id !== w.country.leaderId)
      post(w, p, rand(w) * 100 < w.country.approval ? "support" : "protest");
    else if (p.assets.length && p.traits.ambition > 50) post(w, p, "flex");
    else post(w, p, "life");
  }

  // The whole network reacts to the news, more so for famous people.
  for (const item of w.news.slice(w.newsSeen)) {
    const subject = w.people[item.involved[0]];
    const lines = REACT[item.kind];
    if (!subject || !lines) continue;
    const crowd = 1 + Math.floor(subject.reputation.fame / 20);
    for (let i = 0; i < crowd; i++) {
      const p = pick(w, npcs);
      if (!p || p.id === subject.id) continue;
      const mood = (p.relationships[subject.id] ?? 0) + (subject.reputation.trust - 50) +
        ((item.quality ?? 50) - 50) * 2 + between(w, -40, 40);
      publish(w, p, "reaction", pick(w, mood >= 0 ? lines.good : lines.bad).replace("{x}", `@${subject.social.handle}`), subject);
    }
  }
  w.newsSeen = w.news.length;

  const counts = new Map<ID, number>();
  for (const t of w.posts) if (t.year === w.year && t.aboutId) counts.set(t.aboutId, (counts.get(t.aboutId) ?? 0) + 1);
  w.trending = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([personId, posts]) => ({ personId, name: w.people[personId].name, posts }));
  w.posts = w.posts.filter((t) => t.year > w.year - 3); // keep saves small
}

// ---------- God mode ----------

export function setGodMode(w: World, on: boolean) {
  w.god.enabled = on;
  if (on) w.god.everUsed = true;
}
export function setGodPower(w: World, power: "infiniteMoney" | "immortal" | "untouchable" | "infiniteEnergy", on: boolean): boolean {
  if (!w.god.enabled) return false;
  w.god[power] = on;
  return true;
}

export type GodEdit = Partial<{
  cash: number; age: number; talent: number; connections: number; followers: number;
  fame: number; trust: number; fear: number; heat: number;
}>;
/** Edit anyone's stats, not just your own. */
export function godEdit(w: World, p: Person, edit: GodEdit): boolean {
  if (!w.god.enabled) return false;
  if (edit.cash !== undefined) p.cash = Math.max(0, edit.cash);
  if (edit.age !== undefined && p.age >= 18) p.age = Math.floor(clamp(edit.age, 18, 120));
  if (edit.talent !== undefined) p.talent = clamp(edit.talent);
  if (edit.connections !== undefined) p.connections = clamp(edit.connections);
  if (edit.followers !== undefined) p.social.followers = clamp(edit.followers, 0, AUDIENCE);
  for (const k of ["fame", "trust", "fear", "heat"] as const) {
    const v = edit[k];
    if (v !== undefined) p.reputation[k] = clamp(v);
  }
  return true;
}
export function godBecomePresident(w: World): boolean {
  if (!w.god.enabled || w.people[w.playerId].age < 18) return false;
  w.country.leaderId = w.playerId;
  w.country.approval = 60;
  return true;
}
export function godEraseSecrets(w: World, p: Person): boolean {
  if (!w.god.enabled) return false;
  for (const s of Object.values(w.secrets)) if (s.ownerId === p.id && !s.exposed) delete w.secrets[s.id];
  return true;
}

// ---------- Yearly tick ----------

function tickEconomy(w: World) {
  const c = w.country;
  const debtDrag = Math.max(0, debtRatio(w) - 0.6) * 0.04;
  c.growth = 0.03 - (c.taxRate - c.normalTax) * 0.2 - (c.corruption - c.baseCorruption - 8) * 0.0003 +
    (c.quality.schools - usualQuality(w)) * 0.0006 - debtDrag + between(w, -0.02, 0.02);
  c.gdp *= 1 + c.growth;
  const services = SERVICES.reduce((sum, k) => sum + c.quality[k], 0) / SERVICES.length;
  c.approval = clamp(c.approval + c.growth * 100 - 2 + (services - usualQuality(w)) * 0.2);
}

export const debtRatio = (w: World) => w.country.debt / w.country.gdp;

/** What services here normally reach, given the country's taxes and the times. */
export const usualQuality = (w: World) => clamp(((w.country.normalTax - 0.03) / 0.22) * 50 * clamp(0.55 + (w.year - 1940) * 0.0055, 0.55, 1), 10, 88);

function tickBudget(w: World) {
  const c = w.country;
  // NPC presidents trim services when debt climbs. The player has to choose.
  if (c.leaderId !== w.playerId && debtRatio(w) > 0.9)
    for (const k of SERVICES) setBudget(w, k, c.budget[k] * 0.9);

  if (c.leaderId !== w.playerId && debtRatio(w) < 0.35) for (const k of SERVICES) c.budget[k] *= 1.02; // nobody leaves money in the drawer for long

  const spending = SERVICES.reduce((sum, k) => sum + c.budget[k], 0) * c.gdp;
  const interest = c.debt * (0.03 + debtRatio(w) * 0.02);
  c.debt = Math.max(0, c.debt + spending + interest - c.taxRate * c.gdp);

  // Services drift slowly, so cuts feel free at first and hurt later.
  for (const k of SERVICES) {
    const target = clamp((c.budget[k] / NORMAL_BUDGET[k]) * 50 * clamp(0.55 + (w.year - 1940) * 0.0055, 0.55, 1));
    c.quality[k] += (target - c.quality[k]) * 0.2;
  }

  if (debtRatio(w) > 1.5) {
    c.debt *= 0.5;
    c.approval = clamp(c.approval - 35);
    c.gdp *= 0.9;
    for (const co of Object.values(w.companies)) co.sharePrice *= 0.65;
    for (const k of SERVICES) c.budget[k] *= 0.7;
    report(w, `${c.name} defaults on its debt, markets crash`, [c.leaderId], "politics");
  }
}

function tickMarket(w: World) {
  const before = marketIndex(w);
  for (const co of Object.values(w.companies)) {
    const owner = w.people[co.ownerId];
    const scandalDrag = owner.reputation.heat * 0.002;
    const move = w.shock + w.country.growth * 2 - scandalDrag + between(w, -0.1, 0.1);
    co.sharePrice = Math.max(0.01, co.sharePrice * (1 + move));
  }
  const change = (marketIndex(w) / before - 1) * 100;
  if (Math.abs(change) >= 5)
    report(w, `Markets ${change > 0 ? "jump" : "drop"} ${Math.abs(change).toFixed(1)}%`, [], "market");
}

function tickMoney(w: World) {
  for (const p of living(w)) {
    p.salary *= 1 + w.country.growth;
    const dividends = Object.values(w.companies)
      .filter((c) => c.ownerId === p.id)
      .reduce((sum, c) => sum + c.sharePrice * c.shares * 0.03, 0);
    if (p.id === w.playerId && w.town) p.cash += dividends * (1 - w.country.taxRate) * 0.8; // your pay arrives monthly, and your bills are real
    else p.cash += (p.jail ? 0 : p.salary + dividends) * (1 - w.country.taxRate) * 0.4; // 60% goes on living costs
    for (const a of p.assets) a.value *= a.yearly;
  }
}

function tickNpcs(w: World) {
  for (const p of adults(w)) {
    if (p.id === w.playerId) continue;
    if (p.cash > 3_000_000 && rand(w) < 0.1)
      buyAsset(w, p, pick(w, ["custom hypercar", "superyacht", "private jet"]), p.cash * 0.4);
    if (p.traits.morals < 35 && rand(w) < p.traits.ambition / 400)
      shadyDeal(w, p, pick(w, ["tax fraud", "insider trading", "money laundering"]),
        between(w, 100_000, 2_000_000), between(w, 30, 90));
  }
}

function tickSecrets(w: World) {
  let shadiness = 0;
  for (const s of Object.values(w.secrets)) {
    const p = w.people[s.ownerId];
    if (s.exposed || !p.alive) continue;
    if (isGod(w, p) && w.god.untouchable) continue;
    shadiness += s.severity;
    s.evidence = clamp(s.evidence + between(w, 0, 8));
    // Fame draws paparazzi and heat draws police, so both make a leak likelier.
    const leakChance = (s.evidence / 100) * (0.05 + p.reputation.fame / 300 + p.reputation.heat / 300) * p.shield;
    if (rand(w) < leakChance) expose(w, s);
  }
  const settle = w.country.baseCorruption + shadiness / 150 + (usualQuality(w) - w.country.quality.police) * 0.5;
  w.country.corruption = clamp(w.country.corruption + (settle - w.country.corruption) * 0.1);
}

export function expose(w: World, s: Secret) {
  const p = w.people[s.ownerId];
  s.exposed = true;
  const r = p.reputation;
  r.trust = clamp(r.trust - s.severity * 0.6);
  r.heat = clamp(r.heat + s.severity * 0.7);
  r.fame = clamp(r.fame + s.severity * 0.2);
  r.fear = clamp(r.fear + s.severity * 0.2);
  const fine = Math.max(0, p.cash) * (s.severity / 250);
  p.cash -= fine;
  report(w, `${p.name} exposed for ${s.act}`, [p.id], "scandal");
  hooks.exposed?.(w, s);
  for (const o of adults(w)) {
    if (o.id === p.id) continue;
    const reaction = ((35 - o.traits.morals) / 100) * s.severity * 0.6;
    o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + reaction, -100, 100);
  }
}

function tickReputation(w: World) {
  const rich = new Set(richList(w, 5).map((p) => p.id));
  for (const p of living(w)) {
    const r = p.reputation;
    r.fame = clamp(r.fame * 0.92 + (rich.has(p.id) ? 4 : 0)); // being rich makes you famous
    r.heat = clamp(r.heat * 0.8);
    r.trust = clamp(r.trust + (50 - r.trust) * 0.04);
    if (r.fame > 40 && rand(w) < r.fame / 200)
      report(w, `Paparazzi swarm ${p.name}`, [p.id], "paparazzi");
  }
}

function tickAging(w: World) {
  for (const p of living(w)) {
    p.age++;
    if (p.age === 18) startAdultLife(w, p);
    if (isGod(w, p) && w.god.immortal) continue;
    p.health = clamp(p.health - Math.max(0, p.age - 40) * 0.035 + (p.id === w.playerId ? 0 : between(w, -1, 1.2)));
    const frail = p.health < 12 ? 0.25 : 0, old = p.age < 60 ? 0 : (Math.max(0, p.age - 61) / 185) * (1.5 - w.country.quality.health / 100) * (p.id === w.playerId ? clamp(1.7 - p.health / 75, 0.5, 1.7) : 1);
    if (rand(w) >= Math.max(frail, old)) continue;
    die(w, p, `dies aged ${p.age}`);
  }
}

export function die(w: World, p: Person, how: string) {
  p.alive = false;
  report(w, `${p.name} ${how}`, [p.id], "death");
  (hooks.inherit ?? inherit)(w, p);
  comeOfAge(w); // someone grows up for every death, so the world never empties
  if (w.country.leaderId === p.id) {
    const heir = pick(w, adults(w).filter((o) => o.id !== w.playerId));
    w.country.leaderId = heir.id;
    report(w, `${heir.name} takes over as president`, [heir.id], "politics");
  }
}

function tickElection(w: World) {
  if (w.year % 5 !== 0) return;
  const c = w.country;
  const old = w.people[c.leaderId];
  if (c.approval >= 45) return report(w, `${old.name} wins re-election`, [old.id], "politics");
  // The player only runs through the president career, so an NPC takes over.
  const rivals = adults(w).filter((p) => p.id !== old.id && p.id !== w.playerId);
  const winner = rivals.sort((a, b) =>
    b.reputation.trust + b.reputation.fame - a.reputation.trust - a.reputation.fame)[0];
  if (!winner) return;
  c.leaderId = winner.id;
  c.approval = 55;
  report(w, `${winner.name} beats ${old.name} in the election`, [winner.id, old.id], "politics");
  setTax(w, (c.taxRate + c.normalTax) / 2);
}

export function tick(w: World, modules: ((w: World) => void)[] = [], first: ((w: World) => void)[] = []): World {
  w.year++;
  for (const run of first) run(w); // world events land before anyone reacts to them
  for (const p of living(w)) p.energy = (p.job ? p.job.freeTime : p.salary > 0 && !p.career ? 60 : 100) + p.extraEnergy; // a day job eats your time
  tickEconomy(w);
  tickBudget(w);
  tickMarket(w);
  tickMoney(w);
  tickFamily(w);
  tickBreaks(w);
  tickNpcs(w);
  tickSecrets(w);
  tickReputation(w);
  tickAging(w);
  if (!w.politics) tickElection(w);
  for (const run of modules) run(w);
  tickSocial(w);
  return w;
}

// ---------- World creation ----------

const INDUSTRIES = ["Motors", "Records", "Energy", "Foods", "Aerospace", "Media", "Bank", "Realty"];

export function addPerson(w: World, id: ID, name: string, age: number): Person {
  const handle = name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "user";
  const taken = Object.values(w.people).some((p) => p.social.handle === handle);
  const { f, m } = w.country.names, first = name.split(" ")[0], rich = wealth(w);
  return (w.people[id] = {
    sex: f.includes(first) ? "f" : m.includes(first) ? "m" : rand(w) < 0.5 ? "f" : "m", citizenOf: [w.country.code],
    health: clamp(between(w, 70, 98) - Math.max(0, age - 45) * 0.8), happiness: between(w, 45, 75),
    id, name, age, alive: true,
    cash: between(w, 5_000, 200_000) * rich, salary: between(w, 20_000, 150_000) * rich, assets: [], energy: 60, sponsors: [], staff: [],
    apt: { brains: between(w, 15, 90), people: between(w, 15, 90), craft: between(w, 15, 90), creativity: between(w, 15, 90), fitness: between(w, 15, 90), leadership: between(w, 15, 90) },
    education: { grade: between(w, 35, 90), degrees: [], licences: [], struckOff: [], debt: 0 },
    experience: {}, standing: {}, pension: { pot: 0, rate: 0.03, retired: false }, shield: 1, extraEnergy: 0,
    reputation: { fame: 0, trust: between(w, 40, 70), fear: 0, heat: 0 },
    traits: { morals: between(w, 0, 100), ambition: between(w, 0, 100) },
    relationships: {},
    background: "middle", talent: between(w, 0, 100), connections: between(w, 5, 60), level: 0,
    parentIds: [], childIds: [],
    social: { handle: taken ? handle + id : handle, followers: Math.floor(between(w, 50, 500)), following: [], postsThisYear: 0 },
  });
}

export function freshName(w: World, last?: string, sex?: Sex): string {
  const FIRST = sex ? w.country.names[sex] : [...w.country.names.f, ...w.country.names.m], LAST = w.country.names.last;
  const used = new Set(living(w).map((p) => p.name));
  for (let i = 0; i < 20; i++) {
    const name = `${pick(w, FIRST)} ${last ?? pick(w, LAST)}`;
    if (!used.has(name)) return name;
  }
  return `${pick(w, FIRST)} ${pick(w, FIRST)[0]}. ${last ?? pick(w, LAST)}`;
}

/** Your family decides your start. Leave background out to be born by luck. */
function createPlayerFamily(w: World, player: Person, chosen?: Background) {
  const roll = rand(w);
  const background = chosen ?? (roll < 0.45 ? "poor" : roll < 0.92 ? "middle" : "rich");
  const last = player.name.includes(" ") ? player.name.split(" ").pop() : pick(w, w.country.names.last);
  if (!player.name.includes(" ")) player.name = `${player.name} ${last}`;
  const parents = (["f", "m"] as const).map((sex) => { const o = addPerson(w, newId(w, "p"), freshName(w, last, sex), player.age + Math.floor(between(w, 22, 34))); o.sex = sex; return o; });
  for (const p of parents) {
    p.cash = background === "rich" ? between(w, 10e6, 60e6) * wealth(w) : background === "middle" ? between(w, 40_000, 150_000) * wealth(w) : between(w, 0, 2_000);
    p.salary = background === "rich" ? (between(w, 300_000, 900_000)) * wealth(w) : (background === "middle" ? between(w, 40_000, 90_000) : between(w, 8_000, 18_000)) * wealth(w);
    p.connections = between(w, START[background].connections[0], START[background].connections[1]);
  }
  parents[0].partnerId = parents[1].id;
  parents[1].partnerId = parents[0].id;
  if (background === "rich") {
    pick(w, Object.values(w.companies)).ownerId = parents[0].id;
    parents[0].reputation.fame = between(w, 25, 60);
  }
  linkChild(w, player, parents);
  for (let i = Math.floor(rand(w) * 3.4); i > 0; i--) { // brothers and sisters
    const age = player.age + Math.round(between(w, -6, 8)); if (age < 0 || age > Math.min(...parents.map((o) => o.age)) - 18) continue;
    const s = addPerson(w, newId(w, "p"), freshName(w, last), age); s.background = background; if (age < 18) { s.cash = 0; s.salary = 0; } linkChild(w, s, parents);
    for (const [a, b] of [[s, player], [player, s]]) a.relationships[b.id] = Math.round(between(w, 15, 60));
  }
  player.background = background;
  player.cash = 0;
  if (player.age >= 18) startAdultLife(w, player);
  else player.connections = START[background].connections[0];
}

export function createWorld(seed: number, playerName: string, background: Background | undefined, population: number, from: { country: Country; year: number; age: number; sex?: Sex }): World {
  const w: World = {
    seed, year: from.year, shock: 0, nextId: 1, playerId: "player",
    country: from.country,
    companies: {}, people: {}, secrets: {}, news: [], newsSeen: 0, posts: [], trending: [],
    god: { enabled: false, everUsed: false, infiniteMoney: false, immortal: false, untouchable: false, infiniteEnergy: false },
  };
  addPerson(w, w.playerId, playerName, from.age);
  if (from.sex) w.people[w.playerId].sex = from.sex;
  if (from.age < 18) w.people[w.playerId].salary = 0;
  for (let i = 0; i < population; i++) {
    addPerson(w, newId(w, "p"), freshName(w), Math.floor(between(w, 20, 65)));
  }
  const npcs = Object.values(w.people).filter((p) => p.id !== w.playerId);
  w.country.leaderId = npcs[0].id;
  INDUSTRIES.forEach((industry, i) => {
    const owner = npcs[i + 1];
    const id = newId(w, "co");
    w.companies[id] = {
      id, industry, name: `${owner.name.split(" ")[1]} ${industry}`, ownerId: owner.id,
      sharePrice: between(w, 20, 200), shares: Math.floor(between(w, 200_000, 20_000_000)),
    };
  });
  // Some of the younger characters are children of the older ones.
  for (const p of npcs) {
    if (p.age > 38 || rand(w) < 0.4) continue;
    const parent = pick(w, npcs.filter((o) => o.age - p.age >= 20 && o.age - p.age <= 42));
    if (!parent) continue;
    p.name = freshName(w, parent.name.split(" ").pop());
    p.social.handle = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "") + p.id;
    linkChild(w, p, [parent]);
    p.connections = between(w, START[p.background].connections[0], START[p.background].connections[1]);
  }
  createPlayerFamily(w, w.people[w.playerId], background);
  return w;
}
