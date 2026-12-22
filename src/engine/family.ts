/** Partners, children, messages, and carrying a family on after a death. */
import { FIRST_NAMES, LAST_NAMES } from './content/names.ts';
import { addPerson, applyEffects, blocked, clamp, clone, done, fail, record, within } from './core.ts';
import { Rng } from './rng.ts';
import { childrenOf, money, netWorth, partnerOf } from './selectors.ts';
import type { ActionResult, GameState, Gender, Person, Relation } from './types.ts';

export const WEDDINGS = [
  { id: 'registry', label: 'Registry office', cost: 300, happiness: 9, fame: 0 },
  { id: 'garden', label: 'Garden party for 80', cost: 14_000, happiness: 13, fame: 0 },
  { id: 'grand', label: 'The wedding of the year', cost: 400_000, happiness: 17, fame: 8 },
] as const;

export function marry(state: GameState, wedding: (typeof WEDDINGS)[number]['id']): ActionResult {
  const reason = blocked(state, 'propose');
  if (reason) return fail(reason);
  const partner = partnerOf(state);
  const plan = WEDDINGS.find((w) => w.id === wedding)!;
  if (!partner) return fail('You are not with anyone.');
  if (partner.married) return fail('You are already married.');
  if (state.money < plan.cost) return fail(`You need ${money(plan.cost)}.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  const p = partnerOf(s)!;
  s.usedThisYear.push('propose');
  const yes = rng.chance(within((p.closeness - 30) / 55, 0.03, 0.98));
  s.rng = rng.seed;
  if (!yes) {
    p.closeness = clamp(p.closeness - 5);
    record(s, 'family', `You asked ${p.name} to marry you. They said not yet.`, { happiness: -6 });
    return done(s, 'They said not yet. Grow closer and ask again.');
  }
  p.married = true;
  p.closeness = clamp(p.closeness + 10);
  s.money -= plan.cost;
  const message = `You married ${p.name}. ${wedding === 'registry' ? 'It took nine minutes.' : wedding === 'garden' ? 'It rained, and nobody left.' : 'Helicopters circled the whole time.'}`;
  record(s, 'milestone', message, { happiness: plan.happiness, ...(plan.fame ? { fame: plan.fame } : {}) });
  return done(s, message);
}

export function separate(state: GameState): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const partner = partnerOf(state);
  if (!partner) return fail('You are not with anyone.');
  const s = clone(state);
  const settlement = partner.married ? Math.round(s.money * 0.35) : 0;
  s.money -= settlement;
  s.people = s.people.filter((p) => p.id !== partner.id);
  const message = partner.married ? `You and ${partner.name} divorced. The settlement cost ${money(settlement)}.` : `You and ${partner.name} broke up.`;
  record(s, 'family', message, { happiness: partner.married ? -14 : -8 });
  return done(s, message);
}

export function childBlock(s: GameState, adopt: boolean): string | null {
  if (s.age < 18) return 'Opens at age 18';
  if (childrenOf(s).length >= 6) return 'Your home is full';
  if (adopt) return s.age < 25 ? 'Opens at age 25' : s.age > 60 ? 'Adoption closes at 60' : s.money < 8000 ? `Needs ${money(8000)}` : null;
  const partner = partnerOf(s);
  if (!partner) return 'You need a partner';
  return s.age > 48 || partner.age > 48 ? 'Too late for a baby, but you can adopt' : null;
}

export function haveChild(state: GameState, adopt: boolean): ActionResult {
  const reason = blocked(state, 'child') ?? childBlock(state, adopt);
  if (reason) return fail(reason);
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push('child');
  if (!adopt && !rng.chance(s.age < 38 ? 0.65 : 0.3)) {
    s.rng = rng.seed;
    return done(s, 'No baby this year.');
  }
  if (adopt) s.money -= 8000;
  const gender: Gender = rng.chance(0.5) ? 'female' : 'male';
  const used = childrenOf(s).map((c) => c.name.split(' ')[0]);
  const first = rng.pick(FIRST_NAMES[gender].filter((n) => !used.includes(n)));
  const child = addPerson(s, { name: `${first} ${s.character.lastName}`, relation: 'child', age: adopt ? rng.int(1, 8) : 0, closeness: rng.int(70, 90) });
  const message = adopt ? `You adopted ${child.name}, aged ${child.age}. They chose the top bunk.` : `Your child ${child.name} was born.`;
  record(s, 'milestone', message, { happiness: 12 });
  s.rng = rng.seed;
  return done(s, message);
}

export const INHERITANCE_TAX = 0.15;

/** Starts the next life as one of the player's children, in the same world, with what was left to them. */
export function continueAsChild(state: GameState, personId: string, id: string): ActionResult {
  if (state.alive) return fail('Your life is not over yet.');
  const child = state.people.find((p) => p.id === personId && p.alive && p.relation === 'child');
  if (!child) return fail('They cannot carry on the family.');
  const s = clone(state);
  const [firstName = child.name, ...rest] = child.name.split(' ');
  const gender: Gender = (FIRST_NAMES.female as readonly string[]).includes(firstName) ? 'female' : 'male';
  const rng = new Rng(s.rng ^ 0x1b873593);
  const parent = state.character.firstName;
  const debt = Math.min(s.debt, s.money);
  const left = Math.round((s.money - debt) * (1 - INHERITANCE_TAX));
  const wasPartner = state.people.find((p) => p.relation === 'partner' && p.alive);
  const kept = (p: Person, relation: Relation): Person => ({ id: p.id, name: p.name, relation, age: p.age, closeness: p.closeness, alive: true });
  const partnerGender = wasPartner && (FIRST_NAMES.female as readonly string[]).includes(wasPartner.name.split(' ')[0]!) ? 'mother' : 'father';
  const next: GameState = {
    ...s,
    id,
    generation: s.generation + 1,
    character: { ...s.character, firstName, lastName: rest.join(' ') || s.character.lastName, gender, appearance: { skin: s.character.appearance.skin, hair: rng.int(0, 4) } },
    age: child.age,
    alive: true,
    causeOfDeath: null,
    stats: { health: rng.int(80, 98), happiness: 52, smarts: clamp(s.stats.smarts * 0.4 + rng.int(20, 50)), looks: clamp(s.stats.looks * 0.3 + rng.int(25, 60)) },
    money: left,
    debt: 0,
    fame: Math.round(s.fame * 0.45),
    education: child.age >= 18 ? 'secondary' : child.age >= 12 ? 'primary' : 'none',
    universityYearsLeft: 0,
    job: null,
    office: null,
    pastOffices: [],
    flags: ['heir'],
    usedThisYear: [],
    seenEvents: [],
    pendingEventId: null,
    people: [
      ...(wasPartner ? [kept(wasPartner, partnerGender)] : []),
      ...state.people.filter((p) => p.relation === 'child' && p.alive && p.id !== personId).map((p) => kept(p, 'sibling')),
    ],
    events: [],
    rng: rng.seed,
  };
  const worth = netWorth(next);
  record(next, 'milestone', `You are ${firstName}, ${parent}'s child. After tax, ${parent} left you ${money(worth)} in all.`);
  return done(next, `You carry on as ${firstName}.`);
}

// Phone: dating and messages

const JOBS = ['nurse', 'baker', 'architect', 'pilot', 'teacher', 'mechanic', 'lawyer', 'florist', 'sound engineer', 'vet'];
const LINES = ['Will steal your chips.', 'Two left feet, willing to dance.', 'Reads the last page first.', 'Looking for someone who returns calls.', 'My dog has approved this profile.', 'Early riser. Sorry.', 'I make one dish extremely well.', 'Ask me about bees.'];

export interface Profile { name: string; age: number; job: string; line: string; chance: number }

/** Three people a year. They are worked out from the save, so closing the app does not reshuffle them. */
export function datingProfiles(s: GameState): Profile[] {
  if (s.age < 18) return [];
  const rng = new Rng((s.character.firstName.length * 7919 + s.age * 104729 + s.nextId * 31) | 0);
  return [0, 1, 2].map(() => {
    const gender: Gender = rng.chance(0.5) ? 'female' : 'male';
    const appeal = rng.int(20, 95);
    return {
      name: `${rng.pick(FIRST_NAMES[gender])} ${rng.pick(LAST_NAMES)}`, age: Math.max(18, s.age + rng.int(-5, 5)), job: rng.pick(JOBS), line: rng.pick(LINES),
      chance: within(0.45 + (s.stats.looks - appeal) / 160 + s.fame / 250 + s.stats.happiness / 500, 0.08, 0.95),
    };
  });
}

export function like(state: GameState, index: number): ActionResult {
  const reason = blocked(state, 'meet:partner');
  if (reason) return fail(reason);
  if (partnerOf(state)) return fail('You already have a partner.');
  const who = datingProfiles(state)[index];
  if (!who) return fail('You need to be 18.');
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push('meet:partner');
  const yes = rng.chance(who.chance);
  let message: string;
  if (yes) {
    addPerson(s, { name: who.name, relation: 'partner', age: who.age, closeness: rng.int(45, 70) });
    message = `You met ${who.name}, a ${who.job}, and you are now together.`;
    record(s, 'family', message, { happiness: 9 });
  } else {
    message = `${who.name.split(' ')[0]} did not like you back.`;
    applyEffects(s, { happiness: -2 });
  }
  s.rng = rng.seed;
  return done(s, message);
}

const TEXTS: Partial<Record<Relation, string[]>> = {
  mother: ['Are you eating properly?', 'Call me when you can. Nothing is wrong.', 'I found your old school jumper.'],
  father: ['How do I unmute the TV?', 'Saw your name somewhere. Proud of you.', 'Your car is making that noise again, I can feel it.'],
  sibling: ['Mum likes me more.', 'Can I borrow something? I already took it.', 'Remember the tree? I still blame you.'],
  friend: ['You free this weekend?', 'I have news and I refuse to type it.', 'We are too old for that place. See you at nine?'],
  partner: ['Bring milk. And yourself.', 'Thinking about that beach again.', 'Do not look in the oven when you get home.'],
  child: ['Can I have some money', 'Guess who passed!!', 'What was the name of that song you always sing?'],
};

export interface Message { personId: string; name: string; text: string; answered: boolean }
export function messages(s: GameState): Message[] {
  return s.people
    .filter((p) => p.alive && p.age >= 7 && p.closeness >= 15)
    .slice(0, 6)
    .map((p, i) => {
      const lines = TEXTS[p.relation]!;
      return { personId: p.id, name: p.name, text: lines[(s.age + i * 2 + p.name.length) % lines.length]!, answered: s.usedThisYear.includes(`text:${p.id}`) };
    });
}

export function reply(state: GameState, personId: string, warm: boolean): ActionResult {
  const reason = blocked(state, `text:${personId}`);
  if (reason) return fail(reason);
  const s = clone(state);
  const p = s.people.find((x) => x.id === personId && x.alive);
  if (!p) return fail('They are no longer here.');
  s.usedThisYear.push(`text:${personId}`);
  p.closeness = clamp(p.closeness + (warm ? 4 : -3));
  return done(s, warm ? `${p.name.split(' ')[0]} sent back a heart.` : `${p.name.split(' ')[0]} read it and said nothing.`);
}
