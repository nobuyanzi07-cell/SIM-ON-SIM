// Real history from 1940, year by year. Some moments can be changed, if you're the right person at the right time.
import { Person, Result, World, between, clamp, no, rand, report, spendEnergy, yes } from "./engine";
import { nationInfo } from "./nations";
import { seatOf, isPresident } from "./politics";
import type { Sector } from "./invest";

export type Role = "leader" | "politician" | "scientist" | "doctor" | "engineer" | "journalist" | "financier" | "tycoon" | "officer" | "famous";
export interface Turning { roles: Role[]; ask: string; doing: string; chance: number; saved: string; mood?: number; stability?: number }
export interface Moment_ {
  id: string; year: number; text: string; mood: number; sectors?: Partial<Record<Sector, number>>;
  at?: string[]; hit?: number; // countries it happens in, and what it does to their economy
  health?: number; needs?: string; // only happens if that event went as history says
  turn?: Turning; big?: boolean;
}
const E = (id: string, year: number, text: string, mood = 0, o: Partial<Moment_> = {}): Moment_ => ({ id, year, text, mood, ...o });

export const HISTORY: Moment_[] = [
  E("france40", 1940, "France falls. Britain fights on alone in the skies", -0.12, { at: ["fr", "gb"], hit: -0.08, sectors: { defence: 0.25 }, big: true }),
  E("pearl", 1941, "The Soviet Union is invaded. Pearl Harbor is attacked, and the whole world is at war", -0.12, { sectors: { defence: 0.3 }, big: true }),
  E("midway", 1942, "The war turns in the Pacific and the North African desert", 0.06, { sectors: { defence: 0.1 } }),
  E("stalingrad", 1943, "The German army surrenders at Stalingrad", 0.1),
  E("dday", 1944, "Allied troops land in Normandy. The liberation of Europe begins", 0.12, { big: true }),
  E("war45", 1945, "The war ends. The camps are opened, and the world learns six million Jews were murdered. Two cities in Japan are gone in seconds", 0.14, { sectors: { defence: -0.2, consumer: 0.15, industry: 0.1 }, big: true }),
  E("un45", 1945, "Fifty nations found the United Nations", 0.02),
  E("india47", 1947, "India and Pakistan are independent. Partition uproots millions, and up to a million die", 0, { at: ["in"], hit: -0.03, big: true }),
  E("apartheid48", 1948, "South Africa's new government makes apartheid law", 0, { at: ["za"] }),
  E("rights48", 1948, "The Universal Declaration of Human Rights is adopted. Israel declares independence, and the first Arab-Israeli war begins", 0, { at: ["jo", "eg"], hit: -0.02 }),
  E("marshall48", 1948, "Marshall Plan money starts rebuilding Europe", 0.08, { at: ["gb", "fr", "nl", "dk"], hit: 0.03 }),
  E("china49", 1949, "The People's Republic of China is proclaimed", 0, { at: ["cn"] }),
  E("korea50", 1950, "War breaks out in Korea", -0.06, { at: ["kr"], hit: -0.12, sectors: { defence: 0.2 }, big: true }),
  E("maumau52", 1952, "A state of emergency is declared in Kenya as the Mau Mau uprising against colonial rule begins", 0, { at: ["ke"], hit: -0.02 }),
  E("everest53", 1953, "Everest is climbed. The shape of DNA is found. The fighting in Korea stops", 0.06, { at: ["kr"], hit: 0.03 }),
  E("rights54", 1954, "America's Supreme Court rules segregated schools unconstitutional", 0.05, { at: ["us"] }),
  E("montgomery55", 1955, "A bus boycott in Montgomery, Alabama gives the civil rights movement its voice", 0, { at: ["us"] }),
  E("suez56", 1956, "Egypt takes the Suez Canal. Britain and France invade, and have to back down", -0.06, { at: ["eg", "gb", "fr"], sectors: { energy: 0.2, travel: -0.1 } }),
  E("ghana57", 1957, "Ghana becomes independent. A beeping metal ball called Sputnik starts the space race", 0, { at: ["gh"], sectors: { defence: 0.1, tech: 0.05 }, big: true }),
  E("africa60", 1960, "The Year of Africa: seventeen nations become independent", 0, { at: ["ng"], big: true }),
  E("gagarin61", 1961, "A human being orbits the Earth for the first time. In Berlin, a wall goes up overnight", 0, { sectors: { defence: 0.08, tech: 0.05 }, big: true }),
  E("cuba62", 1962, "For thirteen days over missiles in Cuba, the world waits to find out if it will end", -0.14, { big: true, sectors: { defence: 0.12 }, turn: { roles: ["leader", "journalist", "famous"], ask: "Missiles have been photographed in Cuba. Nobody's told the public yet.", doing: "Open a back channel", chance: 0.5, saved: "A quiet deal over Cuba is struck before the public ever hears the word missile", mood: 0.04, stability: 3 } }),
  E("kenya63", 1963, "Kenya raises its own flag. In Washington, 250,000 people march for civil rights. In Dallas, America's president is shot", -0.03, { at: ["ke"], big: true }),
  E("rights64", 1964, "The Civil Rights Act becomes law in America. Japan's bullet train makes its first run", 0.05, { at: ["us", "jp"] }),
  E("vietnam65", 1965, "American combat troops land in Vietnam", 0, { at: ["us", "th"], sectors: { defence: 0.15 } }),
  E("cultural66", 1966, "The Cultural Revolution begins in China", 0, { at: ["cn"], hit: -0.05 }),
  E("heart67", 1967, "A human heart is transplanted in Cape Town. War breaks out in Biafra, and lasts six days in the Middle East", 0, { at: ["za", "ng", "eg", "jo"], hit: -0.02, sectors: { health: 0.06 } }),
  E("year68", 1968, "A year of protest, from Paris to Prague to Mexico City. Civil rights leaders are murdered", -0.03, { at: ["fr", "us", "mx"] }),
  E("moon69", 1969, "Two people walk on the Moon while the world watches", 0.03, { sectors: { tech: 0.08 }, big: true }),
  E("gold71", 1971, "The dollar is cut loose from gold", -0.03, { sectors: { finance: 0.05 } }),
  E("oil73", 1973, "An oil embargo quadruples prices. Queues at petrol stations stretch for blocks", -0.28, { sectors: { energy: 0.65, travel: -0.3, consumer: -0.1 }, big: true, turn: { roles: ["leader", "tycoon", "engineer"], ask: "Oil producers are talking about using supply as a weapon.", doing: "Build emergency reserves and a second supplier", chance: 0.45, saved: "The oil embargo bites less than feared, thanks to reserves filled in time", mood: -0.09 } }),
  E("ethiopia74", 1974, "Soldiers depose Ethiopia's emperor, ending a dynasty that claimed three thousand years", 0, { at: ["et"], hit: -0.05 }),
  E("saigon75", 1975, "Saigon falls and the Vietnam War is over. Spain has a king again", 0.05, { at: ["es"] }),
  E("soweto76", 1976, "Schoolchildren march in Soweto, and police open fire. The world can't look away", 0, { at: ["za"], hit: -0.02 }),
  E("iran79", 1979, "Revolution in Iran sends oil prices soaring again. Soviet troops enter Afghanistan", -0.12, { sectors: { energy: 0.45, travel: -0.2 }, big: true }),
  E("smallpox80", 1980, "Smallpox is gone. The first human disease ever wiped out", 0.03, { health: 1, sectors: { health: 0.05 } }),
  E("aids81", 1981, "Doctors describe a strange new illness in young men. It'll be named AIDS", 0, { health: -3, at: ["za", "ke", "sz", "tz"], turn: { roles: ["doctor", "scientist", "leader", "journalist"], ask: "Five healthy young men have fallen ill with something nobody recognises. Almost nobody's paying attention.", doing: "Make people pay attention, now", chance: 0.4, saved: "Early warnings about AIDS are heeded, and testing and care start years sooner", stability: 1 } }),
  E("debt82", 1982, "Mexico can't pay its debts, and a decade of crisis begins across Latin America", -0.07, { at: ["mx", "br"], hit: -0.06, sectors: { finance: -0.1 } }),
  E("famine84", 1984, "Famine in Ethiopia. The pictures reach every living room", 0, { at: ["et"], hit: -0.08, health: -2, turn: { roles: ["leader", "tycoon", "journalist", "famous"], ask: "The rains have failed in northern Ethiopia, and the government won't admit what's coming.", doing: "Get food and cameras there before the world wakes up", chance: 0.55, saved: "Food reaches Ethiopia early. It's still a terrible year, but hundreds of thousands live" } }),
  E("chernobyl86", 1986, "A reactor explodes at Chernobyl. A cloud drifts across Europe", -0.04, { at: ["ru", "se"], hit: -0.02, sectors: { energy: 0.08 }, big: true, turn: { roles: ["engineer", "scientist", "journalist"], ask: "A leaked report says a Soviet reactor design has a flaw nobody will admit.", doing: "Publish the flaw", chance: 0.35, saved: "A flawed Soviet reactor is shut down after a leaked report. Few people ever hear of Chernobyl", mood: 0.02, stability: 2 } }),
  E("challenger86", 1986, "The space shuttle Challenger breaks apart 73 seconds after launch, killing all seven on board", 0, { at: ["us"], turn: { roles: ["engineer", "scientist"], ask: "It's going to be freezing on launch day, and you've seen what cold does to those seals.", doing: "Refuse to sign, loudly", chance: 0.5, saved: "A shuttle launch is scrubbed over frozen seals. Seven astronauts go home for dinner" } }),
  E("crash87", 1987, "Black Monday: Wall Street loses over a fifth of its value in one day", -0.2, { sectors: { finance: -0.12 }, big: true }),
  E("wall89", 1989, "The Berlin Wall comes down. In Beijing, tanks end the protests in Tiananmen Square", 0.08, { at: ["de", "cn"], big: true, sectors: { defence: -0.12 } }),
  E("mandela90", 1990, "Nelson Mandela walks free after 27 years. Iraq invades Kuwait", -0.06, { at: ["za"], sectors: { energy: 0.25, defence: 0.1 }, big: true }),
  E("ussr91", 1991, "The Soviet Union dissolves. The Cold War is over", 0.1, { at: ["ru"], hit: -0.18, sectors: { defence: -0.18 }, big: true }),
  E("multi92", 1992, "Kenya holds its first multi-party election in 26 years", 0, { at: ["ke"] }),
  E("rwanda94", 1994, "In a hundred days, around 800,000 people are murdered in the genocide against the Tutsi in Rwanda, while the world debates what to call it", 0, { at: ["tz"], big: true, turn: { roles: ["leader", "officer", "journalist"], ask: "A UN general in Kigali has sent a warning. Someone's stockpiling weapons and writing lists of names.", doing: "Force the world to answer him", chance: 0.4, saved: "Reinforced peacekeepers hold parts of Rwanda. The killing isn't prevented, but many thousands are saved" } }),
  E("vote94", 1994, "South Africans of every colour vote together for the first time. Some queue all day, smiling", 0.03, { at: ["za"], hit: 0.02, big: true }),
  E("dolly96", 1996, "A sheep called Dolly is born, and she's a copy", 0, { at: ["gb"], sectors: { health: 0.08 } }),
  E("asia97", 1997, "Currencies collapse across Asia in a matter of weeks", -0.09, { at: ["th", "kr", "jp"], hit: -0.09, sectors: { finance: -0.1 }, turn: { roles: ["financier", "leader"], ask: "Thailand's reserves are nearly gone, and nobody's saying so.", doing: "Arrange an early rescue", chance: 0.45, saved: "A rescue package lands in time, and Asia's currency scare stays a scare", mood: -0.02 } }),
  E("embassies98", 1998, "Bombs destroy the American embassies in Nairobi and Dar es Salaam. More than 200 people are killed, most of them Kenyan", -0.02, { at: ["ke", "tz"], hit: -0.02, big: true }),
  E("euro99", 1999, "Eleven countries start using one currency. Everyone's worried computers can't count to 2000", 0.12, { sectors: { tech: 0.35 } }),
  E("dotcom00", 2000, "The dot-com bubble bursts. Companies with no profits turn out to have no future", -0.14, { sectors: { tech: -0.45, consumer: -0.15, media: -0.2 }, big: true }),
  E("sept01", 2001, "On September 11th, hijacked planes hit New York and Washington, killing nearly 3,000 people. War begins in Afghanistan", -0.15, { at: ["us"], hit: -0.02, sectors: { travel: -0.45, defence: 0.25 }, big: true }),
  E("iraq03", 2003, "America and its allies invade Iraq, as millions march against it", 0.08, { at: ["us", "gb", "jo"], sectors: { defence: 0.12, energy: 0.12 } }),
  E("tsunami04", 2004, "An earthquake under the Indian Ocean sends waves across fourteen countries. Around 230,000 people die", -0.02, { at: ["th", "in"], hit: -0.03, big: true, turn: { roles: ["scientist", "leader", "engineer"], ask: "There's no tsunami warning system in the Indian Ocean. The fault's been quiet for a long time.", doing: "Get warning buoys and sirens in place", chance: 0.6, saved: "Sirens sound across the Indian Ocean an hour before the waves. Beaches are empty when they land" } }),
  E("kenya07", 2007, "A disputed election in Kenya turns violent. Over 1,000 people die before a deal is signed", 0, { at: ["ke"], hit: -0.05, turn: { roles: ["leader", "politician", "journalist", "famous"], ask: "Kenya's election is close, and the talk in both camps is getting ugly.", doing: "Bring both sides to one table before the vote", chance: 0.5, saved: "Both sides in Kenya sign a pact before the vote. It's tense, and it's peaceful" } }),
  E("crash08", 2008, "Banks fail, and the world economy nearly follows. It's the worst crisis since the 1930s", -0.38, { hit: -0.04, sectors: { finance: -0.22, property: -0.25, travel: -0.1 }, big: true, turn: { roles: ["financier", "leader", "journalist"], ask: "You've read what's inside these mortgage bonds. It's rubbish, with a gold star on it.", doing: "Sound the alarm and force the books open", chance: 0.4, saved: "Regulators unwind the mortgage bubble. It hurts, but no big bank falls", mood: -0.12, stability: 2 } }),
  E("cup10", 2010, "The World Cup comes to Africa. The whole continent blows a plastic horn. Kenya votes in a new constitution", 0.06, { at: ["za", "ke"], hit: 0.01 }),
  E("spring11", 2011, "Protests topple governments across the Arab world. An earthquake and tsunami strike Japan, and a reactor melts down at Fukushima", -0.03, { at: ["eg", "jp"], hit: -0.03, sectors: { energy: 0.08 }, big: true }),
  E("ebola14", 2014, "Ebola tears through West Africa. Russia annexes Crimea", -0.02, { health: -1, at: ["ng", "gh"], sectors: { defence: 0.06 }, turn: { roles: ["doctor", "scientist", "leader"], ask: "A two-year-old has died in a village in Guinea. So has everyone who looked after him.", doing: "Send doctors and suits this week, not this year", chance: 0.55, saved: "Ebola is contained in a handful of villages in Guinea" } }),
  E("paris15", 2015, "Nearly every country on Earth agrees to fight climate change", 0.01, { sectors: { energy: -0.12 } }),
  E("brexit16", 2016, "Britain votes to leave the European Union", 0.02, { at: ["gb"], hit: -0.02 }),
  E("marathon19", 2019, "A Kenyan runs a marathon distance in under two hours. A black hole has its picture taken", 0.16, { at: ["ke"] }),
  E("covid20", 2020, "A new virus shuts down the world. Streets are empty, hospitals aren't, and millions die", 0.02, { hit: -0.05, health: -5, sectors: { travel: -0.5, tech: 0.35, health: 0.2, consumer: 0.1, energy: -0.25 }, big: true, turn: { roles: ["doctor", "scientist", "leader", "journalist"], ask: "There's a cluster of odd pneumonia cases, and a doctor's being told to keep quiet.", doing: "Share the data with the world tonight", chance: 0.35, saved: "A new virus is caught early and ringed off. The world grumbles about a few cancelled flights", mood: 0.1, stability: 3 } }),
  E("vaccines21", 2021, "Vaccines roll out faster than any in history, and unequally. Markets boom", 0.2, { needs: "covid20", health: 3, sectors: { health: 0.12, travel: 0.2 } }),
  E("ukraine22", 2022, "Russia launches a full-scale invasion of Ukraine. Fuel and bread prices jump everywhere", -0.17, { at: ["ru"], hit: -0.03, sectors: { energy: 0.4, defence: 0.25, agriculture: 0.3, tech: -0.18 }, big: true }),
  E("gaza23", 2023, "Hamas attacks Israel, killing about 1,200 people. The war in Gaza that follows kills tens of thousands. An earthquake devastates Turkey and Syria", 0.14, { at: ["jo", "eg"], hit: -0.01, sectors: { defence: 0.12, tech: 0.2 }, big: true }),
  E("genz24", 2024, "Young Kenyans fill the streets against a tax bill, and it's withdrawn. Chip makers become the most valuable companies on Earth", 0.16, { at: ["ke"], sectors: { tech: 0.35 } }),
  E("tariffs25", 2025, "Sweeping new tariffs shake world trade, and markets lurch down and back up", 0.08, { sectors: { industry: -0.08, defence: 0.15 } }),
  E("cup26", 2026, "Forty-eight teams play a World Cup across three countries", 0.04, { at: ["us", "mx", "ca"] }),
];

export interface HistoryState { happened: Record<string, number>; changed: Record<string, { by: string; year: number }>; pending: Record<string, true>; tried: Record<string, true>; legacy: number; calm: number; real: boolean }
const state = (w: World) => w.history!;
/** `real` plays the true timeline. Without it, every year is made up from global events. */
export function initHistory(w: World, real = true) {
  w.history = { happened: {}, changed: {}, pending: {}, tried: {}, legacy: 0, calm: 0, real };
  for (const e of HISTORY) if (e.year < w.year) w.history.happened[e.id] = e.year;
}

export function rolesOf(w: World, p: Person): Role[] {
  const s = (f: string) => p.standing[f] ?? 0, r: Role[] = [], worth = p.cash + (p.portfolio?.value ?? 0);
  if (isPresident(w, p)) r.push("leader", "politician"); else if (seatOf(w, p)) r.push("politician");
  if (s("science") > 25) r.push("scientist");
  if (s("medicine") > 25) r.push("doctor");
  if (s("engineering") > 25 || s("technology") > 40) r.push("engineer");
  if (s("journalism") > 25) r.push("journalist");
  if (s("finance") > 35) r.push("financier");
  if (s("military") > 30) r.push("officer");
  if (worth > 50_000_000) r.push("tycoon");
  if (p.reputation.fame > 55) r.push("famous");
  return r;
}
/** Moments coming in the next two years that someone like you could change. */
export function turningPoints(w: World, p: Person) {
  if (!state(w).real) return [];
  const mine = rolesOf(w, p);
  return HISTORY.filter((e) => e.turn && e.year > w.year && e.year <= w.year + 2 && !state(w).tried[e.id] && e.turn.roles.some((r) => mine.includes(r)))
    .map((e) => ({ id: e.id, year: e.year, ask: e.turn!.ask, option: e.turn!.doing }));
}
export function changeHistory(w: World, p: Person, id: string): Result {
  const s = state(w), e = HISTORY.find((x) => x.id === id);
  if (!e?.turn || !turningPoints(w, p).some((x) => x.id === id)) return no("That isn't yours to change. Not now, or not yet.");
  if (!spendEnergy(w, p, 25)) return no("You know what's coming, and you're too tired to stop it.");
  s.tried[id] = true;
  const fit = e.turn.roles.filter((r) => rolesOf(w, p).includes(r)).length;
  const chance = clamp(e.turn.chance * 0.7 + fit * 0.05 + (p.reputation.trust - 50) * 0.004 + p.connections * 0.0015 + p.talent * 0.001, 0.1, 0.92);
  if (rand(w) > chance) return no("They thank you for your concern. The meeting ends on time.");
  s.pending[id] = true;
  return yes("Something shifts. You won't know how much until it doesn't happen.");
}

export function tickHistory(w: World) {
  const s = state(w), c = w.country;
  if (s.real) for (const e of HISTORY) {
    if (e.year !== w.year || s.happened[e.id] !== undefined || s.changed[e.id]) continue;
    if (e.needs && s.changed[e.needs]) continue; // no crisis, no recovery
    const saved = s.pending[e.id] && e.turn, me = w.people[w.playerId], home = !e.at || e.at.includes(c.code);
    if (saved) {
      s.changed[e.id] = { by: me.id, year: w.year }; delete s.pending[e.id];
      s.legacy++; s.calm += e.turn!.stability ?? 1;
      w.shock += e.turn!.mood ?? 0;
      me.reputation.trust = clamp(me.reputation.trust + 8); me.reputation.fame = clamp(me.reputation.fame + 10);
      report(w, e.turn!.saved, [me.id], "career", 92);
      continue;
    }
    s.happened[e.id] = w.year;
    w.shock += e.mood;
    if (w.market) for (const [k, v] of Object.entries(e.sectors ?? {})) w.market.shocks[k] = (w.market.shocks[k] ?? 0) + v!;
    if (e.hit && home) { c.gdp *= 1 + e.hit; if (e.hit < -0.03) { c.stability = clamp(c.stability + e.hit * 90); c.approval = clamp(c.approval + e.hit * 80); } }
    if (e.health && home) c.quality.health = clamp(c.quality.health + e.health);
    report(w, e.text, [], "general", e.big ? 95 : 70);
  }
  if (!s.real || w.year > 2026) imagine(w);
}

/** After 2026, or with real history switched off, nobody knows. What you changed before makes these kinder or crueller. */
function imagine(w: World) {
  const s = state(w), c = w.country, luck = clamp(s.calm * 0.012, 0, 0.35), climate = w.tech?.known.carbonCapture !== undefined ? 0.3 : 1;
  const roll = (chance: number) => rand(w) < chance * (1 - luck);
  const hit = (text: string, mood: number, sectors: Partial<Record<Sector, number>>, gdp = 0, q = 80) => {
    w.shock += mood; c.gdp *= 1 + gdp;
    if (w.market) for (const [k, v] of Object.entries(sectors)) w.market.shocks[k] = (w.market.shocks[k] ?? 0) + v!;
    report(w, text, [], "general", q);
  };
  if (roll(0.05)) hit("Markets crash after years of cheap borrowing", -between(w, 0.2, 0.38), { finance: -0.2, property: -0.2 }, -0.03, 92);
  else if (rand(w) < 0.12 + luck * 0.2) hit("A wave of optimism lifts markets round the world", between(w, 0.1, 0.22), { tech: 0.1 }, 0.01);
  if (roll(w.tech?.known.universalVaccine ? 0.004 : 0.022)) { hit("A new virus spreads faster than the headlines about it", -0.12, { travel: -0.4, health: 0.3, tech: 0.15 }, -0.04, 95); c.quality.health = clamp(c.quality.health - 4); }
  if (rand(w) < 0.09 * climate) hit("A summer of record heat ruins harvests on three continents", -0.03, { agriculture: 0.35, energy: 0.1, property: -0.06 }, -0.01);
  // One world event most years, never the same one twice in a row.
  const online = w.tech?.known.web !== undefined;
  const events: [string, number, Partial<Record<Sector, number>>, number?][] = [
    ["A huge earthquake levels a coastal city, and rescuers fly in from forty countries", -0.02, { industry: 0.05 }],
    ["A volcano grounds every flight on a continent for three weeks", -0.03, { travel: -0.25 }],
    ["Two old enemies shake hands on live television", 0.05, { defence: -0.12 }, 0.002],
    ["A shipping lane is blocked, and shelves empty round the world", -0.05, { consumer: -0.12, industry: -0.06 }],
    ["Women walk out of work for a day in sixty countries. Everything stops", 0, {}],
    ["Gold is found where nobody was looking", 0.01, { finance: 0.05 }, 0.002],
    ["The biggest sporting event on Earth ends in a shoot-out", 0.02, { media: 0.12 }],
    ["Rich countries agree to cancel poor countries' debts", 0.03, { finance: -0.05 }, 0.004],
    ["Food prices double, and governments wobble", -0.05, { agriculture: 0.35 }, -0.005],
    ["Scientists hear something from deep space they can't explain. It stops after nine minutes", 0.01, { tech: 0.08 }],
    ["A bank that couldn't fail, fails", -0.1, { finance: -0.25 }, -0.008],
    ["Millions march in the biggest protests anyone can remember", -0.02, {}],
    ["A trade war breaks out over steel, then cheese, then everything", -0.06, { industry: -0.12, agriculture: -0.05 }, -0.004],
    ["A disease that's killed for centuries is wiped out", 0.03, { health: 0.1 }],
    ...(online ? [["Half the internet goes dark for a day. People talk to their neighbours", -0.03, { tech: -0.12 }] as [string, number, Partial<Record<Sector, number>>], ["Hackers steal the records of a billion people", -0.02, { tech: -0.1, defence: 0.06 }] as [string, number, Partial<Record<Sector, number>>]] : []),
  ];
  if (rand(w) < 0.7) {
    const fresh = events.filter(([text]) => !w.news.some((n) => n.headline === text && n.year > w.year - 25)), e = fresh[Math.floor(rand(w) * fresh.length)];
    if (e) hit(e[0], e[1], e[2], e[3] ?? 0, 72);
  }
  if (rand(w) < 0.03) hit("Oil prices swing wildly after a pipeline attack", -0.05, { energy: 0.3, travel: -0.12 });
}
/** How the world you're living in differs from the one in the textbooks. */
export const alteredTimeline = (w: World) => Object.keys(state(w).changed).map((id) => { const e = HISTORY.find((x) => x.id === id)!; return { year: e.year, was: e.text, now: e.turn!.saved }; });
export const pastOf = (w: World, code: string) => HISTORY.filter((e) => e.at?.includes(code) && state(w).happened[e.id] !== undefined).map((e) => `${e.year}: ${e.text}`).concat(`${nationInfo(code).name} has been here a long time`).slice(0, -1);
