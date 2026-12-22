/** Small helpers shared by every part of the engine. The ones that take `s` first change it, so only pass a clone. */
import type { ActionResult, Effects, EventKind, GameState, Person, StatKey } from './types.ts';

const STAT_KEYS: StatKey[] = ['health', 'happiness', 'smarts', 'looks'];

export const within = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const clamp = (n: number) => within(Math.round(n), 0, 100);
export const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s)) as GameState;
export const fail = (reason: string): ActionResult => ({ ok: false, reason });
export const done = (state: GameState, message: string): ActionResult => ({ ok: true, state, message });

export function log(s: GameState, kind: EventKind, text: string, effects?: Effects) {
  s.events.push({ seq: s.events.length + 1, age: s.age, kind, text, ...(effects ? { effects } : {}) });
}

/** Money never goes below zero: what you cannot pay becomes debt. */
export function changeMoney(s: GameState, amount: number) {
  s.money += Math.round(amount);
  if (s.money < 0) {
    s.debt += -s.money;
    s.money = 0;
  }
}

export function applyEffects(s: GameState, effects: Effects) {
  for (const key of STAT_KEYS) s.stats[key] = clamp(s.stats[key] + (effects[key] ?? 0));
  if (effects.money) changeMoney(s, effects.money);
  if (effects.fame) s.fame = clamp(s.fame + effects.fame);
  if (effects.approval && s.office) s.office.approval = clamp(s.office.approval + effects.approval);
  if (effects.growth) s.world.growth = within(s.world.growth + effects.growth, -8, 9);
  if (effects.countryDebt) s.world.countryDebt = within(s.world.countryDebt + effects.countryDebt, 5, 250);
}

/** Applies effects and writes the line in the life story. */
export function record(s: GameState, kind: EventKind, text: string, effects: Effects = {}) {
  applyEffects(s, effects);
  log(s, kind, text, Object.keys(effects).length ? effects : undefined);
}

export function addPerson(s: GameState, person: Omit<Person, 'id' | 'alive'>): Person {
  const added: Person = { ...person, id: `p${s.nextId++}`, alive: true };
  s.people.push(added);
  return added;
}

/** Shared checks for anything the player does between birthdays. */
export function blocked(s: GameState, key?: string): string | null {
  if (!s.alive) return 'This life is over.';
  if (s.pendingEventId) return 'You have a decision to make first.';
  if (key && s.usedThisYear.includes(key)) return 'You already did this once this year. Age up to do it again.';
  return null;
}
