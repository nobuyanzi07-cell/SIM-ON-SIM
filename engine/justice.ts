// Crime and what follows: driving, investigations, arrest, bail, trials, sentences, prison, parole and lawsuits.
import { ID, Person, Result, Secret, World, adults, between, clamp, die, hooks, isGod, newId, no, pick, rand, report, shadyDeal, wealth, yes } from "./engine";
import { remember } from "./society";
import { decide, email, spend } from "./town";

export interface Driving { licence: boolean; points: number; bannedUntil: number; tests: number }
export interface Jail { crime: string; monthsLeft: number; total: number; behaviour: number; respect: number; gang?: string; job?: string; security: "open" | "medium" | "maximum"; since: number }
export type Stage = "watching" | "arrested" | "trial" | "closed";
export interface Witness { id: ID; says: "against" | "for"; sure: number; heard: boolean }
export interface Case {
  id: ID; accusedId: ID; crime: string; severity: number; guilty: boolean; stage: Stage; proof: number; detectiveId: ID; prosecutorId: ID; judgeId: ID; mercy: number; witnesses: Witness[];
  lawyer: { name: string; skill: number } | null; bail: number; bailed: boolean; doubt: number; step: number; notes: string[]; opened: number; confessed: boolean; victimId?: ID; appeal?: boolean;
}
export interface Suit { id: ID; otherId?: ID; name: string; reason: string; amount: number; mineToWin: boolean; strength: number; lawyer: number }
export interface JusticeState { cases: Case[]; suits: Suit[] }
const state = (w: World) => (w.justice ??= { cases: [], suits: [] });
const money = (n: number) => Math.round(n).toLocaleString();
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const myCase = (w: World) => state(w).cases.find((c) => c.accusedId === w.playerId && c.stage !== "closed");

// ---------- Driving ----------

export function drivingTest(w: World, p: Person, answerRight: boolean): Result {
  const d = (p.driving ??= { licence: false, points: 0, bannedUntil: 0, tests: 0 });
  if (d.licence) return no("You've already got one.");
  if (p.age < 17) return no("You can't see over the wheel yet.");
  if (d.bannedUntil > w.year) return no(`You're banned until ${d.bannedUntil}.`);
  if (!spend(w, p, 80 * wealth(w))) return no("You can't pay for the test.");
  d.tests++;
  if (!answerRight || rand(w) > 0.62 + p.apt.craft * 0.003 + d.tests * 0.06) return no(d.tests > 2 ? "The examiner gets out and kisses the ground." : "You stall at the lights. Then at the next lights.");
  d.licence = true; return yes("Passed. You drive round the block nine times, for no reason at all.");
}
/** Called whenever you drive. Most trips, nothing happens. */
export function drive(w: World, p: Person, fast: boolean): Result | undefined {
  const d = (p.driving ??= { licence: false, points: 0, bannedUntil: 0, tests: 0 }), r = rand(w), cops = w.country.quality.police / 100, wet = ["rain", "storm", "snow", "fog"].includes(w.town!.sky) ? 1.8 : 1;
  if (r < (fast ? 0.03 : 0.004) * wet) { const hurt = between(w, 5, fast ? 45 : 18), car = p.assets.find((a) => a.kind === "car"); if (car) { car.value *= 0.55; car.spec.condition = 15; } p.health = clamp(p.health - hurt); if (p.health <= 1 && !(isGod(w, p) && w.god.immortal)) { die(w, p, "dies in a car crash"); return no("Headlights. Then nothing."); } if (fast) charge(w, p, "dangerous driving", 38, 70, true); return no("Glass, a horn that won't stop, someone asking if you can hear them. You can."); }
  if (r > 1 - cops * (fast ? 0.35 : 0.05)) {
    if (!d.licence || d.bannedUntil > w.year) { charge(w, p, "driving without a licence", 18, 95, true); return no("Blue lights. \"Licence?\" Long pause."); }
    if (!fast) return; // stopped, waved on
    decide(w, "speeding", "Blue lights in the mirror. The officer walks up slowly. \"Any idea how fast you were going?\"", ["Say sorry and take the ticket", "Argue", "Slip a note under the licence"]);
  }
  return undefined;
}

// ---------- Breaking the law ----------

export type Crime = "shoplift" | "pickpocket" | "burgle" | "stealCar" | "scam" | "robShop" | "bankJob" | "trainJob" | "smuggle" | "vandalise" | "fight" | "blackmail" | "hackBank" | "kill";
export const CRIMES: Record<Crime, { name: string; charge: string; severity: number; risk: number; gain: [number, number]; apt: keyof Person["apt"]; age: number; tech?: string; win: string[]; lose: string }> = {
  shoplift: { name: "Shoplift", charge: "shoplifting", severity: 12, risk: 0.28, gain: [10, 180], apt: "craft", age: 8, win: ["Out of the door, heart going like a drum.", "Nobody looks at you. Nobody ever does."], lose: "A hand on your shoulder. \"Shall we go to the office?\"" },
  pickpocket: { name: "Pick a pocket", charge: "theft", severity: 14, risk: 0.3, gain: [5, 420], apt: "craft", age: 10, win: ["A wallet, a bus pass, a photo of someone's kids. You try not to look at the photo."], lose: "They grab your wrist and shout. The whole platform turns round." },
  vandalise: { name: "Spray a wall", charge: "vandalism", severity: 10, risk: 0.25, gain: [0, 0], apt: "creativity", age: 10, win: ["By morning it's on every phone in town. Nobody knows it's you."], lose: "Paint on your hands. There's not much to say." },
  burgle: { name: "Burgle a house", charge: "burglary", severity: 42, risk: 0.36, gain: [200, 9_000], apt: "craft", age: 14, win: ["In and out in six minutes. You leave the wedding photos alone."], lose: "A light comes on upstairs. Then a dog." },
  stealCar: { name: "Steal a car", charge: "car theft", severity: 36, risk: 0.4, gain: [1_500, 22_000], apt: "craft", age: 15, win: ["You leave it with a man who doesn't say his name."], lose: "It stalls. Outside a police station." },
  fight: { name: "Start a fight", charge: "assault", severity: 26, risk: 0.35, gain: [0, 0], apt: "fitness", age: 8, win: ["They stay down. You don't feel how you thought you'd feel."], lose: "You miss. They don't." },
  scam: { name: "Run a scam", charge: "fraud", severity: 40, risk: 0.24, gain: [500, 40_000], apt: "people", age: 16, win: ["They thank you as they hand it over. That's the part you'll remember."], lose: "The last one you called was a retired detective." },
  blackmail: { name: "Blackmail someone", charge: "blackmail", severity: 48, risk: 0.3, gain: [1_000, 60_000], apt: "brains", age: 18, win: ["An envelope, a park bench, no words."], lose: "The bench is full of police." },
  smuggle: { name: "Smuggle goods", charge: "smuggling", severity: 52, risk: 0.3, gain: [4_000, 70_000], apt: "leadership", age: 18, win: ["The guard waves you through. You don't breathe until the second bend."], lose: "\"Open the back, please.\"" },
  hackBank: { name: "Hack a bank", charge: "computer fraud", severity: 58, risk: 0.34, gain: [5_000, 400_000], apt: "brains", age: 14, tech: "web", win: ["The number changes. You stare at it for an hour."], lose: "They let you in on purpose. They've been waiting for someone like you." },
  robShop: { name: "Rob a shop", charge: "armed robbery", severity: 62, risk: 0.42, gain: [300, 12_000], apt: "leadership", age: 16, win: ["The till, the door, the alley. The shopkeeper's face stays with you."], lose: "The alarm was silent." },
  trainJob: { name: "Rob a train", charge: "armed robbery", severity: 78, risk: 0.5, gain: [30_000, 900_000], apt: "leadership", age: 18, win: ["Eleven minutes, a red signal, four heavy bags. They'll make a film about it."], lose: "The signal box was full of officers, and the bags were full of paper." },
  bankJob: { name: "Rob a bank", charge: "bank robbery", severity: 82, risk: 0.55, gain: [40_000, 2_500_000], apt: "leadership", age: 18, win: ["Out before the coffee's cold. Nobody's hurt. You count it twice, and your hands won't stop."], lose: "You run out into forty torches and one loudspeaker." },
  kill: { name: "Kill someone", charge: "murder", severity: 100, risk: 0.5, gain: [0, 0], apt: "leadership", age: 18, win: ["It's done, and it can't be undone. You wash your hands for a long time."], lose: "They saw you coming. They'll never stop seeing it." },
};
export function commit(w: World, p: Person, crime: Crime, targetId?: ID): Result {
  const c = CRIMES[crime], t = targetId ? w.people[targetId] : undefined;
  if (!c || p.jail) return no("Not from in here.");
  if (p.age < c.age) return no("You're a child. You steal a biscuit, and feel terrible.");
  if (c.tech && w.tech?.known[c.tech] === undefined) return no("There's nothing to hack yet.");
  if (["fight", "blackmail", "kill"].includes(crime) && (!t?.alive || t.id === p.id)) return no("Who?");
  if (crime === "kill" && t!.age < 18) return no("No. This game won't do that.");
  if (crime === "fight" && t!.age < 18 && p.age >= 18) return no("Pick on someone your own size.");
  if (p.energy < 8 && !(isGod(w, p) && w.god.infiniteEnergy)) return no("Even crime takes effort.");
  p.energy -= Math.min(p.energy, 8);
  const mob = w.life?.mob, risk = clamp(c.risk - (p.apt[c.apt] - 50) * 0.004 - (mob ? mob.rank * 0.015 : 0) + (w.country.quality.police - 50) * 0.003, 0.05, 0.9), caught = rand(w) < risk;
  p.happiness = clamp(p.happiness - c.severity * 0.03); if (w.life) w.life.karma = clamp(w.life.karma - c.severity * 0.16);
  if (crime === "fight" && t) { like(t, p, -40); remember(w, t, p, "You hit me", -22); const hurt = caught ? 14 : 3; p.health = clamp(p.health - hurt); t.health = clamp(t.health - (caught ? 3 : 12)); }
  if (caught) { charge(w, p, c.charge, c.severity, clamp(62 + between(w, 0, 35)), true, t); if (t) { like(t, p, -70); remember(w, t, p, `What you tried to do to me`, -30); } return no(c.lose); }
  const gain = Math.exp(between(w, Math.log(c.gain[0] + 1), Math.log(c.gain[1] + 1))) * (c.gain[1] ? Math.max(0.35, wealth(w)) : 0);
  p.cash += gain; if (p.bank && gain) p.bank.statement.unshift({ year: w.year, month: w.town?.clock.month ?? 1, text: "Cash deposit", amount: Math.round(gain) });
  if (crime === "vandalise") p.reputation.fame = clamp(p.reputation.fame + 0.5); if (mob) mob.standing += c.severity * 0.25;
  if (crime === "blackmail" && t) { t.cash = Math.max(0, t.cash - gain); like(t, p, -60); }
  if (crime === "kill" && t) { p.reputation.fear = clamp(p.reputation.fear + 15); die(w, t, "is found dead. Police suspect murder"); }
  // Getting away with it today isn't the same as getting away with it.
  if (c.severity > 20) charge(w, p, c.charge, c.severity, between(w, 6, 34), true, t);
  return yes(`${pick(w, c.win)}${gain ? ` ${money(gain)}.` : ""}`);
}

// ---------- The case ----------

const officials = (w: World) => adults(w).filter((o) => o.id !== w.playerId && !o.jail);
export function charge(w: World, p: Person, crime: string, severity: number, proof: number, guilty: boolean, victim?: Person) {
  const s = state(w), pool = officials(w), by = (f: string) => [...pool].sort((a, b) => (b.standing[f] ?? 0) - (a.standing[f] ?? 0)).slice(0, 5);
  if (p.id !== w.playerId) return;
  const open = myCase(w);
  if (open) { open.severity = clamp(open.severity + severity * 0.35); open.proof = clamp(open.proof + proof * 0.25); open.notes.push(`Also suspected of ${crime}`); return; }
  const seen = pool.filter((o) => !p.parentIds.includes(o.id)).sort(() => rand(w) - 0.5).slice(0, severity > 30 ? 3 : 1);
  const c: Case = { id: newId(w, "case"), accusedId: p.id, crime, severity, guilty, stage: "watching", proof, detectiveId: pick(w, by("publicSafety")).id, prosecutorId: pick(w, by("law")).id, judgeId: pick(w, by("law")).id, mercy: between(w, 15, 85), witnesses: seen.map((o) => ({ id: o.id, says: (o.relationships[p.id] ?? 0) > 35 ? "for" : "against", sure: between(w, 30, 90), heard: false })), lawyer: null, bail: 0, bailed: false, doubt: 0, step: 0, notes: [], opened: w.year, confessed: false, victimId: victim?.id };
  s.cases.push(c); s.cases = s.cases.slice(-20);
  if (proof > 60) arrest(w, p, c);
}
export type Dodge = "layLow" | "destroyEvidence" | "alibi" | "bribe" | "confess" | "hireLawyer" | "legalAid";
/** While they're still building the case, or waiting for the trial. */
export function dodge(w: World, p: Person, what: Dodge, id?: ID): Result {
  const c = myCase(w);
  if (!c) return no("Nobody's looking for you.");
  const det = w.people[c.detectiveId];
  switch (what) {
    case "layLow": if (p.energy < 20) return no("You're too restless to hide."); p.energy -= 20; c.proof = clamp(c.proof - between(w, 4, 11)); p.happiness = clamp(p.happiness - 3); return yes("Curtains closed, phone off. You learn what the ceiling looks like.");
    case "destroyEvidence": if (rand(w) < 0.32) { c.proof = clamp(c.proof + 18); c.severity = clamp(c.severity + 8); return no("There's a camera on the bonfire."); } c.proof = clamp(c.proof - between(w, 14, 28)); return yes("It burns blue at the edges, then it's gone.");
    case "alibi": { const o = id ? w.people[id] : undefined; if (!o?.alive || o.id === p.id) return no("Who?"); if ((o.relationships[p.id] ?? 0) < 40 || o.traits.morals > 78) return no(`${o.name} looks at you for a long time. "Don't ask me that."`); c.witnesses.push({ id: o.id, says: "for", sure: between(w, 45, 85), heard: false }); like(o, p, -8); return yes(`"You were with me all night," says ${o.name.split(" ")[0]}. "We watched the game."`); }
    case "bribe": { const n = c.severity * 350 * Math.max(0.3, wealth(w)); if (!spend(w, p, n)) return no(`It'd take about ${money(n)}.`); if (det.traits.morals > 45 + w.country.corruption * 0.35) { c.proof = clamp(c.proof + 22); c.severity = clamp(c.severity + 12); return no(`${det.name} puts the envelope in an evidence bag, and seals it in front of you.`); } shadyDeal(w, p, "bribing police", 0, 55); c.proof = clamp(c.proof - 45); return yes(`${det.name} counts it in the car. "What case?"`); }
    case "confess": c.confessed = true; c.severity *= 0.62; if (c.stage === "watching") arrest(w, p, c); return yes("You say it out loud, all of it. The tape turns. You feel lighter, and very frightened.");
    case "hireLawyer": { const o = id ? w.people[id] : undefined, best = o ?? [...officials(w)].sort((a, b) => (b.standing.law ?? 0) - (a.standing.law ?? 0))[0], fee = (4_000 + (best.standing.law ?? 5) * 900) * Math.max(0.35, wealth(w)) * ((best.relationships[p.id] ?? 0) > 50 ? 0.3 : 1); if (!spend(w, p, fee)) return no(`${best.name} costs ${money(fee)}.`); c.lawyer = { name: best.name, skill: clamp(42 + (best.standing.law ?? 5) * 0.55) }; return yes(`${best.name} shuts the door. "First rule. Stop talking."`); }
    case "legalAid": c.lawyer = { name: "the duty lawyer", skill: between(w, 22, 55) }; return yes("She has forty cases, one biro, and a kind face.");
  }
}
function arrest(w: World, p: Person, c: Case) {
  c.stage = "arrested"; c.bail = Math.round(c.severity * c.severity * 9 * Math.max(0.25, wealth(w))); p.reputation.heat = clamp(p.reputation.heat + c.severity * 0.4); p.happiness = clamp(p.happiness - 10);
  report(w, `${p.name} arrested for ${c.crime}`, [p.id], "scandal");
  decide(w, "arrest", `A small room, a metal table. ${w.people[c.detectiveId].name} sits down opposite. "Let's talk about the ${c.crime}. Where were you?"`, ["Say nothing until you have a lawyer", "Tell the truth", "Lie", "Give them someone else's name"], { caseId: c.id });
}
export function payBail(w: World, p: Person): Result { const c = myCase(w); if (!c || c.stage !== "arrested" || c.bailed) return no("There's no bail to pay."); if (c.severity > 90) return no("Bail denied."); if (!spend(w, p, c.bail)) return no(`Bail is ${money(c.bail)}.`); c.bailed = true; return yes("They give you your shoelaces back."); }
/** Trials have three parts. What you choose moves the jury. */
export const TRIAL = [
  { ask: "Opening statement. Twelve faces, all of them looking at you.", options: ["Attack the evidence", "Tell them who you are", "Blame the police"] },
  { ask: "Their witness takes the stand, and won't meet your eye.", options: ["Pick the story apart, gently", "Shout", "No questions, thank you"] },
  { ask: "Closing words. The judge looks at the clock.", options: ["Ask for mercy", "Demand proof", "Say nothing. Let it hang"] },
];
export function plead(w: World, p: Person, how: "guilty" | "notGuilty" | "deal"): Result {
  const c = myCase(w);
  if (!c || c.stage !== "arrested") return no("You're not in court.");
  if (how === "guilty") { c.severity *= 0.7; return sentence(w, p, c, true); }
  if (how === "deal") { if (c.proof > 88 || (c.lawyer?.skill ?? 10) + between(w, -15, 25) < 30) return no("The prosecutor shakes her head. She likes her chances."); c.severity *= 0.5; return sentence(w, p, c, true); }
  c.stage = "trial"; c.step = 0; c.doubt = (c.lawyer?.skill ?? 8) * 0.45 + (p.reputation.trust - 50) * 0.2 - (p.record?.length ?? 0) * 6 - c.proof * 0.6 + w.country.corruption * 0.05 * Math.log10(Math.max(10, p.cash)) + 26;
  for (const x of c.witnesses) { const o = w.people[x.id]; c.doubt += (x.says === "for" ? 1 : -1) * x.sure * 0.09 + (o?.relationships[p.id] ?? 0) * 0.03; }
  return yes(`"Not guilty." ${TRIAL[0].ask}`);
}
export function argue(w: World, p: Person, choice: number): Result {
  const c = myCase(w);
  if (!c || c.stage !== "trial" || !TRIAL[c.step]?.options[choice]) return no("Order. Order in court.");
  const skill = (c.lawyer?.skill ?? 5) * 0.12 + p.apt.people * 0.05 + between(w, -7, 7), v = [[c.proof < 55 ? 9 : -2, p.reputation.trust > 50 ? 8 : -3, w.country.corruption > 28 ? 6 : -7], [8, -10, 1], [c.confessed ? 10 : 3, c.proof < 55 ? 9 : 0, 3]][c.step][choice];
  c.doubt += v + skill - 4; c.step++;
  const said = v + skill > 9 ? "Two jurors lean forward." : v + skill > 3 ? "Hard to read. A pen scratches." : "Someone in the back row sighs.";
  if (c.step < TRIAL.length) return yes(`${said} ${TRIAL[c.step].ask}`);
  if (c.doubt + between(w, -12, 12) > 10) { c.stage = "closed"; p.reputation.heat = clamp(p.reputation.heat - 30); p.happiness = clamp(p.happiness + 20); report(w, `${p.name} found not guilty of ${c.crime}`, [p.id], "career", 65); return yes("\"Not guilty.\" Your legs go. Someone's holding you up, and it might be your mother."); }
  return sentence(w, p, c, false);
}
function sentence(w: World, p: Person, c: Case, admitted: boolean): Result {
  c.stage = "closed";
  const kids = p.age < 18 ? 0.25 : 1, months = Math.round(Math.pow(c.severity / 10, 2.05) * 1.9 * (1.25 - c.mercy / 180) * (1 + (p.record?.length ?? 0) * 0.25) * (admitted ? 0.8 : 1) * kids);
  (p.record ??= []).push({ crime: c.crime, year: w.year, years: Math.round(months / 1.2) / 10 });
  p.reputation.trust = clamp(p.reputation.trust - c.severity * 0.25); p.reputation.fear = clamp(p.reputation.fear + c.severity * 0.08);
  const judge = w.people[c.judgeId].name;
  if (months < 7) { const fine = Math.min(p.cash * 0.5, c.severity * 160 * Math.max(0.3, wealth(w))); p.cash -= fine; p.energy = Math.max(0, p.energy - 25); return yes(`Judge ${judge} looks over her glasses. A fine of ${money(fine)}, and two hundred hours picking up litter.`.replace("her", w.people[c.judgeId].sex === "f" ? "her" : "his")); }
  p.jail = { crime: c.crime, monthsLeft: months, total: months, behaviour: 50, respect: 10, security: c.severity > 72 ? "maximum" : c.severity > 40 ? "medium" : "open", since: w.year };
  p.job = undefined; if (p.career && p.id !== w.country.leaderId) p.career = undefined; p.salary = 0; p.happiness = clamp(p.happiness - 25);
  report(w, `${p.name} jailed for ${months >= 24 ? `${Math.round(months / 12)} years` : `${months} months`} for ${c.crime}`, [p.id], "scandal");
  return no(`Judge ${judge}: "${months >= 24 ? `${Math.round(months / 12)} years` : `${months} months`}. Take them down." The door's green. You remember that, later.`);
}
export function appeal(w: World, p: Person): Result {
  const c = [...state(w).cases].reverse().find((x) => x.accusedId === p.id && x.stage === "closed");
  if (!p.jail || !c || c.appeal) return no("Your lawyer's stopped answering.");
  c.appeal = true; if (!spend(w, p, 6_000 * Math.max(0.3, wealth(w)))) return no("You can't pay for an appeal.");
  if (rand(w) < 0.12 + (c.guilty ? 0 : 0.35) + (c.lawyer?.skill ?? 0) / 500) { release(w, p, "wins an appeal and walks free"); p.record = p.record?.slice(0, -1); return yes("Three judges, one sentence. \"The conviction is quashed.\""); }
  return no("\"We see no error in law.\" It takes them four minutes.");
}

// ---------- Prison ----------

export type Inside = "work" | "study" | "gym" | "library" | "makeFriends" | "joinGang" | "keepHeadDown" | "fightBack" | "writeHome" | "rehab" | "riot" | "escape" | "bribeGuard" | "snitch" | "parole";
export function inside(w: World, p: Person, what: Inside, won?: boolean): Result {
  const j = p.jail;
  if (!j) return no("You're a free person. Enjoy it.");
  if (!["parole", "escape"].includes(what)) { if (w.life!.insideActs >= 8) return no("Lights out. Tomorrow's the same day again."); w.life!.insideActs++; }
  const grow = (k: keyof Person["apt"], n: number) => { p.apt[k] = clamp(p.apt[k] + n * (1 - p.apt[k] / 120)); };
  switch (what) {
    case "work": j.behaviour = clamp(j.behaviour + 4); p.cash += 40; return yes(pick(w, ["You fold nine hundred pillowcases.", "The kitchen's hot, and nobody bothers you there."]));
    case "study": j.behaviour = clamp(j.behaviour + 5); grow("brains", 2); p.education.grade = clamp(p.education.grade + 2); return yes("A teacher comes on Thursdays. She never asks what you did.");
    case "gym": grow("fitness", 2.5); j.respect = clamp(j.respect + 3); return yes("Rusty weights, broken mirror. You count time in push-ups.");
    case "library": grow("brains", 1.5); p.happiness = clamp(p.happiness + 3); return yes("Someone's torn out the last page. You make up your own.");
    case "makeFriends": j.respect = clamp(j.respect + 5); p.happiness = clamp(p.happiness + 3); grow("people", 1); return yes("He's been here nineteen years. He makes tea in a sock. It's good tea.");
    case "joinGang": if (j.gang) return no("You already belong to someone."); if (j.respect < 22) return no("They look you up and down. \"Come back when you're somebody.\""); j.gang = pick(w, ["the Kitchen", "Block C", "the Saints"]); j.respect = clamp(j.respect + 18); j.behaviour = clamp(j.behaviour - 12); return yes(`You're with ${j.gang} now. Nobody takes your bread any more. You owe them for that.`);
    case "keepHeadDown": j.behaviour = clamp(j.behaviour + 6); return yes("Yes, boss. No, boss. The days go.");
    case "fightBack": { const win = p.apt.fitness + j.respect * 0.4 + between(w, -25, 25) > 55; j.behaviour = clamp(j.behaviour - 16); j.respect = clamp(j.respect + (win ? 16 : 3)); p.health = clamp(p.health - (win ? 5 : 16)); if (rand(w) < 0.3) j.monthsLeft += 3; return win ? yes("It's over in nine seconds. Nobody sits in your seat again.") : no("You wake up in the medical wing."); }
    case "writeHome": for (const id of [...p.parentIds, ...p.childIds, ...(p.partnerId ? [p.partnerId] : [])]) { const o = w.people[id]; if (o.alive) like(o, p, 5); } p.happiness = clamp(p.happiness + 4); return yes("Four pages. You leave out most of it.");
    case "rehab": j.behaviour = clamp(j.behaviour + 9); if (w.life) w.life.karma = clamp(w.life.karma + 5); p.traits.morals = clamp(p.traits.morals + 4); p.happiness = clamp(p.happiness + 2); return yes("You sit across from someone it happened to. Not your victim. Someone's. You listen.");
    case "riot": { j.behaviour = clamp(j.behaviour - 35); if (won ?? rand(w) < 0.35) { j.respect = clamp(j.respect + 30); return yes("For six hours, the building belongs to you. They agree to better food."); } j.monthsLeft += 12; p.health = clamp(p.health - 14); return no("Smoke, shields, a year on your sentence."); }
    case "escape": { if (won ?? rand(w) < (j.security === "open" ? 0.3 : j.security === "medium" ? 0.14 : 0.05)) { release(w, p, "escapes from prison"); charge(w, p, "escaping from custody", 45, 45, true); p.reputation.fame = clamp(p.reputation.fame + 12); return yes("Cold air. A field. A dog, a long way off. Run."); } j.monthsLeft += 18; j.behaviour = 5; j.security = "maximum"; return no("The torch finds you halfway up the fence. Eighteen more months."); }
    case "bribeGuard": { if (!spend(w, p, 2_500 * Math.max(0.3, wealth(w)))) return no("He looks at your empty hands."); if (rand(w) < 0.3) { j.monthsLeft += 4; return no("New guard. Honest one. Bad luck."); } p.happiness = clamp(p.happiness + 10); j.respect = clamp(j.respect + 6); return yes("A phone, a proper pillow, and fried chicken on Sundays."); }
    case "snitch": j.monthsLeft = Math.max(1, Math.round(j.monthsLeft * 0.75)); j.respect = clamp(j.respect - 40); if (rand(w) < 0.4) p.health = clamp(p.health - 25); return yes("A quarter off your time. From now on, you eat with your back to the wall.");
    case "parole": { if (j.monthsLeft > j.total * 0.6) return no("Too soon. Come back when you've done nearly half."); if (w.life!.paroleYear === w.year) return no("They've heard you this year."); w.life!.paroleYear = w.year; if (j.behaviour + p.reputation.trust * 0.3 + between(w, -15, 15) > 74) { release(w, p, "is released on parole"); return yes("They ask if you're sorry. You take a long time to answer, and it's the right amount of time."); } return no("\"Not this year.\" Stamp. Next."); }
  }
}
export function release(w: World, p: Person, how: string) { p.jail = undefined; p.energy = 60; p.happiness = clamp(p.happiness + 25); report(w, `${p.name} ${how}`, [p.id], "career", 60); if (p.home?.kind === "rent") p.home = { ...p.home, kind: p.parentIds.some((id) => w.people[id].alive) ? "family" : "street", rent: 0 }; }

// ---------- Lawsuits ----------

export type Reason = "unfairDismissal" | "slander" | "injury" | "unpaidWork" | "brokenPromise" | "divorceMoney";
const WHY: Record<Reason, string> = { unfairDismissal: "unfair dismissal", slander: "slander", injury: "an injury", unpaidWork: "unpaid work", brokenPromise: "a broken contract", divorceMoney: "money from the divorce" };
export function sue(w: World, p: Person, otherId: ID, reason: Reason): Result {
  const o = w.people[otherId];
  if (!o?.alive || o.id === p.id || p.age < 18 || p.jail) return no("You can't sue them.");
  if (state(w).suits.some((s) => s.otherId === otherId)) return no("You're already in court with them.");
  const cost = 2_500 * Math.max(0.3, wealth(w));
  if (!spend(w, p, cost)) return no(`A lawyer wants ${money(cost)} to start.`);
  const amount = Math.round(Math.min(o.cash * 0.3 + 2_000, between(w, 8_000, 300_000) * Math.max(0.3, wealth(w))));
  state(w).suits.push({ id: newId(w, "suit"), otherId, name: o.name, reason: WHY[reason], amount, mineToWin: true, strength: between(w, 15, 75) + (reason === "slander" && (o.relationships[p.id] ?? 0) < -30 ? 15 : 0), lawyer: 40 });
  like(o, p, -45); remember(w, o, p, "You took me to court", -18);
  return yes(`A man in a raincoat hands ${o.name} an envelope. ${money(amount)}, for ${WHY[reason]}.`);
}
export function sued(w: World, name: string, reason: string, amount: number, strength: number, otherId?: ID) { if (state(w).suits.length > 4) return; state(w).suits.push({ id: newId(w, "suit"), otherId, name, reason, amount: Math.round(amount), mineToWin: false, strength, lawyer: 10 }); email(w, name, "Legal claim", `We're claiming ${money(amount)} for ${reason}. You have until the end of the year.`); }
export function handleSuit(w: World, p: Person, suitId: ID, how: "settle" | "fight" | "drop"): Result {
  const s = state(w), x = s.suits.find((q) => q.id === suitId), o = x?.otherId ? w.people[x.otherId] : undefined;
  if (!x) return no("That one's over.");
  const end = () => { s.suits = s.suits.filter((q) => q !== x); };
  if (how === "drop") { if (!x.mineToWin) return no("It isn't yours to drop."); end(); return yes("You let it go. It's surprising how good that feels."); }
  if (how === "settle") { const n = x.amount * (x.mineToWin ? 0.35 : 0.5); if (x.mineToWin) { p.cash += n; if (o) o.cash = Math.max(0, o.cash - n); } else if (!spend(w, p, n)) return no(`They'd settle for ${money(n)}.`); end(); return yes(`Settled for ${money(n)}. Nobody admits anything.`); }
  if (!spend(w, p, 6_000 * Math.max(0.3, wealth(w)))) return no("You can't afford a day in court.");
  end();
  const win = between(w, 0, 100) < (x.mineToWin ? x.strength + 12 : 100 - x.strength + 12) - (50 - p.reputation.trust) * 0.2;
  if (x.mineToWin) { if (!win) return no("\"Claim dismissed.\" You pay both sets of lawyers with your eyes."); p.cash += x.amount; if (o) o.cash = Math.max(0, o.cash - x.amount); report(w, `${p.name} wins ${money(x.amount)} in court`, [p.id], "business", 60); return yes(`The judge agrees with you. ${money(x.amount)}.`); }
  if (win) return yes("The judge calls it \"imaginative\". Case closed.");
  if (!spend(w, p, x.amount) && p.bank) p.bank.arrears += x.amount; return no(`You lose. ${money(x.amount)}, plus costs.`);
}

export function answerLaw(w: World, p: Person, kind: string, choice: number): Result | undefined {
  const d = p.driving;
  if (kind === "speeding" && d) {
    if (choice === 0) { d.points += 3; const f = 90 * Math.max(0.3, wealth(w)); if (!spend(w, p, f) && p.bank) p.bank.arrears += f; if (d.points >= 12) { d.licence = false; d.points = 0; d.bannedUntil = w.year + 1; return no("Twelve points. That's your licence gone for a year."); } return yes(`Three points and ${money(f)}. "Slow down."`); }
    if (choice === 1) { if (p.apt.people + between(w, -30, 30) > 62) return yes("Somehow you end up talking about his daughter's wedding. He lets you go."); d.points += 6; return no("Six points. You could've had three."); }
    if (rand(w) < 0.25 + w.country.corruption * 0.012) { if (w.life) w.life.karma = clamp(w.life.karma - 2); p.cash = Math.max(0, p.cash - 30); return yes("The note's gone when he hands the licence back. \"Drive safely.\""); }
    charge(w, p, "bribing an officer", 28, 72, true); return no("\"Step out of the car, please.\"");
  }
  const c = myCase(w);
  if (kind === "arrest" && c) {
    if (choice === 0) { c.proof = clamp(c.proof - 6); return yes("You say one word, eleven times. Lawyer."); }
    if (choice === 1) { c.confessed = c.guilty; c.severity *= c.guilty ? 0.75 : 0.9; c.proof = clamp(c.proof + (c.guilty ? 20 : -8)); return yes(c.guilty ? "You tell them. The detective stops writing, and just listens." : "You tell them exactly where you were. They check. It holds."); }
    if (choice === 2) { const ok = p.apt.people + between(w, -30, 30) > 58; c.proof = clamp(c.proof + (ok ? -14 : 14)); return ok ? yes("You almost believe it yourself.") : no("They play you a recording. It's your voice."); }
    const o = pick(w, adults(w).filter((x) => x.id !== p.id)); like(o, p, -60); remember(w, o, p, "You gave my name to the police", -28); c.proof = clamp(c.proof - 10); if (w.life) w.life.karma = clamp(w.life.karma - 10); return yes(`You say ${o.name}. It just comes out.`);
  }
}

function monthly(w: World) {
  const p = w.people[w.playerId], s = state(w);
  if (!p.alive) return;
  if (p.jail && --p.jail.monthsLeft <= 0) release(w, p, "is released from prison");
  const c = myCase(w);
  if (!c) return;
  if (c.stage === "watching") {
    // Detectives get there, or they don't.
    c.proof = clamp(c.proof + between(w, -3.5, 3) + (w.country.quality.police - 45) * 0.05 + (w.people[c.detectiveId].apt.brains - 50) * 0.02);
    if (c.proof > 58) arrest(w, p, c); else if (c.proof < 4 || w.year - c.opened > 6) c.stage = "closed";
  } else if (c.stage === "arrested" && !w.town!.todo.some((t) => t.kind === "arrest" || t.kind === "court")) decide(w, "court", `Court date. The ${c.crime} case. ${c.lawyer ? `${c.lawyer.name} straightens your collar.` : "You don't have a lawyer."} How do you plead?`, ["Guilty", "Not guilty", "Ask for a deal"]);
  s.suits = s.suits.slice(-5);
}
hooks.month.push(monthly);

/** When a secret comes out, some of them are crimes. */
const CRIMINAL: Record<string, number> = { "tax fraud": 46, "insider trading": 52, "money laundering": 58, "bribing officials": 48, "stealing from a client trust": 66, "embezzling from their employer": 58, "rigging an election": 78, "taking kickbacks": 60, "hiding money offshore": 40, "taking illegal campaign money": 46, "bribing police": 44, "buying political favours": 45, "covering up fraud at work": 42, "threatening a tenant": 26, "running from the draft": 24, "buying fake streams": 8 };
hooks.exposed = (w: World, x: Secret) => {
  const p = w.people[x.ownerId], sev = CRIMINAL[x.act];
  if (!sev || !p.alive) return;
  if (p.id === w.playerId) return charge(w, p, x.act, sev, clamp(48 + x.evidence * 0.3), true);
  // Everyone else goes through the same courts, off screen. Leaders and royals face politics instead.
  if (p.id === w.country.leaderId || w.royal?.members.includes(p.id) || p.career || rand(w) < 0.4) return;
  const months = Math.round(Math.pow(sev / 10, 2) * between(w, 0.8, 2));
  p.jail = { crime: x.act, monthsLeft: months, total: months, behaviour: 50, respect: 20, security: "medium", since: w.year }; p.job = undefined; p.salary = 0; (p.record ??= []).push({ crime: x.act, year: w.year, years: Math.round(months / 12) });
  report(w, `${p.name} jailed for ${x.act}`, [p.id], "scandal");
};
export function tickJustice(w: World) {
  for (const p of adults(w)) if (p.jail && p.id !== w.playerId && (p.jail.monthsLeft -= 12) <= 0) { p.jail = undefined; p.salary = 9_000 * wealth(w); }
  const p = w.people[w.playerId]; if (w.life) w.life.insideActs = 0; if (p.driving && p.driving.points > 0) p.driving.points = Math.max(0, p.driving.points - 2);
}
