// Growing up. What you do before 18 shapes your grades, your gifts and who your parents think you are.
import { Person, Result, World, between, clamp, no, parentsOf, pick, rand, report, spendEnergy, yes } from "./engine";

export type Play = "study" | "football" | "read" | "makeThings" | "music" | "help" | "friends" | "trouble" | "askQuestions";
export function childhood(w: World, p: Person, what: Play): Result {
  if (p.age >= 18) return no("You're supposed to be an adult now.");
  if (p.age < 4) return no("You're working on walking.");
  if (!spendEnergy(w, p, 18)) return no("It's past your bedtime.");
  const grow = (k: keyof Person["apt"], n: number) => { p.apt[k] = clamp(p.apt[k] + n * between(w, 0.6, 1.4) * (1 - p.apt[k] / 130)); };
  const mum = parentsOf(w, p).filter((x) => x.alive), please = (n: number) => { for (const x of mum) x.relationships[p.id] = clamp((x.relationships[p.id] ?? 0) + n, -100, 100); };
  switch (what) {
    case "study": p.education.grade = clamp(p.education.grade + 2.2 * (1 - p.education.grade / 115)); grow("brains", 1.4); please(1); return yes(pick(w, ["You stay in when it's sunny.", "You get a gold star, and keep it.", "Fractions finally make sense."]));
    case "football": grow("fitness", 3); grow("people", 0.8); return yes(pick(w, ["Two stones for goalposts. You play until nobody can see the ball.", "You score, and tell everyone for a week."]));
    case "read": grow("brains", 1.8); grow("creativity", 1.4); p.education.grade = clamp(p.education.grade + 0.8); return yes("Under the blanket, with a torch. One more chapter.");
    case "makeThings": grow("craft", 3); grow("creativity", 1); return yes(pick(w, ["You take the radio apart. Most of it goes back.", "You build a car out of wire and bottle tops, and it steers."]));
    case "music": grow("creativity", 3); return yes("The same four notes, all afternoon. Then, suddenly, a song.");
    case "help": please(5); grow("leadership", 0.8); p.reputation.trust = clamp(p.reputation.trust + 1); return yes("You carry the water without being asked. Someone notices.");
    case "friends": grow("people", 3); p.connections = clamp(p.connections + 1); return yes("You make a friend by sharing half a biscuit. That's still how it works.");
    case "trouble": grow("leadership", 1.6); grow("people", 1); please(-6); p.education.grade = clamp(p.education.grade - 1.5); p.reputation.fear = clamp(p.reputation.fear + 1); return rand(w) < 0.4 ? no("Caught. You say it was your idea. It was.") : yes("You run until your lungs burn, laughing.");
    case "askQuestions": grow("brains", 2.2); return yes("\"But why?\" You ask it nineteen times. Somebody finally tells you the truth.");
  }
}
export function tickChildhood(w: World) {
  const p = w.people[w.playerId];
  if (!p.alive || p.age >= 18) return;
  for (const x of parentsOf(w, p)) if (x.alive) x.relationships[p.id] = clamp((x.relationships[p.id] ?? 50) + between(w, -2, 3), -100, 100);
  if (p.age < 6) return;
  p.education.grade = clamp(p.education.grade + (w.country.quality.schools - 45) * 0.012 + between(w, -1, 1));
  if (p.age === 6) report(w, `${p.name} starts school`, [p.id], "family", 60);
}
