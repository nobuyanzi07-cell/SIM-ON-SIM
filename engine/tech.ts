// Inventions. The world finds them on the real timeline, unless you get there first.
import { ID, Person, Result, World, between, canPay, clamp, earn, no, pay, rand, report, spendEnergy, yes } from "./engine";

export interface Tech { id: string; name: string; year: number; field: string; cost: number; needs: string[]; about: string; sector: string; growth: number; good?: "health" | "schools" | "police" }
const T = (id: string, year: number, name: string, field: string, cost: number, needs: string, sector: string, growth: number, about: string, good?: Tech["good"]): Tech =>
  ({ id, year, name, field, cost: cost * 1e6, needs: needs ? needs.split(",") : [], sector, growth, about, good });

/** Years are when it was first shown or put on sale. After 2026, they're the game's guess. */
export const TECHS: Tech[] = [
  T("antibiotics", 1942, "Mass-produced penicillin", "medicine", 3, "", "health", 0.004, "Infections stop being death sentences.", "health"),
  T("nuclear", 1951, "Nuclear electricity", "engineering", 60, "", "energy", 0.004, "Light bulbs run off split atoms."),
  T("computer", 1946, "The electronic computer", "technology", 8, "", "tech", 0.003, "It fills a room and adds up very fast."),
  T("transistor", 1947, "The transistor", "engineering", 6, "computer", "tech", 0.006, "A switch with no moving parts. Everything after this depends on it."),
  T("jetliner", 1952, "Jet airliners", "aviation", 45, "", "travel", 0.004, "Oceans become a day's travel."),
  T("polioVaccine", 1955, "The polio vaccine", "medicine", 5, "antibiotics", "health", 0.002, "Parents stop fearing summer.", "health"),
  T("satellite", 1957, "Satellites", "science", 70, "", "defence", 0.003, "Something you made is circling the Earth."),
  T("containers", 1956, "Container shipping", "transport", 10, "", "industry", 0.006, "A steel box changes what everything costs."),
  T("thePill", 1960, "The contraceptive pill", "medicine", 7, "", "health", 0.003, "Millions of women get to plan their lives."),
  T("highYieldCrops", 1966, "High-yield crops", "agriculture", 9, "", "agriculture", 0.005, "Harvests double where people were starving.", "health"),
  T("internetwork", 1969, "Networked computers", "technology", 20, "transistor", "tech", 0.003, "Two computers talk. The first message crashes halfway."),
  T("microchip", 1971, "The microprocessor", "engineering", 25, "transistor", "tech", 0.008, "A whole computer brain on a fingernail."),
  T("mobilePhone", 1973, "The mobile phone", "technology", 30, "transistor", "tech", 0.004, "It weighs a kilo. Nobody's going to laugh for long."),
  T("homeComputer", 1977, "Home computers", "technology", 12, "microchip", "tech", 0.006, "A computer, in a kitchen."),
  T("ivf", 1978, "IVF", "medicine", 8, "", "health", 0.001, "A baby girl is born, and arguments start."),
  T("dnaTesting", 1984, "DNA fingerprinting", "science", 9, "", "health", 0.001, "Criminals start leaving signatures.", "police"),
  T("web", 1991, "The World Wide Web", "technology", 5, "internetwork,homeComputer", "tech", 0.012, "Pages, linked to pages, for anyone."),
  T("textMessage", 1992, "Text messaging", "technology", 10, "mobilePhone", "tech", 0.002, "The first one says Merry Christmas."),
  T("hivTreatment", 1996, "Effective HIV treatment", "medicine", 40, "", "health", 0.002, "People who'd said goodbye go back to work.", "health"),
  T("hybridCar", 1997, "Hybrid cars", "engineering", 80, "microchip", "consumer", 0.002, "Two engines, one quiet street."),
  T("genome", 2003, "The human genome", "science", 120, "homeComputer", "health", 0.003, "Three billion letters, read end to end.", "health"),
  T("socialNetworks", 2004, "Social networks", "technology", 6, "web", "tech", 0.004, "Everyone you've ever met, in one place, arguing."),
  T("mobileMoney", 2007, "Mobile money", "finance", 8, "textMessage", "finance", 0.005, "Send cash by phone. It starts in Kenya."),
  T("smartphone", 2007, "The smartphone", "technology", 90, "mobilePhone,web", "tech", 0.01, "The last thing you see at night from now on."),
  T("crypto", 2009, "Cryptocurrency", "finance", 2, "web", "finance", 0.001, "Money with no bank and no manners."),
  T("electricCar", 2010, "Mass-market electric cars", "engineering", 150, "hybridCar", "consumer", 0.003, "Silent, fast, and always looking for a socket."),
  T("geneEditing", 2012, "Gene editing", "science", 40, "genome", "health", 0.003, "Cut and paste, for living things.", "health"),
  T("reusableRocket", 2015, "Reusable rockets", "engineering", 200, "satellite", "defence", 0.002, "It comes back down and lands on its feet."),
  T("mrnaVaccine", 2020, "mRNA vaccines", "medicine", 90, "genome", "health", 0.003, "A vaccine, designed in a weekend.", "health"),
  T("chatAI", 2022, "Conversational AI", "technology", 100, "smartphone", "tech", 0.012, "You ask it something. It answers. You sit back."),
  T("solidBattery", 2030, "Solid-state batteries", "engineering", 220, "electricCar", "energy", 0.006, "A week's charge in six minutes."),
  T("universalVaccine", 2033, "The universal vaccine", "medicine", 300, "mrnaVaccine", "health", 0.004, "One injection. All the flus.", "health"),
  T("quantum", 2034, "Useful quantum computers", "technology", 400, "chatAI", "tech", 0.01, "Every password on Earth gets nervous."),
  T("carbonCapture", 2037, "Cheap carbon capture", "engineering", 350, "solidBattery", "energy", 0.006, "The air starts getting cleaner."),
  T("fusion", 2042, "Fusion power", "science", 900, "quantum,nuclear", "energy", 0.02, "A star in a bottle, and nearly free electricity."),
  T("ageing", 2048, "Ageing treatment", "medicine", 800, "geneEditing,quantum", "health", 0.008, "Seventy is the new fifty, for those who can pay.", "health"),
  T("marsShip", 2040, "The Mars ship", "engineering", 1500, "reusableRocket", "defence", 0.003, "Seven months, one way."),
];
const byId = new Map(TECHS.map((t) => [t.id, t]));
export const techById = (id: string) => byId.get(id)!;
export interface Patent { techId: string; ownerId: ID; year: number; yearsLeft: number }
export interface TechState { known: Record<string, number>; inventor: Record<string, ID>; patents: Patent[]; progress: Record<string, number>; spent: number }
const state = (w: World) => w.tech!;
export const hasTech = (w: World, id: string) => !w.tech || w.tech.known[id] !== undefined;

export function initTech(w: World) {
  w.tech = { known: {}, inventor: {}, patents: [], progress: {}, spent: 0 };
  for (const t of TECHS) if (t.year < w.year) w.tech.known[t.id] = t.year;
}
/** What you could work on now. Its pieces must exist first. */
export const openResearch = (w: World) => TECHS.filter((t) => !hasTech(w, t.id) && t.needs.every((n) => hasTech(w, n)));
export function researchStrength(w: World, p: Person): number {
  const firms = Object.values(w.firms?.firms ?? {}).filter((f) => f.ownerId === p.id);
  const team = firms.reduce((s, f) => s + f.staff.reduce((a, e) => a + e.skill, 0) / 60, 0);
  return p.apt.brains * 0.3 + p.talent * 0.25 + Math.min(40, team * 4) + Math.max(p.standing.science ?? 0, p.standing.technology ?? 0, p.standing.engineering ?? 0, p.standing.medicine ?? 0) * 0.35 + (w.country.quality.schools - 50) * 0.15;
}
/** Put money and a year of your mind into something the world doesn't have yet. */
export function research(w: World, p: Person, techId: string, budget: number): Result {
  const t = byId.get(techId), s = state(w);
  if (!t || hasTech(w, techId)) return no("That already exists.");
  const missing = t.needs.filter((n) => !hasTech(w, n));
  if (missing.length) return no(`It's too early. The world still needs: ${missing.map((m) => techById(m).name.toLowerCase()).join(", ")}.`);
  if (p.age < 16) return no("Great idea. Finish school first.");
  if (!(budget > 0) || !canPay(w, p, budget)) return no("You can't fund that.");
  const strength = researchStrength(w, p);
  if (strength < 32) return no("You don't have the knowledge or the team. Study, work in science, or hire engineers.");
  if (!spendEnergy(w, p, 20)) return no("You've been awake for two days. Go home.");
  pay(w, p, budget); s.spent += budget;
  // Being decades early costs more, because nobody's built the tools.
  const early = Math.max(0, t.year - w.year), gain = (budget / t.cost) * 45 * (strength / 60) / (1 + early * 0.09) * between(w, 0.7, 1.4);
  s.progress[techId] = (s.progress[techId] ?? 0) + Math.min(gain, 34);
  if (s.progress[techId] < 100) return yes(`${t.name}: ${Math.floor(s.progress[techId])}% there.${early > 10 ? " People think you've lost your mind." : ""}`);
  discover(w, techId, p);
  s.patents.push({ techId, ownerId: p.id, year: w.year, yearsLeft: 20 });
  p.reputation.fame = clamp(p.reputation.fame + 18); p.reputation.trust = clamp(p.reputation.trust + 6);
  p.standing.science = clamp((p.standing.science ?? 0) + 20);
  return yes(`It works. ${t.about} ${early > 0 ? `You're ${early} year${early > 1 ? "s" : ""} ahead of history.` : "You got there first."}`);
}
export function discover(w: World, id: string, by?: Person) {
  const s = state(w), t = techById(id);
  if (s.known[id] !== undefined) return;
  s.known[id] = w.year;
  if (by) s.inventor[id] = by.id;
  w.country.gdp *= 1 + t.growth * (by ? 1.5 : 1);
  if (t.good) w.country.quality[t.good] = clamp(w.country.quality[t.good] + 2);
  if (w.market) w.market.shocks[t.sector] = (w.market.shocks[t.sector] ?? 0) + 0.12 + t.growth * 6;
  report(w, by ? `${by.name} invents ${t.name.replace(/^The /, "the ")}` : `${t.name}: ${t.about}`, by ? [by.id] : [], by ? "career" : "general", 95);
}
export function tickTech(w: World) {
  const s = state(w);
  for (const t of TECHS) {
    if (s.known[t.id] !== undefined || t.year > w.year) continue;
    // If its pieces are late, so is it. The future isn't certain either.
    if (t.needs.some((n) => s.known[n] === undefined) || (t.year > 2026 && rand(w) > 0.35)) continue;
    discover(w, t.id);
  }
  // A changed past pulls the future closer: things follow sooner when their parts come early.
  for (const t of TECHS) if (s.known[t.id] === undefined && t.needs.length && t.needs.every((n) => s.inventor[n]) && t.year - w.year < 12 && rand(w) < 0.12) discover(w, t.id);
  s.patents = s.patents.filter((x) => {
    const p = w.people[x.ownerId];
    if (p.alive) earn(w, p, techById(x.techId).cost * 0.12 * (1 + techById(x.techId).growth * 60));
    return p.alive && --x.yearsLeft > 0;
  });
}
