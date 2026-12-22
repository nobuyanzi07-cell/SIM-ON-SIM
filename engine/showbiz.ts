// Film, television and comedy: auditions, shoots, producing, awards, fans and controversies.
import {
  ID, isGod, Person, Result, World, adults, between, canPay, clamp, earn, newId, no, pay, pick, rand, report, spendEnergy, willingness, yes,
} from "./engine";

export const FILM_GENRES = ["drama", "comedy", "action", "romance", "horror", "sciFi", "thriller", "animation"] as const;
export type FilmGenre = (typeof FILM_GENRES)[number];
export type Craft = "acting" | "comedy" | "directing";
export interface Performer { id: ID; crafts: Record<Craft, number>; fans: number; awards: number; credits: ID[]; agent: number; typecast?: FilmGenre }
export interface Casting { id: ID; title: string; genre: FilmGenre; studio: string; role: "extra" | "supporting" | "lead"; level: number; fee: number; budget: number; directorId?: ID; rivalId?: ID; wants: Take }
export type Take = "subtle" | "intense" | "funny" | "improvised";
export interface Film { id: ID; title: string; genre: FilmGenre; year: number; cast: ID[]; directorId?: ID; producerId?: ID; budget: number; quality: number; boxOffice: number; franchise: number }
export interface Controversy { id: ID; text: string; options: string[]; size: number }
export interface ShowbizState { performers: Record<ID, Performer>; castings: Casting[]; films: Record<ID, Film>; controversies: Controversy[] }

const state = (w: World) => w.showbiz!;
const money = (n: number) => Math.round(n).toLocaleString();
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const performerOf = (w: World, p: Person): Performer | undefined => state(w).performers[p.id];
const ROLE = { extra: { share: 0.004, fame: 0.5 }, supporting: { share: 0.4, fame: 3 }, lead: { share: 1, fame: 8 } };
const A = ["The Last", "A Quiet", "Midnight", "Beautiful", "Burning", "The Second", "Nobody's", "Glass"], B = ["Harvest", "Witness", "Empire", "Goodbye", "Summer", "Kingdom", "Passenger", "Orchestra"];
const STUDIOS = ["Lantern Pictures", "Bluecrane Films", "Third Rail", "Monarch Studios"];
const title = (w: World) => `${pick(w, A)} ${pick(w, B)}`;

export function startShowbiz(w: World, p: Person): Result {
  if (performerOf(w, p)) return no("You're already in the business.");
  if (p.career) return no(`Leave ${p.career} first.`);
  const c = (n: number) => clamp(5 + p.talent * 0.25 + n * 0.25 + between(w, 0, 10));
  state(w).performers[p.id] = { id: p.id, crafts: { acting: c(p.apt.creativity), comedy: c(p.apt.people), directing: c(p.apt.leadership) }, fans: 0, awards: 0, credits: [], agent: 0 };
  openCastings(w);
  return yes("Headshots, a bus pass and a job waiting tables. You're an artist now.");
}
export function takeClass(w: World, p: Person, craft: Craft): Result {
  const a = performerOf(w, p);
  if (!a) return no("Get into the business first.");
  if (!spendEnergy(w, p, 12)) return no("You're empty. Even pretending is work.");
  const ceiling = 48 + p.talent * 0.52; // classes polish talent, they don't replace it
  const gain = between(w, 3, 8) * Math.max(0, 1 - a.crafts[craft] / ceiling) * (0.6 + p.talent / 125);
  a.crafts[craft] = clamp(a.crafts[craft] + gain);
  return yes(`${craft} up ${gain.toFixed(1)}. You cried about a chair, and meant it.`);
}
export function signAgent(w: World, p: Person, level: "small" | "respected" | "superagent"): Result {
  const a = performerOf(w, p), need = { small: 0, respected: 18, superagent: 48 }[level];
  if (!a) return no("Get into the business first.");
  if (p.reputation.fame + p.connections * 0.4 + a.awards * 8 < need) return no("Their assistant's assistant will pass it on.");
  a.agent = { small: 8, respected: 20, superagent: 34 }[level];
  return yes(level === "superagent" ? "\"I don't have clients. I have weather systems. Sit down.\"" : "They take 10%, and your calls. Some of them.");
}

export function audition(w: World, p: Person, castingId: ID, take: Take): Result {
  const s = state(w), a = performerOf(w, p), c = s.castings.find((x) => x.id === castingId);
  if (!a || !c) return no("They've already cast it.");
  if (!spendEnergy(w, p, 4)) return no("You can't stand in another corridor this year.");
  const work = { extra: 2, supporting: 12, lead: 26 }[c.role];
  if (p.energy < work && !(isGod(w, p) && w.god.infiniteEnergy)) return no("You don't have the months free to shoot it.");
  s.castings = s.castings.filter((x) => x !== c);
  const craft = c.genre === "comedy" ? a.crafts.comedy * 0.6 + a.crafts.acting * 0.4 : a.crafts.acting;
  const director = c.directorId ? w.people[c.directorId] : undefined;
  if (p.reputation.trust < 20 && rand(w) < 0.6) return no("The insurers won't cover you after the headlines.");
  const mark = craft * 1.15 - 6 + (take === c.wants ? 14 : -4) + a.agent * 0.6 + p.reputation.fame * 0.25 + p.connections * 0.08 + (director?.relationships[p.id] ?? 0) * 0.12 + (a.typecast === c.genre ? 6 : 0) + between(w, -12, 12);
  if (mark < c.level) {
    const rival = c.rivalId ? w.people[c.rivalId] : undefined;
    return no(take === c.wants ? `So close. They go with ${rival?.name ?? "a cousin of the producer"}.` : `"Thank you, we'll be in touch." They wanted it ${c.wants}.`);
  }
  spendEnergy(w, p, work);
  shoot(w, { title: c.title, genre: c.genre, budget: c.budget, cast: [p.id, ...(c.rivalId ? [c.rivalId] : [])], directorId: c.directorId }, { [p.id]: c.role });
  earn(w, p, c.fee * (a.agent ? 0.9 : 1));
  if (c.role === "lead") a.typecast = c.genre;
  return yes(`You got it. ${c.role === "extra" ? "You're Man at Bus Stop." : `The ${c.role} in ${c.title}, for ${money(c.fee)}.`}`);
}

function shoot(w: World, f: { title: string; genre: FilmGenre; budget: number; cast: ID[]; directorId?: ID; producerId?: ID; marketing?: number; script?: number; franchise?: number }, roles: Record<ID, keyof typeof ROLE> = {}): Film {
  const s = state(w), acts = f.cast.map((id) => s.performers[id]).filter(Boolean), d = f.directorId ? s.performers[f.directorId] : undefined;
  const acting = acts.length ? acts.reduce((t, a) => t + a.crafts[f.genre === "comedy" ? "comedy" : "acting"], 0) / acts.length : 25;
  const quality = clamp(acting * 0.3 + (d?.crafts.directing ?? 48) * 0.3 + (f.script ?? 55) * 0.25 + Math.log10(f.budget / 100_000 + 1) * 6 + between(w, -12, 12));
  const pull = acts.reduce((t, a) => t + Math.pow(a.fans, 0.88), 0) * 1.3 + Math.pow(f.budget + (f.marketing ?? f.budget * 0.4), 0.8) * 1.2 + (f.franchise ?? 0) * 0.35;
  const boxOffice = Math.round(pull * 7 * Math.pow(quality / 58, 2.4) * between(w, 0.6, 1.6));
  const film: Film = { id: newId(w, "i"), title: f.title, genre: f.genre, year: w.year, cast: f.cast, directorId: f.directorId, producerId: f.producerId, budget: f.budget, quality, boxOffice, franchise: boxOffice / 10 };
  s.films[film.id] = film;
  for (const a of [...acts, ...(d && !f.cast.includes(d.id) ? [d] : [])]) {
    const p = w.people[a.id], role = roles[a.id] ?? "lead";
    a.credits.push(film.id); a.credits = a.credits.slice(-30);
    a.fans = Math.min(150_000_000, a.fans + (boxOffice / 9) * 0.07 * ROLE[role].share * Math.pow(Math.max(a.crafts.acting, a.crafts.comedy) / 68, 3) * Math.pow(quality / 65, 2) * (1 - a.fans / 150_000_000));
    p.reputation.fame = clamp(p.reputation.fame + Math.min(ROLE[role].fame, ROLE[role].fame * Math.log10(boxOffice / 50_000 + 1) * 0.5) * (quality / 65));
    a.crafts.acting = clamp(a.crafts.acting + 1.2);
  }
  const star = f.producerId ?? f.cast[0];
  if (star === w.playerId ? roles[star] !== "extra" : boxOffice > 60_000_000)
    report(w, boxOffice > f.budget * 3 ? `${f.title} is a smash with ${money(boxOffice)} at the box office` : boxOffice < f.budget * 0.6 ? `${f.title} bombs` : `${f.title} opens to ${quality > 70 ? "rave" : quality > 48 ? "mixed" : "brutal"} reviews`, [star], "screen", quality);
  return film;
}

export interface FilmPlan { title: string; genre: FilmGenre; budget: number; marketing: number; script: "own" | "commissioned" | "prestige"; directorId?: ID; cast: ID[]; sequelTo?: ID }
export const starFee = (w: World, id: ID) => Math.round(8_000 + (state(w).performers[id]?.fans ?? 0) * 0.35);
export function produceFilm(w: World, p: Person, plan: FilmPlan): Result & { film?: Film } {
  const s = state(w), cast = [...new Set(plan.cast)];
  if (!(plan.budget >= 20_000) || !(plan.marketing >= 0) || !cast.length) return no("You need a budget of 20,000 and someone in front of the camera.");
  if ([...cast, ...(plan.directorId ? [plan.directorId] : [])].some((id) => !s.performers[id] || !w.people[id].alive)) return no("Some of those people aren't in the business.");
  for (const id of cast) if (id !== p.id && willingness(p, w.people[id]) < -5) return no(`${w.people[id].name} passes on the project, then calls it cursed.`);
  const old = plan.sequelTo ? s.films[plan.sequelTo] : undefined;
  if (plan.sequelTo && old?.producerId !== p.id) return no("You don't own those rights.");
  const writer = { own: 0, commissioned: 40_000, prestige: 900_000 }[plan.script];
  const cost = plan.budget + plan.marketing + writer + [...cast, ...(plan.directorId ? [plan.directorId] : [])].filter((id, i, all) => id !== p.id && all.indexOf(id) === i).reduce((t, id) => t + starFee(w, id), 0);
  if (!canPay(w, p, cost)) return no(`It'll cost ${money(cost)} all in.`);
  if (!spendEnergy(w, p, 30)) return no("A film eats a year. You don't have one left.");
  pay(w, p, cost);
  for (const id of cast) if (id !== p.id) { w.people[id].cash += starFee(w, id) * 0.6; like(w.people[id], p, 12); }
  const film = shoot(w, { ...plan, cast, producerId: p.id, script: { own: p.apt.creativity * 0.7 + 10, commissioned: 58, prestige: 82 }[plan.script], franchise: old?.franchise });
  const share = film.boxOffice * 0.48; // cinemas keep the rest
  earn(w, p, Math.max(0, share - cost)); p.cash += Math.min(share, cost);
  return { ...yes(`${film.title}: ${Math.round(film.quality)}/100, ${money(film.boxOffice)} at the box office. You ${share > cost ? "made" : "lost"} ${money(Math.abs(share - cost))}.`), film };
}
export function standUp(w: World, p: Person, material: "safe" | "personal" | "savage"): Result {
  const a = performerOf(w, p);
  if (!a) return no("Get into the business first.");
  if (!spendEnergy(w, p, 7)) return no("You've got nothing funny left.");
  const roll = a.crafts.comedy + { safe: 8, personal: 0, savage: -8 }[material] + between(w, -22, 22), upside = { safe: 0.5, personal: 1.2, savage: 2 }[material];
  a.crafts.comedy = clamp(a.crafts.comedy + 1.6);
  if (roll < 32) { if (material === "savage") addControversy(w, p, "a joke from your set is all over the internet, without the setup", 45); return no("Silence. A chair creaks. Someone coughs, kindly."); }
  a.fans += roll * roll * 6 * upside * (1 + p.reputation.fame / 25);
  p.reputation.fame = clamp(p.reputation.fame + (roll / 60) * upside);
  earn(w, p, 200 + a.fans * 0.04);
  return yes(roll > 75 ? "Someone falls off a stool laughing. Real one." : "They're with you by the third minute.");
}

// ---------- Controversies ----------

function addControversy(w: World, p: Person, text: string, size: number) {
  if (state(w).controversies.length > 2) return;
  state(w).controversies.push({ id: newId(w, "y"), text: `You wake up to four hundred messages: ${text}.`, size, options: ["Apologise, properly", "Say nothing and wait", "Double down", "Sue"] });
  p.reputation.heat = clamp(p.reputation.heat + size * 0.3);
}
export function answerControversy(w: World, p: Person, id: ID, choice: number): Result {
  const s = state(w), c = s.controversies.find((x) => x.id === id), a = performerOf(w, p) ?? undefined;
  if (!c?.options[choice]) return no("The internet's moved on.");
  if (choice === 3 && !canPay(w, p, 80_000)) return no("Lawyers want 80,000 to start.");
  s.controversies = s.controversies.filter((x) => x !== c);
  const r = p.reputation, fans = (n: number) => { if (a) a.fans *= n; };
  if (choice === 0) { r.trust = clamp(r.trust + 3); r.heat = clamp(r.heat - c.size * 0.35); fans(0.98); return yes("No excuses, no \"if anyone was offended\". Most people move on. A few come round."); }
  if (choice === 1) { const fades = rand(w) < 0.55; if (!fades) r.trust = clamp(r.trust - c.size * 0.15); return fades ? yes("By Thursday there's a video of a dog. You're free.") : no("Your silence becomes the story."); }
  if (choice === 2) { r.trust = clamp(r.trust - c.size * 0.2); r.fame = clamp(r.fame + c.size * 0.12); fans(rand(w) < 0.5 ? 1.12 : 0.85); return yes("Half the country's furious. The other half just learned your name."); }
  pay(w, p, 80_000);
  if (rand(w) < 0.45) { r.heat = clamp(r.heat - c.size * 0.4); p.cash += 250_000; return yes("They settle, and print a correction in very small type."); }
  r.fame = clamp(r.fame + 4); return no("The case makes it ten times bigger.");
}

// ---------- World ----------

function recruit(w: World, established: boolean) {
  const s = state(w), pool = adults(w).filter((p) => p.id !== w.playerId && !p.career && !s.performers[p.id] && p.age < 60).sort((a, b) => b.apt.creativity + b.talent - a.apt.creativity - a.talent).slice(0, 6);
  if (!pool.length) return;
  const p = pick(w, pool), sk = () => clamp(p.talent * 0.4 + p.apt.creativity * 0.3 + between(w, 8, 32));
  s.performers[p.id] = { id: p.id, crafts: { acting: sk(), comedy: sk(), directing: sk() }, fans: established ? Math.pow(10, between(w, 5, 7.4)) : 30_000, awards: 0, credits: [], agent: 20 };
  p.career = "screen"; p.job = undefined;
}
export function initShowbiz(w: World) {
  w.showbiz = { performers: {}, castings: [], films: {}, controversies: [] };
  for (let i = 0; i < 8; i++) recruit(w, true);
  for (const a of Object.values(w.showbiz.performers)) w.people[a.id].reputation.fame = clamp(125 * Math.pow(a.fans / 150_000_000, 0.35));
  openCastings(w);
}
function openCastings(w: World) {
  const s = state(w), pros = Object.keys(s.performers).filter((id) => id !== w.playerId && w.people[id].alive);
  s.castings = Array.from({ length: 9 }, (_, i) => {
    const role = i < 3 ? "extra" as const : i < 6 ? "supporting" as const : "lead" as const, budget = Math.pow(10, between(w, 5.3, 8.1));
    const size = Math.log10(budget) - 5;
    return {
      id: newId(w, "z"), title: title(w), genre: pick(w, [...FILM_GENRES]), studio: pick(w, STUDIOS), role, budget: Math.round(budget),
      level: { extra: 14, supporting: 48, lead: 70 }[role] + size * 13, fee: Math.round({ extra: 400, supporting: budget * 0.015, lead: budget * 0.07 }[role]),
      directorId: pros.length ? pick(w, pros) : undefined, rivalId: role === "extra" || !pros.length ? undefined : pick(w, pros), wants: pick(w, ["subtle", "intense", "funny", "improvised"] as Take[]),
    };
  });
}
export function tickShowbiz(w: World) {
  const s = state(w), me = w.people[w.playerId], alive = Object.values(s.performers).filter((a) => w.people[a.id].alive);
  const pros = alive.filter((a) => a.id !== me.id);
  for (let i = 0; i < 4 && pros.length > 2; i++) {
    const lead = pick(w, pros), director = [...pros].sort((a, b) => b.crafts.directing - a.crafts.directing)[i % pros.length];
    const f = shoot(w, { title: title(w), genre: pick(w, [...FILM_GENRES]), budget: Math.pow(10, between(w, 6, 8)), cast: [lead.id, pick(w, pros.filter((x) => x !== lead)).id], directorId: director.id });
    for (const id of f.cast) earn(w, w.people[id], f.budget * 0.05);
  }
  // Awards: judged on quality, whoever you are.
  const best = Object.values(s.films).filter((f) => f.year >= w.year - 1 && f.cast.some((id) => w.people[id].alive)).sort((a, b) => b.quality - a.quality)[0];
  if (best) {
    const id = best.cast.filter((x) => s.performers[x] && w.people[x].alive).sort((a, b) => s.performers[b].crafts.acting - s.performers[a].crafts.acting)[0];
    if (id) { s.performers[id].awards++; const p = w.people[id]; p.reputation.fame = clamp(p.reputation.fame + 6); p.reputation.trust = clamp(p.reputation.trust + 2); report(w, `${p.name} wins the Golden Lantern for ${best.title}`, [id], "screen", 88); }
  }
  for (const a of alive) {
    const p = w.people[a.id];
    earn(w, p, a.fans * 0.03); // repeat fees, signings, conventions
    a.fans *= 0.94;
    const fame = clamp(125 * Math.pow(a.fans / 150_000_000, 0.35));
    if (fame > p.reputation.fame) p.reputation.fame += (fame - p.reputation.fame) * 0.4;
    p.social.followers = Math.max(p.social.followers, Math.min(40_000_000, Math.round(a.fans * 0.25)));
  }
  if (pros.length < 8) recruit(w, false);
  for (const f of Object.values(s.films)) if (f.year < w.year - 4 && f.producerId !== me.id && !f.cast.includes(me.id)) delete s.films[f.id];
  s.controversies = [];
  if (me.alive && me.reputation.fame > 25 && rand(w) < 0.12 + me.reputation.fame / 500)
    addControversy(w, me, pick(w, ["an old post of yours has been found, from when you were nineteen", "a waiter says you made them cry", "someone filmed you skipping a queue at a children's hospital", "your ex is writing a book", "you liked something at 3 a.m. and people have screenshots"]), between(w, 25, 65));
  openCastings(w);
}
