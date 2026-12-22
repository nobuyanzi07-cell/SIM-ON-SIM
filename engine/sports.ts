// Football: play, coach or own a club, inside a simulated two-division league.
import {
  ID, Person, Result, World, between, canPay, childrenOf, clamp, earn, newId, no, pay, pick,
  rand, report, spendEnergy, yes,
} from "./engine";

export type Position = "GK" | "DEF" | "MID" | "FWD";
export type Attribute = "pace" | "shooting" | "passing" | "dribbling" | "defending" | "physical" | "goalkeeping";
export type Formation = "4-3-3" | "4-4-2" | "3-5-2" | "5-3-2";
export type Style = "attacking" | "balanced" | "defensive" | "possession";

export interface Footballer {
  id: ID; name: string; age: number; position: Position; rating: number; potential: number;
  wage: number; clubId?: ID; contractYears: number; personId?: ID;
  attributes?: Record<Attribute, number>; // only your own footballer has these
  season: { apps: number; goals: number; assists: number };
  career: { apps: number; goals: number; assists: number; titles: number; awards: number };
  injured: boolean;
}
export interface Coach { name: string; skill: number; personId?: ID; formation: Formation; style: Style; confidence: number }
export interface Club {
  id: ID; name: string; division: 1 | 2; squad: ID[]; coach: Coach; ownerId?: ID;
  prestige: number; stadium: number; ticketPrice: number; academy: number;
  cash: number; value: number; fanMood: number; lastPosition: number; titles: number; expected: number;
}
export interface Row { clubId: ID; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number }
export interface SportsState {
  clubs: Record<ID, Club>; footballers: Record<ID, Footballer>;
  tables: Record<1 | 2, Row[]>;
  coaches: Record<ID, { skill: number; reputation: number }>; // characters with a licence
}

const state = (w: World) => w.sports!;
export const wageFor = (rating: number) => Math.round(150_000 * Math.pow(1.19, rating - 60));
export const transferValue = (f: Footballer) => {
  const age = f.age < 24 ? 1.5 : f.age < 29 ? 1.2 : f.age < 32 ? 0.7 : 0.3;
  const promise = 1 + Math.max(0, f.potential - f.rating) * 0.04;
  return Math.round(wageFor(f.rating) * 4 * age * promise * (f.contractYears <= 1 ? 0.6 : 1));
};
const WEIGHTS: Record<Position, Partial<Record<Attribute, number>>> = {
  GK: { goalkeeping: 0.8, physical: 0.1, passing: 0.1 },
  DEF: { defending: 0.45, physical: 0.25, pace: 0.15, passing: 0.15 },
  MID: { passing: 0.4, dribbling: 0.25, shooting: 0.1, defending: 0.1, physical: 0.15 },
  FWD: { shooting: 0.4, pace: 0.25, dribbling: 0.25, physical: 0.1 },
};
const overall = (f: Footballer) =>
  Object.entries(WEIGHTS[f.position]).reduce((sum, [k, v]) => sum + f.attributes![k as Attribute] * v!, 0);

const FIRST = ["Rafa", "Leandro", "Yusuf", "Emeka", "Luca", "Mateus", "Kai", "Didier", "Andrej", "Samir", "Ollie", "Joao", "Brian", "Nico", "Pape", "Viktor", "Thiago", "Collins"];
const LAST = ["Moreta", "Okonjo", "Varela", "Lindqvist", "Fontaine", "Kiprono", "Bassey", "Radic", "Almeira", "Haldane", "Otieno", "Zamora", "Petrak", "Sarr", "Benkirane", "Whitlock", "Duarte", "Mbeya"];
const CLUBS = ["Zandara City", "Port Azure", "Royal Meridian", "Kestrel United", "Athletic Norvale", "Ironbridge", "Savanna Stars", "Real Castellan", "Lakeside Rovers", "Capital Lions",
  "Harbour Town", "Redhill", "Dynamo Vantor", "Eastgate Albion", "Olympic Sol", "Mountain Rangers", "Westmoor", "Union Delta", "Nyota FC", "Old Quarry"];
const LAYOUT: Record<Formation, Record<Position, number>> = {
  "4-3-3": { GK: 1, DEF: 4, MID: 3, FWD: 3 }, "4-4-2": { GK: 1, DEF: 4, MID: 4, FWD: 2 },
  "3-5-2": { GK: 1, DEF: 3, MID: 5, FWD: 2 }, "5-3-2": { GK: 1, DEF: 5, MID: 3, FWD: 2 },
};
const STYLE: Record<Style, { attack: number; defence: number }> = {
  attacking: { attack: 4, defence: -4 }, balanced: { attack: 0, defence: 0 },
  defensive: { attack: -4, defence: 4 }, possession: { attack: 1, defence: 1 },
};

function newFootballer(w: World, position: Position, rating: number, age: number): Footballer {
  const f: Footballer = {
    id: newId(w, "f"), name: `${pick(w, FIRST)} ${pick(w, LAST)}`, age, position,
    rating: clamp(rating, 40, 95), potential: clamp(rating + Math.max(0, 27 - age) * between(w, 0.3, 2.6), 40, 97),
    wage: wageFor(rating), contractYears: Math.ceil(between(w, 0, 5)),
    season: { apps: 0, goals: 0, assists: 0 }, career: { apps: 0, goals: 0, assists: 0, titles: 0, awards: 0 }, injured: false,
  };
  return (state(w).footballers[f.id] = f);
}
function join(w: World, f: Footballer, club: Club, years: number) {
  const old = f.clubId ? state(w).clubs[f.clubId] : undefined;
  if (old) old.squad = old.squad.filter((id) => id !== f.id);
  f.clubId = club.id;
  f.contractYears = years;
  club.squad.push(f.id);
}
export const squadOf = (w: World, c: Club) => c.squad.map((id) => state(w).footballers[id]);

function lineup(w: World, c: Club): { xi: Footballer[]; attack: number; defence: number } {
  const xi: Footballer[] = [];
  const line = {} as Record<Position, number>;
  for (const pos of ["GK", "DEF", "MID", "FWD"] as Position[]) {
    const need = LAYOUT[c.coach.formation][pos];
    const best = squadOf(w, c).filter((f) => f.position === pos && !f.injured).sort((a, b) => b.rating - a.rating).slice(0, need);
    xi.push(...best);
    line[pos] = (best.reduce((s, f) => s + f.rating, 0) + (need - best.length) * 48) / need; // gaps get filled by kids
  }
  const boost = (c.coach.skill - 50) / 10;
  const style = STYLE[c.coach.style];
  // Possession only works with a good midfield.
  const passing = c.coach.style === "possession" ? (line.MID - (line.DEF + line.FWD) / 2) * 0.5 : 0;
  const shape = LAYOUT[c.coach.formation];
  return {
    xi,
    attack: line.FWD * 0.5 + line.MID * 0.4 + line.DEF * 0.1 + (shape.FWD - 2) * 2 + boost + style.attack + passing,
    defence: line.GK * 0.3 + line.DEF * 0.45 + line.MID * 0.25 + (shape.DEF - 4) * 2 + boost + style.defence + passing,
  };
}
export const strength = (w: World, c: Club) => { const l = lineup(w, c); return (l.attack + l.defence) / 2; };

const poisson = (w: World, mean: number) => {
  let n = 0, p = Math.exp(-mean), sum = p;
  const u = rand(w);
  while (u > sum && n < 12) { n++; p *= mean / n; sum += p; }
  return n;
};

// ---------- Playing ----------

export const footballerOf = (w: World, p: Person) => Object.values(state(w).footballers).find((f) => f.personId === p.id);

export function startFootball(w: World, p: Person, position: Position): Result {
  if (p.age > 24) return no("Too old to start as a player. You could still coach or buy a club.");
  if (p.career) return no(`Leave ${p.career} first.`);
  if (footballerOf(w, p)) return no("You already play.");
  const f = newFootballer(w, position, 50, p.age);
  const base = () => clamp(28 + p.talent * 0.2 + between(w, -4, 6));
  f.attributes = { pace: base(), shooting: base(), passing: base(), dribbling: base(), defending: base(), physical: base(), goalkeeping: position === "GK" ? base() : 10 };
  f.name = p.name;
  f.personId = p.id;
  f.potential = clamp(52 + p.talent * 0.4 + between(w, -3, 4));
  f.rating = overall(f);
  return yes(`You're a ${position} rated ${Math.round(f.rating)}. Train, then get a trial.`);
}

export function train(w: World, p: Person, attribute: Attribute): Result {
  const f = footballerOf(w, p);
  if (!f?.attributes) return no("You're not a footballer.");
  if (!spendEnergy(w, p, 15)) return no("You're exhausted. Wait for next season.");
  const room = Math.max(0, f.potential + 2 - f.attributes[attribute]);
  const gain = Math.min(room, between(w, 1.2, 3) * (f.age < 24 ? 1.2 : f.age < 30 ? 0.8 : 0.4));
  f.attributes[attribute] = clamp(f.attributes[attribute] + gain);
  f.rating = overall(f);
  return yes(`${attribute} up ${gain.toFixed(1)}. Overall ${Math.round(f.rating)}.`);
}

const average = (w: World, c: Club) => { const s = squadOf(w, c); return s.reduce((a, f) => a + f.rating, 0) / Math.max(1, s.length); };

/** Clubs that would sign you today, with the wage they'd pay. */
export function clubOffers(w: World, p: Person): { club: Club; wage: number }[] {
  const f = footballerOf(w, p);
  if (!f) return [];
  const pull = p.connections * 0.03; // a known surname gets you a trial
  return Object.values(state(w).clubs)
    .filter((c) => c.id !== f.clubId && f.rating + pull + (f.age < 21 ? 3 : 0) >= average(w, c) - 5)
    .map((club) => ({ club, wage: Math.round(wageFor(f.rating) * (0.8 + club.prestige / 250)) }))
    .sort((a, b) => b.club.prestige - a.club.prestige);
}

export function joinClub(w: World, p: Person, clubId: ID): Result {
  const f = footballerOf(w, p);
  const offer = clubOffers(w, p).find((o) => o.club.id === clubId);
  if (!f || !offer) return no("They're not interested yet.");
  const from = f.clubId ? state(w).clubs[f.clubId] : undefined;
  if (from) {
    const price = f.contractYears > 0 ? transferValue(f) : 0;
    if (offer.club.cash < price) return no(`${offer.club.name} can't afford your ${price.toLocaleString()} fee.`);
    offer.club.cash -= price;
    from.cash += price;
    if (price > 1e6) report(w, `${p.name} joins ${offer.club.name} for ${(price / 1e6).toFixed(1)}M`, [p.id], "sport");
  } else report(w, `${p.name} signs for ${offer.club.name}`, [p.id], "sport");
  join(w, f, offer.club, 4);
  f.wage = offer.wage;
  p.career = "football";
  p.salary = f.wage;
  return yes(`${offer.club.name}, ${offer.wage.toLocaleString()} a year.`);
}

export function retire(w: World, p: Person): Result {
  const f = footballerOf(w, p);
  if (!f) return no("You're not a footballer.");
  release(w, f);
  p.career = undefined;
  p.salary = 0;
  report(w, `${p.name} retires with ${f.career.goals} goals and ${f.career.titles} titles`, [p.id], "sport", 70);
  // Playing at a high level is half a coaching education.
  state(w).coaches[p.id] = { skill: clamp(25 + f.rating * 0.3), reputation: clamp(f.career.titles * 6 + p.reputation.fame * 0.4) };
  return yes("Boots hung up. Your playing days count towards coaching.");
}
function release(w: World, f: Footballer) {
  if (f.clubId) { const c = state(w).clubs[f.clubId]; c.squad = c.squad.filter((id) => id !== f.id); }
  delete state(w).footballers[f.id];
}

// ---------- Coaching ----------

export function getLicence(w: World, p: Person): Result {
  if (state(w).coaches[p.id]) return no("You already have one.");
  if (!canPay(w, p, 5_000) || !spendEnergy(w, p, 50)) return no("It costs 5,000 and 50 energy.");
  pay(w, p, 5_000);
  state(w).coaches[p.id] = { skill: clamp(22 + p.talent * 0.2), reputation: 0 };
  return yes("You're a licensed coach.");
}
export function studyTactics(w: World, p: Person): Result {
  const c = state(w).coaches[p.id];
  if (!c) return no("Get a licence first.");
  if (!spendEnergy(w, p, 20)) return no("You're out of energy this year.");
  c.skill = clamp(c.skill + between(w, 2, 4) * (1 - c.skill / 110));
  const club = coachedBy(w, p);
  if (club) club.coach.skill = c.skill;
  return yes(`Coaching skill ${Math.round(c.skill)}.`);
}
export const coachedBy = (w: World, p: Person) => Object.values(state(w).clubs).find((c) => c.coach.personId === p.id);

export function coachingJobs(w: World, p: Person): Club[] {
  const c = state(w).coaches[p.id];
  if (!c) return [];
  const pull = c.reputation + c.skill * 0.35 + p.connections * 0.1;
  return Object.values(state(w).clubs).filter((club) =>
    !club.coach.personId && (club.ownerId === p.id || (pull >= club.prestige - 5 && club.coach.confidence < 75)));
}
export function takeCoachingJob(w: World, p: Person, clubId: ID): Result {
  const club = coachingJobs(w, p).find((c) => c.id === clubId);
  if (!club) return no("They won't hire you.");
  if (footballerOf(w, p)?.clubId) return no("Retire from playing first.");
  if (p.career && p.career !== "coach") return no(`Leave ${p.career} first.`);
  const old = coachedBy(w, p);
  if (old) old.coach = npcCoach(w, old.prestige);
  club.coach = { name: p.name, personId: p.id, skill: state(w).coaches[p.id].skill, formation: "4-3-3", style: "balanced", confidence: 60 };
  p.career = "coach";
  p.salary = Math.round(100_000 * Math.pow(1.055, club.prestige));
  report(w, `${club.name} appoint ${p.name} as coach`, [p.id], "sport");
  return yes(`${club.name} is yours to run. ${p.salary.toLocaleString()} a year.`);
}
export function setTactics(w: World, p: Person, formation: Formation, style: Style): Result {
  const club = coachedBy(w, p);
  if (!club) return no("You don't coach a club.");
  club.coach.formation = formation;
  club.coach.style = style;
  return yes(`${formation}, ${style}.`);
}
const controls = (p: Person, c: Club) => c.ownerId === p.id || c.coach.personId === p.id;
const leaveCoaching = (p: Person) => { if (p.career === "coach") { p.career = undefined; p.salary = 0; } };
export function resignAsCoach(w: World, p: Person): Result {
  const club = coachedBy(w, p);
  if (!club) return no("You don't coach a club.");
  club.coach = npcCoach(w, club.prestige);
  leaveCoaching(p);
  return yes(`You left ${club.name}.`);
}

/** Coaches and owners can both buy players, using the club's money. */
export function bidFor(w: World, p: Person, clubId: ID, footballerId: ID, bid: number): Result {
  const club = state(w).clubs[clubId];
  const f = state(w).footballers[footballerId];
  if (!club || !controls(p, club)) return no("You don't run that club.");
  if (!f || f.clubId === clubId) return no("You can't sign him.");
  if (club.squad.length >= 25) return no("The squad is full.");
  if (bid > club.cash) return no(`The club only has ${Math.round(club.cash).toLocaleString()}.`);
  const seller = f.clubId ? state(w).clubs[f.clubId] : undefined;
  if (seller) {
    const star = f.rating > average(w, seller) + 5 ? 1.35 : 1.05;
    if (bid < transferValue(f) * star) return no(`${seller.name} want ${Math.round(transferValue(f) * star).toLocaleString()}.`);
    if (seller.squad.length <= 13) return no(`${seller.name} have no cover and refuse to sell.`);
  }
  if (f.rating > average(w, club) + 14) return no(`${f.name} doesn't see ${club.name} as a step up.`);
  club.cash -= bid;
  if (seller) seller.cash += bid;
  join(w, f, club, 4);
  f.wage = wageFor(f.rating);
  report(w, `${club.name} sign ${f.name} for ${(bid / 1e6).toFixed(1)}M`, [p.id], "sport", clamp(f.rating - average(w, club) + 60));
  return yes(`${f.name} signs.`);
}
export function sellFootballer(w: World, p: Person, footballerId: ID): Result {
  const f = state(w).footballers[footballerId];
  const club = f?.clubId ? state(w).clubs[f.clubId] : undefined;
  if (!club || !controls(p, club) || f.personId) return no("You can't sell him.");
  if (club.squad.length <= 13) return no("You need at least 13 players.");
  const price = Math.round(transferValue(f) * between(w, 0.85, 1.1));
  const buyer = Object.values(state(w).clubs)
    .filter((c) => c.id !== club.id && c.cash >= price && c.squad.length < 22 && f.rating >= average(w, c) - 4)[0];
  if (!buyer) return no("Nobody is buying right now.");
  buyer.cash -= price;
  club.cash += price;
  join(w, f, buyer, 4);
  return yes(`${f.name} goes to ${buyer.name} for ${price.toLocaleString()}.`);
}

// ---------- Owning ----------

export const clubPrice = (c: Club) => Math.round(c.value * 1.2);
const owned = (w: World, p: Person, id: ID) => { const c = state(w).clubs[id]; return c?.ownerId === p.id ? c : undefined; };

export function buyClub(w: World, p: Person, clubId: ID): Result {
  const c = state(w).clubs[clubId];
  if (!c || c.ownerId) return no("It's not for sale.");
  if (p.reputation.trust < 20) return no("The league blocks you. You failed the fit and proper owner test.");
  if (!canPay(w, p, clubPrice(c))) return no(`It costs ${clubPrice(c).toLocaleString()}.`);
  pay(w, p, clubPrice(c));
  c.ownerId = p.id;
  c.fanMood = clamp(c.fanMood + (p.reputation.trust - 50) * 0.4);
  p.reputation.fame = clamp(p.reputation.fame + c.prestige * 0.15);
  report(w, `${p.name} buys ${c.name}`, [p.id], "sport", c.fanMood);
  return yes(`${c.name} is yours.`);
}
export function sellClub(w: World, p: Person, clubId: ID): Result {
  const c = owned(w, p, clubId);
  if (!c) return no("You don't own it.");
  p.cash += c.value;
  c.ownerId = undefined;
  report(w, `${p.name} sells ${c.name}`, [p.id], "business");
  return yes(`Sold for ${Math.round(c.value).toLocaleString()}.`);
}
export function investInClub(w: World, p: Person, clubId: ID, into: "transfers" | "stadium" | "academy", amount: number): Result {
  const c = owned(w, p, clubId);
  if (!c) return no("You don't own it.");
  if (amount <= 0 || !canPay(w, p, amount)) return no("You can't afford that.");
  pay(w, p, amount);
  c.fanMood = clamp(c.fanMood + Math.log10(amount) - 4);
  if (into === "transfers") { c.cash += amount; return yes("The war chest is bigger."); }
  if (into === "stadium") { const seats = Math.floor(amount / 4_000); c.stadium = Math.min(110_000, c.stadium + seats); return yes(`${seats.toLocaleString()} new seats.`); }
  c.academy = clamp(c.academy + amount / 1_000_000);
  return yes(`Academy rated ${Math.round(c.academy)}.`);
}
export function setTicketPrice(w: World, p: Person, clubId: ID, price: number): Result {
  const c = owned(w, p, clubId);
  if (!c) return no("You don't own it.");
  price = clamp(price, 1, 500);
  c.fanMood = clamp(c.fanMood - (price / c.ticketPrice - 1) * 25);
  c.ticketPrice = price;
  return yes(`Tickets are now ${price}.`);
}
export function takeProfit(w: World, p: Person, clubId: ID, amount: number): Result {
  const c = owned(w, p, clubId);
  if (!c || amount <= 0 || amount > c.cash) return no("The club doesn't have that.");
  c.cash -= amount;
  earn(w, p, amount);
  c.fanMood = clamp(c.fanMood - (amount / c.value) * 120);
  return yes("Paid out. The fans noticed.");
}
/** Spend more to attract a better coach. */
export function hireCoach(w: World, p: Person, clubId: ID, budget: number): Result {
  const c = owned(w, p, clubId);
  if (!c) return no("You don't own it.");
  if (budget < 100_000 || budget > c.cash) return no("The club needs at least 100,000 for this.");
  c.cash -= budget;
  if (c.coach.personId) leaveCoaching(w.people[c.coach.personId]);
  c.coach = npcCoach(w, clamp(20 + Math.log10(budget / 100_000) * 28 + c.prestige * 0.2));
  report(w, `${c.name} hire ${c.coach.name}`, [p.id], "sport");
  return yes(`${c.coach.name} takes over, rated ${Math.round(c.coach.skill)}.`);
}

// ---------- World ----------

function npcCoach(w: World, level: number): Coach {
  return {
    name: `${pick(w, FIRST)} ${pick(w, LAST)}`, skill: clamp(level * 0.6 + between(w, 15, 35)),
    formation: pick(w, Object.keys(LAYOUT) as Formation[]), style: pick(w, Object.keys(STYLE) as Style[]), confidence: 65,
  };
}
const SHAPE: Position[] = ["GK", "GK", "DEF", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "MID", "FWD", "FWD", "FWD", "FWD"];

export function initSports(w: World) {
  w.sports = { clubs: {}, footballers: {}, tables: { 1: [], 2: [] }, coaches: {} };
  CLUBS.forEach((name, i) => {
    const top = i < 10;
    const level = top ? 82 - i * 1.1 : 70 - (i - 10) * 0.9;
    const prestige = top ? 92 - i * 4 : 48 - (i - 10) * 3;
    const c: Club = {
      id: newId(w, "k"), name, division: top ? 1 : 2, squad: [], coach: npcCoach(w, prestige), prestige,
      stadium: Math.round(8_000 + prestige * 650), ticketPrice: Math.round(12 + prestige * 0.5), academy: prestige * 0.7,
      cash: prestige * prestige * 9_000, value: 0, fanMood: 60, lastPosition: 0, titles: 0, expected: 0,
    };
    w.sports!.clubs[c.id] = c;
    for (const pos of SHAPE) {
      const f = newFootballer(w, pos, level + between(w, -7, 7), Math.floor(between(w, 18, 34)));
      join(w, f, c, f.contractYears);
    }
    if (i < 5) { // one global superstar at each giant
      const star = squadOf(w, c).filter((f) => f.position === (i % 2 ? "MID" : "FWD"))[0];
      star.rating = 94 - i;
      star.potential = Math.max(star.potential, star.rating);
      star.wage = wageFor(star.rating);
    }
    c.value = worth(w, c);
  });
}
const worth = (w: World, c: Club) => Math.round(
  squadOf(w, c).reduce((s, f) => s + transferValue(f), 0) * 0.6 + c.stadium * 3_000 + Math.pow(c.prestige, 2) * 25_000 + Math.max(0, c.cash));

function playSeason(w: World, division: 1 | 2): Row[] {
  const clubs = Object.values(state(w).clubs).filter((c) => c.division === division);
  const teams = clubs.map((club) => ({ club, ...lineup(w, club) }));
  const rows = new Map<ID, Row>(clubs.map((c) => [c.id, { clubId: c.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }]));
  [...teams].sort((a, b) => b.attack + b.defence - a.attack - a.defence).forEach((t, i) => { t.club.expected = i + 1; });
  const score = (t: (typeof teams)[0], goals: number) => {
    const chances = t.xi.map((f) => ({ f, n: { GK: 0, DEF: 0.12, MID: 0.45, FWD: 1.3 }[f.position] * Math.pow(f.rating / 75, 4) }));
    const draw = (skip?: Footballer) => {
      let left = rand(w) * chances.reduce((s, x) => s + (x.f === skip ? 0 : x.n), 0);
      for (const x of chances) if (x.f !== skip && (left -= x.n) <= 0) return x.f;
    };
    for (let i = 0; i < goals; i++) {
      const scorer = draw();
      if (scorer) scorer.season.goals++;
      if (rand(w) < 0.7) { const a = draw(scorer); if (a) a.season.assists++; }
    }
  };
  for (let round = 0; round < 2; round++)
    for (const home of teams) for (const away of teams) {
      if (home === away) continue;
      const hg = poisson(w, clamp(1.5 * Math.exp((home.attack - away.defence) / 18), 0.2, 6));
      const ag = poisson(w, clamp(1.2 * Math.exp((away.attack - home.defence) / 18), 0.2, 6));
      score(home, hg); score(away, ag);
      for (const [t, f, a] of [[home, hg, ag], [away, ag, hg]] as const) {
        const r = rows.get(t.club.id)!;
        r.played++; r.gf += f; r.ga += a;
        if (f > a) { r.won++; r.points += 3; } else if (f === a) { r.drawn++; r.points++; } else r.lost++;
      }
    }
  for (const t of teams) for (const f of squadOf(w, t.club)) {
    if (f.injured) continue;
    f.season.apps = t.xi.includes(f) ? Math.round(between(w, 29, 36)) : Math.round(between(w, 2, 14));
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
}

export function tickSports(w: World) {
  const s = state(w);
  const clubs = Object.values(s.clubs);

  // A dead owner's club passes to a child, or back to a consortium.
  for (const c of clubs) {
    if (c.ownerId && !w.people[c.ownerId].alive)
      c.ownerId = childrenOf(w, w.people[c.ownerId]).find((x) => x.alive)?.id;
    if (c.coach.personId && !w.people[c.coach.personId].alive) c.coach = npcCoach(w, c.prestige);
  }
  for (const f of Object.values(s.footballers)) {
    if (f.personId && !w.people[f.personId].alive) { release(w, f); continue; }
    f.season = { apps: 0, goals: 0, assists: 0 };
    f.injured = rand(w) < 0.05 + Math.max(0, f.age - 30) * 0.01;
    if (f.injured && f.personId) report(w, `${f.name} out for the season with an injury`, [f.personId], "sport");
  }

  s.tables = { 1: playSeason(w, 1), 2: playSeason(w, 2) };
  for (const d of [1, 2] as const) s.tables[d].forEach((r, i) => settle(w, s.clubs[r.clubId], d, i + 1));

  // Player of the Year, from the top division.
  const topFlight = Object.values(s.footballers).filter((f) => f.clubId && s.clubs[f.clubId].division === 1);
  const best = topFlight.sort((a, b) => merit(b) - merit(a))[0];
  if (best) {
    best.career.awards++;
    report(w, `${best.name} wins World Player of the Year with ${best.season.goals} goals`, best.personId ? [best.personId] : [], "sport", 90);
    if (best.personId) w.people[best.personId].reputation.fame = clamp(w.people[best.personId].reputation.fame + 12);
  }

  for (const r of s.tables[1].slice(-2)) s.clubs[r.clubId].division = 2;
  for (const r of s.tables[2].slice(0, 2)) s.clubs[r.clubId].division = 1;
  ageFootballers(w);
  for (const c of clubs) { npcBusiness(w, c); c.value = worth(w, c); }
}
const merit = (f: Footballer) => f.rating * 1.5 + f.season.goals * 0.8 + f.season.assists * 0.5 + f.season.apps * 0.2;

function settle(w: World, c: Club, division: 1 | 2, position: number) {
  const over = c.expected - position; // positive means better than expected
  c.lastPosition = position;
  c.fanMood = clamp(c.fanMood * 0.8 + 11 + over * 4 + (position === 1 ? 12 : 0));
  c.prestige = clamp(c.prestige * 0.9 + (division === 1 ? 95 - position * 5 : 48 - position * 3) * 0.1);
  c.coach.confidence = clamp(c.coach.confidence + over * 9 + (position === 1 ? 20 : 0) + 2);

  if (position === 1) {
    c.titles++;
    for (const f of squadOf(w, c)) f.career.titles++;
    const people = [c.coach.personId, c.ownerId, squadOf(w, c).find((f) => f.personId)?.personId].filter((x): x is ID => !!x);
    report(w, `${c.name} win ${division === 1 ? "the league" : "promotion as champions"}`, people, "sport", 85);
    for (const id of people) w.people[id].reputation.fame = clamp(w.people[id].reputation.fame + (division === 1 ? 7 : 3));
  }

  const appetite = clamp(c.fanMood / 100 + 0.3 - (c.ticketPrice / (14 + c.prestige * 0.55) - 1) * 0.5, 0.05, 1);
  const demand = (6_000 + Math.pow(c.prestige, 1.5) * 90) * appetite;
  const revenue = Math.min(c.stadium, demand) * c.ticketPrice * 20 +
    (division === 1 ? 62e6 - position * 3e6 : 13e6 - position * 0.5e6) + c.prestige * c.prestige * 5_000;
  const costs = squadOf(w, c).reduce((sum, f) => sum + f.wage, 0) + c.stadium * 180 + c.academy * 40_000;
  c.cash += revenue - costs;
  if (c.cash < 0) {
    const owner = c.ownerId ? w.people[c.ownerId] : undefined;
    if (owner && canPay(w, owner, -c.cash)) pay(w, owner, -c.cash);
    else if (owner) {
      c.ownerId = undefined;
      owner.reputation.trust = clamp(owner.reputation.trust - 15);
      report(w, `${c.name} go bust under ${owner.name} and are taken over`, [owner.id], "sport", 10);
    }
    c.cash = 0;
  }

  const coachPerson = c.coach.personId ? w.people[c.coach.personId] : undefined;
  if (coachPerson) {
    const rep = state(w).coaches[coachPerson.id];
    rep.reputation = clamp(rep.reputation + 1.5 + over * 3 + (position === 1 ? (division === 1 ? 15 : 8) : 0));
    rep.skill = clamp(rep.skill + 1.5);
    c.coach.skill = rep.skill;
    coachPerson.reputation.fame = clamp(coachPerson.reputation.fame + c.prestige * 0.04);
  }
  if (c.coach.confidence < 32 && c.ownerId !== w.playerId) {
    if (coachPerson) {
      report(w, `${c.name} sack ${c.coach.name}`, [coachPerson.id], "sport", 20);
      leaveCoaching(coachPerson);
    }
    c.coach = npcCoach(w, c.prestige);
  }
}

function ageFootballers(w: World) {
  for (const f of Object.values(state(w).footballers)) {
    for (const k of ["apps", "goals", "assists"] as const) f.career[k] += f.season[k];
    f.age++;
    const growth = f.age <= 28 ? Math.max(0, f.potential - f.rating) * (0.08 + f.season.apps / 300) :
      f.age <= 31 ? 0 : -between(w, 0.4, 1.2) * (f.age - 30) * 0.5;
    if (f.attributes) {
      for (const k of Object.keys(WEIGHTS[f.position]) as Attribute[]) f.attributes[k] = clamp(f.attributes[k] + growth);
      f.rating = overall(f);
    } else f.rating = clamp(f.rating + growth, 40, 97);
    f.contractYears = Math.max(0, f.contractYears - 1);

    if (f.personId) {
      const p = w.people[f.personId];
      if (!f.clubId) continue;
      const c = state(w).clubs[f.clubId];
      if (f.contractYears === 0) {
        if (f.rating >= average(w, c) - 8) { f.contractYears = 3; f.wage = Math.round(wageFor(f.rating) * (0.8 + c.prestige / 250)); }
        else {
          c.squad = c.squad.filter((id) => id !== f.id);
          f.clubId = undefined;
          p.career = undefined;
          p.salary = 0;
          report(w, `${c.name} release ${p.name}`, [p.id], "sport", 25);
          continue;
        }
      }
      p.salary = f.wage;
      const fame = clamp((f.rating - 60) * 2.2 + (c.division === 1 ? 5 : 0) + f.season.goals * 0.3);
      if (fame > p.reputation.fame) p.reputation.fame += (fame - p.reputation.fame) * 0.4;
    } else if (f.age > 34 + rand(w) * 5) release(w, f);
    else if (f.contractYears === 0) { f.contractYears = Math.ceil(between(w, 1, 4)); f.wage = wageFor(f.rating); }
  }
}

function npcBusiness(w: World, c: Club) {
  // Every club refills from its academy.
  for (const pos of ["GK", "DEF", "MID", "FWD"] as Position[]) {
    const need = SHAPE.filter((x) => x === pos).length;
    while (squadOf(w, c).filter((f) => f.position === pos).length < need) {
      const f = newFootballer(w, pos, 50 + c.academy * 0.2 + between(w, -4, 6), Math.floor(between(w, 17, 20)));
      f.potential = clamp(f.rating + between(w, 7, 21) + c.academy * 0.16, 40, 96);
      join(w, f, c, 4);
    }
  }
  if (c.ownerId === w.playerId || c.coach.personId === w.playerId) return; // your club, your calls
  // Consortium owners take out spare cash instead of hoarding it.
  const reserve = c.prestige * c.prestige * 20_000;
  if (!c.ownerId && c.cash > reserve) c.cash -= (c.cash - reserve) * 0.6;
  for (let deals = 0; deals < 3; deals++) {
    const squad = squadOf(w, c);
    const weakest = [...squad].filter((f) => !f.personId).sort((a, b) => a.rating - b.rating)[0];
    const target = Object.values(state(w).footballers).filter((f) => {
      const seller = f.clubId ? state(w).clubs[f.clubId] : undefined;
      return seller && seller !== c && !f.personId && f.age < 30 && f.position === weakest.position &&
        seller.ownerId !== w.playerId && seller.coach.personId !== w.playerId && seller.prestige < c.prestige &&
        seller.squad.length > 13 && f.rating > average(w, c) && transferValue(f) * 1.2 < c.cash * 0.6;
    }).sort((a, b) => b.rating - a.rating)[0];
    if (!target) break;
    const price = transferValue(target) * 1.2;
    c.cash -= price;
    state(w).clubs[target.clubId!].cash += price;
    join(w, target, c, 4);
    if (c.squad.length > 20) release(w, weakest);
  }
}
