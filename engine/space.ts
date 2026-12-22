// Astronauts: selection, training, missions, and decisions made very far from help.
import { ID, Person, Result, World, between, clamp, die, isGod, newId, no, pick, rand, report, spendEnergy, yes } from "./engine";
import { bestDegree } from "./education";

export type SpaceSkill = "piloting" | "systems" | "spacewalk" | "science" | "calm";
export interface Astronaut { id: ID; skills: Record<SpaceSkill, number>; missions: { name: string; year: number; score: number }[]; daysInSpace: number; rank: "candidate" | "astronaut" | "commander" }
export interface Mission { id: ID; name: string; needs: Partial<Record<SpaceSkill, number>>; years: number; danger: number; fame: number; days: number; commander?: boolean }
export interface Flight { mission: Mission; step: number; score: number; events: number[] }
export interface SpaceState { astronauts: Record<ID, Astronaut>; missions: Mission[]; flight?: Flight; nextIntake?: number }
const state = (w: World) => (w.space ??= { astronauts: {}, missions: [] });
export const astronautOf = (w: World, p: Person): Astronaut | undefined => state(w).astronauts[p.id];

const MISSIONS: Omit<Mission, "id">[] = [
  { name: "Orbital test flight", needs: { piloting: 40, systems: 35 }, years: 0, danger: 1.2, fame: 10, days: 4 },
  { name: "Six months on the station", needs: { systems: 45, science: 40 }, years: 0, danger: 0.8, fame: 12, days: 182 },
  { name: "Repair the deep-field telescope", needs: { spacewalk: 55, systems: 50 }, years: 0, danger: 2, fame: 16, days: 14 },
  { name: "Lunar landing", needs: { piloting: 65, calm: 60, spacewalk: 55 }, years: 0, danger: 3.5, fame: 35, days: 12 },
  { name: "Lunar base command", needs: { systems: 70, calm: 65, science: 55 }, years: 1, danger: 2, fame: 25, days: 340, commander: true },
  { name: "Mars", needs: { piloting: 76, systems: 76, calm: 78, spacewalk: 66 }, years: 3, danger: 12, fame: 60, days: 970, commander: true },
];
const EVENTS: { text: string; options: [string, SpaceSkill][] }[] = [
  { text: "An alarm you've only heard in training. Cabin pressure is dropping, slowly.", options: [["Find the leak by hand", "calm"], ["Isolate modules from the console", "systems"]] },
  { text: "Your glove snags. The tether's caught, and you're drifting away from the hull.", options: [["Pull yourself in, hand over hand", "spacewalk"], ["Stop moving. Breathe. Think", "calm"]] },
  { text: "The landing computer freezes at 300 metres.", options: [["Take the stick", "piloting"], ["Restart it. You have eleven seconds", "systems"]] },
  { text: "A crewmate hasn't slept in days, and has stopped answering Earth.", options: [["Sit with them all night", "calm"], ["Give them your experiment to run", "science"]] },
  { text: "The sample is moving. It shouldn't be moving.", options: [["Follow procedure, seal it, film it", "science"], ["Get everyone out first", "calm"]] },
];

export function applyToAgency(w: World, p: Person): Result {
  if (astronautOf(w, p)) return no("You're already in the programme.");
  if (w.tech && w.tech.known.satellite === undefined) return no("Nobody's even put a satellite up yet. Give it time, or invent it.");
  if (p.career) return no(`Leave ${p.career} first.`);
  if ((state(w).nextIntake ?? 0) > w.year) return no(`The next intake is in ${state(w).nextIntake}.`);
  if (p.age < 24 || p.age > 46) return no("They take people between 24 and 46.");
  const d = bestDegree(p, ["science", "engineering", "aviation", "medicine", "military"], 2);
  if (!d) return no("They want a degree in science, engineering or medicine, or real flying or military training.");
  if (!spendEnergy(w, p, 20)) return no("The physical alone would finish you this year.");
  const years = Math.max(p.experience.aviation ?? 0, p.experience.military ?? 0, p.experience.engineering ?? 0, p.experience.science ?? 0, p.experience.medicine ?? 0);
  const mark = d.score * 0.25 + d.level * 3 + p.apt.fitness * 0.3 + p.apt.brains * 0.2 + p.talent * 0.15 + Math.min(16, years * 3) + between(w, -10, 10);
  state(w).nextIntake = w.year + 4;
  if (mark < 74) return no(`Eighteen thousand applied. You reach round ${mark > 64 ? "four" : mark > 52 ? "three" : "one"} of five.`);
  const s = (n: number) => clamp(n * 0.35 + p.talent * 0.15 + between(w, 0, 8));
  state(w).astronauts[p.id] = { id: p.id, rank: "candidate", missions: [], daysInSpace: 0, skills: { piloting: s(p.apt.craft + Math.min(40, (p.experience.aviation ?? 0) * 6)), systems: s(p.apt.brains), spacewalk: s(p.apt.fitness), science: s(p.apt.brains), calm: s(p.apt.leadership) } };
  p.job = undefined; p.career = "space"; p.salary = 95_000;
  offer(w);
  report(w, `${p.name} selected as an astronaut candidate`, [p.id], "career", 85);
  return yes("Twelve out of eighteen thousand. Your mother asks if it's safe. You say yes.");
}
export function trainFor(w: World, p: Person, skill: SpaceSkill): Result {
  const a = astronautOf(w, p);
  if (!a || p.career !== "space") return no("You're not in the programme.");
  if (!spendEnergy(w, p, 14)) return no("The centrifuge wins this round.");
  const ceiling = 62 + p.talent * 0.28; // not everyone has it in them
  const gain = between(w, 4, 9) * Math.max(0, 1 - a.skills[skill] / ceiling) * (0.6 + p.talent / 125);
  a.skills[skill] = clamp(a.skills[skill] + gain);
  return yes({ piloting: "Forty landings. Thirty-eight survived.", systems: "You could rebuild the toilet blindfolded. You may have to.", spacewalk: "Six hours underwater in a suit that hates you.", science: "You learn to pipette in mittens.", calm: "Three days alone in a cave. You name the rocks." }[skill] + ` ${skill} up ${gain.toFixed(1)}.`);
}
function offer(w: World) { state(w).missions = MISSIONS.filter((m) => rand(w) < (m.name === "Mars" ? 0.06 : m.name.startsWith("Lunar") ? 0.12 : 1)).sort(() => rand(w) - 0.5).slice(0, 3).map((m) => ({ ...m, id: newId(w, "x") })); }

export function launchMission(w: World, p: Person, missionId: ID): Result {
  const s = state(w), a = astronautOf(w, p), m = s.missions.find((x) => x.id === missionId);
  if (!a || !m || p.career !== "space") return no("That seat isn't yours.");
  if (s.flight) return no("You're already flying.");
  const early: Record<string, number> = { "Six months on the station": 1971, "Repair the deep-field telescope": 1990, "Lunar landing": 1969, "Lunar base command": 2030 };
  if ((early[m.name] ?? 0) > w.year && w.tech) return no("The rocket for that is still a drawing.");
  if (m.name === "Mars" && w.tech && w.tech.known.marsShip === undefined) return no("Nobody's built a ship that can get there. Someone should.");
  for (const [k, n] of Object.entries(m.needs)) if (a.skills[k as SpaceSkill] < n!) return no(`The flight board says no. They want ${k} at ${n}, and you're at ${Math.round(a.skills[k as SpaceSkill])}.`);
  if (m.commander && a.missions.length < 2) return no("That one goes to people who've flown twice.");
  if (!spendEnergy(w, p, 35)) return no("Medical grounds you until next year.");
  s.missions = s.missions.filter((x) => x !== m);
  const pool = EVENTS.map((_, i) => i).sort(() => rand(w) - 0.5);
  s.flight = { mission: m, step: 0, score: 0, events: pool.slice(0, m.danger > 3 ? 3 : 2) };
  return yes(`Eight and a half minutes of noise, then none at all. ${EVENTS[s.flight.events[0]].text}`);
}
export const flightAsk = (w: World) => { const f = state(w).flight; return f ? EVENTS[f.events[f.step]].text : ""; };
export const flightChoices = (w: World) => { const f = state(w).flight; return f ? EVENTS[f.events[f.step]].options.map((o) => o[0]) : []; };
export function decideInFlight(w: World, p: Person, choice: number): Result {
  const s = state(w), f = s.flight, a = astronautOf(w, p);
  const o = f && EVENTS[f.events[f.step]].options[choice];
  if (!f || !a || !o) return no("There's nothing to decide. Look out of the window.");
  const margin = a.skills[o[1]] + between(w, -22, 22) - (32 + f.mission.danger * 3);
  f.score += margin; f.step++;
  if (margin < -20 && rand(w) < f.mission.danger * 0.05 && !(isGod(w, p) && w.god.immortal)) {
    s.flight = undefined;
    p.reputation.fame = 100;
    die(w, p, `is lost on the ${f.mission.name} mission`);
    return no("Mission control keeps the channel open for three days.");
  }
  const said = margin > 10 ? "It holds." : margin > -10 ? "It holds, barely. Nobody speaks for a while." : "It goes wrong, then less wrong. You're alive.";
  if (f.step < f.events.length) return yes(`${said} ${EVENTS[f.events[f.step]].text}`);
  s.flight = undefined;
  const score = clamp(60 + f.score / f.events.length);
  a.missions.push({ name: f.mission.name, year: w.year, score }); a.daysInSpace += f.mission.days;
  a.rank = a.missions.length >= 2 ? "commander" : "astronaut";
  a.skills.calm = clamp(a.skills.calm + 5);
  p.salary = Math.round(p.salary * 1.15);
  p.reputation.fame = clamp(p.reputation.fame + f.mission.fame * (0.5 + score / 150)); p.reputation.trust = clamp(p.reputation.trust + 8);
  p.standing.science = clamp((p.standing.science ?? 0) + 10);
  if (f.mission.years) p.energy = 0;
  report(w, f.mission.name === "Mars" ? `${p.name} walks on Mars` : `${p.name} returns from ${f.mission.name}`, [p.id], "career", 95);
  return yes(`${said} Splashdown. ${f.mission.days} days in space, and the air smells of everything at once.`);
}
export function leaveAgency(w: World, p: Person): Result {
  if (p.career !== "space") return no("You're not in the programme.");
  p.career = undefined; p.salary = 0; state(w).flight = undefined;
  return yes("You keep the jacket. Schools will ask you to visit for the rest of your life.");
}
export function tickSpace(w: World) {
  const s = state(w), p = w.people[w.playerId], a = astronautOf(w, p);
  s.flight = undefined;
  if (!a || !p.alive || p.career !== "space") return;
  if (p.age > 60) { leaveAgency(w, p); report(w, `${p.name} hangs up the flight suit`, [p.id], "career", 80); return; }
  for (const k of ["piloting", "spacewalk"] as SpaceSkill[]) if (p.age > 48) a.skills[k] = clamp(a.skills[k] - 1.5);
  offer(w);
  if (rand(w) < 0.1) report(w, pick(w, ["Launch delayed by weather, again", "Agency budget under review in parliament"]), [], "general");
}
