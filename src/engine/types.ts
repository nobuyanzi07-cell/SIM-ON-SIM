export const SAVE_VERSION = 2;

export type StatKey = 'health' | 'happiness' | 'smarts' | 'looks';
export type Stats = Record<StatKey, number>;
export type Gender = 'female' | 'male';
export type Education = 'none' | 'primary' | 'secondary' | 'university';
export type Relation = 'mother' | 'father' | 'sibling' | 'friend' | 'partner' | 'child';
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
  /** Partners only. */
  married?: boolean;
}

/** Something designed by the player: a house on their own land, or an optioned vehicle. */
export interface CustomSpec {
  name: string;
  /** Chosen option id for each option group. */
  choices: Record<string, string>;
  size?: number;
  extras: string[];
  upkeep: number;
  happiness: number;
}

export interface OwnedAsset {
  id: string;
  kind: AssetKind;
  catalogId: string;
  value: number;
  custom?: CustomSpec;
  mortgage?: { principal: number; left: number };
  rentedOut?: boolean;
}

export type SectorId = 'food' | 'fashion' | 'software' | 'construction' | 'transport' | 'media' | 'finance' | 'energy';
export type Tier = 1 | 2 | 3;

/** A company the player founded or bought. */
export interface Venture {
  id: string;
  name: string;
  sector: SectorId;
  color: string;
  icon: string;
  slogan: string;
  age: number;
  staff: number;
  quality: Tier;
  price: Tier;
  wage: Tier;
  marketing: 0 | 1 | 2 | 3;
  reputation: number;
  cash: number;
  revenue: number;
  profit: number;
  value: number;
  history: number[];
  /** The player's share, from 0 to 1. */
  ownership: number;
  ticker: string | null;
}

export interface ListedCompany {
  id: string;
  name: string;
  ticker: string;
  sector: SectorId;
  /** Price of one share. There are always one million shares. */
  price: number;
  history: number[];
  volatility: number;
  ownerId: string | null;
}

export interface Tycoon {
  id: string;
  name: string;
  bio: string;
  likes: Topic;
  /** Wealth outside their listed company. */
  fortune: number;
  closeness: number;
  met: boolean;
}

export type Topic = 'business' | 'art' | 'sport' | 'charity';

export interface Policy {
  incomeTax: number;
  companyTax: number;
  health: number;
  education: number;
  roads: number;
  laws: string[];
}

export interface World {
  policy: Policy;
  growth: number;
  inflation: number;
  interest: number;
  unemployment: number;
  countryDebt: number;
  yearsToElection: number;
  /** Share-price index, 100 at birth. */
  index: number[];
  companies: ListedCompany[];
  tycoons: Tycoon[];
  news: string[];
}

export interface Holding {
  companyId: string;
  shares: number;
  cost: number;
}

export type Role = 'mayor' | 'mp' | 'president';
export type Pledge = 'taxes' | 'services' | 'jobs';

export interface Office {
  role: Role;
  yearsLeft: number;
  terms: number;
  approval: number;
  pledge: Pledge;
}

export type EventKind =
  | 'milestone'
  | 'life'
  | 'career'
  | 'education'
  | 'family'
  | 'money'
  | 'activity'
  | 'health'
  | 'business'
  | 'politics'
  | 'fame';

export interface Effects extends Partial<Stats> {
  money?: number;
  fame?: number;
  /** Only while holding office. */
  approval?: number;
  /** National growth, in percentage points. */
  growth?: number;
  countryDebt?: number;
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
  /** 0 to 100. Follower numbers are worked out from it. */
  fame: number;
  generation: number;
  /** Things earlier choices left behind, so later events can remember them. */
  flags: string[];
  world: World;
  shares: Holding[];
  ventures: Venture[];
  holdingName: string | null;
  office: Office | null;
  pastOffices: Role[];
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
