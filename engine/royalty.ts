// Royal houses: succession, coronations, duties, honours, marriage, scandal and the end of the crown.
import {
  Background, ID, Person, Result, World, addPerson, adults, between, childrenOf, clamp, freshName, living, newId, no, parentsOf, pick,
  rand, report, spendEnergy, yes,
} from "./engine";
import { rulesOf } from "./nations";

export type SuccessionLaw = "firstborn" | "sonsFirst";
export interface RoyalState {
  house: string; monarchId: ID; regentId?: ID; members: ID[]; titles: Record<ID, string>;
  popularity: number; treasury: number; law: SuccessionLaw; honours: Record<ID, string>; since: number; crisis?: "referendum" | "abdication"; reigns: { name: string; from: number; to?: number }[];
}
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
const f = (p: Person) => p.sex === "f";
const HOUSES = ["Aldermere", "Valmont", "Osei-Tutu", "Halden", "Sunbird", "Marrakesh", "Lindqvist", "Asante", "Rivermoor", "Khalsa"];
export const royalOf = (w: World, p: Person) => w.royal?.members.includes(p.id) ?? false;
export const isMonarch = (w: World, p: Person) => w.royal?.monarchId === p.id;
export const crownTitle = (w: World, p: Person) => w.royal?.titles[p.id] ?? w.royal?.honours[p.id];
/** Real power. 0 is ribbons and waving, 100 is the last word on everything. */
export const crownPower = (w: World) => w.country.crownPower;

/** Who's next. Children first, by the law of the house, then brothers and sisters. */
export function lineOfSuccession(w: World): Person[] {
  const r = w.royal;
  if (!r) return [];
  const order = (kids: Person[]) => kids.filter((k) => r.members.includes(k.id)).sort((a, b) => (r.law === "sonsFirst" ? Number(f(a)) - Number(f(b)) : 0) || b.age - a.age);
  const line: Person[] = [], add = (p: Person) => { for (const k of order(childrenOf(w, p))) { if (k.alive && !line.includes(k)) line.push(k); add(k); } };
  const m = w.people[r.monarchId];
  add(m);
  for (const parent of parentsOf(w, m)) if (r.members.includes(parent.id)) add(parent);
  return line.filter((p) => p.id !== m.id);
}
function retitle(w: World) {
  const r = w.royal!, m = w.people[r.monarchId], line = lineOfSuccession(w);
  r.titles = {};
  for (const id of r.members) { const p = w.people[id]; if (p.alive) r.titles[id] = f(p) ? "Princess" : "Prince"; }
  if (line[0]) r.titles[line[0].id] = f(line[0]) ? "Crown Princess" : "Crown Prince";
  r.titles[m.id] = f(m) ? "Queen" : "King";
  if (m.partnerId && r.members.includes(m.partnerId)) r.titles[m.partnerId] = f(w.people[m.partnerId]) ? "Queen Consort" : "Prince Consort";
}
function enthrone(w: World, p: Person, quiet = false) {
  const r = w.royal!;
  const last = r.reigns[r.reigns.length - 1];
  if (last && last.to === undefined && !quiet) last.to = w.year;
  r.monarchId = p.id; r.since = w.year; r.reigns.push({ name: `${f(p) ? "Queen" : "King"} ${p.name.split(" ")[0]}`, from: w.year });
  r.regentId = undefined;
  if (p.age < 18) r.regentId = [...parentsOf(w, p), ...r.members.map((id) => w.people[id])].find((x) => x.alive && x.age >= 18)?.id;
  ennoble(p);
  retitle(w);
  if (!rulesOf(w.country).elections && w.country.government === "absolute") w.country.leaderId = r.regentId ?? p.id;
  if (!quiet) {
    p.reputation.fame = clamp(p.reputation.fame + 25);
    report(w, r.regentId ? `${p.name}, aged ${p.age}, inherits the throne. ${w.people[r.regentId].name} rules as regent` : `${r.titles[p.id]} ${p.name.split(" ")[0]} is crowned`, [p.id], "family", 90);
  }
}
const ennoble = (p: Person) => { p.background = "rich"; p.job = undefined; if (p.age >= 18) { p.career = "royal"; p.salary = 0; } p.connections = Math.max(p.connections, 85); p.reputation.fame = Math.max(p.reputation.fame, 35); };

/** Build a dynasty. If the player is born royal, they're a child of the monarch. */
export function initRoyalty(w: World, playerIsRoyal = false) {
  w.royal = undefined;
  if (!rulesOf(w.country).crown) return;
  const me = w.people[w.playerId], house = pick(w, HOUSES);
  const make = (age: number, cash: number) => { const p = addPerson(w, newId(w, "p"), `${freshName(w).split(" ")[0]} ${house}`, age); p.cash = cash; p.talent = between(w, 25, 85); return p; };
  const parents = playerIsRoyal ? parentsOf(w, me) : [make(Math.floor(between(w, 45, 66)), 60e6), make(Math.floor(between(w, 42, 62)), 20e6)];
  const [m, consort] = parents;
  if (!m || !consort) return;
  m.partnerId = consort.id; consort.partnerId = m.id;
  w.royal = { house, monarchId: m.id, members: [m.id, consort.id], titles: {}, popularity: between(w, 48, 78), treasury: 40e6, law: w.year >= 1980 && w.country.freedom > 75 ? "firstborn" : "sonsFirst", honours: {}, since: w.year, reigns: [] };
  if (playerIsRoyal) { const kin = Object.values(w.people).filter((o) => o.id !== me.id && o.parentIds.some((x) => me.parentIds.includes(x))); w.royal.members.push(...kin.map((o) => o.id)); for (const p of [...parents, ...kin, me]) p.name = `${p.name.split(" ")[0]} ${house}`; m.cash = Math.max(m.cash, 60e6); w.royal.members.push(me.id); me.background = "rich"; }
  const kids = playerIsRoyal ? Math.floor(between(w, 1, 3.4)) : Math.floor(between(w, 2, 4.4)), oldest = Math.min(m.age, consort.age) - 21;
  for (let i = 0; i < kids; i++) {
    const age = playerIsRoyal ? Math.max(0, Math.min(oldest, Math.floor(me.age + between(w, -4, 7)))) : Math.max(1, Math.floor(between(w, 2, Math.max(4, oldest))));
    const k = make(age, 0); k.background = "rich"; if (age < 18) k.salary = 0;
    for (const p of [m, consort]) { k.parentIds.push(p.id); p.childIds.push(k.id); like(p, k, 60); like(k, p, 60); }
    if (playerIsRoyal) { like(me, k, 35); like(k, me, 35); }
    w.royal.members.push(k.id);
  }
  for (const id of w.royal.members) ennoble(w.people[id]);
  enthrone(w, m, true);
}

// ---------- Royal life ----------

const NOT_ROYAL = no("You're not in the royal family.");
export type Duty = "openHospital" | "stateDinner" | "walkabout" | "charityTour" | "troops" | "speech";
export function royalDuty(w: World, p: Person, duty: Duty): Result {
  const r = w.royal;
  if (!r || !royalOf(w, p)) return NOT_ROYAL;
  if (!spendEnergy(w, p, 9)) return no("Even smiling uses muscles. Yours are done.");
  const grace = p.apt.people * 0.5 + p.reputation.trust * 0.2 + between(w, -10, 20), good = grace > 34;
  r.popularity = clamp(r.popularity + (good ? 1.8 : -1.5)); p.reputation.trust = clamp(p.reputation.trust + (good ? 2 : -1)); p.reputation.fame = clamp(p.reputation.fame + 1.5);
  if (duty === "stateDinner") p.connections = clamp(p.connections + 4);
  if (duty === "openHospital") w.country.quality.health = clamp(w.country.quality.health + 0.3);
  return good ? yes({ openHospital: "You cut the ribbon, then stay two hours on the children's ward. Only the nurses see that part.", stateDinner: "Eleven courses, nine forks, one trade deal over the cheese.", walkabout: "A woman of ninety holds your hand and won't let go. You don't make her.", charityTour: "Six towns in six days. You remember every name.", troops: "You eat what they eat, and sit in the cold.", speech: "You put the prepared speech away and just talk." }[duty]) :
    no({ openHospital: "You call it the wrong hospital.", stateDinner: "You toast the wrong country.", walkabout: "It rains. Someone photographs your face.", charityTour: "You're caught checking your watch.", troops: "The helmet's on backwards.", speech: "The microphone's on before you're ready." }[duty]);
}
/** A monarch can make anyone a knight, a dame or something grander. */
export const HONOURS = { medal: "Order of the Crown", knight: "Sir or Dame", baron: "Baron or Baroness", duke: "Duke or Duchess" } as const;
export function bestow(w: World, p: Person, personId: ID, rank: keyof typeof HONOURS): Result {
  const r = w.royal, o = w.people[personId];
  if (!r || !isMonarch(w, p) || p.age < 18) return no("Only the monarch gives honours.");
  if (!o?.alive || o.id === p.id) return no("They can't accept.");
  if (!spendEnergy(w, p, 5)) return no("Your sword arm's tired.");
  const title = { medal: "Order of the Crown", knight: f(o) ? "Dame" : "Sir", baron: f(o) ? "Baroness" : "Baron", duke: f(o) ? "Duchess" : "Duke" }[rank], power = { medal: 1, knight: 2, baron: 3, duke: 5 }[rank];
  r.honours[o.id] = title; like(o, p, 10 + power * 6); o.connections = clamp(o.connections + power * 6); o.reputation.fame = clamp(o.reputation.fame + power * 2);
  if (o.reputation.trust < 35) r.popularity = clamp(r.popularity - power * 2);
  report(w, `${o.name} is honoured by the crown: ${title}`, [o.id, p.id], "family", o.reputation.trust > 45 ? 75 : 25);
  return yes(`${o.name} kneels as one person and stands up as another.`);
}
/** For everyone who isn't royal: earn a title. */
export function seekHonour(w: World, p: Person): Result {
  const r = w.royal;
  if (!r) return no("There's no crown here to honour you.");
  if (royalOf(w, p) || r.honours[p.id]) return no("You already have a title.");
  const m = w.people[r.monarchId], best = Math.max(0, ...Object.values(p.standing));
  if (p.reputation.trust * 0.5 + best * 0.5 + p.reputation.fame * 0.3 + (m.relationships[p.id] ?? 0) * 0.4 < 68) return no("A polite letter from the palace. Nothing this year.");
  r.honours[p.id] = f(p) ? "Dame" : "Sir"; p.connections = clamp(p.connections + 10);
  report(w, `${p.name} is knighted by ${r.titles[m.id]} ${m.name.split(" ")[0]}`, [p.id], "family", 80);
  return yes(`A sword touches each shoulder. Arise, ${r.honours[p.id]} ${p.name.split(" ")[0]}.`);
}
/** The crown's own powers. How much you can really do depends on the country. */
export type Prerogative = "dissolveParliament" | "pardon" | "changeSuccession" | "modernise" | "giveUpPower" | "seizePower";
export function usePrerogative(w: World, p: Person, what: Prerogative, targetId?: ID): Result {
  const r = w.royal, c = w.country;
  if (!r || !isMonarch(w, p)) return no("That power belongs to the monarch.");
  if (r.regentId) return no("The regent decides until you're of age.");
  if (!spendEnergy(w, p, 12)) return no("The crown's heavy today.");
  switch (what) {
    case "dissolveParliament":
      if (!rulesOf(c).elections) return no("There's no parliament worth dissolving.");
      if (c.crownPower < 40) { r.popularity = clamp(r.popularity - 18); r.crisis = "referendum"; report(w, "The crown tries to dismiss parliament. Crowds gather outside the palace", [p.id], "politics", 15); return no("You had the power on paper. You've just found out about paper."); }
      c.approval = 50; c.stability = clamp(c.stability - 8); r.popularity = clamp(r.popularity - 5);
      report(w, `${r.titles[p.id]} ${p.name.split(" ")[0]} dissolves parliament`, [p.id], "politics", 40); return yes("The gates of parliament are locked by lunch.");
    case "pardon": { const o = targetId ? w.people[targetId] : undefined; if (!o?.alive) return no("Pardon who?"); o.reputation.heat = 0; like(o, p, 40); r.popularity = clamp(r.popularity - (o.reputation.trust < 30 ? 8 : 0)); return yes(`${o.name} walks out of the side gate, free.`); }
    case "changeSuccession": r.law = r.law === "firstborn" ? "sonsFirst" : "firstborn"; r.popularity = clamp(r.popularity + (r.law === "firstborn" ? 6 : -10)); retitle(w); report(w, r.law === "firstborn" ? "The crown will pass to the eldest child, daughter or son" : "The crown will pass to sons before daughters", [p.id], "politics", r.law === "firstborn" ? 80 : 15); return yes("Four hundred years of custom, one signature.");
    case "modernise": if (r.treasury < 10e6) return no("The treasury can't pay for it."); r.treasury -= 10e6; r.popularity = clamp(r.popularity + 8); return yes("You open half the palace to the public, and start paying tax. The old courtiers resign. Good.");
    case "giveUpPower":
      if (c.government !== "absolute") return no("You've already given it up. Or someone did for you.");
      c.government = "monarchy"; c.crownPower = 30; c.freedom = clamp(c.freedom + 40); c.stability = clamp(c.stability + 6); r.popularity = clamp(r.popularity + 25);
      report(w, `${r.titles[p.id]} ${p.name.split(" ")[0]} gives power to the people. Elections are coming`, [p.id], "politics", 95); return yes("You sign it in ordinary blue ink. Your hand doesn't shake.");
    case "seizePower": {
      if (c.government !== "monarchy") return no("There's nothing left to seize.");
      if (rand(w) < 0.15 + c.crownPower / 160 + r.popularity / 400 - c.freedom / 400) { c.government = "absolute"; c.crownPower = 100; c.freedom = clamp(c.freedom - 50); c.leaderId = p.id; r.popularity = clamp(r.popularity - 25); report(w, "Tanks at the television station. The crown rules alone", [p.id], "politics", 5); return yes("The prime minister's office is empty. The kettle's still warm."); }
      endMonarchy(w, "after a failed royal coup"); p.reputation.heat = clamp(p.reputation.heat + 60); return no("The generals salute, then arrest you.");
    }
  }
}
export function abdicate(w: World, p: Person): Result {
  const r = w.royal;
  if (!r || !isMonarch(w, p)) return no("You can't give up what you don't have.");
  const next = lineOfSuccession(w)[0];
  if (!next) return no("There's nobody to pass it to.");
  report(w, `${r.titles[p.id]} ${p.name.split(" ")[0]} abdicates`, [p.id], "family", 60);
  enthrone(w, next); p.career = undefined;
  return yes("You speak to the nation for ninety seconds. Then you drive yourself home, badly.");
}
export function leaveRoyalLife(w: World, p: Person): Result {
  const r = w.royal;
  if (!r || !royalOf(w, p)) return NOT_ROYAL;
  if (isMonarch(w, p)) return no("You'd have to abdicate.");
  r.members = r.members.filter((x) => x !== p.id); p.career = undefined; retitle(w);
  p.reputation.fame = clamp(p.reputation.fame + 15); r.popularity = clamp(r.popularity - 6);
  for (const id of r.members) like(w.people[id], p, -30);
  report(w, `${p.name} steps back from royal life`, [p.id], "family", 45);
  return yes("No guards, no diary, no curtain twitching. You buy milk. It's wonderful.");
}
/** Call this after a wedding. Marrying in makes you family, if the monarch approves. */
export function marryIn(w: World, a: Person, b: Person): string | undefined {
  const r = w.royal;
  if (!r || royalOf(w, a) === royalOf(w, b)) return;
  const [inside, outside] = royalOf(w, a) ? [a, b] : [b, a], m = w.people[r.monarchId];
  if (m.id !== inside.id && m.id !== outside.id && (outside.reputation.trust < 35 || (m.relationships[outside.id] ?? 0) < -25)) {
    r.members = r.members.filter((x) => x !== inside.id); if (inside.career === "royal") inside.career = undefined; retitle(w);
    report(w, `${inside.name} gives up the throne for love`, [inside.id, outside.id], "family", 65);
    return `The palace refuses the match. ${inside.name.split(" ")[0]} chooses you over the crown.`;
  }
  r.members.push(outside.id); ennoble(outside); outside.reputation.fame = clamp(outside.reputation.fame + 30); r.popularity = clamp(r.popularity + (outside.background === "poor" ? 9 : 4)); retitle(w);
  report(w, `A royal wedding: millions watch ${inside.name.split(" ")[0]} marry ${outside.name}`, [outside.id, inside.id], "family", 88);
  return `Millions watch. You're ${r.titles[outside.id]} ${outside.name.split(" ")[0]} now.`;
}

export function endMonarchy(w: World, why: string) {
  const r = w.royal!, c = w.country;
  for (const id of r.members) { const p = w.people[id]; if (p.career === "royal") p.career = undefined; }
  r.reigns[r.reigns.length - 1].to = w.year;
  if (c.government === "absolute" || r.members.includes(c.leaderId)) { const heir = adults(w).filter((p) => !r.members.includes(p.id) && !p.career && p.id !== w.playerId).sort((a, b) => b.reputation.trust - a.reputation.trust)[0]; if (heir) c.leaderId = heir.id; }
  c.government = "republic"; c.crownPower = 0;
  report(w, `The monarchy falls ${why}. ${c.name} is a republic`, [r.monarchId], "politics", 30);
  w.royal = undefined;
}

export function tickRoyalty(w: World) {
  const r = w.royal, c = w.country;
  if (!r) return;
  // Royal children join the family, and grow into the job.
  for (const id of [...r.members]) for (const k of childrenOf(w, w.people[id])) if (!r.members.includes(k.id) && k.alive && k.age < 2) r.members.push(k.id);
  for (const id of r.members) { const p = w.people[id]; if (p.alive && p.age === 18) ennoble(p); }
  const m = w.people[r.monarchId];
  if (!m.alive) {
    const next = lineOfSuccession(w)[0] ?? r.members.map((id) => w.people[id]).find((p) => p.alive && !parentsOf(w, m).includes(p));
    if (!next) return endMonarchy(w, "with no heir left to crown");
    enthrone(w, next);
  } else if (r.regentId && (m.age >= 18 || !w.people[r.regentId].alive)) {
    if (m.age >= 18) { r.regentId = undefined; report(w, `${r.titles[m.id]} ${m.name.split(" ")[0]} comes of age and takes full power`, [m.id], "family", 75); }
    else r.regentId = r.members.map((id) => w.people[id]).find((p) => p.alive && p.age >= 18)?.id;
  }
  // Distant cousins slip out of the family and into ordinary jobs.
  const near = lineOfSuccession(w).slice(0, 12), keep = new Set<ID>([r.monarchId, ...near.map((p) => p.id), ...parentsOf(w, w.people[r.monarchId]).map((p) => p.id), w.playerId]);
  for (const id of [...keep]) if (w.people[id].partnerId) keep.add(w.people[id].partnerId!);
  for (const id of r.members) if (!keep.has(id) && w.people[id].career === "royal") w.people[id].career = undefined;
  r.members = r.members.filter((id) => w.people[id].alive && keep.has(id));
  if (c.government === "absolute") c.leaderId = r.regentId ?? r.monarchId;
  retitle(w);

  // Money, love and trouble.
  const purse = Math.min(80e6, 8e6 + c.gdp * 0.00001 * (1 + c.crownPower / 25));
  r.treasury = r.treasury * 0.98 + purse * 0.3;
  for (const id of r.members) { const p = w.people[id]; if (p.age >= 18) p.cash += (purse * 0.7) / r.members.length * (id === r.monarchId ? 1.6 : 0.8); }
  const shame = r.members.reduce((s, id) => s + w.people[id].reputation.heat, 0) / r.members.length;
  r.popularity = clamp(r.popularity + (55 - r.popularity) * 0.05 - shame * 0.04 + between(w, -3, 3) + (c.government === "absolute" ? (c.approval - 50) * 0.05 : 0));
  for (const id of r.members) {
    const p = w.people[id];
    if (id === w.playerId || p.age < 20 || p.partnerId || p.age > 45 || rand(w) > 0.12) continue;
    const o = pick(w, adults(w).filter((x) => x.id !== w.playerId && !x.partnerId && !r.members.includes(x.id) && Math.abs(x.age - p.age) < 9 && x.sex !== p.sex));
    if (o) { p.partnerId = o.id; o.partnerId = p.id; marryIn(w, p, o); }
  }
  for (const id of [...r.members]) {
    const p = w.people[id], o = p.partnerId ? w.people[p.partnerId] : undefined;
    if (!o?.alive || id === w.playerId || o.id === w.playerId || !f(p) || p.age > 43 || p.childIds.length > 2 || r.members.length > 16 || rand(w) > 0.22) continue;
    const k = addPerson(w, newId(w, "p"), `${freshName(w).split(" ")[0]} ${r.house}`, 0); k.cash = k.salary = 0; k.background = "rich";
    for (const x of [p, o]) { k.parentIds.push(x.id); x.childIds.push(k.id); }
    r.members.push(id === k.id ? id : k.id); report(w, `A royal baby: ${k.name.split(" ")[0]}`, [p.id], "family", 80);
  }
  if ((r.crisis === "referendum" || r.popularity < 15) && c.freedom > 40) {
    const keep = r.popularity + between(w, -8, 14);
    r.crisis = undefined;
    if (keep < 32) return endMonarchy(w, "in a referendum");
    report(w, "Voters choose to keep the crown, narrowly", [r.monarchId], "politics", 55); r.popularity = clamp(r.popularity + 10);
  } else if (r.popularity < 14 && c.stability < 35 && rand(w) < 0.4) endMonarchy(w, "in a revolution");
}
export const isRoyalBirth = (b?: Background | "royal"): b is "royal" => b === "royal";
export const royalsAlive = (w: World) => living(w).filter((p) => royalOf(w, p));
