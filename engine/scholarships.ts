// Scholarships: merit, need, talent, sport, royal, military, company and study-abroad awards.
import { Person, Result, World, between, canPay, clamp, no, pay, rand, report, spendEnergy, yes } from "./engine";
import { footballerOf } from "./sports";
import { artistOf } from "./music";

export interface Award { id: string; name: string; cover: number; stipend: number; keep: number; service?: { field: string; years: number }; school?: "elite" | "private" }
export interface Scholarship extends Award { about: string; places: number; level: [number, number]; fits: (w: World, p: Person) => number; bar: number; needs?: (w: World, p: Person) => string | null }
const poor = (p: Person) => (p.background === "poor" ? 26 : p.background === "middle" ? 8 : -40);
const S = (id: string, name: string, cover: number, stipend: number, keep: number, bar: number, places: number, level: [number, number], about: string, fits: Scholarship["fits"], o: Partial<Scholarship> = {}): Scholarship => ({ id, name, cover, stipend, keep, bar, places, level, about, fits, ...o });

export const SCHOLARSHIPS: Scholarship[] = [
  S("merit", "National Merit Scholarship", 1, 2_500, 65, 84, 40, [1, 3], "For the top grades in the country. Nothing else counts.", (_w, p) => p.education.grade),
  S("bridge", "The Bridge Bursary", 1, 6_000, 52, 74, 60, [1, 3], "For bright students whose families can't pay.", (_w, p) => p.education.grade * 0.65 + poor(p)),
  S("half", "University Half-Fee Award", 0.5, 0, 50, 70, 200, [1, 4], "Half your fees, for solid work.", (_w, p) => p.education.grade),
  S("sport", "Athletic Scholarship", 1, 4_000, 42, 78, 25, [1, 3], "They want you on the team. The degree's a bonus.", (w, p) => Math.max(p.apt.fitness * 0.85, footballerOf(w, p)?.rating ?? 0)),
  S("arts", "Rosewood Arts Scholarship", 1, 3_500, 48, 66, 15, [1, 4], "Bring something you've made.", (w, p) => p.apt.creativity * 0.7 + p.talent * 0.2 + ((artistOf(w, p)?.skills.vocals ?? 0) > 35 ? 12 : 0)),
  S("women", "Ada Fellowship for Women in Science", 1, 5_000, 58, 77, 30, [3, 5], "For women going into science, computing and engineering.", (_w, p) => p.education.grade * 0.6 + p.apt.brains * 0.35, { needs: (_w, p) => (p.sex === "f" ? null : "It's for women.") }),
  S("army", "Officer Cadet Scholarship", 1, 9_000, 45, 69, 80, [2, 3], "They pay for everything. Then you owe them four years.", (_w, p) => p.apt.fitness * 0.4 + p.apt.leadership * 0.35 + p.education.grade * 0.25, { service: { field: "military", years: 4 } }),
  S("company", "Meridian Petroleum Engineers' Bond", 1, 7_000, 60, 77, 20, [3, 4], "Free degree, and a job you can't refuse for three years.", (_w, p) => p.education.grade * 0.6 + p.apt.brains * 0.35, { service: { field: "engineering", years: 3 } }),
  S("crown", "The Crown Scholarship", 1, 12_000, 70, 80, 6, [3, 5], "Six a year, handed over by the monarch.", (w, p) => p.education.grade * 0.65 + p.reputation.trust * 0.15 + p.apt.leadership * 0.2, { needs: (w) => (w.royal ? null : "Only kingdoms have a crown to give it.") }),
  S("world", "St Aldric's World Scholarship", 1, 18_000, 68, 86, 8, [4, 5], "Eight people from the whole world. Your life changes the day the email comes.", (_w, p) => (p.education.degrees.filter((d) => !d.fake).sort((a, b) => b.score - a.score)[0]?.score ?? p.education.grade * 0.8) * 0.6 + p.apt.leadership * 0.2 + p.reputation.trust * 0.15 + 5, { school: "elite" }),
  S("village", "Village Harambee Fund", 0.7, 1_000, 40, 59, 10, [1, 3], "Everyone at home put something in. The names are in a school exercise book.", (_w, p) => p.education.grade * 0.35 + poor(p) + p.reputation.trust * 0.25),
  S("orphan", "Lantern Foundation Scholarship", 1, 8_000, 48, 50, 30, [1, 4], "For young people who've lost a parent.", (_w, p) => p.education.grade * 0.6 + 12, { needs: (w, p) => (p.parentIds.some((id) => !w.people[id].alive) ? null : "It's for people who've lost a parent.") }),
];
export const ESSAYS = [
  { q: "Tell us about something that didn't go to plan.", options: ["The honest version, including the part where it was your fault", "The impressive version", "The funny version"] },
];
export const openScholarships = (w: World, p: Person) => SCHOLARSHIPS.map((s) => ({ id: s.id, name: s.name, about: s.about, cover: s.cover, stipend: s.stipend, places: s.places, blocked: s.needs?.(w, p) ?? null, chance: Math.round(clamp(50 + (s.fits(w, p) - s.bar) * 4, 1, 97)), held: p.education.awards?.some((a) => a.id === s.id) ?? false }));

export function applyScholarship(w: World, p: Person, id: string, essay: number): Result {
  const s = SCHOLARSHIPS.find((x) => x.id === id), e = p.education;
  if (!s) return no("That scholarship doesn't exist.");
  if (p.age < 16) return no("Come back when you're nearly done with school.");
  const block = s.needs?.(w, p);
  if (block) return no(block);
  if (e.awards?.some((a) => a.id === id)) return no("You've already won it.");
  if ((e.triedAwards?.[id] ?? 0) === w.year) return no("One application a year. They keep records.");
  if (!spendEnergy(w, p, 6)) return no("You've got no words left this year.");
  (e.triedAwards ??= {})[id] = w.year;
  const words = [p.apt.creativity * 0.05 + 4, p.reputation.trust > 65 ? 3 : -3, p.apt.people * 0.08 - 2][essay] ?? 0;
  if (s.fits(w, p) + words + between(w, -9, 9) < s.bar) return no(rand(w) < 0.5 ? `${Math.round(s.places * between(w, 18, 60)).toLocaleString()} people applied for ${s.places} places. It's a kind letter.` : "You refresh the page until 2 a.m. Your name isn't there.");
  (e.awards ??= []).push({ id: s.id, name: s.name, cover: s.cover, stipend: s.stipend, keep: s.keep, service: s.service, school: s.school });
  report(w, `${p.name} wins the ${s.name.replace(/^The /, "")}`, [p.id], "career", 82);
  return yes(`You read the first line four times. "We are delighted." Your ${p.parentIds.some((x) => w.people[x].alive) ? "mother screams so loudly that the neighbours come round" : "hands won't stop shaking"}.`);
}
/** Start one of your own. The students are out there, and they remember. */
export function fundScholarship(w: World, p: Person, amount: number): Result {
  if (!(amount >= 50_000) || !canPay(w, p, amount)) return no("You'd need at least 50,000.");
  pay(w, p, amount);
  w.country.quality.schools = clamp(w.country.quality.schools + Math.min(2, amount / 5e6));
  p.reputation.trust = clamp(p.reputation.trust + Math.min(12, 2 + Math.log10(amount / 50_000) * 4));
  report(w, `${p.name} pays for ${Math.floor(amount / 20_000)} students to go to university`, [p.id], "lifestyle", 88);
  return yes("Every June, a stack of letters. You read all of them.");
}
