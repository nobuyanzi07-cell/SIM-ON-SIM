// Getting hired, office life, promotion, discipline and retirement. Works for every career with path "job".
import {
  Aptitude, ID, Person, Result, World, adults, between, canPay, clamp, no, newId, pay, parentsOf, pick, rand, report,
  shadyDeal, spendEnergy, wealth, willingness, yes,
} from "./engine";
import { Career, Field, LADDERS, careerById, careerExists, jobCareers, payAt, titleAt } from "./catalog";
import { bestDegree, hasLicence, LICENCES, strikeOff } from "./education";

// ---------- Types ----------

export type Culture = "cutthroat" | "family" | "by the book" | "creative chaos";
export interface Employer { id: ID; name: string; field: Field; prestige: number; culture: Culture; mood: number }
export type ContractType = "permanent" | "fixedTerm" | "partTime" | "casual" | "apprenticeship" | "commission";
export const CONTRACTS: Record<ContractType, { pay: number; freeTime: number; years?: number; secure: boolean; about: string }> = {
  permanent: { pay: 1, freeTime: 60, secure: true, about: "Steady, with notice, bonus and pension" },
  fixedTerm: { pay: 1.15, freeTime: 60, years: 2, secure: false, about: "Pays more, ends after two years" },
  partTime: { pay: 0.55, freeTime: 82, secure: true, about: "Half the pay, most of your life back" },
  casual: { pay: 0.65, freeTime: 78, secure: false, about: "No guaranteed hours, first to go in a bad year" },
  apprenticeship: { pay: 0.6, freeTime: 52, years: 2, secure: true, about: "Low pay, no qualification needed, you leave with one" },
  commission: { pay: 0.5, freeTime: 58, secure: true, about: "Low base, huge bonus if you deliver" },
};
export interface Vacancy { id: ID; careerId: string; employerId: ID; rung: number; contract: ContractType; pay: number; rivals: number }
export interface Terms { salary: number; bonus: number; pensionMatch: number; contract: ContractType }
export interface Interview {
  vacancy: Vacancy; asked: { question: string; options: string[] }[]; styles: Style[][]; step: number; score: number;
  rivalId?: ID; lied: boolean; offer?: Terms; patience: number;
}
type Style = "bold" | "humble" | "team" | "exact" | "original";

export interface Job {
  careerId: string; employerId: ID; rung: number; contract: ContractType; bonus: number; pensionMatch: number;
  yearsLeft?: number; freeTime: number; since: number; rungSince: number;
  effort: number; // built up through the year, judged at the review
  strikes: number; bossId?: ID; colleagues: ID[]; lastReview?: Review; lied: boolean;
}
export interface Review { year: number; score: number; verdict: string; bonusPaid: number }
export interface Situation { id: ID; kind: SituationKind; text: string; options: string[]; personId?: ID }
type SituationKind = "stolenCredit" | "bossFraud" | "headhunter" | "mistake" | "rumour" | "hearing" | "layoffs" | "mentor";
export interface Assignment { id: ID; text: string; difficulty: number; apt: Aptitude; win: string; lose: string; effect?: Effect; targetId?: ID }
type Effect = "expose" | "arrest" | "defend" | "treat" | "growth" | "health" | "schools" | "police" | "fame";
export interface JobState {
  employers: Record<ID, Employer>; vacancies: Vacancy[]; interview?: Interview; situations: Situation[]; assignments: Assignment[];
  rejected: Record<ID, number>; // employers who won't see you again until this year
}

const state = (w: World) => w.jobs!;
const CALLED: Record<string, string> = { music: "Musician", screen: "Actor", politics: "Politician", football: "Footballer", coach: "Football coach", royal: "Royal", space: "Astronaut", employee: "Works for a family", fund: "Fund manager" };
export const jobTitle = (p: Person) => p.job ? titleAt(careerById(p.job.careerId), p.job.rung) : p.career ? CALLED[p.career] ?? p.career[0].toUpperCase() + p.career.slice(1) : p.age < 5 ? "Small child" : p.age < 18 ? "Schoolchild" : p.pension.retired ? "Retired" : p.education.enrolled ? "Student" : "Between jobs";
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const aptitudeFor = (p: Person, c: Career) => c.apt.reduce((s, a) => s + p.apt[a], 0) / c.apt.length * 0.65 + p.talent * 0.35;

/** What's stopping you, if anything. Null means you qualify. */
export function missingFor(p: Person, c: Career, rung: number, contract: ContractType = "permanent"): string | null {
  if (contract !== "apprenticeship" && c.level && !bestDegree(p, c.subjects, c.level))
    return `${["", "a certificate", "a diploma", "a degree", "a master's", "a professional degree or doctorate"][c.level]} in ${c.subjects.join(" or ")}`;
  if (c.licence && rung >= c.licenceFrom && !hasLicence(p, c.licence)) return LICENCES[c.licence].name.toLowerCase();
  const years = Math.max(0, rung * 2 - 1);
  if ((p.experience[c.field] ?? 0) < years) return `${years} years of ${c.field} experience`;
  return null;
}

// ---------- Finding work ----------

function makeVacancy(w: World, c: Career, rung?: number): Vacancy {
  const employer = pick(w, Object.values(state(w).employers).filter((e) => e.field === c.field));
  const roll = rand(w);
  const level = Math.min(LADDERS[c.field].length - 1, rung ?? (roll < 0.55 ? 0 : roll < 0.8 ? 1 : roll < 0.93 ? 2 : 3));
  const kinds: ContractType[] = ["permanent", "permanent", "permanent", "fixedTerm", "partTime", "casual"];
  if (/Sales|Agent|Broker|Trader|Promoter/.test(c.name)) kinds.push("commission", "commission", "commission");
  if (level === 0 && c.level <= 2 && !(c.licence && c.licenceFrom === 0)) kinds.push("apprenticeship", "apprenticeship");
  const contract = pick(w, kinds);
  return {
    id: newId(w, "v"), careerId: c.id, employerId: employer.id, rung: level, contract, rivals: Math.floor(between(w, 2, 9 + employer.prestige / 12)),
    pay: Math.round(payAt(c, level) * (0.8 + employer.prestige / 250) * CONTRACTS[contract].pay * between(w, 0.92, 1.08) * wealth(w)),
  };
}
/** Look for openings in one career. The job board also refreshes by itself every year. */
export function searchJobs(w: World, p: Person, careerId: string): Result & { found: Vacancy[] } {
  const c = careerById(careerId);
  if (!c || c.path !== "job") return { ...no("That career isn't found on a job board."), found: [] };
  if (!careerExists(w.tech?.known, c.id)) return { ...no("Nobody's invented that job yet."), found: [] };
  if (!spendEnergy(w, p, 3)) return { ...no("You can't face another job site today."), found: [] };
  const reach = Math.min(LADDERS[c.field].length - 1, Math.floor(((p.experience[c.field] ?? 0) + 1) / 2));
  const found = [makeVacancy(w, c, 0), makeVacancy(w, c, reach), makeVacancy(w, c)];
  state(w).vacancies.push(...found);
  return { ...yes(`${found.length} openings for ${c.name}.`), found };
}

const QUESTIONS: { q: string; options: [string, Style][] }[] = [
  { q: "Tell me about yourself.", options: [["I'm the best person you'll see today", "bold"], ["I learn fast and I listen", "humble"], ["Let me walk you through my record, year by year", "exact"]] },
  { q: "Why should we hire you?", options: [["Because your competitors will if you don't", "bold"], ["I make the people around me better", "team"], ["I do it differently, and it works", "original"]] },
  { q: "What's your biggest weakness?", options: [["Delegating. I'm working on it with my team", "team"], ["I double-check everything twice", "exact"], ["Honestly? Mornings", "humble"]] },
  { q: "Tell me about a time you failed.", options: [["I lost a client, and I called them back a year later and won them", "bold"], ["I got it wrong, said so, and fixed it", "humble"], ["The idea was too early. I'd do it again", "original"]] },
  { q: "How do you handle conflict at work?", options: [["Coffee first, then talk", "team"], ["I follow the process and write it down", "exact"], ["I say it to their face", "bold"]] },
  { q: "Where do you see yourself in five years?", options: [["In your chair", "bold"], ["Here, leading people I trained", "team"], ["Somewhere that doesn't exist yet", "original"]] },
  { q: "You find a mistake in your boss's work an hour before deadline. What do you do?", options: [["Fix it and tell them after", "original"], ["Tell them privately, right away", "humble"], ["Flag it in writing, with the correction", "exact"]] },
  { q: "What do you know about us?", options: [["Your last three annual reports, and page 40 worries me", "exact"], ["That your people stay. I want to know why", "team"], ["Enough to know what I'd change first", "bold"]] },
];
const TASTE: Record<Culture, Record<Style, number>> = {
  cutthroat: { bold: 10, original: 4, exact: 4, humble: -4, team: -2 },
  family: { team: 10, humble: 7, exact: 2, original: 1, bold: -6 },
  "by the book": { exact: 10, humble: 5, team: 4, bold: -4, original: -6 },
  "creative chaos": { original: 10, bold: 5, team: 4, humble: 2, exact: -5 },
};

/** Ask around before the interview. Knowing the culture tells you how to answer. */
export function researchEmployer(w: World, p: Person, employerId: ID): Result {
  const e = state(w).employers[employerId];
  if (!e) return no("Never heard of them.");
  if (!spendEnergy(w, p, 3)) return no("Too tired to dig.");
  return yes({
    cutthroat: `${e.name}: people brag, and the loudest one gets promoted.`,
    family: `${e.name}: birthday cakes, long lunches, and nobody likes a show-off.`,
    "by the book": `${e.name}: there's a form for requesting forms. They love detail.`,
    "creative chaos": `${e.name}: beanbags and broken deadlines. They want ideas, not manners.`,
  }[e.culture]);
}

function beginInterview(w: World, p: Person, v: Vacancy, head: number, lied: boolean): Interview {
  const pool = [...QUESTIONS], chosen: typeof QUESTIONS = [];
  while (chosen.length < 3) chosen.push(...pool.splice(Math.floor(rand(w) * pool.length), 1));
  const rival = pick(w, adults(w).filter((o) => o.id !== p.id && !o.career));
  return (state(w).interview = {
    vacancy: v, asked: chosen.map((q) => ({ question: q.q, options: q.options.map((o) => o[0]) })),
    styles: chosen.map((q) => q.options.map((o) => o[1])), step: 0, score: head, rivalId: rival?.id, lied, patience: 2,
  });
}

/** `cv`: honest, polished (safe, small lift) or lies (hides missing qualifications, and becomes a secret). */
export function apply(w: World, p: Person, vacancyId: ID, cv: "honest" | "polished" | "lies" = "honest"): Result {
  const s = state(w), v = s.vacancies.find((x) => x.id === vacancyId);
  if (!v) return no("That job's gone.");
  if (p.career) return no(`Leave ${p.career} first.`);
  if (p.age < 16) return no("You're too young.");
  if (p.jail) return no("They don't interview through glass.");
  if (p.education.enrolled && !["partTime", "casual"].includes(v.contract)) return no("You're studying. Look for part-time or casual work.");
  if (s.interview) return no("Finish your current interview first.");
  if ((s.rejected[v.employerId] ?? 0) > w.year) return no("They asked you to wait before applying again.");
  if (!spendEnergy(w, p, cv === "polished" ? 6 : 4)) return no("You can't write another cover letter this year.");
  const c = careerById(v.careerId), e = s.employers[v.employerId];
  s.vacancies = s.vacancies.filter((x) => x !== v);
  const missing = missingFor(p, c, v.rung, v.contract);
  if (missing && cv !== "lies") return no(`Rejected without an interview. They want ${missing}.`);
  if (cv === "lies") {
    if (missing && c.licence && ["medical", "pilot", "dental"].includes(c.licence) && rand(w) < 0.8) {
      p.reputation.heat = clamp(p.reputation.heat + 15);
      return no("They checked the register. You're lucky they only hung up.");
    }
    if (missing && rand(w) < 0.2 + e.prestige / 250) { s.rejected[e.id] = w.year + 4; return no("They called your references. There were no references."); }
  }
  const degree = bestDegree(p, c.subjects);
  const head = (degree ? degree.prestige * 0.15 + degree.score * 0.15 : p.education.grade * 0.22) + aptitudeFor(p, c) * 0.3 +
    (p.standing[c.field] ?? 0) * 0.25 + p.connections * 0.15 + Math.min(12, (p.experience[c.field] ?? 0) * 1.5) + (cv === "polished" ? 4 : cv === "lies" ? 10 : 0);
  const bar = 22 + e.prestige * 0.22 + v.rivals * 0.6 - (v.contract === "apprenticeship" ? 10 : 0) - (c.level ? 0 : 6) + v.rung * v.rung * 2;
  const convicted = (p.record ?? []).filter((r) => w.year - r.year < 12).length;
  if (convicted && cv !== "lies" && rand(w) < 0.25 + convicted * 0.15 + (c.licence ? 0.25 : 0)) return no("They ran a background check. The call's polite, and short.");
  if (p.reputation.heat > 50 || head + between(w, -8, 8) < bar) return no(`${v.rivals + 1} people applied. You didn't make the shortlist.`);
  const i = beginInterview(w, p, v, head - bar, cv === "lies" && !!missing);
  return yes(`Interview at ${e.name}. First question: ${i.asked[0].question}`);
}

/** Someone who loves you, or owes you, makes a call. Works best for rich kids. */
export function pullStrings(w: World, p: Person, careerId: string): Result {
  const c = careerById(careerId);
  if (!c || c.path !== "job" || !careerExists(w.tech?.known, c.id)) return no("Nobody can call in that favour.");
  const helper = [...parentsOf(w, p), ...adults(w).filter((o) => (o.relationships[p.id] ?? 0) > 60)]
    .filter((o) => o.alive && o.connections > 60).sort((a, b) => b.connections - a.connections)[0];
  if (!helper) return no("You don't know anyone who can make that call.");
  if (c.licence && c.licenceFrom === 0 && !hasLicence(p, c.licence)) return no("Not even they can get you past the licence.");
  if (p.career || state(w).interview) return no("Clear your diary first.");
  if (!spendEnergy(w, p, 4)) return no("You're too tired to be charming.");
  const v = makeVacancy(w, c, Math.min(1, LADDERS[c.field].length - 1));
  v.contract = "permanent";
  v.pay = Math.round(payAt(c, v.rung) * 1.1 * wealth(w));
  const i = beginInterview(w, p, v, 60, false);
  i.step = 3;
  i.offer = termsFor(w, v);
  helper.relationships[p.id] = clamp((helper.relationships[p.id] ?? 0) - 10, -100, 100);
  p.standing[c.field] = clamp((p.standing[c.field] ?? 10) - 8);
  return yes(`${helper.name} makes one phone call. The interview lasts four minutes. They offer ${i.offer.salary.toLocaleString()}.`);
}

const termsFor = (w: World, v: Vacancy): Terms => ({
  salary: v.pay, contract: v.contract, pensionMatch: v.contract === "casual" ? 0 : between(w, 0.03, 0.08),
  bonus: v.contract === "commission" ? 1.2 : ["casual", "apprenticeship"].includes(v.contract) ? 0 : between(w, 0.03, 0.15),
});

export function answer(w: World, p: Person, option: number): Result {
  const s = state(w), i = s.interview;
  if (!i || i.step >= 3) return no("Nobody's asking you anything.");
  const style = i.styles[i.step][option];
  if (!style) return no("Pick one of the answers.");
  const e = s.employers[i.vacancy.employerId];
  const points = TASTE[e.culture][style] + (p.apt.people - 50) * 0.06 + between(w, -2, 2);
  i.score += points;
  i.step++;
  const face = points > 6 ? "They write something down and smile." : points > 0 ? "A nod." : "Silence. Someone looks at the clock.";
  if (i.step < 3) return yes(`${face} Next: ${i.asked[i.step].question}`);
  const rival = i.rivalId ? w.people[i.rivalId] : undefined;
  const best = between(w, 4, 14) + i.vacancy.rivals * 0.7;
  if (i.score < best) {
    s.interview = undefined;
    s.rejected[e.id] = w.year + 1;
    if (rival && rand(w) < 0.4) { like(p, rival, -10); return no(`${face} A week later: "We went with ${rival.name}."`); }
    return no(`${face} A week later: "We've decided to go in another direction."`);
  }
  i.offer = termsFor(w, i.vacancy);
  i.patience = i.score > best + 15 ? 3 : 2;
  return yes(`${face} They want you. ${i.offer.salary.toLocaleString()} a year, ${Math.round(i.offer.bonus * 100)}% bonus, ${i.vacancy.contract}.`);
}

/** Ask for more. Every ask costs patience, and greedy asks can kill the offer. */
export function negotiateOffer(w: World, p: Person, ask: Partial<Pick<Terms, "salary" | "bonus" | "pensionMatch">>): Result {
  const s = state(w), i = s.interview, o = i?.offer;
  if (!i || !o) return no("There's no offer on the table.");
  const greed = ((ask.salary ?? o.salary) / o.salary - 1) * 100 + ((ask.bonus ?? o.bonus) - o.bonus) * 60 + ((ask.pensionMatch ?? o.pensionMatch) - o.pensionMatch) * 80;
  if (!Number.isFinite(greed) || greed <= 0) return no("That's not asking for more.");
  i.patience--;
  const leverage = 6 + i.score * 0.4 + (p.apt.people - 50) * 0.1 + (p.job ? 6 : 0) + (p.standing[careerById(i.vacancy.careerId).field] ?? 0) * 0.12;
  if (greed <= leverage + between(w, -4, 6)) {
    Object.assign(o, ask);
    return yes(`"Fine." ${Math.round(o.salary).toLocaleString()} a year, ${Math.round(o.bonus * 100)}% bonus.`);
  }
  if (i.patience <= 0) { s.interview = undefined; return no("They withdraw the offer. You hear them sigh before they hang up."); }
  return no("\"That's above our range.\" They'll hear you out once more.");
}

export function acceptOffer(w: World, p: Person): Result {
  const s = state(w), i = s.interview;
  if (!i?.offer) return no("There's no offer to accept.");
  if (p.job) leave(w, p);
  const { vacancy: v, offer: o } = i, c = careerById(v.careerId), e = s.employers[v.employerId];
  const pool = adults(w).filter((x) => x.id !== p.id && !x.career && x.age < 66 && x.citizenOf.includes(w.country.code)), team: Person[] = [];
  while (team.length < 5 && pool.length) team.push(...pool.splice(Math.floor(rand(w) * pool.length), 1));
  const boss = team.sort((a, b) => b.age - a.age)[0];
  p.job = {
    careerId: c.id, employerId: e.id, rung: v.rung, contract: o.contract, bonus: o.bonus, pensionMatch: o.pensionMatch, yearsLeft: CONTRACTS[o.contract].years,
    freeTime: CONTRACTS[o.contract].freeTime, since: w.year, rungSince: w.year, effort: 0, strikes: 0, bossId: boss?.id, colleagues: team.slice(1).map((x) => x.id), lied: i.lied,
  };
  p.energy = Math.min(p.energy, p.job.freeTime);
  p.salary = o.salary;
  p.pension.retired = false;
  p.standing[c.field] ??= 10;
  if (i.lied) shadyDeal(w, p, "lying on a CV", 0, 45);
  s.interview = undefined;
  makeAssignments(w, p);
  report(w, `${p.name} joins ${e.name} as ${titleAt(c, v.rung)}`, [p.id], "career", 50 + e.prestige * 0.2);
  return yes(`You start at ${e.name}. Your boss is ${boss?.name ?? "never around"}.`);
}
export function declineOffer(w: World): Result {
  if (!state(w).interview) return no("There's nothing to decline.");
  state(w).interview = undefined;
  return yes("You turn it down.");
}
function leave(w: World, p: Person) {
  p.job = undefined;
  p.salary = 0;
  state(w).assignments = [];
  state(w).situations = [];
}
export function resign(w: World, p: Person, style: "gracious" | "spectacular"): Result {
  if (!p.job) return no("You don't have a job to quit.");
  const field = careerById(p.job.careerId).field;
  const boss = p.job.bossId ? w.people[p.job.bossId] : undefined;
  if (style === "gracious") { p.standing[field] = clamp((p.standing[field] ?? 0) + 3); leave(w, p); return yes("Cake, a card, and a promise to stay in touch."); }
  if (boss) like(boss, p, -40);
  p.standing[field] = clamp((p.standing[field] ?? 0) - 12);
  p.reputation.fame = clamp(p.reputation.fame + 2);
  leave(w, p);
  report(w, `${p.name} quits in a company-wide email`, [p.id], "career", 45);
  return yes("Reply all. No regrets until about Thursday.");
}

// ---------- At work ----------

const busy = (w: World, p: Person, n: number) => !spendEnergy(w, p, n);
export function workHard(w: World, p: Person): Result {
  if (!p.job) return no("You don't have a job.");
  if (busy(w, p, 14)) return no("You're burnt out for the year.");
  p.job.effort += 9 + aptitudeFor(p, careerById(p.job.careerId)) * 0.05;
  return yes("Last one out of the building again.");
}
const teammate = (w: World, p: Person, id: ID) => p.job && [p.job.bossId, ...p.job.colleagues].includes(id) && w.people[id].alive ? w.people[id] : undefined;

export function officeMove(w: World, p: Person, colleagueId: ID, move: "lunch" | "help" | "flatter" | "takeCredit" | "sabotage" | "report"): Result {
  const o = teammate(w, p, colleagueId), j = p.job!;
  if (!o) return no("They don't work with you.");
  if (busy(w, p, 6)) return no("You're out of energy for people.");
  const boss = j.bossId ? w.people[j.bossId] : undefined;
  switch (move) {
    case "lunch": like(o, p, clamp(10 + (p.apt.people - 50) * 0.12, 3, 18)); like(p, o, 8); return yes(`Lunch with ${o.name}. You learn who really runs this place.`);
    case "help": like(o, p, 18); j.effort += 2; return yes(`You stay late on ${o.name}'s project. They won't forget it.`);
    case "flatter":
      if (o.id !== j.bossId) return no("Save it for the boss.");
      like(o, p, o.traits.morals > 65 ? -3 : 12);
      return yes(o.traits.morals > 65 ? `${o.name} sees right through it.` : `${o.name} thinks you have excellent judgement.`);
    case "takeCredit":
      if (o.id === j.bossId) return no("Not from your own boss.");
      j.effort += 14; like(o, p, -30);
      if (rand(w) < 0.25) { if (boss) like(boss, p, -20); return no(`${o.name} had the emails. Everyone knows now.`); }
      return yes(`Your name's on ${o.name}'s work, and it looks good there.`);
    case "sabotage":
      if (o.id === j.bossId) return no("That's how people disappear.");
      shadyDeal(w, p, "sabotaging a colleague", 0, 30); like(o, p, -15);
      j.colleagues = j.colleagues.filter((id) => id !== o.id);
      return yes(`A file goes missing. ${o.name} is moved to another floor.`);
    case "report": {
      const dirt = Object.values(w.secrets).find((s) => s.ownerId === o.id && !s.exposed);
      if (!dirt) { like(o, p, -35); j.strikes += 0.5; return no(`HR finds nothing on ${o.name}. They do find out it was you.`); }
      dirt.evidence = clamp(dirt.evidence + 40); like(o, p, -60); p.reputation.trust = clamp(p.reputation.trust + 3);
      return yes(`HR goes very quiet, then calls a lawyer. ${o.name} was hiding something.`);
    }
  }
}
export function askForRaise(w: World, p: Person, percent: number): Result {
  const j = p.job;
  if (!j || !(percent > 0)) return no("You can't ask for that.");
  if (busy(w, p, 8)) return no("Not today. You'd cry.");
  const c = careerById(j.careerId), boss = j.bossId ? w.people[j.bossId] : undefined;
  const market = payAt(c, j.rung) * 1.25 * wealth(w);
  const room = (j.lastReview ? (j.lastReview.score - 50) * 0.3 : 0) + (boss?.relationships[p.id] ?? 0) * 0.06 + clamp((market / Math.max(1, p.salary) - 1) * 30, -20, 15) + between(w, 0, 6);
  if (percent <= room) { p.salary *= 1 + percent / 100; return yes(`Approved. You're on ${Math.round(p.salary).toLocaleString()}.`); }
  if (boss) like(boss, p, -6);
  return no(room > 2 ? `"I could maybe do ${Math.floor(room)}%."` : "\"In this economy?\"");
}
/** Industry events. How people outside your own office learn your name. */
export function network(w: World, p: Person): Result {
  if (!p.job) return no("You need a business card first.");
  if (busy(w, p, 9)) return no("You can't shake another hand.");
  const field = careerById(p.job.careerId).field;
  p.standing[field] = clamp((p.standing[field] ?? 0) + between(w, 2, 5));
  p.connections = clamp(p.connections + 3 + p.apt.people * 0.03);
  return yes(`Warm wine, name badges, one useful conversation. Your name travels in ${field}.`);
}
/** Same job, new employer or city, without starting again. */
export function requestTransfer(w: World, p: Person): Result {
  const j = p.job;
  if (!j) return no("You don't have a job.");
  if (busy(w, p, 8)) return no("Too tired for the paperwork.");
  if ((j.lastReview?.score ?? 50) < 48) return no("Nobody wants to take on your review scores.");
  const c = careerById(j.careerId), e = pick(w, Object.values(state(w).employers).filter((x) => x.field === c.field && x.id !== j.employerId));
  j.employerId = e.id;
  j.since = w.year; j.strikes = 0;
  const pool = adults(w).filter((x) => x.id !== p.id && !x.career && x.age < 66);
  j.colleagues = [0, 1, 2, 3].map(() => pick(w, pool).id).filter((id, i, a) => a.indexOf(id) === i);
  j.bossId = pick(w, pool.filter((x) => !j.colleagues.includes(x.id))).id;
  return yes(`Transferred to ${e.name}. New desk, new enemies.`);
}

// ---------- Assignments: the actual work ----------

type Row = [string, number, Aptitude, string, string, Effect?];
const WORK: Record<Field, Row[]> = {
  medicine: [["A fourteen-hour operation nobody else will take", 72, "craft", "The patient squeezes your hand two days later.", "You did everything right, and it wasn't enough.", "health"], ["{x} comes in with chest pains and asks you to keep it private", 48, "brains", "{x} walks out healthy, and grateful.", "You miss something. {x} finds a better doctor.", "treat"], ["Run the night shift short-staffed", 45, "leadership", "Nobody died, and nobody noticed. That's the job.", "Complaints fill the inbox by morning."], ["Publish the odd pattern you've seen in blood tests", 62, "brains", "The journal prints it, and your name with it.", "Peer review eats you alive.", "health"]],
  law: [["Defend {x}, who swears they're innocent", 58, "people", "Not guilty. {x} hugs you too hard.", "{x} goes down, and says it was your fault.", "defend"], ["Prosecute {x} for something half the city knows about", 62, "brains", "The jury takes forty minutes.", "Case dismissed. {x} waves at the cameras.", "arrest"], ["Read nine hundred pages before Monday", 44, "brains", "Page 612 wins the case.", "You missed page 612."], ["Settle a feud between two brothers and one hotel", 50, "people", "They shake hands. They'll sue again in spring.", "They unite, against you."]],
  business: [["Save the account everyone's given up on", 56, "people", "They renew, and ask for you by name.", "They leave. They also ask for you by name."], ["Launch in a new city with half the budget", 60, "leadership", "It works so well that others claim it.", "The posters had a typo."], ["Cut costs without cutting people", 52, "brains", "You find the waste. It was the consultants.", "You cut the coffee. There's nearly a riot."]],
  finance: [["Price a deal by sunrise", 60, "brains", "Your number holds, to the decimal.", "You forgot a zero. They didn't.", "growth"], ["Tell {x} their money's gone", 46, "people", "{x} thanks you for being straight.", "{x} throws a stapler."], ["Bet against the crowd with the firm's money", 70, "brains", "The crowd was wrong.", "The crowd was right."], ["Follow a strange payment in {x}'s accounts", 58, "brains", "It leads somewhere {x} didn't want you to go.", "It leads to a car wash. A real one.", "expose"]],
  politics: [["Write the policy nobody will read, but everybody will feel", 54, "brains", "It passes quietly. Things get better, quietly.", "It gets read, by the opposition.", "growth"], ["Keep two ministers from resigning on the same day", 58, "people", "Both stay. Both think they won.", "Both resign, on air."], ["Prepare the leader for a hostile interview", 50, "brains", "Not one gaffe.", "\"No further questions\" was not an answer."]],
  entertainment: [["Fix a disaster forty minutes before doors open", 56, "craft", "The crowd never knew.", "The crowd filmed it."], ["Work with {x}, who hates everyone", 52, "people", "{x} asks for you on the next one.", "{x} has you replaced by lunch."], ["Make something you actually believe in", 66, "creativity", "It finds its people. There are a lot of them.", "Eleven people love it.", "fame"]],
  sports: [["Final round, level scores", 66, "fitness", "You win it. Your ears ring for an hour.", "So close that they replay it for years.", "fame"], ["Come back early from injury", 60, "fitness", "You feel no pain until midnight.", "Something pops."], ["Train through the winter alone", 42, "fitness", "By spring you're a different animal.", "By spring you're bored and slower."]],
  technology: [["Everything is down and it's 3 a.m.", 58, "brains", "You find it. It was a comma.", "You find it. It was your comma."], ["Rewrite the system everyone's afraid of", 68, "brains", "It's faster, and nobody's afraid.", "Now there are two systems."], ["Ship a feature in a week that needed a month", 54, "craft", "Users love it. Never open that file again.", "Users find it immediately, and break it.", "growth"]],
  engineering: [["A bridge has a crack that isn't in the drawings", 62, "brains", "You close it in time. Nobody ever knows how close it was.", "They ignored your memo. You should have shouted.", "growth"], ["Build it lighter, cheaper and by June", 60, "craft", "It flies through testing.", "It fails in front of the client."], ["Sign off someone else's design", 46, "brains", "You catch the flaw.", "You sign the flaw."]],
  aviation: [["Land in a crosswind with one engine complaining", 66, "craft", "Smooth enough that they clap.", "Everyone's fine. The landing gear isn't."], ["Fly {x} somewhere they'd rather nobody knew about", 48, "people", "{x} tips in gratitude and silence.", "You mention the destination on the radio.", "treat"], ["Find the fault delaying two hundred people", 52, "brains", "Found in nine minutes.", "Everyone sleeps in the terminal."]],
  construction: [["Finish the roof before the rains", 52, "craft", "The first drops hit new tiles.", "The first drops hit the client."], ["Restore a hundred-year-old staircase", 62, "craft", "It doesn't creak. It sings.", "It's a very expensive ramp now."], ["Run a site where nobody's speaking to each other", 50, "leadership", "By Friday they're sharing lunch.", "By Friday there are two unions.", "growth"]],
  realEstate: [["Sell the house with the terrible history", 58, "people", "Sold over asking, to a horror novelist.", "The neighbours tell every buyer."], ["Find {x} a home they'll never find fault with", 54, "people", "{x} cries in the kitchen. Good crying.", "{x} finds nineteen faults."], ["Value a whole street in a day", 46, "brains", "Dead on.", "You undervalue your own boss's house."]],
  journalism: [["Follow a tip about {x}", 56, "brains", "It's all true. You publish.", "The tip was the rival paper's.", "expose"], ["Interview {x} live", 52, "people", "They say too much. You let the silence do it.", "{x} takes off the microphone.", "fame"], ["File from somewhere the phones don't work", 58, "fitness", "Your story leads for three days.", "Someone else files first."]],
  education: [["Reach the kid at the back who's given up", 56, "people", "Years later there's a letter.", "The chair's empty by March.", "schools"], ["Turn round the worst exam results in the city", 62, "leadership", "Parents cry at the gate.", "The inspector writes for a long time.", "schools"], ["Teach a class of forty with twelve books", 46, "creativity", "Nobody wants to leave when the bell goes.", "Nobody notices when the bell goes."]],
  military: [["Lead a rescue after the floods", 58, "leadership", "Ninety-one people, all out.", "You go back for more, and the road's gone.", "health"], ["Keep a ceasefire one more night", 62, "people", "Morning comes quietly.", "Someone fires at 4 a.m."], ["Pass the selection course with a sprained ankle", 60, "fitness", "You're the last one standing.", "You're carried past the finish."]],
  agriculture: [["Save the harvest from a late storm", 54, "craft", "In by midnight, dry.", "You watch it from the window.", "growth"], ["Try a crop nobody's grown here", 62, "brains", "The neighbours come to look over the fence.", "The goats like it."], ["Sell direct to the city", 48, "people", "They're queueing by seven.", "Nobody told you about the permit."]],
  hospitality: [["{x} is at table nine, and so is a critic", 58, "craft", "Two empty plates. Two smiles.", "The critic counts the minutes in print.", "fame"], ["Two hundred covers, one oven", 56, "leadership", "Service ends. Nobody speaks. Everyone grins.", "Table four eats at midnight."], ["Win back the guest who left one star", 46, "people", "Five stars and a photo with you.", "Now it's a video."]],
  science: [["An experiment that's failed for six years", 72, "brains", "It works. You check it nine times.", "Year seven, then.", "growth"], ["Win funding against forty other labs", 56, "people", "Fully funded.", "\"Promising, but no.\""], ["Correct a famous result", 64, "brains", "The textbook changes.", "The famous person replies. At length."]],
  publicSafety: [["A cold case with {x}'s name in the margins", 62, "brains", "You knock on {x}'s door at dawn.", "The file goes back in the drawer.", "arrest"], ["A building's on fire and someone's still inside", 60, "fitness", "You come out carrying two.", "You come out alone.", "police"], ["Talk someone down after a robbery goes wrong", 56, "people", "Everybody goes home.", "It takes nine hours, and lawyers.", "police"]],
  design: [["A client who'll 'know it when they see it'", 54, "creativity", "They see it.", "Version thirty-one."], ["Your own show, your own name on the door", 66, "creativity", "Red dots on every wall.", "Your mother buys two.", "fame"], ["Dress {x} for the biggest night of the year", 58, "creativity", "Every front page.", "Every worst-dressed list.", "fame"]],
  transport: [["Medicine across a flooded road by dawn", 54, "craft", "You arrive with nine minutes left.", "You turn back at the bridge.", "health"], ["The night route nobody wants", 42, "people", "You know every passenger by name now.", "You're robbed of a sandwich."], ["Get the engine running with what's in the van", 56, "craft", "It coughs, then roars.", "It coughs."]],
  social: [["A family that's stopped opening the door", 56, "people", "On the ninth visit, it opens.", "They move, and leave no address."], ["Keep the shelter open through winter", 54, "leadership", "Nobody slept outside.", "The heating dies in January.", "health"], ["Listen to {x}, who tells you what they've told nobody", 50, "people", "{x} leaves lighter.", "{x} leaves early.", "treat"]],
};

function makeAssignments(w: World, p: Person) {
  const s = state(w);
  s.assignments = [];
  if (!p.job) return;
  const rows = [...WORK[careerById(p.job.careerId).field]];
  while (s.assignments.length < 3 && rows.length) {
    const [text, difficulty, apt, win, lose, effect] = rows.splice(Math.floor(rand(w) * rows.length), 1)[0];
    const pool = adults(w).filter((o) => o.id !== p.id);
    const guilty = pool.filter((o) => Object.values(w.secrets).some((x) => x.ownerId === o.id && !x.exposed));
    const target = /\{x\}/.test(text) ? pick(w, (effect === "expose" || effect === "arrest") && guilty.length ? guilty : pool) : undefined;
    const fill = (t: string) => t.replace(/\{x\}/g, target?.name ?? "");
    s.assignments.push({ id: newId(w, "g"), text: fill(text), difficulty: difficulty + p.job.rung * 2 - 6, apt, win: fill(win), lose: fill(lose), effect, targetId: target?.id });
  }
}
export function takeAssignment(w: World, p: Person, assignmentId: ID, care: "rush" | "normal" | "thorough" = "normal"): Result {
  const s = state(w), a = s.assignments.find((x) => x.id === assignmentId), j = p.job;
  if (!a || !j) return no("That's someone else's problem now.");
  if (busy(w, p, { rush: 6, normal: 11, thorough: 18 }[care])) return no("You can't take that on this year.");
  s.assignments = s.assignments.filter((x) => x !== a);
  const c = careerById(j.careerId), t = a.targetId ? w.people[a.targetId] : undefined;
  const skill = p.apt[a.apt] * 0.45 + p.talent * 0.2 + Math.min(20, (p.experience[c.field] ?? 0) * 2) + { rush: 4, normal: 14, thorough: 23 }[care];
  const won = skill + between(w, -16, 16) > a.difficulty;
  p.apt[a.apt] = clamp(p.apt[a.apt] + (won ? 1.2 : 0.8));
  p.standing[c.field] = clamp((p.standing[c.field] ?? 0) + (won ? a.difficulty / 16 : -2));
  j.effort += won ? a.difficulty / 5 : -6;
  if (!won) {
    if (t && (a.effect === "treat" || a.effect === "defend")) like(t, p, -20);
    // Careless work in a licensed job has consequences.
    if (care === "rush" && c.licence && hasLicence(p, c.licence) && rand(w) < 0.4) { j.strikes++; addHearing(w, p, "a negligence complaint"); return no(`${a.lose} There'll be a hearing.`); }
    return no(a.lose);
  }
  const k = w.country, secret = t && Object.values(w.secrets).find((x) => x.ownerId === t.id && !x.exposed);
  switch (a.effect) {
    case "expose": if (secret) secret.evidence = clamp(secret.evidence + 60); if (t) { like(t, p, -45); t.reputation.heat = clamp(t.reputation.heat + 25); } p.reputation.fame = clamp(p.reputation.fame + 3); break;
    case "arrest": if (t) { like(t, p, -60); t.reputation.heat = clamp(t.reputation.heat + 40); t.cash *= 0.85; if (secret) secret.evidence = 100; } break;
    case "defend": if (t) { like(t, p, 40); t.reputation.heat = clamp(t.reputation.heat - 35); } break;
    case "treat": if (t) like(t, p, 35); break;
    case "growth": k.gdp *= 1.001; break;
    case "health": case "schools": case "police": k.quality[a.effect] = clamp(k.quality[a.effect] + 0.3); break;
    case "fame": p.reputation.fame = clamp(p.reputation.fame + 4); break;
  }
  if (a.difficulty > 62) report(w, `${jobTitle(p)} ${p.name}: ${a.win}`, [p.id], "career", 80);
  return yes(a.win);
}

// ---------- Situations: office politics, hearings and headhunters ----------

const addSituation = (w: World, kind: SituationKind, text: string, options: string[], personId?: ID) =>
  void state(w).situations.push({ id: newId(w, "u"), kind, text, options, personId });
function addHearing(w: World, p: Person, charge: string) {
  if (state(w).situations.some((x) => x.kind === "hearing")) return;
  addSituation(w, "hearing", `A letter on thick paper. You're called to a disciplinary hearing over ${charge}.`, ["Admit it and apologise", "Deny everything", "Hire a lawyer for 25,000", "Resign before they decide"]);
}
function makeSituations(w: World, p: Person) {
  const s = state(w), j = p.job;
  s.situations = s.situations.filter((x) => x.kind === "hearing");
  if (!j) return;
  const team = j.colleagues.map((id) => w.people[id]).filter((o) => o?.alive);
  const boss = j.bossId ? w.people[j.bossId] : undefined;
  const c = careerById(j.careerId);
  if (team.length && rand(w) < 0.3) {
    const o = [...team].sort((a, b) => b.traits.ambition - a.traits.ambition - (b.traits.morals - a.traits.morals))[0];
    addSituation(w, "stolenCredit", `${o.name} presents your idea in the big meeting. Word for word. They even use your joke.`, ["Correct them in front of everyone", "Talk to them after", "Say nothing, remember everything"], o.id);
  } else if (team.length && rand(w) < 0.25) {
    const o = pick(w, team);
    addSituation(w, "rumour", `Someone's telling people you only got here through family money. It traces back to ${o.name}.`, ["Confront them", "Out-work it", "Start a better rumour about them"], o.id);
  }
  if (boss?.alive && boss.traits.morals < 40 && rand(w) < 0.2)
    addSituation(w, "bossFraud", `The numbers don't match. You check three times. It's ${boss.name}, and it's been years.`, ["Report it", "Ask for a cut", "Close the file"], boss.id);
  if ((p.standing[c.field] ?? 0) > 35 && rand(w) < 0.4)
    addSituation(w, "headhunter", "An unknown number. \"I represent a client who's been watching your work. Do you have five minutes, somewhere private?\"", ["Hear the offer", "Use it to get a raise", "Hang up"]);
  if (rand(w) < 0.15) addSituation(w, "mistake", "You find it at 6 p.m. on a Friday. It's your mistake, it's expensive, and nobody else has noticed.", ["Own up on Monday morning", "Fix it quietly over the weekend", "Let it look like someone else's"]);
  if (boss?.alive && (boss.relationships[p.id] ?? 0) > 40 && rand(w) < 0.3) addSituation(w, "mentor", `${boss.name} closes the door. "I won't be here forever. Do you want this or not?"`, ["Yes. Teach me", "I like my evenings"], boss.id);
}
export function answerSituation(w: World, p: Person, id: ID, choice: number): Result {
  const s = state(w), x = s.situations.find((q) => q.id === id), j = p.job;
  if (!x || !x.options[choice] || !j) return no("That's been and gone.");
  const o = x.personId ? w.people[x.personId] : undefined, c = careerById(j.careerId), boss = j.bossId ? w.people[j.bossId] : undefined;
  const standing = (n: number) => { p.standing[c.field] = clamp((p.standing[c.field] ?? 0) + n); };
  if (x.kind === "hearing" && choice === 2 && !canPay(w, p, 25_000)) return no("You can't afford a lawyer.");
  if (x.kind === "mistake" && choice === 1 && !spendEnergy(w, p, 12)) return no("You don't have a weekend left in you.");
  s.situations = s.situations.filter((q) => q !== x);
  switch (x.kind) {
    case "stolenCredit":
      if (choice === 0) { const win = p.apt.people + between(w, -20, 20) > 50; like(o!, p, -25); j.effort += win ? 12 : -8; return yes(win ? `You ask ${o!.name} one follow-up question. They can't answer it. Everyone gets it.` : "You come across as petty. The room moves on."); }
      if (choice === 1) { like(o!, p, 6); j.effort += 4; return yes(`${o!.name} goes red, and puts your name back on it.`); }
      like(p, o!, -30); return yes("You smile, and open a folder on your desktop with their name on it.");
    case "rumour":
      if (choice === 0) { like(o!, p, -15); return yes(`${o!.name} denies it, badly.`); }
      if (choice === 1) { j.effort += 7; standing(3); return yes("By autumn nobody repeats it."); }
      like(o!, p, -35); o!.reputation.trust = clamp(o!.reputation.trust - 8); p.reputation.trust = clamp(p.reputation.trust - 3); return yes("Yours is funnier, so it travels further.");
    case "bossFraud":
      if (choice === 0) {
        shadyDeal(w, o!, "embezzling from their employer", 0, 75);
        const all = Object.values(w.secrets); all[all.length - 1].evidence = 95;
        like(o!, p, -90); standing(6); p.reputation.trust = clamp(p.reputation.trust + 6);
        if (rand(w) < 0.3) { const e = s.employers[j.employerId]; leave(w, p); return yes(`${e.name} thanks you for your courage and lets you go the same day. The papers call you a hero.`); }
        j.effort += 10; return yes(`They walk ${o!.name} out past your desk.`);
      }
      if (choice === 1) { shadyDeal(w, p, "covering up fraud at work", p.salary * 0.8, 70); like(o!, p, 20); return yes("An envelope, every quarter. You stop sleeping well."); }
      return yes("You close the file. You know where it is, though.");
    case "headhunter": {
      if (choice === 0) {
        const e = [...Object.values(s.employers)].filter((q) => q.field === c.field && q.id !== j.employerId).sort((a, b) => b.prestige - a.prestige)[0];
        const rung = Math.min(LADDERS[c.field].length - 1, j.rung + (missingFor(p, c, j.rung + 1) ? 0 : 1));
        const v: Vacancy = { id: newId(w, "v"), careerId: c.id, employerId: e.id, rung, contract: "permanent", rivals: 0, pay: Math.round(Math.max(p.salary * 1.2, payAt(c, rung) * 1.15 * wealth(w))) };
        const i = beginInterview(w, p, v, 45, false);
        i.step = 3; i.patience = 3; i.offer = termsFor(w, v);
        return yes(`${e.name} wants you as ${titleAt(c, rung)}. ${v.pay.toLocaleString()}, and they'll negotiate.`);
      }
      if (choice === 1) { const good = (j.lastReview?.score ?? 50) > 55; if (boss) like(boss, p, -8); if (good) p.salary *= 1.12; return good ? yes("They match it. The smile's a little thinner.") : no("\"Then you should take it.\""); }
      return yes("They'll call again. They always do.");
    }
    case "mistake":
      if (choice === 0) { j.effort -= 4; if (boss) like(boss, p, 10); return yes("A long silence. \"Thank you for telling me.\""); }
      if (choice === 1) { const ok = rand(w) < 0.7; if (!ok) { j.strikes++; addHearing(w, p, "a covered-up error"); } return ok ? yes("Sunday, 11 p.m. Nobody will ever know.") : no("The system logs every edit. There'll be a hearing."); }
      shadyDeal(w, p, "framing a colleague", 0, 45); return yes("Someone else gets the call. They cry in the car park.");
    case "mentor":
      if (choice === 1) return yes("They nod slowly, and never bring it up again.");
      j.effort += 8; p.apt.leadership = clamp(p.apt.leadership + 5); standing(5); like(o!, p, 10);
      return yes(`Every Thursday, one hour, the real job. ${o!.name} doesn't write any of it down.`);
    case "hearing": {
      if (choice === 3) { leave(w, p); standing(-6); return yes("You're gone before the verdict. It stays off your record, mostly."); }
      if (choice === 2) pay(w, p, 25_000);
      const guilt = j.strikes * 18 + between(w, 0, 40) - [16, p.apt.people * 0.35, 34][choice] - (boss?.relationships[p.id] ?? 0) * 0.12;
      if (guilt < 15) { j.strikes = Math.max(0, j.strikes - 1); return yes("No further action. You breathe out for the first time in weeks."); }
      if (guilt < 38) { standing(-5); p.salary *= 0.97; return no("A written warning on your file, and a pay freeze."); }
      const licence = c.licence && hasLicence(p, c.licence) && guilt > 52 ? c.licence : undefined;
      if (licence) strikeOff(w, p, licence);
      standing(-20);
      leave(w, p);
      report(w, `${p.name} dismissed for misconduct`, [p.id], "scandal");
      return no(licence ? "Dismissed, and struck off. You can never practise again." : "Dismissed. Security walks you out.");
    }
    case "layoffs": {
      if (choice === 0) { p.salary *= 0.85; return yes("Everyone takes less so everyone stays."); }
      const package_ = p.salary * (0.5 + (w.year - j.since) * 0.1);
      p.cash += package_; leave(w, p);
      return yes(`You take the package: ${Math.round(package_).toLocaleString()}, and a box for your things.`);
    }
  }
}

// ---------- Retirement ----------

export function setPensionRate(p: Person, rate: number): Result {
  if (!Number.isFinite(rate)) return no("That's not a rate.");
  p.pension.rate = clamp(rate, 0, 0.4);
  return yes(`You're saving ${Math.round(p.pension.rate * 100)}% of your pay for old age.`);
}
export const STATE_PENSION_AGE = 65;
export function retireFromWork(w: World, p: Person): Result {
  if (p.age < 55) return no("You can't touch your pension until 55.");
  if (p.career) return no(`Leave ${p.career} first.`);
  if (p.pension.retired) return no("You already have. It's Tuesday, by the way.");
  const last = p.job ? jobTitle(p) : undefined;
  leave(w, p);
  p.pension.retired = true;
  if (last) report(w, `${p.name} retires as ${last}`, [p.id], "career", 75);
  return yes(`A speech, a clock, and ${Math.round(p.pension.pot * 0.055).toLocaleString()} a year from your pension${p.age >= STATE_PENSION_AGE ? " plus the state pension" : `, with the state pension from ${STATE_PENSION_AGE}`}.`);
}

// ---------- World ----------

const NAMES: Partial<Record<Field, string[]>> = {
  medicine: ["St Brigid's Hospital", "Meridian Heart Institute", "Eastgate Free Clinic"], law: ["Castellan & Rourke", "Public Defender's Office", "Brandt Okello Chambers"],
  finance: ["Kestrel Capital", "Zandara National Bank", "Harbour Mutual"], technology: ["Orchard & Pine", "Lumen Labs", "Gridlock Systems"],
  journalism: ["The Zandara Post", "Channel Nine", "The Daily Kestrel"], education: ["Eastgate High", "Zandara National University", "St Aldric's College"],
  aviation: ["Air Zandara", "Bluecrane Airways", "Outback Air Charter"], hospitality: ["The Grand Meridian", "Mama Neema's Kitchen", "Azure Resorts"],
  politics: ["The Treasury", "Foreign Ministry", "Fulcrum Strategies"], military: ["Zandara Army", "Zandara Navy", "Air Command"], publicSafety: ["Capital Police", "Zandara Fire Service", "Argus Security"],
  entertainment: ["Lantern Pictures", "Radio Zandara", "Velvet Rope Live"], science: ["Institute for Advanced Study", "Polar Research Centre", "Helix Labs"],
};
const GENERIC = ["{f} House", "Vantorre {f}", "Northgate {f}"];
const NICE: Partial<Record<Field, string>> = { realEstate: "Realty", agriculture: "Farms", construction: "Construction", sports: "Sports Group", design: "Studio", transport: "Logistics", social: "Community Trust", business: "Group", engineering: "Engineering" };

export function initJobs(w: World) {
  w.jobs = { employers: {}, vacancies: [], situations: [], assignments: [], rejected: {} };
  for (const field of Object.keys(LADDERS) as Field[]) {
    const names = NAMES[field] ?? GENERIC.map((n) => n.replace("{f}", NICE[field] ?? field));
    names.map((name) => name.replace("Zandara", w.country.name)).forEach((name) => {
      const id = newId(w, "o");
      w.jobs!.employers[id] = { id, name, field, prestige: between(w, 25, 92), culture: pick(w, Object.keys(TASTE) as Culture[]), mood: 50 };
    });
  }
  employNpcs(w);
  refreshBoard(w);
}
function refreshBoard(w: World) {
  state(w).vacancies = [];
  for (let i = 0; i < 40; i++) state(w).vacancies.push(makeVacancy(w, pick(w, jobCareers.filter((c) => careerExists(w.tech?.known, c.id)))));
}
/** Every working character has a real job, picked to suit them. */
function employNpcs(w: World) {
  for (const p of adults(w)) {
    if (p.id === w.playerId || p.career || p.jail || p.job || p.pension.retired || w.royal?.members.includes(p.id) || p.id === w.country.leaderId) continue;
    const options = [0, 1, 2, 3, 4].map(() => pick(w, jobCareers)).filter((c) => careerExists(w.tech?.known, c.id)).filter((c) => c.level <= (p.education.grade > 75 ? 5 : p.education.grade > 55 ? 3 : 2));
    const c = options.sort((a, b) => aptitudeFor(p, b) - aptitudeFor(p, a))[0] ?? careerById("shop-assistant");
    const employer = pick(w, Object.values(state(w).employers).filter((e) => e.field === c.field));
    if (c.licence) p.education.licences.push(c.licence);
    if (c.level) p.education.degrees.push({ subject: c.subjects[0], level: c.level, school: "National University", prestige: 60, score: p.education.grade, year: w.year });
    p.job = { careerId: c.id, employerId: employer.id, rung: Math.min(LADDERS[c.field].length - 1, Math.max(0, Math.floor((p.age - 20) / 10))), contract: "permanent", bonus: 0, pensionMatch: 0.05, freeTime: 60, since: w.year, rungSince: w.year, effort: 0, strikes: 0, colleagues: [], lied: false };
  }
}

function review(w: World, p: Person, j: Job) {
  const c = careerById(j.careerId), s = state(w), e = s.employers[j.employerId];
  const boss = j.bossId ? w.people[j.bossId] : undefined;
  if (boss && !boss.alive) j.bossId = j.colleagues.find((id) => w.people[id].alive);
  const score = clamp(22 + aptitudeFor(p, c) * 0.3 + Math.min(45, j.effort * 0.75) + (boss?.relationships[p.id] ?? 0) * 0.12 + between(w, -6, 8) - j.strikes * 6);
  const verdict = score > 82 ? "Outstanding" : score > 65 ? "Exceeds expectations" : score > 48 ? "Meets expectations" : score > 32 ? "Needs improvement" : "Unacceptable";
  const bonusPaid = Math.round(p.salary * j.bonus * clamp((score - 40) / 35, 0, 2));
  p.cash += bonusPaid * (1 - w.country.taxRate);
  j.lastReview = { year: w.year, score, verdict, bonusPaid };
  j.effort = 0;
  p.experience[c.field] = (p.experience[c.field] ?? 0) + 1;
  p.standing[c.field] = clamp((p.standing[c.field] ?? 0) + (score - 50) * 0.08);
  if (score > 65) p.salary *= 1.02; // everyone's pay already follows the economy
  if (j.contract === "apprenticeship" && c.level && !bestDegree(p, c.subjects, c.level) && w.year - j.since >= 1)
    p.education.degrees.push({ subject: c.subjects[0], level: c.level, school: `${e.name} apprenticeship`, prestige: 45, score: clamp(score + 10), year: w.year });

  if (score < 30) { j.strikes++; if (j.strikes >= 2) addHearing(w, p, "your performance"); }
  // Promotion goes to whoever's better, or better liked.
  const next = j.rung + 1;
  if (score > 54 + next * 4 && next < LADDERS[c.field].length && w.year - j.rungSince >= 2 + Math.floor(next / 2) && !["casual", "apprenticeship"].includes(j.contract)) {
    const need = missingFor(p, c, next, j.contract);
    if (need && !j.lied) { report(w, `${p.name} passed over for promotion, missing ${need}`, [p.id], "career", 35); return; }
    const rival = j.colleagues.map((id) => w.people[id]).filter((o) => o?.alive).sort((a, b) => b.traits.ambition + b.talent - a.traits.ambition - a.talent)[0];
    const theirs = rival ? 32 + (rival.traits.ambition + rival.talent) * 0.13 + next * 7 + between(w, -10, 14) : 0;
    const mine = score * 0.6 + (p.standing[c.field] ?? 0) * 0.2 + p.connections * 0.08;
    // The higher you go, the rarer the empty chair.
    if (rand(w) > [1, 1, 0.8, 0.45, 0.18, 0.05][next]) return;
    if (mine > theirs) {
      j.rung = next; j.rungSince = w.year;
      p.salary = Math.max(p.salary * 1.12, payAt(c, next) * (0.8 + e.prestige / 250) * CONTRACTS[j.contract].pay * wealth(w));
      p.reputation.fame = clamp(p.reputation.fame + next);
      report(w, `${p.name} promoted to ${jobTitle(p)} at ${e.name}`, [p.id], "career", 70);
      if (rival) like(rival, p, -12);
    } else if (rival) { like(p, rival, -15); report(w, `${rival.name} beats ${p.name} to promotion at ${e.name}`, [rival.id, p.id], "career"); }
  }
}

export function tickJobs(w: World) {
  const s = state(w), me = w.people[w.playerId];
  for (const p of adults(w)) {
    if (p.pension.pot > 0) p.pension.pot *= 1.02 + Math.max(-0.05, w.country.growth);
    if (p.pension.retired) {
      const drawn = p.pension.pot * 0.055;
      p.pension.pot -= drawn;
      p.cash += drawn;
    }
    if (p.age >= STATE_PENSION_AGE) p.cash += 7_000 * wealth(w);
    if (!p.job) continue;
    if (p.career || p.jail || p.id === w.country.leaderId) { p.job = undefined; if (p === me) { s.assignments = []; s.situations = []; } continue; } // a bigger life took over
    const saved = Math.min(p.cash, p.salary * p.pension.rate);
    p.cash -= saved;
    p.pension.pot += saved + p.salary * p.job.pensionMatch;
    if (p === me) continue;
    const c = careerById(p.job.careerId);
    p.experience[c.field] = (p.experience[c.field] ?? 0) + 1;
    p.standing[c.field] = clamp((p.standing[c.field] ?? 5) + (aptitudeFor(p, c) - 45) * 0.04);
    if (p.job.rung < LADDERS[c.field].length - 1 && rand(w) < 0.03 + p.talent / 1200) p.job.rung++;
    if (p.age > 67) { p.job = undefined; p.salary = 0; p.pension.retired = true; }
  }

  const j = me.job;
  if (me.alive && j) {
    const c = careerById(j.careerId);
    const caught = Object.values(w.secrets).some((x) => x.ownerId === me.id && x.exposed && ["lying on a CV", "faking a degree"].includes(x.act)) && (j.lied || me.education.degrees.some((d) => d.fake));
    if (caught) {
      me.education.degrees = me.education.degrees.filter((d) => !d.fake);
      report(w, `${me.name} sacked over fake qualifications`, [me.id], "scandal");
      leave(w, me);
    } else {
      review(w, me, j);
      if (me.reputation.heat > 45) addHearing(w, me, "the headlines about you");
      if (j.yearsLeft && --j.yearsLeft === 0) {
        if ((j.lastReview?.score ?? 0) > 50) { j.contract = "permanent"; j.yearsLeft = undefined; j.freeTime = CONTRACTS.permanent.freeTime; j.bonus = Math.max(j.bonus, 0.05); if (j.pensionMatch < 0.03) j.pensionMatch = 0.05; me.salary = Math.max(me.salary, payAt(c, j.rung) * wealth(w) * 0.9); report(w, `${me.name} is kept on for good`, [me.id], "career", 60); }
        else { report(w, `${me.name}'s contract isn't renewed`, [me.id], "career", 30); leave(w, me); }
      } else if (w.country.growth < 0.005 && rand(w) < (CONTRACTS[j.contract].secure ? 0.12 : 0.4)) {
        s.situations = [];
        addSituation(w, "layoffs", "The whole floor's called into one room. Nobody's brought cake. There are going to be cuts.", ["Take a 15% pay cut to stay", "Take the redundancy package"]);
      }
    }
  }
  if (me.alive) { const cuts = s.situations.filter((x) => x.kind === "layoffs"); makeSituations(w, me); if (me.job) s.situations.push(...cuts); makeAssignments(w, me); }
  employNpcs(w);
  refreshBoard(w);
  s.interview = undefined;
  recognise(w);
}

/** Each field honours its best person of the year, player or not. */
function recognise(w: World) {
  const fields = Object.keys(LADDERS) as Field[];
  for (let i = 0; i < 2; i++) {
    const field = pick(w, fields);
    const best = adults(w).filter((p) => p.job && careerById(p.job.careerId).field === field)
      .sort((a, b) => (b.standing[field] ?? 0) - (a.standing[field] ?? 0))[0];
    if (!best || (best.standing[field] ?? 0) < 25) continue;
    best.reputation.fame = clamp(best.reputation.fame + 4);
    best.reputation.trust = clamp(best.reputation.trust + 3);
    best.standing[field] = clamp(best.standing[field] + 5);
    report(w, `${best.name} wins the national ${field.replace(/([A-Z])/g, " $1").toLowerCase()} award`, [best.id], "career", 80);
  }
}
/** Would this person write you a reference? */
export const wouldVouch = (p: Person, by: Person) => willingness(p, by) > 10 && (by.relationships[p.id] ?? 0) > 20;
