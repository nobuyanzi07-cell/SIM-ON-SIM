// The one file screens need: start a game, then call nextYear.
import { moreChoices, opening, peers, tickDiary } from "./diary";
import { Background, Result, Sex, World, continueAs, createWorld, marry, tick } from "./engine";
import { tickChildhood } from "./childhood";
import { hooks } from "./engine";
import { answerMoney } from "./bank";
import { initEmpire, tickEmpire } from "./empire";
import { answerLaw, plead, tickJustice } from "./justice";
import { answerLife, initLife, settleHeir, tickLife } from "./life";
import { tickSociety } from "./society";
import { finishYear, initTown, settleIn, startYear, tickTown } from "./town";
import { tickEducation } from "./education";
import { initFirms, tickFirms } from "./firms";
import { tickFunds } from "./fund";
import { initGlobe, tickGlobe } from "./globe";
import { initHistory, tickHistory } from "./history";
import { initMarket, tickMarketPrices } from "./invest";
import { initJobs, tickJobs } from "./jobs";
import { initMusic, tickMusic } from "./music";
import { earliestStart, makeCountry, nationInfo, rulesOf } from "./nations";
import { tickPhone } from "./phone";
import { initPolitics, tickPolitics } from "./politics";
import { tickProperty } from "./property";
import { initRich, tickRich } from "./rich";
import { initRoyalty, marryIn, tickRoyalty } from "./royalty";
import { initShowbiz, tickShowbiz } from "./showbiz";
import { tickSpace } from "./space";
import { tickSponsors } from "./sponsors";
import { initSports, tickSports } from "./sports";
import { initTech, tickTech } from "./tech";

export interface Start { country?: string; born?: number; startAge?: number; background?: Background | "royal"; sex?: Sex; realHistory?: boolean }
/** `newGame(1, "Nathan", { country: "ke", born: 1980, startAge: 6 })` */
export function newGame(seed: number, playerName: string, start: Start | Background = {}): World {
  const o: Start = typeof start === "string" ? { background: start } : start, info = nationInfo(o.country ?? "za1") ?? nationInfo("za1");
  let age = Math.max(0, Math.min(30, Math.floor(o.startAge ?? 18)));
  const born = Math.floor(o.born ?? 2026 - age), year = Math.max(born + age, earliestStart(info));
  age = Math.min(60, year - born); // born before the game's history starts? You begin older.
  const country = makeCountry(info.code, year), royal = o.background === "royal" && rulesOf(country).crown;
  const w = createWorld(seed, playerName, o.background === "royal" ? "rich" : o.background, 90, { country, year, age, sex: o.sex });
  initTech(w); initHistory(w, o.realHistory ?? false); initRoyalty(w, royal);
  for (const init of [initMusic, initSports, initRich, initFirms, initPolitics, initGlobe, initShowbiz, initJobs, initMarket, initTown, initEmpire, initLife]) init(w);
  if (age >= 3) peers(w, age < 5 ? 3 : age < 11 ? 8 : 12);
  opening(w);
  return w;
}
let turning = false; // the calendar can reach December by itself, or you can live the year in one go
export function nextYear(w: World): World {
  if (turning) return w;
  turning = true;
  try { finishYear(w); moreChoices(); year(w); tickDiary(w); startYear(w); } finally { turning = false; }
  return w;
}
hooks.year = nextYear;
const year = (w: World) =>
  tick(w, [tickChildhood, tickEducation, tickMusic, tickSports, tickShowbiz, tickRoyalty, tickPolitics, tickJobs, tickEmpire, tickFirms, tickFunds, tickSpace, tickProperty, tickSponsors, tickRich, tickMarketPrices, tickTown, tickJustice, tickSociety, tickLife, tickPhone], [tickGlobe, tickHistory, tickTech]);

/** Weddings, including royal ones. */
export function wed(w: World, partnerId: string): Result {
  const me = w.people[w.playerId], o = w.people[partnerId];
  if (!o || !marry(w, me, o)) return { ok: false, message: "They're not ready to say yes." };
  return { ok: true, message: marryIn(w, me, o) ?? `You marry ${o.name}. Your aunt cries before anyone's said anything.` };
}

/** Answer any decision waiting for you, wherever it came from. */
export function answer(w: World, id: string, choice: number): Result {
  const t = w.town!, d = t.todo.find((x) => x.id === id), me = w.people[w.playerId];
  if (!d?.options[choice]) return { ok: false, message: "That's been and gone." };
  t.todo = t.todo.filter((x) => x !== d);
  if (d.kind === "court") return plead(w, me, (["guilty", "notGuilty", "deal"] as const)[choice]);
  return answerMoney(w, me, d.kind, choice, d.data) ?? answerLaw(w, me, d.kind, choice) ?? answerLife(w, me, d.kind, choice, d.data) ?? { ok: true, message: "Done." };
}

/** Carry the family on as one of your children. */
export function carryOn(w: World, childId: string): boolean {
  const old = w.people[w.playerId];
  if (!continueAs(w, childId)) return false;
  const me = w.people[childId];
  settleIn(w, me);
  if (me.age < 18 && me.home) me.home = { ...me.home, kind: "family", rent: 0 };
  w.town!.todo = []; settleHeir(w, old);
  return true;
}
