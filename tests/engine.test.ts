import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as engine from '../src/engine/engine.ts';
import { ASSETS } from '../src/engine/content/assets.ts';
import { ACTIVITIES } from '../src/engine/content/activities.ts';
import { CAREERS } from '../src/engine/content/careers.ts';
import { EVENTS } from '../src/engine/content/events.ts';
import { formatMoney, netWorth, yearlyBudget } from '../src/engine/selectors.ts';
import type { ActionResult, GameState } from '../src/engine/types.ts';

const must = (r: ActionResult): GameState => {
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const why = (r: ActionResult) => (r.ok ? 'ok' : r.reason);
const life = (seed = 7) => engine.createLife({ id: 't', seed });
const step = (s: GameState) => (s.pendingEventId ? must(engine.resolveChoice(s, 0)) : must(engine.ageUp(s)));
const adult = (over: Partial<GameState> = {}): GameState => ({ ...life(), age: 25, education: 'university', money: 50000, ...over });

test('content ids are unique', () => {
  for (const list of [ASSETS, ACTIVITIES, CAREERS, EVENTS]) {
    const ids = list.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('the same seed gives the same life', () => {
  let a = life(99);
  let b = life(99);
  for (let i = 0; i < 60 && a.alive; i++) { a = step(a); b = step(b); }
  assert.deepEqual(a, b);
});

test('actions never change the state they are given', () => {
  const s = adult();
  const before = JSON.stringify(s);
  engine.ageUp(s); engine.doActivity(s, 'holiday'); engine.applyForJob(s, 'retail');
  engine.buyAsset(s, 'hatchback'); engine.meetSomeone(s, 'partner'); engine.enrolUniversity(s);
  assert.equal(JSON.stringify(s), before);
});

test('school progresses with age', () => {
  let s = life(3);
  while (s.age < 18 && s.alive) s = step(s);
  assert.equal(s.education, 'secondary');
});

test('a decision blocks ageing until it is made', () => {
  const s: GameState = { ...life(), age: 8, pendingEventId: 'stray-cat' };
  assert.match(why(engine.ageUp(s)), /decision/);
  assert.match(why(engine.resolveChoice(s, 9)), /not one of/);
  const after = must(engine.resolveChoice(s, 1));
  assert.equal(after.pendingEventId, null);
  assert.equal(after.money, 20);
});

test('activities work once a year and check age and money', () => {
  const s = must(engine.doActivity(adult(), 'holiday'));
  assert.equal(s.money, 50000 - 2800);
  assert.match(why(engine.doActivity(s, 'holiday')), /once this year/);
  assert.match(why(engine.doActivity(adult({ money: 5 }), 'holiday')), /need/);
  assert.match(why(engine.doActivity(life(), 'read')), /need to be/);
});

test('jobs check education and can be left', () => {
  assert.match(why(engine.applyForJob(adult({ education: 'secondary' }), 'teaching')), /degree/);
  let s = adult();
  while (!s.job) s = must(engine.applyForJob({ ...s, usedThisYear: [] }, 'retail'));
  assert.equal(s.job.level, 0);
  assert.equal(must(engine.quitJob(s)).job, null);
});

test('university adds a loan and ends in a degree', () => {
  let s = must(engine.enrolUniversity(adult({ age: 18, education: 'secondary', stats: { health: 100, happiness: 80, smarts: 60, looks: 50 } })));
  assert.equal(s.debt, engine.UNIVERSITY_COST);
  while (s.universityYearsLeft > 0 && s.alive) s = step(s);
  assert.equal(s.education, 'university');
});

test('buying keeps net worth, reselling costs 5%', () => {
  const s = adult();
  const bought = must(engine.buyAsset(s, 'studio'));
  assert.equal(netWorth(bought), netWorth(s));
  const sold = must(engine.sellAsset(bought, bought.assets[0]!.id));
  assert.equal(sold.money, 50000 - 2400);
  assert.match(why(engine.buyAsset(s, 'villa')), /more/);
});

test('partners are adults only', () => {
  assert.match(why(engine.meetSomeone({ ...life(), age: 17 }, 'partner')), /18/);
  for (let seed = 0; seed < 300; seed++) {
    const r = must(engine.meetSomeone(adult({ age: 18, rng: seed }), 'partner'));
    for (const p of r.people.filter((x) => x.relation === 'partner')) assert.ok(p.age >= 18);
  }
});

test('every full-time job pays its own way, and promotions always help', () => {
  for (const c of CAREERS) {
    const nets = c.levels.map((_, level) => yearlyBudget(adult({ job: { careerId: c.id, level, yearsInLevel: 0 } })).net);
    assert.ok(nets[0]! >= 0, c.id);
    nets.forEach((n, i) => assert.ok(i === 0 || n > nets[i - 1]!));
  }
});

test('money formatting', () => {
  assert.equal(formatMoney(-1234567), '-$1,234,567');
  assert.equal(formatMoney(1234567, true), '$1.23M');
  assert.equal(formatMoney(-20839, true), '-$20.8K');
  assert.equal(formatMoney(999999, true), '$1.00M');
  assert.equal(formatMoney(302965, true), '$303K');
});

test('2,000 played lives stay valid and end at believable ages', () => {
  const ages: number[] = [];
  let working = 0;
  const worthAt60: number[] = [];
  for (let seed = 1; seed <= 2000; seed++) {
    let s = life(seed);
    for (let guard = 0; s.alive; guard++) {
      assert.ok(guard < 2000, 'life never ended');
      if (!s.pendingEventId) {
        if (s.age === 18 && s.stats.smarts > 55) { const r = engine.enrolUniversity(s); if (r.ok) s = r.state; }
        if (s.age >= 18 && !s.job) for (const c of [...CAREERS].reverse()) { const r = engine.applyForJob(s, c.id); if (r.ok) { s = r.state; if (s.job) break; } }
        for (const id of ['studio', 'hatchback']) if (s.money > 60000 && !s.assets.some((a) => a.catalogId === id)) s = must(engine.buyAsset(s, id));
      }
      s = s.pendingEventId ? must(engine.resolveChoice(s, seed % 2)) : must(engine.ageUp(s));
      for (const v of Object.values(s.stats)) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100);
      assert.ok(Number.isInteger(s.money) && s.money >= 0 && Number.isInteger(s.debt) && s.debt >= 0);
      if (s.age === 40 && !s.pendingEventId && s.job) working++;
      if (s.age === 60 && !s.pendingEventId) worthAt60.push(netWorth(s));
    }
    s.events.forEach((e, i) => assert.equal(e.seq, i + 1));
    ages.push(s.age);
  }
  ages.sort((a, b) => a - b); worthAt60.sort((a, b) => a - b);
  const median = ages[1000]!;
  console.log(`median age ${median}, 5%-95% ${ages[100]}-${ages[1900]}, max ${ages[1999]}; working at 40: ${working}; net worth at 60: p10 ${worthAt60[Math.floor(worthAt60.length * 0.1)]}, median ${worthAt60[worthAt60.length >> 1]}, p90 ${worthAt60[Math.floor(worthAt60.length * 0.9)]}`);
  assert.ok(ages[0]! >= 18);
  assert.ok(median >= 72 && median <= 88);
  assert.ok(ages[1999]! < 125);
});
