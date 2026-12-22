// Lives a lot of whole lives, fast, and checks nothing breaks on the way.
import assert from "node:assert/strict";
import { test } from "node:test";
import { netWorth } from "../engine/engine";
import { answer, carryOn, newGame, nextYear } from "../engine/game";
import { NATIONS } from "../engine/nations";
import { PAGES } from "../ui/menu";
import "../ui/phone";

const needsAnArgument = new Set(["vacancy", "assignment", "colleague", "found", "firm", "boss", "staff", "employee", "kit", "stock", "deals", "products", "trusts", "rivals", "reviews", "cities", "hq", "song", "audition", "position", "club", "asset", "car", "modify", "renovate", "thing", "pet", "person", "outwith", "spell", "appoint", "chat", "pot", "listing", "letter", "gear"]);

test("whole lives, everywhere, one year at a time", () => {
  for (let i = 0; i < 31; i++) {
    let w = newGame(i * 13 + 1, "Nathan", { country: NATIONS[i % NATIONS.length].code, born: 1950 + ((i * 7) % 70), startAge: (i * 5) % 19, sex: i % 2 ? "f" : "m" });
    for (let y = 0; y < 110; y++) {
      let me = w.people[w.playerId];
      if (!me.alive) { const child = me.childIds.find((c) => w.people[c].alive); if (!child || !carryOn(w, child)) break; me = w.people[w.playerId]; }
      nextYear(w);
      for (const d of [...w.town!.todo]) assert.ok(answer(w, d.id, (y + i) % d.options.length).message, d.text);
      for (const n of [me.cash, me.health, me.happiness, netWorth(w, me)]) assert.ok(Number.isFinite(n), `${me.name} at ${me.age}`);
      if (y % 20 === 7) { w = JSON.parse(JSON.stringify(w)); if (w.people[w.playerId].alive) for (const id of Object.keys(PAGES)) if (!needsAnArgument.has(id) && !(id === "job" && !me.job)) assert.ok(PAGES[id](w, w.people[w.playerId], "").title, id); }
    }
    assert.ok(w.life!.log.length > 20, "a life should have something in it");
  }
});

test("the same seed gives the same life", () => {
  const live = () => { const w = newGame(42, "Nathan", { country: "ke", born: 2005, startAge: 6 }); for (let y = 0; y < 30; y++) nextYear(w); return JSON.stringify(w); };
  assert.equal(live(), live());
});
