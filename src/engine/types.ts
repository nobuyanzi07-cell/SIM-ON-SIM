export const SAVE_VERSION = 1;

export type StatKey = 'health' | 'happiness' | 'smarts' | 'looks';
export type Stats = Record<StatKey, number>;
export type Gender = 'female' | 'male';
export type Education = 'none' | 'primary' | 'secondary' | 'university';
export type Relation = 'mother' | 'father' | 'sibling' | 'friend' | 'partner';
export type AssetKind = 'property' | 'vehicle';

export interface Appearance {
  skin: number;
  hair: number;
}

export interface Character {
  firstName: string;
  lastName: string;
  gender: Gender;
  city: string;
  appearance: Appearance;
}

export interface Job {
  careerId: string;
  level: number;
  yearsInLevel: number;
}

export interface Person {
  id: string;
  name: string;
  relation: Relation;
  age: number;
  closeness: number;
  alive: boolean;
}

export interface OwnedAsset {
  id: string;
  kind: AssetKind;
  catalogId: string;
  value: number;
}

export type EventKind =
  | 'milestone'
  | 'life'
  | 'career'
  | 'education'
  | 'family'
  | 'money'
  | 'activity'
  | 'health';

export interface Effects extends Partial<Stats> {
  money?: number;
}

export interface LifeEvent {
  seq: number;
  age: number;
  kind: EventKind;
  text: string;
  effects?: Effects;
}

/** The complete state of one life. It must stay JSON-serialisable: it is what gets saved. */
export interface GameState {
  id: string;
  rng: number;
  nextId: number;
  character: Character;
  age: number;
  alive: boolean;
  causeOfDeath: string | null;
  stats: Stats;
  money: number;
  debt: number;
  education: Education;
  universityYearsLeft: number;
  job: Job | null;
  people: Person[];
  assets: OwnedAsset[];
  /** Things already done this year, so each can only be done once per year. */
  usedThisYear: string[];
  /** Events that have happened in this life, most recent last. */
  seenEvents: string[];
  /** A choice the player has to make before the next birthday. */
  pendingEventId: string | null;
  events: LifeEvent[];
}

export type ActionResult =
  | { ok: true; state: GameState; message: string }
  | { ok: false; reason: string };
