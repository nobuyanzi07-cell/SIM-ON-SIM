import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as biz from '../src/engine/business.ts';
import { HOUSE_GROUPS, MODELS, PLOTS } from '../src/engine/content/builder.ts';
import { EVENTS } from '../src/engine/content/events.ts';
import { SECTORS } from '../src/engine/content/sectors.ts';
import * as engine from '../src/engine/engine.ts';
import * as family from '../src/engine/family.ts';
import * as politics from '../src/engine/politics.ts';
import * as sel from '../src/engine/selectors.ts';
import * as society from '../src/engine/society.ts';
import type { ActionResult, GameState } from '../src/engine/types.ts';
import * as world from '../src/engine/world.ts';

const must = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.reason); return r.state; };
const why = (r: ActionResult) => (r.ok ? 'ok' : r.reason);
const adult = (over: Partial<GameState> = {}, seed = 7): GameState => ({ ...engine.createLife({ id: 't', seed }), age: 40, education: 'university', money: 5_000_000, ...over });
const year = (s: GameState) => must(s.pendingEventId ? engine.resolveChoice(s, 0) : engine.ageUp(s));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plan = { sector: 'food', scale: 1, name: 'Mama Zed', color: '#D9481C', icon: 'leaf', slogan: '', quality: 2, price: 2, wage: 2, marketing: 1 } as const;
const president = (over: Partial<GameState> = {}, seed = 7) => adult({ office: { role: 'president', yearsLeft: 5, terms: 1, approval: 55, pledge: 'jobs' }, pastOffices: ['president'], ...over }, seed);
const design = { name: '', choices: {}, extras: [] };

test('raising taxes drops share prices at once, and lowering them back restores them', () => {
  const s = president();
  const p = s.world.policy;
  const up = must(politics.passBudget(s, { ...p, incomeTax: 40, companyTax: 35 }));
  assert.ok(up.world.companies.every((c, i) => c.price < s.world.companies[i]!.price));
  assert.ok(up.office!.approval < s.office!.approval);
  assert.match(why(politics.passBudget(up, p)), /One budget a year/);
  const back = must(politics.passBudget({ ...up, usedThisYear: [] }, p));
  back.world.companies.forEach((c, i) => assert.ok(Math.abs(c.price / s.world.companies[i]!.price - 1) < 0.01));
});

test('policy changes growth, jobs, markets and pay over the following years', () => {
  const run = (tax: number) => {
    const growth: number[] = []; const index: number[] = []; const jobless: number[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      let s = president({}, seed);
      s.world.policy = { ...s.world.policy, incomeTax: tax, companyTax: tax };
      for (let i = 0; i < 12 && s.alive; i++) { s.office = president().office; s = year({ ...s, stats: { health: 100, happiness: 60, smarts: 60, looks: 50 } }); }
      growth.push(s.world.growth); index.push(s.world.index.at(-1)!); jobless.push(s.world.unemployment);
    }
    return { growth: mean(growth), index: mean(index), jobless: mean(jobless) };
  };
  const low = run(14); const high = run(45);
  console.log('low tax', low, 'high tax', high);
  assert.ok(low.growth > high.growth && low.index > high.index && low.jobless < high.jobless);
  const pay = (tax: number) => { const s = adult({ job: { careerId: 'software', level: 1, yearsInLevel: 0 } }); s.world.policy.incomeTax = tax; return sel.yearlyBudget(s).income; };
  assert.ok(pay(40) < pay(20));
});

test('low taxes with high spending build up national debt', () => {
  const w = world.createWorld();
  assert.ok(world.countryBudget(w, { ...w.policy, incomeTax: 10, health: 10 }).balance < world.countryBudget(w).balance);
});

test('elections check age and experience, and presidents cannot trade', () => {
  assert.match(why(politics.campaign(adult({ age: 20 }), 'mayor', 2000, 'jobs')), /age 25/);
  assert.match(why(politics.campaign(adult(), 'president', 2000, 'jobs')), /Parliament/);
  const w = world.createWorld(1);
  let won = 0;
  for (let rng = 0; rng < 400; rng++) if (must(politics.campaign(adult({ rng, world: w, fame: 70, pastOffices: ['mayor', 'mp'] }), 'president', 3_000_000, 'jobs')).office) won++;
  const odds = politics.winChance(adult({ fame: 70, pastOffices: ['mayor', 'mp'] }), 'president', 3_000_000);
  assert.ok(Math.abs(won / 400 - odds) < 0.08, `${won / 400} vs ${odds}`);
  assert.match(why(biz.trade(president(), 'c1', 100000)), /blind trust/);
});

test('a presidency lasts five more birthdays than its election year and stops after two terms', () => {
  let s = president({ office: { role: 'president', yearsLeft: 6, terms: 1, approval: 90, pledge: 'jobs' }, world: world.createWorld(1) });
  let years = 0;
  while (s.office && years < 30) { s = { ...s, office: { ...s.office, approval: 95 }, alive: true }; if (!s.pendingEventId) years++; s = year({ ...s, stats: { ...s.stats, health: 100 } }); }
  assert.equal(years, 11);
  assert.match(politics.campaignBlock({ ...s, alive: true }, 'president')!, /two terms/);
});

test('trading shares conserves money apart from rounding', () => {
  const s = adult();
  const bought = must(biz.trade(s, 'c8', 100_000));
  assert.ok(Math.abs(sel.netWorth(bought) - sel.netWorth(s)) <= 2);
  const sold = must(biz.trade(bought, 'c8', -1e12));
  assert.ok(sold.money <= s.money && s.money - sold.money <= 2);
  assert.equal(sold.shares.length, 0);
});

test('founding needs money and a free name; strategy changes demand', () => {
  assert.match(why(biz.foundCompany(adult({ money: 10 }), plan)), /more/);
  const s = must(biz.foundCompany(adult(), plan));
  assert.match(why(biz.foundCompany(s, plan)), /taken/);
  const v = s.ventures[0]!;
  assert.ok(biz.demandFor({ ...v, price: 1 }, s.world) > biz.demandFor({ ...v, price: 3 }, s.world));
  assert.ok(biz.demandFor({ ...v, marketing: 3 }, s.world) > biz.demandFor({ ...v, marketing: 0 }, s.world));
  assert.ok(biz.forecast(v, { ...s.world, policy: { ...s.world.policy, companyTax: 40 } }).profit < biz.forecast(v, s.world).profit);
});

test('money cannot be made by cycling a company in one year', () => {
  let s = must(biz.foundCompany(adult(), plan));
  const start = sel.netWorth(adult());
  const id = s.ventures[0]!.id;
  for (let i = 0; i < 20; i++) { s = must(biz.invest(s, id, 100_000)); s = must(biz.takeDividend(s, id, 100_000)); }
  s = must(biz.sellCompany(s, id));
  assert.ok(s.money < start);
});

test('companies in every sector can grow, list and pay out, and can also fail', () => {
  for (const sector of SECTORS) {
    const values: number[] = []; let listed = 0; let closed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = must(biz.foundCompany(adult({ money: sector.setup }, seed), { ...plan, sector: sector.id, name: 'Test Co' }));
      const id = s.ventures[0]!.id;
      for (let i = 0; i < 25 && s.alive; i++) {
        const v = s.ventures[0]; if (!v) { closed++; break; }
        if (!s.pendingEventId) {
          const n = Math.floor(biz.hireLimit(v) * 0.6);
          if (n > 0 && !s.usedThisYear.includes(`hire:${id}`)) s = must(biz.changeStaff(s, id, n));
          if (!biz.ipoBlock(s, s.ventures[0]!)) { s = must(biz.goPublic(s, id)); listed++; }
        }
        s = year({ ...s, stats: { ...s.stats, health: 100 } });
      }
      values.push(s.ventures[0]?.value ?? 0);
      if (s.ventures[0]?.ticker) assert.ok(Math.abs(sel.priceOf(s, id) * 1e6 - s.ventures[0].value) < 1e5);
    }
    values.sort((a, b) => a - b);
    console.log(sector.id.padEnd(13), 'after ~25y  p10', sel.money(values[4]!), 'median', sel.money(values[20]!), 'p90', sel.money(values[36]!), 'listed', listed, 'closed', closed);
    assert.ok(values[20]! > sector.setup * 0.5);
  }
});

test('buying a tycoon’s company needs a holding company, a meeting and money, and keeps its worth', () => {
  let s = adult({ money: 400_000_000 });
  assert.match(why(society.buyCompany(s, 'c8', 1.6)), /holding company/);
  s = must(biz.createHolding(must(biz.foundCompany(s, plan)), 'Zed Holdings'));
  assert.match(why(society.buyCompany(s, 'c8', 1.6)), /Meet Joe/);
  s = must(society.meetTycoon(s, 't8'));
  s = must(society.talkToTycoon(s, 't8', 'charity'));
  assert.match(why(society.talkToTycoon(s, 't8', 'charity')), /once this year/);
  s.world.tycoons.find((t) => t.id === 't8')!.closeness = 95;
  for (let i = 0; i < 20 && s.world.companies.some((c) => c.id === 'c8'); i++) s = must(society.buyCompany({ ...s, usedThisYear: [], rng: i }, 'c8', 1.6));
  const v = s.ventures.find((x) => x.name === 'Tidemark Foods')!;
  assert.ok(Math.abs(v.value / 34e6 - 1) < 0.02, String(v.value));
  assert.ok(biz.forecast(v, s.world).profit > 0);
});

test('every company on the market can be bought without its value jumping', () => {
  for (const c of world.createWorld().companies) {
    const s = adult(); const v = biz.takeOver(s, c.id);
    assert.ok(Math.abs(v.value / (c.price * 1e6) - 1) < 0.05, `${c.name} ${v.value}`);
  }
});

test('strangers need money, fame or office to meet the rich', () => {
  assert.match(why(society.meetTycoon(adult({ money: 100 }), 't1')), /did not reply/);
});

test('options change the price, and expensive things can go viral', () => {
  const m = MODELS.find((x) => x.id === 'vanta')!;
  const lux = { ...design, choices: { paint: 'lilac', wheels: 'gold', cabin: 'bespoke', motor: 'max' }, extras: ['plate'] };
  assert.equal(society.vehiclePrice(m, design), m.base);
  assert.ok(society.vehiclePrice(m, lux) > m.base * 1.4);
  let viral = 0;
  for (let rng = 0; rng < 200; rng++) if (must(society.orderVehicle(adult({ rng }), 'vanta', lux)).fame > 0) viral++;
  assert.ok(viral > 60 && viral < 180, String(viral));
});

test('land can be built on once, and the house counts as a home', () => {
  let s = must(engine.buyAsset(adult(), 'plot-coast'));
  assert.equal(sel.yearlyBudget(s).housing, 5000);
  const land = s.assets[0]!.id;
  const d = { name: 'Driftwood', size: 300, choices: Object.fromEntries(HOUSE_GROUPS.map((g) => [g.id, g.options.at(-1)!.id])), extras: ['pool'] };
  const before = sel.netWorth(s);
  s = must(society.buildHouse(s, land, d));
  assert.equal(sel.netWorth(s), before);
  assert.equal(sel.yearlyBudget(s).housing, 0);
  assert.match(why(society.buildHouse(s, land, d)), /empty plot/);
  s = must(engine.toggleRent(s, land));
  assert.ok(sel.yearlyBudget(s).rentIn > 0 && sel.yearlyBudget(s).housing === 5000);
  assert.ok(PLOTS.every((p) => society.housePrice(p.id, { ...design, size: 99999 }) === society.housePrice(p.id, { ...design, size: p.max })));
});

test('mortgages need income, are repaid, and count against net worth', () => {
  assert.match(why(engine.buyAsset(adult({ money: 40_000 }), 'terrace', true)), /income is too low/);
  let s = adult({ money: 60_000, job: { careerId: 'medicine', level: 1, yearsInLevel: 0 }, age: 30 });
  const worth = sel.netWorth(s);
  s = must(engine.buyAsset(s, 'terrace', true));
  assert.equal(sel.netWorth(s), worth);
  assert.equal(sel.mortgagesLeft(s), 108_000);
  for (let i = 0; i < 80 && sel.mortgagesLeft(s) > 0; i++) s = year({ ...s, alive: true, stats: { ...s.stats, health: 100 } });
  assert.equal(sel.mortgagesLeft(s), 0);
});

test('dating is for adults, and marriage, children and heirs follow', () => {
  assert.equal(family.datingProfiles(adult({ age: 17 })).length, 0);
  assert.match(why(family.like(adult({ age: 17 }), 0)), /18/);
  for (let age = 18; age < 60; age++) for (const p of family.datingProfiles(adult({ age }))) assert.ok(p.age >= 18);
  let s = adult({ age: 28 });
  for (let i = 0; i < 50 && !sel.partnerOf(s); i++) s = must(family.like({ ...s, usedThisYear: [], rng: i }, 0));
  sel.partnerOf(s)!.closeness = 95; sel.partnerOf(s)!.age = 28;
  for (let i = 0; i < 50 && !sel.partnerOf(s)!.married; i++) s = must(family.marry({ ...s, usedThisYear: [], rng: i }, 'garden'));
  for (let i = 0; i < 50 && !sel.childrenOf(s).length; i++) s = must(family.haveChild({ ...s, usedThisYear: [], rng: i }, false));
  s = must(biz.foundCompany(s, plan));
  assert.match(why(family.continueAsChild(s, sel.childrenOf(s)[0]!.id, 'x')), /not over/);
  const heir = must(family.continueAsChild({ ...s, alive: false }, sel.childrenOf(s)[0]!.id, 'x'));
  assert.equal(heir.generation, 2);
  assert.equal(heir.ventures.length, 1);
  assert.ok(heir.people.some((p) => p.relation === 'mother' || p.relation === 'father'));
  assert.equal(heir.people.filter((p) => p.relation === 'child' || p.relation === 'partner').length, 0);
  let h = heir; for (let i = 0; i < 40 && h.alive; i++) h = year(h);
  assert.ok(h.age > 18);
});

test('a debt left behind is not inherited, and heirs of the poor start from nothing', () => {
  const s = adult({ alive: false, money: 0, debt: 90_000 });
  s.people.push({ id: 'k', name: 'Theo Test', relation: 'child', age: 20, closeness: 50, alive: true });
  const h = must(family.continueAsChild(s, 'k', 'y'));
  assert.equal(h.money, 0); assert.equal(h.debt, 0);
});

test('choices leave a mark that later events use', () => {
  const s = must(engine.resolveChoice({ ...adult(), pendingEventId: 'gift' }, 1));
  assert.ok(s.flags.includes('bribe'));
  assert.ok(EVENTS.find((e) => e.id === 'gift-found')!.when!({ ...s, office: president().office }));
  const known = new Set(EVENTS.flatMap((e) => e.choices?.flatMap((c) => c.flag ?? []) ?? []));
  for (const f of ['cat', 'honest', 'lent', 'actor', 'bribe']) assert.ok(known.has(f));
});

test('1,500 ambitious lives stay valid', () => {
  const worth: number[] = []; let presidents = 0; let listed = 0; let tycoon = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    let s = engine.createLife({ id: 'a', seed });
    const go = (r: ActionResult) => { if (r.ok) s = r.state; };
    for (let guard = 0; s.alive; guard++) {
      assert.ok(guard < 3000);
      if (!s.pendingEventId && s.age >= 18) {
        if (s.age === 18) go(engine.enrolUniversity(s));
        if (!s.job && !s.office) for (const c of ['medicine', 'software', 'teaching', 'trades', 'retail']) { go(engine.applyForJob(s, c)); if (s.job) break; }
        if (!sel.partnerOf(s)) go(family.like(s, 0)); else { go(family.marry(s, 'registry')); if (sel.childrenOf(s).length < 2) go(family.haveChild(s, false)); }
        if (seed % 2) {
          if (!s.ventures.length && s.money > 100_000) go(biz.foundCompany(s, { ...plan, sector: seed % 3 ? 'software' : 'food', marketing: 2 }));
          for (const v of s.ventures) { const n = Math.floor(biz.hireLimit(v) * 0.5); if (n > 0) go(biz.changeStaff(s, v.id, n)); go(biz.goPublic(s, v.id)); }
          go(biz.createHolding(s, 'H'));
          if (s.money > 3e6) go(society.orderVehicle(s, 'vanta', design));
        } else {
          for (const role of ['president', 'mp', 'mayor'] as const) if (!s.office || role !== 'mayor') go(politics.campaign(s, role, s.money > 60_000 ? 25_000 : 2_000, 'services'));
          if (s.office?.role === 'president') go(politics.passBudget(s, { ...s.world.policy, health: s.world.policy.health + 0.5 }));
        }
        go(society.post(s, 'opinion')); go(society.post(s, 'day'));
      }
      const was = s.office?.role;
      s = must(s.pendingEventId ? engine.resolveChoice(s, seed % 2) : engine.ageUp(s));
      if (s.office?.role === 'president' && was === 'president' && !s.flags.includes('counted')) { presidents++; s.flags.push('counted'); }
      for (const n of [s.money, s.debt, s.fame, sel.netWorth(s), ...s.ventures.flatMap((v) => [v.cash, v.value, v.staff, v.revenue])]) assert.ok(Number.isSafeInteger(n), String(n));
      for (const n of [s.world.growth, s.world.countryDebt, s.world.inflation, ...s.world.companies.map((c) => c.price)]) assert.ok(Number.isFinite(n));
      assert.ok(s.money >= 0 && s.debt >= 0 && s.fame <= 100 && s.world.yearsToElection >= 1);
    }
    if (seed % 2) { worth.push(sel.netWorth(s)); if (s.ventures.some((v) => v.ticker)) listed++; if (s.flags.includes('rich-list')) tycoon++; }
  }
  worth.sort((a, b) => a - b);
  console.log(`founders: median ${sel.money(worth[375]!)}, p90 ${sel.money(worth[675]!)}, max ${sel.money(worth.at(-1)!)}, listed ${listed}/750, rich list ${tycoon}/750; politicians who became president ${presidents}/750`);
});
