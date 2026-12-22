// The rest of the world: other countries, alliances, wars, the draft, regime changes and moving abroad.
import {
  Country, ID, Person, Result, World, addPerson, adults, between, canPay, clamp, die, freshName, isGod, newId, no, pay, pick, rand, report,
  shadyDeal, spendEnergy, wealth, yes,
} from "./engine";
import { NATIONS, Government, governmentIn, makeCountry, nationInfo, rulesOf } from "./nations";
import { bestDegree } from "./education";
import { isPresident, newRegime, seatOf } from "./politics";
import { crownPower, endMonarchy, initRoyalty, isMonarch, royalOf } from "./royalty";

export interface War { id: ID; name: string; a: string[]; b: string[]; since: number; until?: number; score: number; heat: number; real?: boolean; aim?: string }
export interface GlobeState {
  nations: Record<string, Country>; ties: Record<string, number>; allies: Record<string, true>; sanctions: Record<string, true>;
  wars: War[]; draft?: { warId: ID; text: string; options: string[] }; served: boolean; residentSince: number; diverged: Record<string, true>; actions: number;
}
const state = (w: World) => w.globe!;
const key = (a: string, b: string) => [a, b].sort().join("|");
const nation = (w: World, code: string): Country => code === w.country.code ? w.country : state(w).nations[code];
const nameOf = (code: string) => nationInfo(code).name;
export const everyNation = (w: World) => [w.country, ...Object.values(state(w).nations)];
export const tieBetween = (w: World, a: string, b: string) => state(w).ties[key(a, b)] ?? 0;
const shift = (w: World, a: string, b: string, by: number) => { if (a !== b) state(w).ties[key(a, b)] = clamp(tieBetween(w, a, b) + by, -100, 100); };
export const warsOf = (w: World, code: string) => state(w).wars.filter((x) => !x.until && [...x.a, ...x.b].includes(code));
export const canCommand = (w: World, p: Person) => isPresident(w, p) || (isMonarch(w, p) && crownPower(w) > 70);

const RIVALS: [string, string, number][] = [["us", "ru", -45], ["us", "cn", -30], ["in", "cn", -30], ["ru", "gb", -45], ["ru", "de", -35], ["ru", "fr", -30], ["jp", "cn", -30], ["et", "eg", -35], ["ru", "se", -30]];
const FRIENDS: [string, string][] = [["us", "gb"], ["us", "ca"], ["us", "au"], ["us", "jp"], ["us", "kr"], ["gb", "fr"], ["fr", "de"], ["de", "nl"], ["dk", "se"], ["gb", "au"], ["gb", "ca"], ["es", "fr"], ["ke", "tz"], ["us", "de"], ["dk", "de"]];
interface RealWar { name: string; from: number; to: number; a: string[]; b: string[]; draft: string[] }
const REAL_WARS: RealWar[] = [
  { name: "The Second World War", from: 1939, to: 1945, a: ["gb", "ca", "au", "in", "za", "ke", "ng", "gh", "tz", "us"], b: [], draft: ["gb", "ca", "au", "us", "ke", "tz"] },
  { name: "The Korean War", from: 1950, to: 1953, a: ["kr", "us", "gb", "ca", "au", "et", "th", "nl", "fr"], b: ["cn"], draft: ["kr", "us", "gb"] },
  { name: "The Vietnam War", from: 1965, to: 1973, a: ["us", "kr", "au", "th"], b: [], draft: ["us", "au"] },
];

export function initGlobe(w: World) {
  w.globe = { nations: {}, ties: {}, allies: {}, sanctions: {}, wars: [], served: false, residentSince: w.year, diverged: {}, actions: 0 };
  for (const n of NATIONS) if (n.code !== w.country.code) w.globe.nations[n.code] = makeCountry(n.code, w.year);
  for (const a of NATIONS) for (const b of NATIONS) if (a.code < b.code) w.globe.ties[key(a.code, b.code)] = clamp((a.region === b.region ? 15 : 0) + 18 - Math.abs(a.freedom - b.freedom) * 0.35 + between(w, -10, 10), -100, 100);
  for (const [a, b, n] of RIVALS) w.globe.ties[key(a, b)] = n;
  // Old enemies from the war aren't friends by the next morning.
  for (const [a, b] of FRIENDS) { const early = w.year < 1955 && [a, b].some((x) => ["de", "jp"].includes(x)); w.globe.ties[key(a, b)] = early ? 5 : 65; if (!early && w.year >= 1949) w.globe.allies[key(a, b)] = true; }
  if (w.history?.real) for (const x of REAL_WARS) if (w.year >= x.from && w.year < x.to) w.globe.wars.push({ id: newId(w, "war"), name: x.name, a: x.a, b: x.b, since: x.from, score: 0, heat: 80, real: true });
}

// ---------- Leading a country among others ----------

export type Foreign = "tradeDeal" | "alliance" | "aid" | "sanction" | "liftSanctions" | "insult" | "summit";
export function diplomacy(w: World, p: Person, code: string, move: Foreign): Result {
  const s = state(w), c = w.country, o = s.nations[code];
  const envoy = ["ambassador", "cabinet", "deputy"].includes(seatOf(w, p)?.kind ?? "");
  if (!o) return no("There's no such country.");
  if (!canCommand(w, p) && !(envoy && ["tradeDeal", "summit"].includes(move))) return no("You don't speak for your country. Yet.");
  if (s.actions >= 6) return no("The plane needs a rest, and so do you.");
  if (!spendEnergy(w, p, 7)) return no("You're too tired to be diplomatic.");
  s.actions++;
  const tie = tieBetween(w, c.code, code), k = key(c.code, code), skill = p.apt.people * 0.2 + between(w, -10, 15);
  switch (move) {
    case "tradeDeal": if (s.sanctions[k] || tie + skill < 15) return no(`${o.name} wants to see how things go first.`); c.gdp *= 1.004; o.gdp *= 1.003; shift(w, c.code, code, 8); report(w, `${c.name} and ${o.name} sign a trade deal`, [p.id], "politics", 65); return yes("Two pens, two flags, forty photographers.");
    case "alliance": if (s.allies[k]) return no("You're already allies."); if (tie + skill < 58) return no(`${o.name} smiles, and changes the subject.`); s.allies[k] = true; shift(w, c.code, code, 15); report(w, `${c.name} and ${o.name} become allies`, [p.id], "politics", 70); return yes("An attack on one is an attack on both. Say it slowly.");
    case "aid": c.debt += c.gdp * 0.003; o.quality.health = clamp(o.quality.health + 1); shift(w, c.code, code, 14); p.reputation.trust = clamp(p.reputation.trust + 2); return yes("Medicine, grain and engineers. No strings. Well, one.");
    case "sanction": s.sanctions[k] = true; o.gdp *= 0.985; c.gdp *= 0.997; shift(w, c.code, code, -35); report(w, `${c.name} sanctions ${o.name}`, [p.id], "politics", 45); return yes("Their ambassador leaves without finishing his tea.");
    case "liftSanctions": if (!s.sanctions[k]) return no("There aren't any."); delete s.sanctions[k]; shift(w, c.code, code, 18); return yes("Ships start moving by morning.");
    case "insult": shift(w, c.code, code, -20); c.approval = clamp(c.approval + 2); return yes("It plays very well at home.");
    case "summit": shift(w, c.code, code, 6 + skill * 0.4); return skill > 3 ? yes("You walk by a lake with no advisers. That's where it actually happens.") : no("The translator apologises twice.");
  }
}
export function buildMilitary(w: World, p: Person): Result {
  if (!canCommand(w, p)) return no("The generals don't answer to you.");
  if (!spendEnergy(w, p, 6)) return no("Tomorrow.");
  w.country.debt += w.country.gdp * 0.012; w.country.military = clamp(w.country.military + 5);
  for (const n of Object.values(state(w).nations)) if (tieBetween(w, w.country.code, n.code) < 0) shift(w, w.country.code, n.code, -3);
  return yes("New aircraft roar over the capital. The neighbours count them.");
}
const might = (w: World, codes: string[]) => codes.reduce((s, x) => s + nation(w, x).military * (1 + Math.log10(nation(w, x).gdp / 1e9) * 0.35), 0);
const alliesOf = (w: World, code: string) => Object.keys(state(w).allies).filter((k) => k.split("|").includes(code)).map((k) => k.split("|").find((x) => x !== code)!);

function startWar(w: World, from: string, on: string, aim: string): War {
  const s = state(w), join = (code: string, against: string) => alliesOf(w, code).filter((x) => x !== against && x !== w.country.code && !warsOf(w, x).length && tieBetween(w, x, against) < 35 && rand(w) < 0.6);
  const b = [on, ...join(on, from)], a = [from, ...(rand(w) < 0.4 ? join(from, on).filter((x) => !b.includes(x)).slice(0, 1) : [])];
  const war: War = { id: newId(w, "war"), name: `The ${nameOf(on)} War`, a, b, since: w.year, score: 0, heat: 60, aim };
  s.wars.push(war);
  shift(w, from, on, -100);
  for (const k of [key(from, on)]) delete s.allies[k];
  w.shock -= 0.08 + Math.min(0.12, (might(w, a) + might(w, b)) / 6000);
  if (w.market) for (const [k, v] of [["defence", 0.3], ["energy", 0.22], ["travel", -0.25], ["agriculture", 0.1]] as const) w.market.shocks[k] = (w.market.shocks[k] ?? 0) + v;
  report(w, `${nameOf(from)} invades ${nameOf(on)}`, from === w.country.code ? [w.country.leaderId] : [], from === w.country.code ? "politics" : "general", from === w.country.code ? 15 : 95);
  return war;
}
export function declareWar(w: World, p: Person, code: string): Result {
  const c = w.country, o = state(w).nations[code];
  if (!canCommand(w, p)) return no("You can't take a country to war.");
  if (!o || warsOf(w, c.code).length) return no("One war is already one too many.");
  if (rulesOf(c).elections && c.approval < 45) return no("Parliament votes it down, 212 to 88.");
  if (!spendEnergy(w, p, 20)) return no("You put the pen down. Good.");
  const war = startWar(w, c.code, code, "conquest");
  c.approval = clamp(c.approval + (tieBetween(w, c.code, code) > 0 ? -20 : 4)); p.reputation.trust = clamp(p.reputation.trust - 12); p.reputation.fear = clamp(p.reputation.fear + 20);
  for (const n of Object.values(state(w).nations)) if (n.freedom > 60) shift(w, c.code, n.code, -18);
  return yes(`You sign it at midnight. ${war.b.length > 1 ? `${war.b.slice(1).map(nameOf).join(" and ")} join${war.b.length === 2 ? "s" : ""} ${o.name} by breakfast.` : "By morning there are names on a list."}`);
}
export function seekPeace(w: World, p: Person, warId: ID, terms: "generous" | "fair" | "harsh"): Result {
  const war = state(w).wars.find((x) => x.id === warId && !x.until), home = w.country.code;
  if (!war || war.real || !canCommand(w, p) || ![...war.a, ...war.b].includes(home)) return no("That isn't yours to end.");
  if (!spendEnergy(w, p, 12)) return no("You can't think straight. Try again after sleep.");
  const mine = war.a.includes(home) ? war.score : -war.score;
  if (mine + { generous: 35, fair: 8, harsh: -30 }[terms] + p.apt.people * 0.2 + (w.year - war.since) * 6 + between(w, -15, 15) < 20) return no("Nine hours at the table, and the only thing agreed is lunch.");
  endWar(w, war, `ends in a ${terms} peace`);
  p.reputation.trust = clamp(p.reputation.trust + 12); w.country.approval = clamp(w.country.approval + { generous: 2, fair: 12, harsh: 8 }[terms]);
  for (const x of war.a.includes(home) ? war.b : war.a) state(w).ties[key(home, x)] = { generous: 5, fair: -15, harsh: -60 }[terms];
  if (terms === "harsh") w.country.gdp *= 1.006;
  return yes("The guns stop at eleven. For a whole minute nobody knows what to do with the quiet.");
}
function endWar(w: World, war: War, how: string) {
  war.until = w.year;
  w.shock += war.real ? 0 : 0.07;
  report(w, `${war.name} ${how}`, [], "general", 90);
}

// ---------- The draft ----------

export function answerDraft(w: World, p: Person, choice: number): Result {
  const s = state(w), d = s.draft;
  if (!d?.options[choice]) return no("There's no letter.");
  s.draft = undefined;
  if (choice === 0) return serve(w, p);
  if (choice === 1) {
    if (w.country.freedom > 55 || p.reputation.trust > 70) { p.reputation.trust = clamp(p.reputation.trust - 3); s.served = true; p.energy = Math.max(0, p.energy - 40); return yes("They ask you hard questions for three hours. Then they send you to drive an ambulance. You're good at it."); }
    p.energy = 0; s.served = true; p.reputation.trust = clamp(p.reputation.trust + 4); return yes("A year in a cell, for not carrying a rifle. Some people spit. Some people write to you.");
  }
  if (choice === 2) { if (p.connections < 62) return no(serve(w, p).message.replace(/^/, "Nobody you know can fix this. ")); s.served = true; shadyDeal(w, p, "dodging the draft through connections", 0, 40); return yes("A doctor you've never met finds something wrong with your feet. Someone else goes."); }
  shadyDeal(w, p, "running from the draft", 0, 50); s.served = true; p.reputation.heat = clamp(p.reputation.heat + 20);
  return yes("You leave at night with one bag. Your mother says you did right. She doesn't look up.");
}
function serve(w: World, p: Person): Result {
  const s = state(w), luck = p.apt.fitness * 0.2 + p.apt.leadership * 0.1 + between(w, 0, 65);
  s.served = true; p.energy = 0; p.job = undefined; if (p.education.enrolled) p.education.enrolled.yearsLeft++;
  p.experience.military = (p.experience.military ?? 0) + 2; p.standing.military = clamp((p.standing.military ?? 0) + 15);
  p.apt.fitness = clamp(p.apt.fitness + 5); p.apt.leadership = clamp(p.apt.leadership + 6); p.reputation.trust = clamp(p.reputation.trust + 8);
  if (luck < 18 && !(isGod(w, p) && w.god.immortal)) { die(w, p, "is killed in action"); return no("A car stops outside your parents' house. They know before anyone knocks."); }
  if (luck < 33) { p.apt.fitness = clamp(p.apt.fitness - 25); return yes("You come home with a limp and a letter you never open. You're alive. You don't always know what to do with that."); }
  if (luck > 74) { p.reputation.fame = clamp(p.reputation.fame + 12); report(w, `${p.name} decorated for courage`, [p.id], "career", 90); return yes("They pin something on you for the worst day of your life. You carried four people. You think about the fifth."); }
  return yes("You come home thinner and quieter. A dog barks at you, then remembers.");
}

// ---------- Moving abroad ----------

export type Route = "work" | "study" | "investor" | "family" | "asylum";
export function moveAbroad(w: World, p: Person, code: string, route: Route): Result {
  const s = state(w), o = s.nations[code], from = w.country;
  if (!o) return no("You already live there, or it isn't on the map.");
  if (p.age < 18) return no("Not without your parents.");
  if (canCommand(w, p) || seatOf(w, p)) return no("Leave office first. They'd notice.");
  if (w.jobs?.interview) return no("Finish your interview first.");
  const strict = o.income * 45 + (warsOf(w, code).length ? 10 : 0), citizen = p.citizenOf.includes(code);
  if (!citizen) switch (route) {
    case "work": if (!bestDegree(p, [], 3) && Math.max(0, ...Object.values(p.experience)) < 4) return no("They want a degree or four years of experience."); if (Math.max(0, ...Object.values(p.standing)) + p.talent * 0.3 + between(w, 0, 25) < strict) return no("Visa refused. The letter's one line long."); break;
    case "study": if (!p.education.enrolled && p.education.grade < 55) return no("No university there will vouch for you."); break;
    case "investor": if (!canPay(w, p, 800_000 * o.income)) return no(`The investor visa costs ${Math.round(800_000 * o.income).toLocaleString()}.`); pay(w, p, 800_000 * o.income); break;
    case "family": if (!p.partnerId || !w.people[p.partnerId].citizenOf.includes(code)) return no("You'd need to be married to a citizen."); break;
    case "asylum": if (!warsOf(w, from.code).length && from.freedom > 35 && p.reputation.heat < 60) return no("They tell you your country is considered safe."); break;
  }
  if (!citizen && route !== "asylum" && (p.record ?? []).some((r) => r.years > 0)) return no("Your criminal record is the first thing they see.");
  if (p.jail) return no("You're not going anywhere.");
  const fare = 2_500 + p.assets.length * 1_500;
  if (route !== "asylum" && !canPay(w, p, fare)) return no(`Moving costs ${fare.toLocaleString()}.`);
  if (!spendEnergy(w, p, 25)) return no("Packing a life takes more than you've got this year.");
  if (route !== "asylum") pay(w, p, fare);

  // The country you left carries on without you, and the one you've joined gets its own cast.
  if (royalOf(w, p)) { const r = w.royal!; r.members = r.members.filter((x) => x !== p.id); p.career = undefined; }
  for (const x of adults(w)) if (x.career === "politics" || x.career === "royal") { x.career = undefined; }
  w.royal = undefined;
  s.nations[from.code] = from; delete s.nations[code]; w.country = o;
  s.residentSince = w.year; s.draft = undefined;
  for (let i = 0; i < 30; i++) { const q = addPerson(w, newId(w, "p"), freshName(w), Math.floor(between(w, 24, 62))); q.education.grade = clamp(q.talent * 0.5 + 40); }
  const locals = adults(w).filter((x) => x.citizenOf.includes(code) && x.id !== p.id);
  o.leaderId = pick(w, locals).id;
  if (p.job) { p.job = undefined; p.salary = route === "work" ? 30_000 * wealth(w) : 0; }
  p.connections = clamp(p.connections * 0.55);
  initRoyalty(w); newRegime(w);
  report(w, `${p.name} moves from ${from.name} to ${o.name}`, [p.id], "family", 60);
  return yes(`${o.flag} One suitcase, a wrong coat for the weather, and a street where nobody knows your name.`);
}
export const isCitizen = (w: World, p: Person) => p.citizenOf.includes(w.country.code);

// ---------- Each year ----------

function changeRegime(w: World, c: Country, to: Government, home: boolean) {
  const from = c.government;
  c.government = to;
  const rules = rulesOf(c);
  c.freedom = rules.elections ? nationInfo(c.code).freedom : Math.min(c.freedom, 22);
  c.stability = clamp(c.stability + (to === "military" ? -14 : rules.elections ? 6 : -5));
  if (rules.crown) c.crownPower = to === "absolute" ? 100 : Math.max(nationInfo(c.code).crownPower, 5); else c.crownPower = 0;
  const text = from === "colony" ? `${c.name} is independent. At midnight one flag comes down and another goes up` : from === "minorityRule" ? `${c.name} becomes a democracy for everyone` : to === "military" ? `Soldiers seize power in ${c.name}` :
    to === "oneParty" ? `${c.name} becomes a one-party state` : rules.elections && !rulesOf({ government: from }).elections ? `${c.name} returns to elections` : `${c.name} becomes a ${rules.name.toLowerCase()}`;
  if (!home) { if (from === "colony" || to === "military") report(w, text, [], "general", 60); return; }
  report(w, text, [], "general", 95);
  if (w.royal && !rules.crown) { const g = c.government; endMonarchy(w, "as the old order ends"); c.government = g; }
  else if (!w.royal && rules.crown) initRoyalty(w);
  newRegime(w);
}

export function tickGlobe(w: World) {
  const s = state(w), home = w.country;
  s.actions = 0;
  for (const c of everyNation(w)) {
    const info = nationInfo(c.code), was = governmentIn(info, w.year - 1), now = governmentIn(info, w.year);
    // Real regime changes arrive on time, unless this country already left history's path.
    if (was !== now) { if (c.government === was && !s.diverged[c.code]) changeRegime(w, c, now, c === home); else s.diverged[c.code] = true; }
    else if (c.government !== now) s.diverged[c.code] = true;
    c.population *= 1.011;
    if (c === home) continue;
    c.growth = 0.028 + (c.stability - 55) * 0.0003 - c.corruption * 0.0002 + between(w, -0.02, 0.02) + w.shock * 0.05;
    c.gdp *= 1 + c.growth; c.stability = clamp(c.stability + between(w, -2, 2) + (55 - c.stability) * 0.03);
    c.quality.health = clamp(c.quality.health + 0.12); c.quality.schools = clamp(c.quality.schools + 0.12);
    if (w.year > 2026 && c.stability < 28 && rand(w) < 0.08) changeRegime(w, c, rand(w) < 0.6 ? "military" : "republic", false);
  }

  if (w.history?.real) for (const x of REAL_WARS) {
    if (w.year === x.from) s.wars.push({ id: newId(w, "war"), name: x.name, a: x.a, b: x.b, since: w.year, score: 0, heat: 80, real: true });
    const on = s.wars.find((q) => q.name === x.name && !q.until);
    if (on && w.year >= x.to) endWar(w, on, "is over");
  }
  const me = w.people[w.playerId];
  for (const war of s.wars.filter((x) => !x.until)) {
    const inIt = [...war.a, ...war.b].includes(home.code), years = w.year - war.since;
    if (inIt) {
      home.gdp *= war.real ? 0.995 : 0.975; home.debt += home.gdp * (war.real ? 0.01 : 0.035); home.stability = clamp(home.stability - 1.5); home.approval = clamp(home.approval + (years < 1 ? 5 : -4));
      home.quality.health = clamp(home.quality.health - 0.8);
    }
    w.shock -= war.real ? 0.005 : 0.025;
    if (w.market) w.market.shocks.defence = (w.market.shocks.defence ?? 0) + 0.06;
    if (war.real) continue;
    const a = might(w, war.a), b = might(w, war.b) * 1.2; // defending is easier
    war.score = clamp(war.score + (a / (a + b) - 0.5) * 90 + between(w, -18, 18), -100, 100);
    for (const x of [...war.a, ...war.b]) if (x !== home.code) { nation(w, x).gdp *= 0.965; nation(w, x).military = clamp(nation(w, x).military - 2); }
    if (Math.abs(war.score) < 62 && years < 7) continue;
    const won = war.score > 0 ? war.a : war.b, lost = war.score > 0 ? war.b : war.a;
    endWar(w, war, Math.abs(war.score) < 62 ? "ends with both sides exhausted" : `ends. ${nameOf(won[0])} ${won === war.a ? "gets its way" : "holds"}`);
    for (const x of lost) { nation(w, x).stability = clamp(nation(w, x).stability - 18); nation(w, x).gdp *= 0.95; }
    if (lost.includes(home.code)) home.approval = clamp(home.approval - 30); else if (won.includes(home.code)) home.approval = clamp(home.approval + 14);
  }
  s.wars = s.wars.filter((x) => !x.until || x.until > w.year - 30);

  // Someone, somewhere, gets it wrong. Rare, and rarer in a calmer timeline.
  if (w.year > 2026 || !w.history?.real) for (const [k, tie] of Object.entries(s.ties)) {
    const [a, b] = k.split("|");
    if (tie > -38 || s.allies[k] || warsOf(w, a).length || warsOf(w, b).length || rand(w) > 0.012 * (1 - Math.min(0.6, (w.history?.calm ?? 0) * 0.03))) continue;
    const [from, on] = nation(w, a).freedom < nation(w, b).freedom ? [a, b] : [b, a];
    if (from === home.code && canCommand(w, me)) continue; // your country, your finger
    startWar(w, from, on, "territory");
  }
  if (rand(w) < 0.3) { const k = pick(w, Object.keys(s.ties).filter((x) => !s.allies[x])), [a, b] = k.split("|"); s.ties[k] = clamp(s.ties[k] - 40, -100, 100); if ([a, b].includes(home.code)) report(w, `A border dispute sours things between ${nameOf(a)} and ${nameOf(b)}`, [], "general", 55); }
  for (const k of Object.keys(s.ties)) s.ties[k] = clamp(s.ties[k] + between(w, -2.5, 2.5) + (s.ties[k] < 0 ? 0.4 : 0), -100, 100);

  if (!me.alive) return;
  if (!isCitizen(w, me) && w.year - s.residentSince >= 5) { me.citizenOf.push(home.code); report(w, `${me.name} becomes a citizen of ${home.name}`, [me.id], "family", 75); }
  const fight = warsOf(w, home.code)[0], real = REAL_WARS.find((x) => x.name === fight?.name);
  if (fight && !s.served && !s.draft && me.age >= 18 && me.age <= 38 && !canCommand(w, me) && me.job?.careerId !== "infantry-soldier" && (me.sex === "m" || !real) && (real ? real.draft.includes(home.code) && rand(w) < 0.45 : rand(w) < 0.25))
    s.draft = { warId: fight.id, text: `A brown envelope with your full name on it. ${fight.name} needs you by the first of the month.`, options: ["Go", "Refuse to fight, openly", "Ask someone powerful to fix it", "Run"] };
  if (!fight) { s.served = false; s.draft = undefined; }
}
