// Degrees, professional qualifications and licences.
import {
  ID, Person, Result, World, between, canPay, clamp, no, parentsOf, pay, rand, report, shadyDeal, spendEnergy, wealth, yes,
} from "./engine";

import type { Award } from "./scholarships";

import { careerById } from "./catalog";

export interface Degree { subject: string; level: number; school: string; prestige: number; score: number; year: number; fake?: boolean }
export interface Education {
  grade: number; // final school grade, 0 to 100
  degrees: Degree[]; licences: string[];
  struckOff: string[]; // licences you've been banned from holding
  enrolled?: { subject: string; level: number; school: SchoolId; yearsLeft: number; score: number; fee: number; funding: "cash" | "loan" | "scholarship"; award?: Award };
  debt: number;
  awards?: Award[]; triedAwards?: Record<string, number>; // scholarships
  owes?: { field: string; years: number; by: number; amount: number; name: string }; // service promised in return
}

export const SUBJECTS = [
  "medicine", "nursing", "dentistry", "pharmacy", "veterinary", "law", "business", "finance", "computing", "engineering", "architecture",
  "aviation", "science", "teaching", "media", "arts", "performing", "agriculture", "hospitality", "politics", "psychology", "trades",
  "construction", "military", "sport", "design", "maritime",
] as const;
export type Subject = (typeof SUBJECTS)[number];
export const LEVELS = ["School leaver", "Certificate", "Diploma", "Bachelor's degree", "Master's degree", "Doctorate"];
const YEARS = [0, 1, 2, 4, 2, 4];
const PROFESSIONAL = ["medicine", "dentistry", "veterinary"]; // straight from school to a professional degree
const DEAR: Partial<Record<Subject, number>> = { medicine: 2.2, dentistry: 2, veterinary: 1.8, aviation: 3, law: 1.4, performing: 1.2 };

export const SCHOOLS = {
  community: { name: "Eastgate Community College", prestige: 25, fee: 1_500, minGrade: 0, maxLevel: 2 },
  public: { name: "National University", prestige: 60, fee: 5_000, minGrade: 55, maxLevel: 5 },
  private: { name: "Meridian International University", prestige: 68, fee: 22_000, minGrade: 45, maxLevel: 5 },
  elite: { name: "St Aldric's College", prestige: 95, fee: 48_000, minGrade: 86, maxLevel: 5 },
} as const;
export type SchoolId = keyof typeof SCHOOLS;

export const bestDegree = (p: Person, subjects: string[], level = 0) => p.education.degrees
  .filter((d) => d.level >= level && (!subjects.length || subjects.includes(d.subject)))
  .sort((a, b) => b.level - a.level || b.prestige + b.score - a.prestige - a.score)[0];

export function yearsFor(subject: Subject, level: number) {
  return level === 5 && PROFESSIONAL.includes(subject) ? 6 : YEARS[level];
}
export const yearlyFee = (school: SchoolId, subject: Subject) => Math.round(SCHOOLS[school].fee * (DEAR[subject] ?? 1));

export function enrol(w: World, p: Person, subject: Subject, level: number, school: SchoolId, funding: "cash" | "loan" | "scholarship"): Result {
  const e = p.education, s = SCHOOLS[school];
  if (e.enrolled) return no("You're already studying.");
  if (level < 1 || level > 5) return no("There's no such course.");
  if (level > s.maxLevel) return no(`${s.name} doesn't teach at that level.`);
  if (level === 4 && !bestDegree(p, [], 3)) return no("A master's needs a bachelor's degree first.");
  if (level === 5 && !PROFESSIONAL.includes(subject) && !bestDegree(p, [], 4)) return no("A doctorate needs a master's first.");
  const previous = bestDegree(p, [], 1);
  const record = Math.max(e.grade, previous ? previous.score : 0);
  const legacy = parentsOf(w, p).some((x) => x.background === "rich" || x.connections > 65) ? 12 : 0; // some doors were already open
  const needed = s.minGrade + (PROFESSIONAL.includes(subject) || subject === "law" ? 8 : 0);
  if (record + legacy < needed) return no(`${s.name} wants a grade of ${needed}. Yours is ${Math.round(record)}.`);
  const award = funding === "scholarship" ? [...(e.awards ?? [])].filter((a) => !a.school || a.school === school).sort((a, b) => b.cover - a.cover || b.stipend - a.stipend)[0] : undefined;
  if (funding === "scholarship" && !award) return no("You need to win a scholarship first.");
  if (p.age < 17) return no("Finish school first.");
  const fee = Math.round(yearlyFee(school, subject) * (1 - (award?.cover ?? 0)) * Math.min(1, wealth(w) + 0.15));
  if (award) e.awards = e.awards!.filter((a) => a !== award);
  if (funding === "cash" && !canPay(w, p, fee)) return no(`The first year costs ${fee.toLocaleString()}.`);
  e.enrolled = { subject, level, school, yearsLeft: yearsFor(subject, level), score: clamp(record * 0.5 + p.talent * 0.15 + p.apt.brains * 0.15 + 8), fee, funding, award };
  if (award?.service) e.owes = { field: award.service.field, years: award.service.years, by: w.year + yearsFor(subject, level) + 2, amount: yearlyFee(school, subject) * yearsFor(subject, level), name: award.name };
  return yes(`You're in. ${yearsFor(subject, level)} years at ${s.name}.`);
}

export function study(w: World, p: Person): Result {
  const c = p.education.enrolled;
  if (!c) return no("You're not enrolled.");
  if (!spendEnergy(w, p, 18)) return no("You fall asleep on the textbook.");
  const gain = between(w, 2, 5) * (0.7 + p.apt.brains / 200);
  c.score = clamp(c.score + gain);
  return yes(`Average up to ${Math.round(c.score)}.`);
}
export function campusLife(w: World, p: Person): Result {
  const c = p.education.enrolled;
  if (!c) return no("You're not enrolled.");
  if (!spendEnergy(w, p, 10)) return no("Even you need sleep.");
  p.connections = clamp(p.connections + SCHOOLS[c.school].prestige * 0.06);
  c.score = clamp(c.score - 1);
  return yes(c.school === "elite" ? "The person who spilled a drink on you owns a bank. Well, their father does." : "You make friends you'll still have at forty.");
}
export function cheat(w: World, p: Person): Result {
  const c = p.education.enrolled;
  if (!c) return no("You're not enrolled.");
  if (rand(w) < 0.15) {
    p.education.enrolled = undefined;
    p.reputation.trust = clamp(p.reputation.trust - 12);
    report(w, `${p.name} expelled for cheating`, [p.id], "scandal");
    return no("Caught, and expelled.");
  }
  c.score = clamp(c.score + 14);
  shadyDeal(w, p, "cheating at university", 0, 35);
  return yes("Top marks. Only you know why.");
}
export function dropOut(p: Person): Result {
  if (!p.education.enrolled) return no("You're not enrolled.");
  p.education.enrolled = undefined;
  return yes("You pack your room. Every founder biography starts like this.");
}
export function buyFakeDegree(w: World, p: Person, subject: Subject, level: number): Result {
  const cost = 2_000 * level;
  if (level < 1 || level > 5 || !canPay(w, p, cost)) return no(`He wants ${cost.toLocaleString()}, cash.`);
  pay(w, p, cost);
  p.education.degrees.push({ subject, level, school: SCHOOLS.private.name, prestige: 60, score: 78, year: w.year, fake: true });
  shadyDeal(w, p, "faking a degree", 0, 40 + level * 8);
  return yes("The stamp looks real. The Latin doesn't.");
}

// ---------- Licences ----------

export interface Licence { name: string; subjects: string[]; level: number; field?: string; years: number; cost: number; difficulty: number }
export const LICENCES: Record<string, Licence> = {
  medical: { name: "Medical licence", subjects: ["medicine"], level: 5, years: 0, cost: 2_500, difficulty: 62 },
  dental: { name: "Dental licence", subjects: ["dentistry"], level: 5, years: 0, cost: 2_000, difficulty: 58 },
  veterinary: { name: "Veterinary licence", subjects: ["veterinary"], level: 5, years: 0, cost: 1_800, difficulty: 56 },
  nursing: { name: "Nursing registration", subjects: ["nursing"], level: 2, years: 0, cost: 400, difficulty: 42 },
  pharmacy: { name: "Pharmacy licence", subjects: ["pharmacy"], level: 3, years: 0, cost: 900, difficulty: 52 },
  psychology: { name: "Practising psychologist registration", subjects: ["psychology"], level: 4, years: 0, cost: 900, difficulty: 50 },
  bar: { name: "Bar admission", subjects: ["law"], level: 3, years: 0, cost: 3_000, difficulty: 63 },
  accountancy: { name: "Chartered accountant", subjects: ["finance", "business"], level: 3, field: "finance", years: 2, cost: 2_200, difficulty: 60 },
  finance: { name: "Securities licence", subjects: ["finance", "business", "science"], level: 2, years: 0, cost: 1_500, difficulty: 52 },
  engineer: { name: "Chartered engineer", subjects: ["engineering"], level: 3, field: "engineering", years: 3, cost: 1_500, difficulty: 55 },
  architect: { name: "Registered architect", subjects: ["architecture"], level: 4, field: "construction", years: 2, cost: 1_800, difficulty: 57 },
  teaching: { name: "Teaching certificate", subjects: ["teaching"], level: 2, years: 0, cost: 300, difficulty: 38 },
  pilot: { name: "Commercial pilot licence", subjects: ["aviation"], level: 2, years: 0, cost: 9_000, difficulty: 56 },
  mariner: { name: "Master mariner", subjects: ["maritime"], level: 3, field: "transport", years: 0, cost: 2_000, difficulty: 52 },
  realtor: { name: "Real estate licence", subjects: [], level: 0, years: 0, cost: 600, difficulty: 36 },
  trade: { name: "Trade licence", subjects: ["trades", "construction"], level: 1, years: 0, cost: 350, difficulty: 34 },
  security: { name: "Security clearance", subjects: [], level: 0, years: 0, cost: 200, difficulty: 30 },
  driving: { name: "Commercial driving licence", subjects: [], level: 0, years: 0, cost: 400, difficulty: 28 },
};
export const hasLicence = (p: Person, id: ID) => p.education.licences.includes(id);

/** `revision` is how much energy you put into preparing, 0 to 40. */
export function sitExam(w: World, p: Person, licenceId: string, revision = 10): Result {
  const l = LICENCES[licenceId], e = p.education;
  if (!l) return no("There's no such licence.");
  if (hasLicence(p, licenceId)) return no("You already hold it.");
  if (e.struckOff.includes(licenceId)) return no("You were struck off. The board won't hear from you.");
  const degree = bestDegree(p, l.subjects, l.level);
  if (l.level && !degree) return no(`You need a ${LEVELS[l.level].toLowerCase()} in ${l.subjects.join(" or ")}.`);
  if (l.field && (p.experience[l.field] ?? 0) < l.years) return no(`You need ${l.years} years of supervised ${l.field} work.`);
  if (licenceId === "security" && p.reputation.heat > 30) return no("Your background check comes back red.");
  if (!canPay(w, p, l.cost)) return no(`The exam costs ${l.cost.toLocaleString()}.`);
  revision = clamp(revision, 0, 40);
  if (!spendEnergy(w, p, 5 + revision)) return no("You don't have the energy to prepare.");
  pay(w, p, l.cost);
  const mark = (degree?.score ?? e.grade) * 0.5 + p.apt.brains * 0.2 + p.talent * 0.1 + revision * 0.6 + between(w, -8, 14);
  if (mark < l.difficulty) return no(`${Math.round(mark)}%. You needed ${l.difficulty}. You can resit.`);
  e.licences.push(licenceId);
  return yes(`${Math.round(mark)}%. You're licensed: ${l.name}.`);
}

/** Returns the licence to its owner's worst day. */
export function strikeOff(w: World, p: Person, licenceId: string) {
  p.education.licences = p.education.licences.filter((l) => l !== licenceId);
  p.education.struckOff.push(licenceId);
  report(w, `${p.name} struck off: ${LICENCES[licenceId].name} withdrawn`, [p.id], "scandal");
}

export function tickEducation(w: World) {
  for (const p of Object.values(w.people)) {
    const e = p.education;
    if (!p.alive) continue;
    if (e.debt > 0) {
      e.debt *= 1.04;
      const repayment = Math.min(e.debt, p.cash, Math.max(p.salary * 0.09, 500));
      p.cash -= repayment;
      e.debt = e.debt - repayment < 1 ? 0 : e.debt - repayment;
    }
    if (e.owes) {
      if ((p.experience[e.owes.field] ?? 0) >= e.owes.years) e.owes = undefined;
      else if (w.year > e.owes.by && (!p.job || careerById(p.job.careerId).field !== e.owes.field)) {
        e.debt += e.owes.amount; report(w, `${p.name} breaks a scholarship bond and has to repay it`, [p.id], "career", 25); e.owes = undefined;
      }
    }
    const c = e.enrolled;
    if (!c) continue;
    if (c.award) {
      p.cash += c.award.stipend * wealth(w);
      if (c.score < c.award.keep) { report(w, `${p.name} loses the ${c.award.name.replace(/^The /, "")} over grades`, [p.id], "career", 25); c.award = undefined; c.funding = "loan"; c.fee = yearlyFee(c.school, c.subject as Subject); }
    }
    if (c.funding === "loan") e.debt += c.fee + 6_000; // fees plus rent and noodles
    else if (c.fee > 0) {
      if (!canPay(w, p, c.fee)) { e.enrolled = undefined; report(w, `${p.name} leaves university over unpaid fees`, [p.id], "career", 40); continue; }
      pay(w, p, c.fee);
    }
    c.score = clamp(c.score + between(w, -3, 2));
    if (--c.yearsLeft > 0) continue;
    e.enrolled = undefined;
    if (c.score < 40) { report(w, `${p.name} fails final exams`, [p.id], "career", 20); continue; }
    const s = SCHOOLS[c.school];
    e.degrees.push({ subject: c.subject, level: c.level, school: s.name, prestige: s.prestige, score: c.score, year: w.year });
    p.apt.brains = clamp(p.apt.brains + 2 + c.level);
    p.connections = clamp(p.connections + s.prestige * 0.08);
    report(w, `${p.name} graduates from ${s.name}${c.score > 80 ? " with top honours" : ""}`, [p.id], "career", c.score);
  }
}
