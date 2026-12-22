/**
 * The game rules. Every function takes a state and returns a new one; nothing here
 * knows about React, storage or the screen, so all of it can be tested in Node.
 */
import { ACTIVITIES, activityById } from './content/activities.ts';
import { advanceVentures } from './business.ts';
import { assetById, assetInfo } from './content/assets.ts';
import { careerById } from './content/careers.ts';
import { EVENTS, eventById } from './content/events.ts';
import { CITIES, FIRST_NAMES, LAST_NAMES } from './content/names.ts';
import { addPerson, applyEffects, blocked, changeMoney, clamp, clone, fail, log } from './core.ts';
import { advanceOffice } from './politics.ts';
import { Rng } from './rng.ts';
import { RETIREMENT_AGE, formatMoney, mortgagePayment, salary, yearlyBudget } from './selectors.ts';
import { advanceFame } from './society.ts';
import type { ActionResult, Education, Effects, GameState, Gender } from './types.ts';
import { advanceWorld, createWorld, housingMood } from './world.ts';

const EDUCATION_RANK: Record<Education, number> = { none: 0, primary: 1, secondary: 2, university: 3 };
const UNIVERSITY_YEARS = 4;
export const UNIVERSITY_COST = 24000;

export interface NewLifeOptions {
  id: string;
  seed: number;
  firstName?: string;
  lastName?: string;
  gender?: Gender;
  city?: string;
}

export interface Identity {
  gender: Gender;
  firstName: string;
  lastName: string;
  city: string;
}

export function randomIdentity(seed: number): Identity {
  const rng = new Rng(seed);
  const gender: Gender = rng.chance(0.5) ? 'female' : 'male';
  return { gender, firstName: rng.pick(FIRST_NAMES[gender]), lastName: rng.pick(LAST_NAMES), city: rng.pick(CITIES) };
}

export function createLife(options: NewLifeOptions): GameState {
  const base = randomIdentity(options.seed);
  const rng = new Rng(options.seed ^ 0x5f3759df);
  const gender = options.gender ?? base.gender;
  const lastName = options.lastName?.trim() || base.lastName;
  const s: GameState = {
    id: options.id,
    rng: 0,
    nextId: 1,
    character: {
      firstName: options.firstName?.trim() || rng.pick(FIRST_NAMES[gender]),
      lastName,
      gender,
      city: options.city ?? base.city,
      appearance: { skin: rng.int(0, 4), hair: rng.int(0, 4) },
    },
    age: 0,
    alive: true,
    causeOfDeath: null,
    stats: { health: rng.int(75, 100), happiness: rng.int(65, 95), smarts: rng.int(25, 85), looks: rng.int(25, 90) },
    money: 0,
    debt: 0,
    education: 'none',
    universityYearsLeft: 0,
    job: null,
    people: [],
    assets: [],
    usedThisYear: [],
    seenEvents: [],
    pendingEventId: null,
    events: [],
    fame: 0,
    generation: 1,
    flags: [],
    world: createWorld(rng.int(1, 5)),
    shares: [],
    ventures: [],
    holdingName: null,
    office: null,
    pastOffices: [],
  };
  const mother = addPerson(s, { name: `${rng.pick(FIRST_NAMES.female)} ${lastName}`, relation: 'mother', age: rng.int(21, 38), closeness: rng.int(70, 95) });
  const father = addPerson(s, { name: `${rng.pick(FIRST_NAMES.male)} ${lastName}`, relation: 'father', age: rng.int(22, 42), closeness: rng.int(60, 95) });
  if (rng.chance(0.45)) {
    const siblingGender: Gender = rng.chance(0.5) ? 'female' : 'male';
    const names = FIRST_NAMES[siblingGender].filter((n) => ![s.character.firstName, mother.name.split(' ')[0], father.name.split(' ')[0]].includes(n));
    addPerson(s, { name: `${rng.pick(names)} ${lastName}`, relation: 'sibling', age: rng.int(1, 6), closeness: rng.int(40, 80) });
  }
  log(s, 'milestone', `You were born in ${s.character.city} to ${mother.name.split(' ')[0]} and ${father.name.split(' ')[0]} ${lastName}.`);
  s.rng = rng.seed;
  return s;
}

function die(s: GameState, cause: string) {
  s.alive = false;
  s.causeOfDeath = cause;
  s.pendingEventId = null;
  log(s, 'milestone', `You died of ${cause} at ${s.age}.`);
}

function advanceEducation(s: GameState) {
  if (s.age === 6) log(s, 'education', 'You started primary school with a bag bigger than you.');
  if (s.age === 12) {
    s.education = 'primary';
    log(s, 'education', 'You finished primary school and moved up to secondary.');
  }
  if (s.age === 18) {
    s.education = 'secondary';
    log(s, 'milestone', 'You finished secondary school. What happens next is up to you.');
  }
  if (s.universityYearsLeft > 0) {
    s.universityYearsLeft -= 1;
    s.stats.smarts = clamp(s.stats.smarts + 3);
    if (s.universityYearsLeft === 0) {
      s.education = 'university';
      log(s, 'milestone', 'You graduated from university.', { smarts: 3 });
    }
  }
}

function advanceCareer(s: GameState, rng: Rng) {
  if (!s.job) return;
  const career = careerById(s.job.careerId);
  if (s.age >= RETIREMENT_AGE) {
    log(s, 'career', `You retired as ${career.levels[s.job.level]!.title.toLowerCase()}. There was cake.`, { happiness: 6 });
    s.stats.happiness = clamp(s.stats.happiness + 6);
    s.job = null;
    return;
  }
  s.job.yearsInLevel += 1;
  const next = career.levels[s.job.level + 1];
  const promotionChance = 0.12 + s.stats.smarts / 400;
  if (next && s.job.yearsInLevel >= 3 && rng.chance(promotionChance)) {
    s.job.level += 1;
    s.job.yearsInLevel = 0;
    s.stats.happiness = clamp(s.stats.happiness + 6);
    log(s, 'career', `You were promoted to ${next.title.toLowerCase()} on ${formatMoney(next.salary)} a year.`, { happiness: 6 });
  }
}

function advanceMoney(s: GameState, rng: Rng) {
  const budget = yearlyBudget(s);
  if (s.debt > 0) s.debt = Math.round(s.debt * 1.04);
  changeMoney(s, budget.net);
  for (const asset of s.assets) {
    if (!asset.mortgage) continue;
    const interest = Math.round(asset.mortgage.left * ((s.world.interest + 1) / 100));
    asset.mortgage.left -= mortgagePayment(asset, s.world.interest) - interest;
    if (asset.mortgage.left <= 0) {
      delete asset.mortgage;
      log(s, 'money', `You paid off the mortgage on your ${assetInfo(asset).name}.`, { happiness: 5 });
      s.stats.happiness = clamp(s.stats.happiness + 5);
    }
  }
  if (s.debt > 0 && s.money > 2000) {
    const repayment = Math.min(s.debt, Math.round((s.money - 2000) * 0.5));
    s.money -= repayment;
    s.debt -= repayment;
    if (s.debt === 0) log(s, 'money', 'You paid off the last of your debt.');
  }
  for (const asset of s.assets) {
    const swing = (rng.next() - 0.5) * 0.04 + (asset.kind === 'property' ? housingMood(s.world) : 0);
    asset.value = Math.max(100, Math.round(asset.value * (1 + assetById(asset.catalogId).growth + swing)));
  }
}

function deathRisk(age: number, health: number): number {
  const byAge = age < 50 ? 0.0004 : 0.002 * Math.pow(1.098, age - 50);
  return Math.min(0.95, byAge * (1 + (100 - health) / 60) + (health <= 0 ? 0.5 : 0));
}

function advancePeople(s: GameState, rng: Rng) {
  for (const person of s.people) {
    if (!person.alive) continue;
    person.age += 1;
    const drift = person.relation === 'partner' || (person.relation === 'child' && person.age < 18) || s.age < 18 ? rng.int(-2, 2) : rng.int(-4, 1);
    person.closeness = clamp(person.closeness + drift);
    if (person.relation === 'child' && person.age === 18) log(s, 'family', `${person.name} turned 18 and moved out, mostly.`);
    // Children of the player are always safe while they are young.
    if (person.age >= 18 && rng.chance(deathRisk(person.age, 75))) {
      person.alive = false;
      const loss = -Math.round(4 + person.closeness / 8);
      s.stats.happiness = clamp(s.stats.happiness + loss);
      log(s, 'family', `Your ${person.relation === 'partner' && person.married ? 'spouse' : person.relation}, ${person.name}, died at ${person.age}.`, { happiness: loss });
    }
  }
}

function advanceBody(s: GameState, rng: Rng) {
  // Health recovers towards what is normal for the age, so one illness does not decide a life.
  const normalHealth = s.age <= 40 ? 90 : Math.max(35, 90 - (s.age - 40));
  s.stats.health = clamp(s.stats.health + (normalHealth - s.stats.health) * 0.25 + rng.int(-2, 1));
  if (s.age > 35) s.stats.looks = clamp(s.stats.looks - rng.int(0, 1));
  // Happiness slowly returns to the middle, so good and bad years both fade.
  s.stats.happiness = clamp(s.stats.happiness + (60 - s.stats.happiness) * 0.08);
  // Large debts weigh on people.
  if (s.debt > 60000 && s.debt > salary(s) * 2) s.stats.happiness = clamp(s.stats.happiness - 3);
}

function drawEvent(s: GameState, rng: Rng) {
  if (!rng.chance(s.office?.role === 'president' ? 0.95 : 0.8)) return;
  const recent = s.seenEvents.slice(-6);
  const pool = EVENTS.filter(
    (e) => s.age >= e.minAge && s.age <= e.maxAge && (e.repeat ? !recent.includes(e.id) : !s.seenEvents.includes(e.id)) && (!e.when || e.when(s)),
  );
  if (pool.length === 0) return;
  // Stories that follow from an earlier choice, and events of high office, come up more often.
  const urgent = pool.filter((e) => e.priority);
  const event = rng.pick(urgent.length > 0 && rng.chance(0.55) ? urgent : pool);
  s.seenEvents = [...s.seenEvents.filter((id) => id !== event.id), event.id];
  if (event.choices) {
    s.pendingEventId = event.id;
    return;
  }
  if (event.effects) applyEffects(s, event.effects);
  log(s, event.kind, event.text, event.effects);
}

export function ageUp(state: GameState): ActionResult {
  if (!state.alive) return fail('This life is over.');
  if (state.pendingEventId) return fail('You have a decision to make first.');
  const s = clone(state);
  const rng = new Rng(s.rng);
  // The year being left is paid for with the circumstances it was lived in.
  if (s.age >= 16) advanceMoney(s, rng);
  s.age += 1;
  s.usedThisYear = [];
  advanceWorld(s, rng);
  advanceVentures(s, rng);
  advanceEducation(s);
  advanceCareer(s, rng);
  advanceOffice(s, rng);
  advancePeople(s, rng);
  advanceFame(s, rng);
  advanceBody(s, rng);
  drawEvent(s, rng);
  // A life never ends in childhood.
  if (s.age >= 18 && rng.chance(deathRisk(s.age, s.stats.health))) {
    die(s, s.age >= 70 ? 'old age' : s.stats.health < 25 ? 'poor health' : 'a sudden illness');
  }
  s.rng = rng.seed;
  return { ok: true, state: s, message: s.alive ? `You are now ${s.age}.` : `You lived to ${s.age}.` };
}

export function resolveChoice(state: GameState, choiceIndex: number): ActionResult {
  if (!state.pendingEventId) return fail('There is nothing to decide.');
  const event = eventById(state.pendingEventId);
  const choice = event.choices?.[choiceIndex];
  if (!choice) return fail('That is not one of the choices.');
  const s = clone(state);
  s.pendingEventId = null;
  applyEffects(s, choice.effects);
  if (choice.flag && !s.flags.includes(choice.flag)) s.flags.push(choice.flag);
  log(s, event.kind, choice.outcome, choice.effects);
  return { ok: true, state: s, message: choice.outcome };
}

export function doActivity(state: GameState, activityId: string): ActionResult {
  const activity = activityById(activityId);
  const key = `activity:${activityId}`;
  const reason = blocked(state, key);
  if (reason) return fail(reason);
  if (state.age < activity.minAge) return fail(`You need to be ${activity.minAge}.`);
  if (state.money < activity.cost) return fail(`You need ${formatMoney(activity.cost)}.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  const line = rng.pick(activity.lines);
  changeMoney(s, -activity.cost);
  applyEffects(s, activity.effects);
  s.usedThisYear.push(key);
  log(s, 'activity', line, { ...activity.effects, ...(activity.cost ? { money: -activity.cost } : {}) });
  s.rng = rng.seed;
  return { ok: true, state: s, message: line };
}

/** Why the player cannot apply, or null when they can. */
export function careerBlock(s: GameState, careerId: string): string | null {
  const career = careerById(careerId);
  if (s.office) return 'Leave office first';
  if (s.age >= RETIREMENT_AGE) return 'You have retired.';
  if (s.age < career.minAge) return `Opens at age ${career.minAge}`;
  if (EDUCATION_RANK[s.education] < EDUCATION_RANK[career.education]) {
    return career.education === 'university' ? 'Needs a degree' : `Needs ${career.education} school`;
  }
  if (s.stats.smarts < career.smarts) return `Needs ${career.smarts} smarts`;
  if (s.universityYearsLeft > 0) return 'Finish university first';
  return null;
}

export function applyForJob(state: GameState, careerId: string): ActionResult {
  const career = careerById(careerId);
  const key = `apply:${careerId}`;
  const reason = blocked(state, key) ?? careerBlock(state, careerId);
  if (reason) return fail(reason);
  if (state.job?.careerId === careerId) return fail('You already work here.');
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push(key);
  const hired = rng.chance(Math.min(0.95, 0.55 + (s.stats.smarts - career.smarts) / 100));
  const level = career.levels[0]!;
  const message = hired
    ? `You were hired as ${level.title.toLowerCase()} on ${formatMoney(level.salary)} a year.`
    : `You interviewed for ${level.title.toLowerCase()} and they chose someone else.`;
  if (hired) s.job = { careerId, level: 0, yearsInLevel: 0 };
  const effects: Effects = { happiness: hired ? 5 : -3 };
  applyEffects(s, effects);
  log(s, 'career', message, effects);
  s.rng = rng.seed;
  return { ok: true, state: s, message };
}

export function quitJob(state: GameState): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  if (!state.job) return fail('You do not have a job.');
  const s = clone(state);
  const title = careerById(state.job.careerId).levels[state.job.level]!.title.toLowerCase();
  s.job = null;
  const message = `You resigned from your job as ${title}.`;
  log(s, 'career', message);
  return { ok: true, state: s, message };
}

export function enrolUniversity(state: GameState): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  if (state.education === 'university') return fail('You already have a degree.');
  if (state.universityYearsLeft > 0) return fail('You are already enrolled.');
  if (state.office) return fail('Leave office first.');
  if (state.education !== 'secondary') return fail('Finish secondary school first.');
  if (state.stats.smarts < 35) return fail('You need 35 smarts to get in.');
  const s = clone(state);
  s.job = null;
  s.universityYearsLeft = UNIVERSITY_YEARS;
  s.debt += UNIVERSITY_COST;
  const message = `You started university and took out a ${formatMoney(UNIVERSITY_COST)} student loan.`;
  log(s, 'education', message);
  return { ok: true, state: s, message };
}

export const DEPOSIT = 0.2;

/** Banks lend when a year of payments fits inside 40% of yearly income. */
export function mortgageBlock(s: GameState, price: number): string | null {
  const b = yearlyBudget(s);
  const income = b.income + b.rentIn + b.dividends + b.sponsors + s.ventures.reduce((sum, v) => sum + Math.max(0, v.profit * v.ownership), 0) * 0.5;
  const loan = price * (1 - DEPOSIT);
  const payment = loan / 25 + loan * ((s.world.interest + 1) / 100);
  if (s.money < price * DEPOSIT) return `Needs a ${formatMoney(price * DEPOSIT)} deposit`;
  if (payment + b.mortgages > income * 0.4) return 'The bank says your income is too low';
  return null;
}

export function buyAsset(state: GameState, catalogId: string, withMortgage = false): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const item = assetById(catalogId);
  if (state.age < 18) return fail('You need to be 18.');
  if (withMortgage && item.kind !== 'property') return fail('Mortgages are for property.');
  const refusal = withMortgage ? mortgageBlock(state, item.price) : null;
  if (refusal) return fail(`${refusal}.`);
  const upfront = withMortgage ? Math.round(item.price * DEPOSIT) : item.price;
  if (state.money < upfront) return fail(`You need ${formatMoney(upfront - state.money)} more.`);
  const s = clone(state);
  s.money -= upfront;
  const loan = item.price - upfront;
  s.assets.push({ id: `a${s.nextId++}`, kind: item.kind, catalogId, value: item.price, ...(loan > 0 ? { mortgage: { principal: loan, left: loan } } : {}) });
  // Happiness from a purchase counts once a year, so buying and reselling is not a trick.
  const key = `bought:${item.kind}`;
  const joy = s.usedThisYear.includes(key) ? 0 : item.happiness;
  if (joy) s.usedThisYear.push(key);
  applyEffects(s, { happiness: joy });
  const message = `You bought a ${item.name.toLowerCase()} for ${formatMoney(item.price)}${loan > 0 ? `, with a ${formatMoney(loan)} mortgage` : ''}.`;
  log(s, 'money', message, { money: -upfront, ...(joy ? { happiness: joy } : {}) });
  return { ok: true, state: s, message };
}

export const resaleValue = (value: number) => Math.round(value * 0.95);

export function sellAsset(state: GameState, assetId: string): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) return fail('You do not own that.');
  const s = clone(state);
  const owed = asset.mortgage?.left ?? 0;
  const price = resaleValue(asset.value);
  s.assets = s.assets.filter((a) => a.id !== assetId);
  changeMoney(s, price - owed);
  const name = asset.custom ? asset.custom.name : `your ${assetById(asset.catalogId).name.toLowerCase()}`;
  const message = `You sold ${name} for ${formatMoney(price)}${owed ? ` and cleared the ${formatMoney(owed)} mortgage` : ''}.`;
  log(s, 'money', message, { money: price - owed });
  return { ok: true, state: s, message };
}

export function toggleRent(state: GameState, assetId: string): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const s = clone(state);
  const asset = s.assets.find((a) => a.id === assetId);
  if (!asset || asset.kind !== 'property' || (asset.catalogId.startsWith('plot-') && !asset.custom)) return fail('You can only rent out a building.');
  asset.rentedOut = !asset.rentedOut;
  const message = asset.rentedOut ? 'Tenants have moved in.' : 'The tenants have moved out. It is yours to live in.';
  return { ok: true, state: s, message };
}

export function spendTime(state: GameState, personId: string): ActionResult {
  const key = `time:${personId}`;
  const reason = blocked(state, key);
  if (reason) return fail(reason);
  const person = state.people.find((p) => p.id === personId);
  if (!person?.alive) return fail('They are no longer here.');
  if (state.age < 3) return fail('You are too young to plan your own time.');
  const s = clone(state);
  const rng = new Rng(s.rng);
  const target = s.people.find((p) => p.id === personId)!;
  target.closeness = clamp(target.closeness + rng.int(5, 11));
  s.usedThisYear.push(key);
  const first = target.name.split(' ')[0];
  const message = rng.pick([`You spent a long afternoon with ${first}.`, `You and ${first} talked for hours.`, `You cooked dinner with ${first} and burned only one thing.`]);
  applyEffects(s, { happiness: 3 });
  log(s, 'family', message, { happiness: 3 });
  s.rng = rng.seed;
  return { ok: true, state: s, message };
}

export function makeFriend(state: GameState): ActionResult {
  const reason = blocked(state, 'meet:friend');
  if (reason) return fail(reason);
  if (state.age < 5) return fail('You need to be 5.');
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push('meet:friend');
  const gender: Gender = rng.chance(0.5) ? 'female' : 'male';
  const person = addPerson(s, { name: `${rng.pick(FIRST_NAMES[gender])} ${rng.pick(LAST_NAMES)}`, relation: 'friend', age: Math.max(4, s.age + rng.int(-1, 1)), closeness: rng.int(45, 70) });
  const message = `You made a new friend, ${person.name}.`;
  applyEffects(s, { happiness: 5 });
  log(s, 'family', message, { happiness: 5 });
  s.rng = rng.seed;
  return { ok: true, state: s, message };
}

export const availableActivities = (s: GameState) =>
  ACTIVITIES.filter((a) => s.age >= a.minAge && !s.usedThisYear.includes(`activity:${a.id}`));
