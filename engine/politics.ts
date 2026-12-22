// The whole ladder: party member, councillor, mayor, MP, senator, governor, cabinet, ambassador, deputy, president.
import {
  ID, NORMAL_BUDGET, Person, Result, Service, World, adults, between, canPay, clamp, expose, no, pay, pick, rand,
  report, richList, setBudget, setTax, shadyDeal, spendEnergy, wealth, willingness, yes,
} from "./engine";

import { rulesOf } from "./nations";

export interface Party { id: ID; name: string; tax: number; spend: number; popularity: number; leaderId?: ID; about: string }
export type Elected = "councillor" | "mayor" | "mp" | "senator" | "governor" | "president";
export type Appointed = "deputy" | "cabinet" | "ambassador";
export type OfficeKind = Elected | Appointed;
export const OFFICES: Record<OfficeKind, { title: string; pay: number; rank: number; minAge: number; cost: number; cycle: number }> = {
  councillor: { title: "Local Councillor", pay: 24_000, rank: 1, minAge: 18, cost: 2_000, cycle: 2 },
  mayor: { title: "Mayor", pay: 85_000, rank: 3, minAge: 21, cost: 60_000, cycle: 2 },
  mp: { title: "Member of Parliament", pay: 95_000, rank: 3, minAge: 21, cost: 40_000, cycle: 0 },
  senator: { title: "Senator", pay: 125_000, rank: 4, minAge: 28, cost: 150_000, cycle: 0 },
  governor: { title: "Governor", pay: 145_000, rank: 5, minAge: 28, cost: 300_000, cycle: 0 },
  president: { title: "President", pay: 320_000, rank: 8, minAge: 35, cost: 2_000_000, cycle: 0 },
  deputy: { title: "Deputy President", pay: 220_000, rank: 7, minAge: 30, cost: 0, cycle: 0 },
  cabinet: { title: "Cabinet Secretary", pay: 175_000, rank: 6, minAge: 25, cost: 0, cycle: 0 },
  ambassador: { title: "Ambassador", pay: 140_000, rank: 5, minAge: 25, cost: 0, cycle: 0 },
};
export type Ministry = "health" | "schools" | "police" | "treasury" | "foreign";
export const REGIONS = ["Capital", "Coast", "Highlands", "Lakeside"] as const;
export type Region = (typeof REGIONS)[number];
export interface Seat { kind: OfficeKind; region?: Region; ministry?: Ministry; since: number; terms: number }
export type Promise_ = "cutTaxes" | "betterSchools" | "betterHospitals" | "saferStreets" | "endCorruption";
export interface Campaign {
  office: Elected; region?: Region; rivalId: ID; funds: number; momentum: number; promises: Promise_[]; managerSkill: number; debated: boolean; rigged: boolean; debate?: { question: string; options: string[] };
}
export interface PoliticsState {
  parties: Record<ID, Party>; member: Record<ID, ID>; seats: Record<ID, number>; // seats in parliament by party
  regional: Record<string, ID>; // "governor:Coast" to holder
  cabinet: Partial<Record<Ministry, ID>>; deputyId?: ID;
  offices: Record<ID, Seat>; support: Record<ID, number>; // your base of voters
  campaign?: Campaign; promises: Promise_[]; baseline?: Record<string, number>; presidentTerms: number;
  billsThisYear: number;
}
const state = (w: World) => w.politics!;
const money = (n: number) => Math.round(n).toLocaleString();
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const seatOf = (w: World, p: Person): Seat | undefined => state(w).offices[p.id];
export const partyOf = (w: World, p: Person): Party | undefined => state(w).parties[state(w).member[p.id]];
export const isPresident = (w: World, p: Person) => w.country.leaderId === p.id;
/** Running costs less in poorer countries and earlier times, and far less where you run for parliament rather than president. */
export const costOf = (w: World, o: OfficeKind) => Math.round(OFFICES[o].cost * wealth(w) * (o === "president" && w.country.government !== "republic" ? 0.04 : 1));
export const headTitle = (w: World) => rulesOf(w.country).head;
/** Where this country is in its own election calendar. 0 is the big vote, 2 the local one. */
const phase = (w: World, year = w.year) => (((year - w.country.anchor) % w.country.term) + w.country.term) % w.country.term;
const cycleOf = (o: OfficeKind) => OFFICES[o].cycle;
export const politicalTitle = (w: World, p: Person) => {
  const s = seatOf(w, p);
  if (s?.kind === "president") return w.royal?.titles[p.id] ?? headTitle(w);
  return s ? `${OFFICES[s.kind].title}${s.region ? ` for ${s.region}` : ""}${s.ministry ? `, ${s.ministry}` : ""}` : partyOf(w, p) ? "Party member" : "Voter";
};
const base = (w: World, p: Person) => state(w).support[p.id] ?? 0;
const grow = (w: World, p: Person, n: number) => { state(w).support[p.id] = clamp(base(w, p) + n); };

// ---------- Before office ----------

const ruling = (w: World) => state(w).member[w.country.leaderId];
export function joinParty(w: World, p: Person, partyId: ID): Result {
  const s = state(w), party = s.parties[partyId];
  if (!party) return no("There's no such party.");
  if (p.age < 18) return no("Come back at 18.");
  if (w.country.government === "oneParty" && partyId !== ruling(w)) return no("There's one party. The others meet in prison.");
  if (w.royal?.members.includes(p.id)) return no("Royals don't join parties. It's rather the point of them.");
  const before = partyOf(w, p);
  if (before?.id === partyId) return no("You're already a member.");
  s.member[p.id] = partyId;
  if (before) { grow(w, p, -base(w, p) * 0.4); p.reputation.trust = clamp(p.reputation.trust - 6); report(w, `${p.name} defects from ${before.name} to ${party.name}`, [p.id], "politics", 35); }
  return yes(`You get a card, a badge and four hundred leaflets. ${party.about}`);
}
export function canvass(w: World, p: Person): Result {
  if (!partyOf(w, p)) return no("Join a party first.");
  if (!spendEnergy(w, p, 12)) return no("Your feet have given up.");
  const gain = between(w, 3, 6) * (0.6 + p.apt.people / 120) * (1 - base(w, p) / 130);
  grow(w, p, gain);
  return yes(pick(w, ["Forty doors, three dogs, one cup of tea.", "Someone tells you about their drain for an hour. They'll vote for you forever.", "You shake so many hands that yours hurts."]));
}
/** Climb inside the party itself. */
export function partyWork(w: World, p: Person): Result {
  const party = partyOf(w, p);
  if (!party) return no("Join a party first.");
  if (!spendEnergy(w, p, 10)) return no("You can't sit through another meeting.");
  p.standing.politics = clamp((p.standing.politics ?? 0) + between(w, 3, 6));
  p.connections = clamp(p.connections + 2);
  if ((p.standing.politics ?? 0) > 70 && !w.people[party.leaderId ?? ""]?.alive || (p.standing.politics ?? 0) > 85 && party.leaderId !== p.id && rand(w) < 0.4) {
    party.leaderId = p.id;
    report(w, `${p.name} takes over as leader of ${party.name}`, [p.id], "politics", 65);
    return yes(`The room votes at midnight. You lead ${party.name}.`);
  }
  return yes("You stay until the chairs are stacked. The right people notice who stacks chairs.");
}

// ---------- Campaigns ----------

const cycleYear = (w: World, office: Elected) => { let y = w.year + 1; while (phase(w, y) !== cycleOf(office)) y++; return y; };
export const nextElection = cycleYear;

export function declare(w: World, p: Person, office: Elected, region?: Region): Result {
  const s = state(w), o = OFFICES[office], party = partyOf(w, p);
  if (!o || o.cost === 0) return no("Nobody votes for that. You have to be appointed.");
  if (!p.citizenOf.includes(w.country.code)) return no("You have to be a citizen first.");
  if (!party) return no("Join a party first.");
  const rules = rulesOf(w.country);
  if (!rules.elections && !(w.country.government === "oneParty" && party.id === ruling(w))) return no(`There's no vote to win. ${rules.about}`);
  if (s.campaign) return no("One campaign at a time.");
  if ((p.record ?? []).some((r) => r.years >= 1 && w.year - r.year < 10)) return no("People with a recent prison record can't stand.");
  if (p.age < o.minAge) return no(`You have to be ${o.minAge}.`);
  if (isPresident(w, p) && w.country.government === "republic" && w.country.limit !== null && s.presidentTerms >= w.country.limit) return no(`${w.country.limit === 1 ? "One term" : "Two terms"} is the limit. The constitution is quite clear.`);
  if (office === "president" && ["parliamentary", "monarchy"].includes(w.country.government) && party.leaderId !== p.id && !isPresident(w, p)) return no("Prime ministers aren't voted for directly. Become your party's leader first.");
  if (isPresident(w, p) && office !== "president") return no("You're already the president.");
  if (["mayor", "governor", "senator", "mp"].includes(office) && !region) return no("Pick a region.");
  const seat = seatOf(w, p);
  const weight = (p.standing.politics ?? 0) + base(w, p) * 0.4 + p.reputation.fame * 0.4 + p.connections * 0.15 + (seat ? OFFICES[seat.kind].rank * 7 : 0) + (party.leaderId === p.id ? 40 : 0);
  const needed = (o.rank - 1) * 14;
  if (weight < needed) return no(`${party.name} picks someone else. "Build your name first. You're at ${Math.round(weight)}, and we'd want ${needed}."`);
  if (!canPay(w, p, costOf(w, office))) return no(`Registering and starting costs ${money(costOf(w, office))}.`);
  if (!spendEnergy(w, p, 10)) return no("Not this year. You're exhausted.");
  pay(w, p, costOf(w, office));
  const holder = office === "president" ? w.country.leaderId : s.regional[`${office}:${region}`];
  const pool = adults(w).filter((x) => x.id !== p.id && !x.career && x.citizenOf.includes(w.country.code) && state(w).member[x.id] !== party.id);
  const rival = holder && holder !== p.id && w.people[holder].alive ? w.people[holder] : pool.sort((a, b) => b.reputation.trust + b.reputation.fame - a.reputation.trust - a.reputation.fame)[Math.floor(rand(w) * Math.min(6, pool.length))];
  s.campaign = { office, region, rivalId: rival.id, funds: costOf(w, office) * 0.5, momentum: 0, promises: [], managerSkill: 20, debated: false, rigged: false };
  report(w, `${p.name} runs for ${office === "president" ? headTitle(w) : o.title}${region ? ` in ${region}` : ""}`, [p.id], "politics", 55);
  return yes(`You're running against ${rival.name}. The vote is in ${cycleYear(w, office)}.`);
}
const running = (w: World, p: Person) => p.id === w.playerId ? state(w).campaign : undefined;
const NOT_RUNNING = no("You're not running for anything.");

export function hireManager(w: World, p: Person, fee: number): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  if (!(fee >= 5_000) || c.funds < fee) return no("The campaign can't afford that.");
  c.funds -= fee;
  c.managerSkill = clamp(25 + Math.log10(fee / 5_000) * 26);
  return yes(c.managerSkill > 65 ? "She's won nine of her last ten. She doesn't talk about the tenth." : "He's keen. He's made a spreadsheet.");
}
export function fundraise(w: World, p: Person, from: "smallDonors" | "gala" | "dirtyMoney", donorId?: ID): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  if (!spendEnergy(w, p, 8)) return no("You can't smile any more.");
  const scale = costOf(w, c.office);
  if (from === "smallDonors") { const sum = scale * (0.1 + base(w, p) / 160 + p.reputation.trust / 400); c.funds += sum; grow(w, p, 1.5); return yes(`${money(sum)}, mostly in fives. One envelope has a drawing in it.`); }
  if (from === "dirtyMoney") { c.funds += scale * 1.2; shadyDeal(w, p, "taking illegal campaign money", 0, 75); return yes(`${money(scale * 1.2)} in a gym bag. He doesn't want a receipt.`); }
  const donor = donorId ? w.people[donorId] : richList(w, 8).find((o) => o.id !== p.id && willingness(p, o) > 5);
  if (!donor?.alive || donor.id === p.id || willingness(p, donor) < 0) return no("The room's half empty and the rich half stayed home.");
  const sum = Math.min(donor.cash * 0.05, scale * 0.8);
  donor.cash -= sum; c.funds += sum; like(donor, p, 5);
  return yes(`${donor.name} gives ${money(sum)} over dessert. They'll call, later, about something else.`);
}
export function rally(w: World, p: Person): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  const cost = costOf(w, c.office) * 0.08;
  if (c.funds < cost) return no(`A rally costs ${money(cost)} of campaign money.`);
  if (!spendEnergy(w, p, 9)) return no("Your voice is gone.");
  c.funds -= cost;
  const good = p.apt.people * 0.4 + p.reputation.fame * 0.3 + c.managerSkill * 0.2 + between(w, -10, 20);
  c.momentum += good * 0.1; grow(w, p, good * 0.04);
  return yes(good > 55 ? "They're standing on the walls to see you." : good > 35 ? "A decent crowd. The rain holds off." : "Eighty people, and forty work for you.");
}
export function runAds(w: World, p: Person, budget: number, tone: "hopeful" | "attack"): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  if (!(budget > 0) || c.funds < budget) return no("The campaign can't afford that.");
  c.funds -= budget;
  const reach = Math.sqrt(budget / costOf(w, c.office)) * 9;
  c.momentum += tone === "attack" ? reach * 1.3 : reach;
  if (tone === "attack") { p.reputation.trust = clamp(p.reputation.trust - 3); like(w.people[c.rivalId], p, -25); }
  return yes(tone === "attack" ? `By Thursday everyone knows what ${w.people[c.rivalId].name} said in 2009.` : "Sunrise, children, a slow piano. It works. It always works.");
}
export function promise(w: World, p: Person, what: Promise_): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  if (c.promises.includes(what)) return no("You've already promised that.");
  c.promises.push(what);
  c.momentum += 4 / c.promises.length + 1; // each extra promise sounds less true
  return yes("The crowd roars. Somebody writes it down.");
}
/** Your opponent has real secrets. So do you. */
export function digDirt(w: World, p: Person): Result {
  const c = running(w, p);
  if (!c) return NOT_RUNNING;
  const cost = costOf(w, c.office) * 0.1, rival = w.people[c.rivalId];
  if (c.funds < cost) return no(`The investigator wants ${money(cost)}.`);
  c.funds -= cost;
  const dirt = Object.values(w.secrets).find((s) => s.ownerId === rival.id && !s.exposed);
  if (dirt && rand(w) < 0.65) { expose(w, dirt); c.momentum += dirt.severity * 0.2; like(rival, p, -60); return yes(`She slides a photo across the table. ${rival.name}: ${dirt.act}. It's on the front page by Sunday.`); }
  if (rand(w) < 0.2) { p.reputation.trust = clamp(p.reputation.trust - 5); c.momentum -= 3; return no(`${rival.name} finds out you're digging, and tells everyone.`); }
  return no(`Nothing. ${rival.name} returns library books early.`);
}
const DEBATE: [string, string[]][] = [
  ["\"Food prices are up. What do you say to a mother of three watching tonight?\"", ["Tell your own mother's story", "Quote the exact figures and your plan", "Blame your opponent"]],
  ["\"You have no experience. Why should anyone trust you?\"", ["\"Look what experience got us\"", "List what you've done, calmly", "Laugh, and thank them for noticing"]],
  ["\"Yes or no: will you raise taxes?\"", ["\"No.\"", "\"Yes, and here's what you'll get for it\"", "Answer a different question"]],
];
export function startDebate(w: World, p: Person): Result {
  const c = running(w, p);
  if (!c || c.debated) return no("There's no debate to go to.");
  if (!spendEnergy(w, p, 10)) return no("You're too tired, and it would show.");
  const [question, options] = pick(w, DEBATE);
  c.debate = { question, options }; c.debated = true;
  return yes(question);
}
export function answerDebate(w: World, p: Person, option: number): Result {
  const c = running(w, p);
  if (!c?.debate?.options[option]) return no("The lights are off. The debate's over.");
  c.debate = undefined;
  const rival = w.people[c.rivalId];
  const strength = [p.apt.people * 0.6 + p.apt.creativity * 0.3, p.apt.brains * 0.7 + (p.standing.politics ?? 0) * 0.2, p.apt.leadership * 0.5 + p.reputation.fame * 0.3][option];
  const margin = strength + p.talent * 0.15 + between(w, -15, 15) - (rival.apt.people * 0.35 + rival.talent * 0.3 + 18);
  c.momentum += clamp(margin * 0.25, -8, 10);
  return yes(margin > 15 ? `Silence, then applause. ${rival.name} drinks some water.` : margin > -5 ? "A draw. Both teams say they won." : "You see the clip on your phone before you leave the building.");
}
export function rigElection(w: World, p: Person): Result {
  const c = running(w, p);
  if (!c || c.rigged) return no("You can't do that.");
  if (c.funds < costOf(w, c.office) * 0.5) return no("People who can do that aren't cheap.");
  c.funds -= costOf(w, c.office) * 0.5; c.rigged = true;
  shadyDeal(w, p, "rigging an election", 0, 100);
  return yes("Six ballot boxes take a longer route. God help you if anyone was filming.");
}
/** Tonight's poll. Close to the truth, not the truth. */
export const poll = (w: World, p: Person) => { const c = running(w, p); return c ? Math.round(clamp(share(w, p, c) * 100 + between(w, -3, 3))) : 0; };

function share(w: World, p: Person, c: Campaign) {
  const r = w.people[c.rivalId], mineP = partyOf(w, p)!, theirs = partyOf(w, r);
  const incumbent = c.office === "president" && isPresident(w, r), me = c.office === "president" && isPresident(w, p);
  const mine = p.reputation.fame * 0.22 + p.reputation.trust * 0.35 + base(w, p) * 0.3 + mineP.popularity * 0.4 + 22 * Math.tanh(c.momentum / 26) + (me ? (w.country.approval - 50) * 0.6 : 0) - p.reputation.heat * 0.3 + (c.rigged ? 22 : 0);
  const them = r.reputation.fame * 0.22 + r.reputation.trust * 0.35 + (theirs?.popularity ?? 25) * 0.4 + 15 + OFFICES[c.office].rank * 3.2 + (c.office === "president" ? 10 : 0) + (incumbent ? (w.country.approval - 50) * 0.6 : 0) - r.reputation.heat * 0.3;
  return 1 / (1 + Math.exp(-(mine - them) / 22));
}

// ---------- Appointments ----------

/** Ask the president for a job. */
export function seekAppointment(w: World, p: Person, kind: Appointed, ministry?: Ministry): Result {
  const boss = w.people[w.country.leaderId], s = state(w);
  if (isPresident(w, p)) return no("You're the one who appoints people.");
  if (p.age < OFFICES[kind].minAge) return no(`You have to be ${OFFICES[kind].minAge}.`);
  if (kind === "cabinet" && !ministry) return no("Which ministry?");
  if (!spendEnergy(w, p, 8)) return no("You're too tired to lobby.");
  const same = s.member[boss.id] && s.member[boss.id] === s.member[p.id];
  const topic = ministry ? { health: "medicine", schools: "education", police: "publicSafety", treasury: "finance", foreign: "politics" }[ministry] : "politics";
  const case_ = (boss.relationships[p.id] ?? 0) * 0.5 + (same ? 18 : -8) + (p.standing.politics ?? 0) * 0.4 + (p.standing[topic] ?? 0) * 0.35 + p.connections * 0.2 + (seatOf(w, p) ? 12 : 0);
  if (case_ < { ambassador: 38, cabinet: 50, deputy: 72 }[kind]) return no(`President ${boss.name} thanks you for your interest. Your file goes in a drawer.`);
  takeSeat(w, p, { kind, ministry, since: w.year, terms: 1 });
  return yes(`The call comes at 6 a.m. You're ${politicalTitle(w, p)}.`);
}
function takeSeat(w: World, p: Person, seat: Seat) {
  const s = state(w);
  vacate(w, p);
  s.offices[p.id] = seat;
  p.job = undefined;
  if (p.career && p.career !== "politics" && p.id !== w.playerId) return;
  p.career = "politics"; p.salary = OFFICES[seat.kind].pay;
  if (seat.region) s.regional[`${seat.kind}:${seat.region}`] = p.id;
  if (seat.ministry) { const old = s.cabinet[seat.ministry]; if (old && old !== p.id) vacate(w, w.people[old]); s.cabinet[seat.ministry] = p.id; }
  if (seat.kind === "deputy") { if (s.deputyId && s.deputyId !== p.id) vacate(w, w.people[s.deputyId]); s.deputyId = p.id; }
  p.reputation.fame = clamp(p.reputation.fame + OFFICES[seat.kind].rank * 1.8);
  report(w, `${p.name} becomes ${politicalTitle(w, p)}`, [p.id], "politics", 60);
}
function vacate(w: World, p: Person) {
  const s = state(w);
  if (!s.offices[p.id]) return;
  delete s.offices[p.id];
  for (const k of Object.keys(s.regional)) if (s.regional[k] === p.id) delete s.regional[k];
  for (const k of Object.keys(s.cabinet) as Ministry[]) if (s.cabinet[k] === p.id) delete s.cabinet[k];
  if (s.deputyId === p.id) s.deputyId = undefined;
  if (p.career === "politics") { p.career = undefined; p.salary = 0; }
}
export function leaveOffice(w: World, p: Person): Result {
  if (!seatOf(w, p)) return no("You don't hold office.");
  if (p.career === "royal") return no("You can't resign from a crown. You abdicate.");
  const was = isPresident(w, p);
  vacate(w, p);
  if (was) succeed(w, p, "resigns");
  else report(w, `${p.name} leaves politics`, [p.id], "politics");
  return yes("You hand back the phone. It's very quiet.");
}
/** Presidents build their own team, out of anyone in the world. */
export function appoint(w: World, p: Person, personId: ID, kind: Appointed, ministry?: Ministry): Result {
  const o = w.people[personId];
  if (!isPresident(w, p)) return no("Only the president can do that.");
  if (!o?.alive || o.id === p.id || o.age < OFFICES[kind].minAge) return no("They can't serve.");
  if (kind === "cabinet" && !ministry) return no("Which ministry?");
  if (o.career && o.career !== "politics") return no(`${o.name} has a career already.`);
  if (willingness(p, o) < -10) return no(`${o.name} declines, publicly.`);
  takeSeat(w, o, { kind, ministry, since: w.year, terms: 1 });
  like(o, p, 30);
  const family = p.childIds.includes(o.id) || p.parentIds.includes(o.id) || p.partnerId === o.id;
  if (family) { p.reputation.trust = clamp(p.reputation.trust - 10); report(w, `President ${p.name} gives a top job to family`, [p.id], "politics", 15); }
  return yes(`${o.name} is sworn in${family ? ". The cartoonists are thrilled" : ""}.`);
}

// ---------- Governing ----------

export const BILLS: Record<string, { title: string; about: string; cost: number; run: (w: World) => void }> = {
  taxCut: { title: "Tax Relief Act", about: "Cut taxes by three points", cost: 8, run: (w) => setTax(w, w.country.taxRate - 0.03) },
  taxRise: { title: "Fair Share Act", about: "Raise taxes by three points", cost: 18, run: (w) => setTax(w, w.country.taxRate + 0.03) },
  schools: { title: "Every Child Act", about: "Boost school funding", cost: 6, run: (w) => setBudget(w, "schools", w.country.budget.schools * 1.15) },
  health: { title: "Open Hospitals Act", about: "Boost health funding", cost: 6, run: (w) => setBudget(w, "health", w.country.budget.health * 1.15) },
  police: { title: "Safe Streets Act", about: "Boost police funding", cost: 8, run: (w) => setBudget(w, "police", w.country.budget.police * 1.15) },
  antiCorruption: { title: "Clean Hands Act", about: "Open the books. Powerful people will hate it", cost: 24, run: (w) => { w.country.corruption *= 0.6; for (const s of Object.values(w.secrets)) if (!s.exposed && s.severity > 50) s.evidence = clamp(s.evidence + 12); } },
  roads: { title: "Roads and Rail Act", about: "Borrow to build", cost: 10, run: (w) => { w.country.debt += w.country.gdp * 0.02; w.country.gdp *= 1.015; } },
  austerity: { title: "Balanced Books Act", about: "Cut everything by a tenth", cost: 20, run: (w) => { for (const k of ["schools", "health", "police"] as Service[]) setBudget(w, k, w.country.budget[k] * 0.9); } },
};
export function sponsorBill(w: World, p: Person, billId: string, lobbying: number = 0): Result {
  const s = state(w), b = BILLS[billId], seat = seatOf(w, p), party = partyOf(w, p);
  if (!b || !seat || !party || !["mp", "senator", "president", "cabinet", "deputy"].includes(seat.kind)) return no("You need a seat in parliament or the government.");
  if (s.billsThisYear >= 2) return no("Parliament's calendar is full until next year.");
  if (!spendEnergy(w, p, 14)) return no("You can't walk those corridors again this year.");
  s.billsThisYear++;
  lobbying = clamp(lobbying, 0, 30);
  if (lobbying && !spendEnergy(w, p, lobbying)) lobbying = 0;
  const yesVotes = clamp(s.seats[party.id] * 0.92 + (100 - s.seats[party.id]) * clamp(0.2 + (p.standing.politics ?? 0) / 260 + lobbying / 90 + (seat.kind === "president" ? (w.country.approval - 40) / 200 : 0) - b.cost / 130, 0, 0.8) + between(w, -5, 5));
  if (yesVotes < 51) { report(w, `${b.title} fails in parliament`, [p.id], "politics", 35); return no(`${Math.round(yesVotes)} for, ${100 - Math.round(yesVotes)} against. It dies at 2 a.m.`); }
  b.run(w);
  p.standing.politics = clamp((p.standing.politics ?? 0) + 6); grow(w, p, 3);
  report(w, `${b.title} passes, led by ${p.name}`, [p.id], "politics", 70);
  return yes(`${Math.round(yesVotes)} for. It's law, and your name's on it.`);
}
/** Day-to-day work of whatever office you hold. */
export function governWell(w: World, p: Person): Result {
  const seat = seatOf(w, p), k = w.country;
  if (!seat) return no("You don't hold office.");
  if (!spendEnergy(w, p, 13)) return no("The red box can wait. It has to.");
  const skill = p.apt.leadership * 0.4 + p.apt.brains * 0.2 + p.talent * 0.2 + between(w, -10, 20), good = skill > 42;
  grow(w, p, good ? 3 : -1); p.standing.politics = clamp((p.standing.politics ?? 0) + (good ? 2.5 : -1));
  if (seat.kind === "cabinet" && good) {
    if (seat.ministry === "treasury") k.debt *= 0.985; else if (seat.ministry === "foreign") k.gdp *= 1.003; else k.quality[seat.ministry!] = clamp(k.quality[seat.ministry!] + 2.5);
  } else if (seat.kind === "ambassador" && good) { k.gdp *= 1.003; p.connections = clamp(p.connections + 4); }
  else if (seat.kind === "president") k.approval = clamp(k.approval + (good ? 4 : -2));
  const win: Record<OfficeKind, string> = { councillor: "The streetlight outside number 40 finally works.", mayor: "The new bus lane opens. People complain, then use it.", mp: "You get a woman her pension after six years of letters.", senator: "You ask one question in committee and a minister goes pale.", governor: "The bridge opens a month early.", president: "You sleep four hours, and the crisis nobody hears about ends.", deputy: "You take the meeting the president won't.", cabinet: "The waiting list shrinks for the first time in a decade.", ambassador: "A trade deal, sealed over terrible fish." };
  return good ? yes(win[seat.kind]) : no("Six meetings, no decisions, one leak.");
}
export function takeKickback(w: World, p: Person): Result {
  const seat = seatOf(w, p);
  if (!seat) return no("Nobody bribes a private citizen.");
  const sum = Math.pow(OFFICES[seat.kind].rank, 2.6) * 9_000;
  w.country.corruption = clamp(w.country.corruption + OFFICES[seat.kind].rank * 0.4);
  shadyDeal(w, p, "taking kickbacks", sum, 60 + OFFICES[seat.kind].rank * 4);
  return yes(`A contract goes to a company with no website. ${money(sum)} arrives in your cousin's account.`);
}

// ---------- Elections and the world ----------

const PLEDGE: Record<Promise_, (w: World) => number> = {
  cutTaxes: (w) => -w.country.taxRate * 100, betterSchools: (w) => w.country.quality.schools, betterHospitals: (w) => w.country.quality.health,
  saferStreets: (w) => w.country.quality.police, endCorruption: (w) => -w.country.corruption,
};
export const promiseKept = (w: World, x: Promise_) => PLEDGE[x](w) > (state(w).baseline?.[x] ?? Infinity) + 1;

export function initPolitics(w: World) {
  const parties: Party[] = [
    { id: "front", name: "People's Front", tax: 0.06, spend: 1.2, popularity: 30, about: "They want higher taxes and bigger services." },
    { id: "liberty", name: "Liberty Alliance", tax: -0.05, spend: 0.85, popularity: 30, about: "They want lower taxes and a smaller state." },
    { id: "green", name: "Green Dawn", tax: 0.03, spend: 1.1, popularity: 16, about: "They want clean land and clean government." },
    { id: "unity", name: "Unity Party", tax: 0, spend: 1, popularity: 24, about: "They want everyone to calm down." },
  ];
  w.politics = { parties: Object.fromEntries(parties.map((x) => [x.id, x])), member: {}, seats: { front: 30, liberty: 30, green: 16, unity: 24 }, regional: {}, cabinet: {}, offices: {}, support: {}, promises: [], presidentTerms: 1, billsThisYear: 0 };
  const leader = w.people[w.country.leaderId];
  w.politics.member[leader.id] = pick(w, parties).id;
  if (w.country.government === "oneParty") { const one = w.politics.member[leader.id]; for (const k of Object.keys(w.politics.seats)) w.politics.seats[k] = k === one ? 97 : 1; }
  crown(w, leader, true);
  for (const r of REGIONS) for (const kind of ["governor", "mayor"] as const) seatNpc(w, kind, r);
  fillCabinet(w);
}
const freeNpcs = (w: World) => adults(w).filter((p) => p.id !== w.playerId && !p.career && !p.jail && p.citizenOf.includes(w.country.code) && !state(w).offices[p.id] && p.id !== w.country.leaderId && p.age >= 28 && p.age < 70);
function seatNpc(w: World, kind: "governor" | "mayor", region: Region) {
  const s = state(w), p = freeNpcs(w).sort((a, b) => b.reputation.trust + b.apt.leadership + b.reputation.fame - a.reputation.trust - a.apt.leadership - a.reputation.fame)[Math.floor(rand(w) * 5)];
  if (!p) return;
  s.member[p.id] ??= pick(w, Object.keys(s.parties));
  s.offices[p.id] = { kind, region, since: w.year, terms: 1 };
  s.regional[`${kind}:${region}`] = p.id;
  p.career = "politics"; p.salary = OFFICES[kind].pay;
}
function fillCabinet(w: World) {
  const s = state(w);
  if (w.country.leaderId === w.playerId) return; // your team, your picks
  const boss = w.people[w.country.leaderId];
  for (const m of ["health", "schools", "police", "treasury", "foreign"] as Ministry[]) {
    if (s.cabinet[m] && w.people[s.cabinet[m]!].alive) continue;
    const pool = freeNpcs(w).sort((a, b) => (boss.relationships[b.id] ?? 0) + b.apt.leadership - (boss.relationships[a.id] ?? 0) - a.apt.leadership);
    const p = pool[Math.floor(rand(w) * Math.min(4, pool.length))];
    if (!p) return;
    s.member[p.id] = s.member[boss.id];
    s.offices[p.id] = { kind: "cabinet", ministry: m, since: w.year, terms: 1 };
    s.cabinet[m] = p.id; p.career = "politics"; p.salary = OFFICES.cabinet.pay;
  }
}
/** Put someone in the top job, and let their party's ideas loose. */
function crown(w: World, p: Person, quiet = false) {
  const s = state(w), c = w.country, party = s.parties[s.member[p.id] ??= pick(w, Object.keys(s.parties))];
  c.leaderId = p.id;
  if (quiet || p.id === w.playerId || p.career === "royal") { /* players and monarchs set their own policy */ } else {
    setTax(w, (c.taxRate + c.normalTax + party.tax) / 2);
    for (const k of ["schools", "police", "health"] as Service[]) setBudget(w, k, (c.budget[k] + NORMAL_BUDGET[k] * ((c.normalTax - 0.03) / 0.22) * party.spend) / 2);
  }
  s.offices[p.id] = { kind: "president", since: w.year, terms: s.presidentTerms };
  p.job = undefined; if (p.career !== "royal") { p.career = "politics"; p.salary = OFFICES.president.pay; }
  if (p.id === w.playerId && s.campaign && s.campaign.office !== "president") s.campaign = undefined;
}
function succeed(w: World, old: Person, how: string) {
  const s = state(w), deputy = s.deputyId && s.deputyId !== old.id ? w.people[s.deputyId] : undefined;
  const next = deputy?.alive ? deputy : freeNpcs(w).sort((a, b) => b.reputation.trust - a.reputation.trust)[0];
  if (!next) return;
  vacate(w, next); vacate(w, old);
  s.presidentTerms = 1;
  crown(w, next);
  w.country.approval = 50;
  report(w, `${headTitle(w)} ${old.name} ${how}, ${next.name} takes over`, [old.id, next.id], "politics", 30);
}

function decide(w: World) {
  const s = state(w), year = phase(w), c = s.campaign, me = w.people[w.playerId], rules = rulesOf(w.country);
  if (year === 0 && rules.elections) {
    // Parliament follows party popularity, roughly.
    const total = Object.values(s.parties).reduce((a, x) => a + x.popularity, 0);
    for (const x of Object.values(s.parties)) s.seats[x.id] = Math.round((x.popularity / total) * 100);
  }
  const mineNow = c && cycleOf(c.office) === year && me.alive ? c : undefined;
  if (mineNow) {
    const rival = w.people[mineNow.rivalId], votes = clamp(share(w, me, mineNow) + between(w, -0.05, 0.05), 0.02, 0.98), won = votes > 0.5;
    s.campaign = undefined;
    const pct = `${(votes * 100).toFixed(1)}%`;
    if (won) {
      const again = seatOf(w, me)?.kind === mineNow.office;
      const terms = again ? seatOf(w, me)!.terms + 1 : 1;
      if (mineNow.office === "president") {
        const wasMe = isPresident(w, me);
        if (!wasMe) { const old = w.people[w.country.leaderId]; vacate(w, old); for (const id of Object.values(s.cabinet)) vacate(w, w.people[id!]); vacate(w, me); }
        s.presidentTerms = wasMe ? s.presidentTerms + 1 : 1;
        crown(w, me); w.country.approval = wasMe ? w.country.approval : 58;
        me.reputation.fame = clamp(me.reputation.fame + 15);
      } else { const holder = s.regional[`${mineNow.office}:${mineNow.region}`]; if (holder && holder !== me.id) vacate(w, w.people[holder]); takeSeat(w, me, { kind: mineNow.office, region: mineNow.region, since: w.year, terms }); }
      s.promises = mineNow.promises;
      s.baseline = Object.fromEntries(mineNow.promises.map((x) => [x, PLEDGE[x](w)]));
      report(w, `${me.name} wins with ${pct} of the vote`, [me.id], "politics", 80);
    } else {
      report(w, `${me.name} loses to ${rival.name} with ${pct}`, [me.id, rival.id], "politics", 35);
      if (mineNow.office === "president" && !isPresident(w, rival)) { vacate(w, me); vacate(w, rival); s.presidentTerms = 1; if (rival.career && rival.career !== "politics") rival.career = undefined; crown(w, rival); }
      else if (seatOf(w, me)?.kind === mineNow.office) vacate(w, me);
      s.support[me.id] = base(w, me) * 0.8;
    }
  }
  // Anyone whose term ended without standing again is out.
  const seat = seatOf(w, me);
  if (seat && seat.since < w.year && OFFICES[seat.kind].cost && cycleOf(seat.kind) === year && !mineNow) {
    if (seat.kind !== "president") { vacate(w, me); report(w, `${me.name} steps down at the end of their term`, [me.id], "politics"); }
  }
  // Without elections, power changes hands in back rooms, or barracks.
  const gone = !rules.elections && w.country.government !== "absolute" && rand(w) < (w.country.government === "military" ? 0.12 : w.country.approval < 30 ? 0.3 : 0.06);
  if (((year === 0 && rules.elections) || gone) && mineNow?.office !== "president") {
    const old = w.people[w.country.leaderId];
    const capped = w.country.government === "republic" && w.country.limit !== null;
    const stands = !gone && (old.id !== me.id || !capped) && (!capped || s.presidentTerms < w.country.limit!);
    if (stands && w.country.approval >= 47) { s.presidentTerms++; report(w, `${old.name} wins re-election`, [old.id], "politics"); }
    else {
      const next = freeNpcs(w).concat(Object.keys(s.offices).map((id) => w.people[id]).filter((p) => p.id !== me.id && p.id !== old.id && p.alive && p.age < 72))
        .sort((a, b) => score(w, b) - score(w, a))[0];
      if (next) {
        for (const id of Object.values(s.cabinet)) vacate(w, w.people[id!]);
        vacate(w, old); vacate(w, next); s.presidentTerms = 1;
        crown(w, next); w.country.approval = 55;
        report(w, stands ? `${next.name} beats ${old.name} to become ${headTitle(w).toLowerCase()}` : gone ? `${old.name} is pushed out overnight. ${next.name} takes charge` : `${next.name} becomes ${headTitle(w).toLowerCase()} as ${old.name} steps down`, [next.id, old.id], "politics", 60);
      }
    }
  }
  if (w.country.government !== "absolute" && (year === 0 || year === 2)) for (const r of REGIONS) {
    const kind = year === 0 ? "governor" : "mayor", id = s.regional[`${kind}:${r}`];
    if (id === me.id) continue;
    if (!id || !w.people[id].alive || rand(w) < 0.4) { if (id) vacate(w, w.people[id]); seatNpc(w, kind, r); }
  }
}
const score = (w: World, p: Person) => p.reputation.trust * 0.6 + p.reputation.fame * 0.4 + (state(w).offices[p.id] ? OFFICES[state(w).offices[p.id].kind].rank * 5 : 0) + p.apt.leadership * 0.3 - p.reputation.heat * 0.4;

/** A new constitution, a new country, or just a new home: rebuild the government. */
export function newRegime(w: World) {
  const old = w.politics, me = w.playerId;
  for (const id of Object.keys(old?.offices ?? {})) if (w.people[id].career === "politics") { w.people[id].career = undefined; w.people[id].salary = 40_000 * wealth(w); }
  const leader = w.people[w.country.leaderId];
  if (!leader?.alive || (leader.id === me && w.country.government !== "absolute")) { const pool = adults(w).filter((p) => p.id !== me && !p.career && p.citizenOf.includes(w.country.code)); w.country.leaderId = pick(w, pool.length ? pool : adults(w).filter((p) => p.id !== me)).id; }
  const mine = old?.member[me], base_ = old?.support[me];
  initPolitics(w);
  if (mine && w.country.government !== "oneParty" && !w.royal?.members.includes(me)) w.politics!.member[me] = mine;
  if (base_) w.politics!.support[me] = base_ * 0.6;
}

export function tickPolitics(w: World) {
  const s = state(w), me = w.people[w.playerId], c = w.country;
  s.billsThisYear = 0;
  for (const id of Object.keys(s.offices)) if (!w.people[id].alive) vacate(w, w.people[id]);
  // The engine picks a stand-in when a president dies. Make it official.
  if (s.offices[c.leaderId]?.kind !== "president") { const p = w.people[c.leaderId]; vacate(w, p); if (p.id === me.id || !p.career || p.career === "employee" || p.career === "royal") { s.presidentTerms = 1; crown(w, p); } else succeed(w, p, "declines the post"); }
  if (s.campaign && (!me.alive || !w.people[s.campaign.rivalId].alive)) {
    if (me.alive) { const pool = freeNpcs(w); if (pool.length) s.campaign.rivalId = pick(w, pool).id; else s.campaign = undefined; } else s.campaign = undefined;
  }
  for (const x of Object.values(s.parties)) {
    const ruling = s.member[c.leaderId] === x.id;
    x.popularity = clamp(x.popularity + between(w, -3, 3) + (ruling ? (c.approval - 50) * 0.08 : 0) + (25 - x.popularity) * 0.05, 5, 70);
    if (x.leaderId && !w.people[x.leaderId].alive) x.leaderId = undefined;
  }
  for (const [m, id] of Object.entries(s.cabinet) as [Ministry, ID][]) {
    const edge = (w.people[id].apt.leadership + w.people[id].talent - 100) / 100;
    if (m === "treasury") c.debt *= 1 - edge * 0.01; else if (m === "foreign") c.gdp *= 1 + edge * 0.002; else c.quality[m] = clamp(c.quality[m] + edge * 1.5);
  }

  const seat = seatOf(w, me);
  if (me.alive && seat) {
    // Keep your promises, or explain yourself.
    if (seat.since === w.year - (w.country.term - 1) && s.promises.length) {
      const broken = s.promises.filter((x) => !promiseKept(w, x)).length, kept = s.promises.length - broken;
      me.reputation.trust = clamp(me.reputation.trust + kept * 6 - broken * 5); grow(w, me, kept * 6 - broken * 7);
      report(w, broken ? `Fact check: ${me.name} broke ${broken} of ${s.promises.length} promises` : `${me.name} kept every promise`, [me.id], "politics", broken ? 25 : 90);
      s.promises = [];
    }
    if (me.career !== "royal" && me.reputation.heat > 60 && me.reputation.trust < 30 && rand(w) < 0.6) {
      const wasPresident = isPresident(w, me), title = politicalTitle(w, me);
      vacate(w, me);
      if (wasPresident) succeed(w, me, "is impeached"); else report(w, `${me.name} forced out as ${title}`, [me.id], "scandal");
    }
  }
  s.support[me.id] = base(w, me) * 0.95;
  decide(w);
  // Exactly one president, always.
  for (const [id, x] of Object.entries(s.offices)) if (x.kind === "president" && id !== c.leaderId) vacate(w, w.people[id]);
  if (s.offices[c.leaderId]?.kind !== "president") { vacate(w, w.people[c.leaderId]); crown(w, w.people[c.leaderId]); }
  fillCabinet(w);
}
