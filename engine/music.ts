// Music career: gear, songwriting, releases, labels, tours, charts and awards.
import {
  AUDIENCE, ID, Person, Result, World, adults, between, canPay, clamp, earn, newId, no, pay, pick,
  rand, report, shadyDeal, spendEnergy, yes,
} from "./engine";

export const GENRES = ["afrobeats", "hiphop", "pop", "rnb", "rock", "electronic", "gospel", "amapiano"] as const;
export type Genre = (typeof GENRES)[number];
export type Skill = "vocals" | "writing" | "production" | "stage";
export type Slot = "mic" | "interface" | "monitors" | "software" | "instrument" | "room";

export interface Gear { id: ID; slot: Slot; name: string; price: number; quality: number }
export const GEAR: Gear[] = [
  { id: "mic1", slot: "mic", name: "Phone mic", price: 0, quality: 10 },
  { id: "mic2", slot: "mic", name: "USB condenser", price: 120, quality: 35 },
  { id: "mic3", slot: "mic", name: "Studio condenser", price: 1_200, quality: 68 },
  { id: "mic4", slot: "mic", name: "Vintage tube mic", price: 12_000, quality: 96 },
  { id: "int1", slot: "interface", name: "Laptop jack", price: 0, quality: 10 },
  { id: "int2", slot: "interface", name: "2-channel interface", price: 180, quality: 45 },
  { id: "int3", slot: "interface", name: "Rack preamp and converter", price: 4_500, quality: 78 },
  { id: "int4", slot: "interface", name: "Analog mixing console", price: 90_000, quality: 98 },
  { id: "mon1", slot: "monitors", name: "Old earphones", price: 0, quality: 12 },
  { id: "mon2", slot: "monitors", name: "Closed-back headphones", price: 150, quality: 42 },
  { id: "mon3", slot: "monitors", name: "Nearfield monitors", price: 1_500, quality: 72 },
  { id: "mon4", slot: "monitors", name: "Main wall monitors", price: 40_000, quality: 97 },
  { id: "sof1", slot: "software", name: "Free beat app", price: 0, quality: 20 },
  { id: "sof2", slot: "software", name: "Full recording software", price: 400, quality: 60 },
  { id: "sof3", slot: "software", name: "Pro suite with plugins", price: 3_500, quality: 92 },
  { id: "ins1", slot: "instrument", name: "Borrowed keyboard", price: 0, quality: 15 },
  { id: "ins2", slot: "instrument", name: "MIDI keys and guitar", price: 600, quality: 48 },
  { id: "ins3", slot: "instrument", name: "Drum machine and synths", price: 8_000, quality: 80 },
  { id: "ins4", slot: "instrument", name: "Grand piano and live kit", price: 85_000, quality: 97 },
  { id: "roo1", slot: "room", name: "Bedroom", price: 0, quality: 15 },
  { id: "roo2", slot: "room", name: "Foam and vocal booth", price: 1_000, quality: 50 },
  { id: "roo3", slot: "room", name: "Treated studio room", price: 25_000, quality: 80 },
];

export interface Label { id: ID; name: string; power: number; royalty: number; minFans: number; advance: number; ownerId?: ID; roster: ID[] }
export interface Contract { labelId: ID; royalty: number; yearsLeft: number; albumsOwed: number; unrecouped: number }
export interface Artist {
  id: ID; stageName: string; genre: Genre;
  skills: Record<Skill, number>;
  gear: Record<Slot, ID>;
  fans: number; awards: number; releasesThisYear: number;
  contract?: Contract;
}
export interface Song {
  id: ID; artistId: ID; title: string; genre: Genre; quality: number;
  featureId?: ID; albumId?: ID; released?: number; viral: boolean;
  yearStreams: number; totalStreams: number; peak?: number;
  mastersSold: boolean; labelCut: number; labelId?: ID;
}
export interface Album { id: ID; artistId: ID; title: string; songIds: ID[]; year: number; score: number; vinylSold: number }
export interface MusicState {
  artists: Record<ID, Artist>; songs: Record<ID, Song>; albums: Record<ID, Album>;
  labels: Record<ID, Label>; trends: Record<Genre, number>; chart: ID[];
}

const WORLD_FANS = 200_000_000;
const PER_STREAM = 0.004;
const SLOTS: Slot[] = ["mic", "interface", "monitors", "software", "instrument", "room"];
const gearById = (id: ID) => GEAR.find((g) => g.id === id)!;
const state = (w: World) => w.music!;
export const artistOf = (w: World, p: Person): Artist | undefined => state(w).artists[p.id];

const NOUNS = ["Midnight", "Gold", "Runaway", "Paradise", "Static", "Honey", "Smoke", "Mirrors", "Thunder", "Velvet"];
const VERBS = ["Calling", "Season", "Again", "On Me", "Don't Wait", "Forever", "Uptown", "Letters", "Fever", "Freestyle"];
const songTitle = (w: World) => `${pick(w, NOUNS)} ${pick(w, VERBS)}`;

function makeArtist(w: World, p: Person, stageName: string, genre: Genre, skill: () => number): Artist {
  const a: Artist = {
    id: p.id, stageName, genre,
    skills: { vocals: skill(), writing: skill(), production: skill(), stage: skill() },
    gear: { mic: "mic1", interface: "int1", monitors: "mon1", software: "sof1", instrument: "ins1", room: "roo1" },
    fans: 0, awards: 0, releasesThisYear: 0,
  };
  p.career = "music";
  return (state(w).artists[p.id] = a);
}

// ---------- Player actions ----------

export function startMusic(w: World, p: Person, stageName: string, genre: Genre): Result {
  if (artistOf(w, p)) return no("You're already an artist.");
  if (p.career) return no(`Leave ${p.career} first.`);
  makeArtist(w, p, stageName, genre, () => clamp(5 + p.talent * 0.35 + between(w, 0, 10)));
  p.career = undefined; // you keep your day job until you quit it or sign a deal
  return yes(`${stageName} is born.`);
}

export function practise(w: World, p: Person, skill: Skill): Result {
  const a = artistOf(w, p);
  if (!a) return no("Start a music career first.");
  if (!spendEnergy(w, p, 12)) return no("You're out of energy this year.");
  const gain = between(w, 4, 9) * (1 - a.skills[skill] / 110) * (0.6 + p.talent / 125);
  a.skills[skill] = clamp(a.skills[skill] + gain);
  return yes(`${skill} up ${gain.toFixed(1)}`);
}

export function buyGear(w: World, p: Person, gearId: ID): Result {
  const a = artistOf(w, p);
  const g = GEAR.find((x) => x.id === gearId);
  if (!a || !g) return no("Can't buy that.");
  if (!canPay(w, p, g.price)) return no("You can't afford it.");
  pay(w, p, g.price);
  p.cash += gearById(a.gear[g.slot]).price * 0.5; // trade in the old one
  a.gear[g.slot] = g.id;
  return yes(`${g.name} installed.`);
}

export function studioQuality(p: Person, a: Artist): number {
  const own = SLOTS.reduce((sum, s) => sum + gearById(a.gear[s]).quality, 0) / SLOTS.length;
  const home = p.assets.some((x) => x.kind === "house" && (x.spec.extras as string[])?.includes("recordingStudio"));
  return clamp(own + (home ? 12 : 0));
}

export interface SongPlan {
  title?: string; genre?: Genre;
  studio: "own" | "rented"; // rented costs 3,000 and sounds professional
  producer: "self" | "local" | "star"; // free, 2,000 or 100,000
  featureId?: ID;
}
const PRODUCER = { self: { fee: 0, skill: 0 }, local: { fee: 2_000, skill: 60 }, star: { fee: 100_000, skill: 94 } };

export function featureFee(w: World, p: Person, featureId: ID): number {
  const f = state(w).artists[featureId];
  const liking = w.people[featureId].relationships[p.id] ?? 0;
  return liking > 60 ? 0 : Math.round(1_000 + f.fans * 0.03);
}

export function recordSong(w: World, p: Person, plan: SongPlan): Result & { song?: Song } {
  const a = artistOf(w, p);
  if (!a) return no("Start a music career first.");
  const signed = !!a.contract;
  let cost = signed ? 0 : (plan.studio === "rented" ? 3_000 : 0) + PRODUCER[plan.producer].fee;
  const feature = plan.featureId ? state(w).artists[plan.featureId] : undefined;
  if (feature) {
    const other = w.people[feature.id];
    if (!other.alive || feature.id === p.id) return no("That feature isn't possible.");
    if ((other.relationships[p.id] ?? 0) < -20) return no(`${feature.stageName} won't work with you.`);
    if (p.reputation.trust < 25 && other.traits.morals > 50) return no(`${feature.stageName} doesn't want the association.`);
    cost += featureFee(w, p, feature.id);
  }
  if (!canPay(w, p, cost)) return no(`You need ${cost.toLocaleString()}.`);
  if (!spendEnergy(w, p, 8)) return no("You're out of energy this year.");
  pay(w, p, cost);

  const studio = plan.studio === "rented" ? Math.max(82, signed ? 88 : 0) : studioQuality(p, a);
  const production = Math.max(a.skills.production, PRODUCER[plan.producer].skill);
  const genre = plan.genre ?? a.genre;
  const song = makeSong(w, a, genre, plan.title ?? songTitle(w), studio, production, feature);
  a.skills.writing = clamp(a.skills.writing + 1);
  a.skills.vocals = clamp(a.skills.vocals + 0.7);
  return { ...yes(`"${song.title}" is recorded. Quality ${Math.round(song.quality)}.`), song };
}

function makeSong(w: World, a: Artist, genre: Genre, title: string, studio: number, production: number, feature?: Artist): Song {
  const vocals = feature ? Math.max(a.skills.vocals, (a.skills.vocals + feature.skills.vocals) / 2) : a.skills.vocals;
  const quality = clamp(
    a.skills.writing * 0.35 + vocals * 0.25 + production * 0.22 + studio * 0.18 +
    between(w, -10, 12) - (genre === a.genre ? 0 : 6));
  const song: Song = {
    id: newId(w, "m"), artistId: a.id, title, genre, quality, featureId: feature?.id, viral: false,
    yearStreams: 0, totalStreams: 0, mastersSold: false, labelCut: 0,
  };
  return (state(w).songs[song.id] = song);
}

function launch(w: World, a: Artist, song: Song, marketing: number) {
  const m = state(w);
  const p = w.people[a.id];
  const label = a.contract ? m.labels[a.contract.labelId] : undefined;
  const feature = song.featureId ? m.artists[song.featureId] : undefined;
  const push = marketing + (label ? label.power * 20_000 : 0);
  const known = a.fans * 0.7;
  let fresh = p.social.followers * 0.1 + Math.pow(push, 0.68) + (feature ? feature.fans * 0.05 : 0); // new ears

  const fatigue = 1 / (1 + a.releasesThisYear * 0.25);
  const viralChance = Math.pow(Math.max(0, song.quality - 35) / 100, 2) * 0.07 * m.trends[song.genre] * fatigue;
  song.viral = rand(w) < viralChance;
  if (song.viral) fresh += between(w, 300_000, 6_000_000);
  const reach = known + fresh;

  song.released = w.year;
  song.labelId = label?.id;
  song.labelCut = a.contract ? 1 - a.contract.royalty : 0;
  song.yearStreams = Math.round(Math.min(reach, WORLD_FANS) * 25 * Math.pow(song.quality / 60, 2) * m.trends[song.genre]);
  // Listeners become fans if the song is good. Weak songs push fans away.
  const converted = (fresh * 0.25 + a.fans * 0.06 * fatigue) * Math.pow(song.quality / 100, 2) * (1 - a.fans / WORLD_FANS);
  const lost = song.quality < 45 ? a.fans * 0.04 : 0;
  a.fans = clamp(a.fans + converted - lost, 0, WORLD_FANS);
  a.releasesThisYear++;
}

const mySong = (w: World, p: Person, id: ID) => {
  const s = state(w).songs[id];
  return s && s.artistId === p.id && !s.released ? s : undefined;
};

export function releaseSingle(w: World, p: Person, songId: ID, marketing = 0): Result {
  const a = artistOf(w, p);
  const song = mySong(w, p, songId);
  if (!a || !song) return no("That song can't be released.");
  if (!canPay(w, p, marketing)) return no("You can't afford that campaign.");
  pay(w, p, marketing);
  launch(w, a, song, marketing);
  if (song.viral) report(w, `"${song.title}" by ${a.stageName} blows up overnight`, [p.id], "music", song.quality);
  return yes(`${song.yearStreams.toLocaleString()} streams this year${song.viral ? ", and it went viral" : ""}.`);
}

export function releaseAlbum(w: World, p: Person, title: string, songIds: ID[], marketing = 0, vinylCopies = 0): Result {
  const a = artistOf(w, p);
  const songs = [...new Set(songIds)].map((id) => mySong(w, p, id));
  if (!a || songs.some((s) => !s)) return no("Only your own unreleased songs can go on it.");
  if (songs.length < 6) return no("An album needs at least 6 songs.");
  const cost = marketing + vinylCopies * 9;
  if (!canPay(w, p, cost)) return no("You can't afford that release.");
  pay(w, p, cost);
  const list = songs as Song[];
  const average = list.reduce((sum, s) => sum + s.quality, 0) / list.length;
  const spread = Math.max(...list.map((s) => s.quality)) - Math.min(...list.map((s) => s.quality));
  const score = clamp(average + 5 - spread * 0.15); // critics reward consistency
  const album: Album = { id: newId(w, "al"), artistId: p.id, title, songIds: list.map((s) => s.id), year: w.year, score, vinylSold: 0 };
  a.releasesThisYear = 0;
  for (const s of list) {
    s.albumId = album.id;
    launch(w, a, s, marketing / list.length);
    a.releasesThisYear -= 0.7; // album tracks don't tire people like singles do
  }
  album.vinylSold = Math.min(vinylCopies, Math.round(a.fans * 0.01 * (score / 60)));
  earn(w, p, album.vinylSold * 32);
  state(w).albums[album.id] = album;
  if (a.contract) a.contract.albumsOwed = Math.max(0, a.contract.albumsOwed - 1);
  report(w, `${a.stageName} drops "${title}", critics give it ${Math.round(score)}/100`, [p.id], "music", score);
  return yes(`Critics: ${Math.round(score)}/100. Vinyl sold: ${album.vinylSold.toLocaleString()} of ${vinylCopies.toLocaleString()}.`);
}

export function labelOffers(w: World, p: Person): Label[] {
  const a = artistOf(w, p);
  if (!a || a.contract) return [];
  // Connections get you meetings that your numbers alone wouldn't.
  const pull = a.fans * (1 + p.connections / 50) + p.connections * 300;
  return Object.values(state(w).labels).filter((l) => l.ownerId !== p.id && pull >= l.minFans &&
    (p.reputation.trust > 20 || l.power < 50));
}

/** Ask for a better cut. Push too far and they walk away for the year. */
export function signLabel(w: World, p: Person, labelId: ID, askRoyalty?: number): Result {
  const a = artistOf(w, p);
  const label = labelOffers(w, p).find((l) => l.id === labelId);
  if (!a || !label) return no("There's no offer from them.");
  let royalty = label.royalty;
  if (askRoyalty && askRoyalty > royalty) {
    const leverage = clamp(a.fans / (label.minFans * 4), 0, 1) * 0.3 + 0.03;
    if (askRoyalty - royalty > leverage) {
      if (!spendEnergy(w, p, 10)) return no("You're too drained to negotiate.");
      return no(`${label.name} laughs at ${Math.round(askRoyalty * 100)}%.`);
    }
    royalty = askRoyalty;
  }
  const advance = Math.round(label.advance * (1 + a.fans / label.minFans / 4));
  a.contract = { labelId, royalty, yearsLeft: 4, albumsOwed: 2, unrecouped: advance };
  label.roster.push(p.id);
  p.cash += advance;
  p.career = "music";
  p.salary = 0;
  report(w, `${a.stageName} signs to ${label.name}`, [p.id], "music");
  return yes(`Advance ${advance.toLocaleString()}, ${Math.round(royalty * 100)}% royalty, 2 albums in 4 years. You repay the advance from royalties.`);
}

export function foundLabel(w: World, p: Person, name: string, investment: number): Result {
  if (investment < 250_000) return no("You need at least 250,000 to start a label.");
  if (!canPay(w, p, investment)) return no("You can't afford it.");
  pay(w, p, investment);
  const label: Label = {
    id: newId(w, "l"), name, power: clamp(10 + Math.log10(investment / 250_000) * 30, 10, 80),
    royalty: 0.4, minFans: 20_000, advance: 50_000, ownerId: p.id, roster: [],
  };
  state(w).labels[label.id] = label;
  report(w, `${p.name} launches ${name}`, [p.id], "business");
  return yes(`${name} is open. Sign some artists.`);
}

export function signArtist(w: World, p: Person, labelId: ID, artistId: ID): Result {
  const label = state(w).labels[labelId];
  const a = state(w).artists[artistId];
  if (!label || label.ownerId !== p.id || !a || a.contract || artistId === p.id) return no("You can't sign them.");
  if ((w.people[artistId].relationships[p.id] ?? 0) < -10) return no(`${a.stageName} doesn't like you.`);
  const advance = Math.round(20_000 + a.fans * 0.2);
  if (!canPay(w, p, advance)) return no(`They want ${advance.toLocaleString()} upfront.`);
  pay(w, p, advance);
  a.contract = { labelId, royalty: label.royalty, yearsLeft: 5, albumsOwed: 0, unrecouped: 0 };
  label.roster.push(artistId);
  report(w, `${label.name} signs ${a.stageName}`, [p.id, artistId], "business");
  return yes(`${a.stageName} is yours for 5 years.`);
}

export const VENUES = {
  clubs: { seats: 300, price: 15, cost: 1_500, energy: 1 },
  theatres: { seats: 2_500, price: 40, cost: 35_000, energy: 1.2 },
  arenas: { seats: 15_000, price: 85, cost: 450_000, energy: 1.5 },
  stadiums: { seats: 55_000, price: 120, cost: 2_500_000, energy: 2 },
};
/** `production` is extra spend per show on lights, dancers and screens. */
export function tour(w: World, p: Person, venue: keyof typeof VENUES, shows: number, production = 0): Result {
  const a = artistOf(w, p);
  if (!a) return no("Start a music career first.");
  const v = VENUES[venue];
  shows = Math.floor(clamp(shows, 1, 50));
  const cost = (v.cost + production) * shows;
  if (!canPay(w, p, cost)) return no(`You need ${cost.toLocaleString()} upfront.`);
  if (!spendEnergy(w, p, Math.min(80, shows * v.energy))) return no("You don't have the energy for that many shows.");
  pay(w, p, cost);
  const sold = Math.round(Math.min(v.seats * shows, a.fans * 0.03 + 20 * shows));
  const review = clamp(a.skills.stage * 0.7 + clamp((production / v.cost) * 60, 0, 30) + between(w, -8, 8));
  const revenue = sold * v.price + sold * (review / 100) * 12; // merch
  earn(w, p, revenue);
  a.skills.stage = clamp(a.skills.stage + shows * 0.15);
  a.fans = clamp(a.fans + sold * (review - 40) * 0.03, 0, WORLD_FANS);
  const full = Math.round((sold / (v.seats * shows)) * 100);
  if (v.seats > 1_000) report(w, full > 90 ? `${a.stageName} sells out ${venue}` : full < 40 ? `${a.stageName} plays to empty ${venue}` : `${a.stageName} tours ${venue}`, [p.id], "music", full < 40 ? 15 : review);
  return yes(`${full}% sold. Took ${Math.round(revenue).toLocaleString()}, spent ${cost.toLocaleString()}. Reviews ${Math.round(review)}/100.`);
}

export function buyFakeStreams(w: World, p: Person, songId: ID, budget: number): Result {
  const s = state(w).songs[songId];
  if (!s || s.artistId !== p.id || !s.released) return no("Release the song first.");
  if (!canPay(w, p, budget)) return no("You can't afford it.");
  pay(w, p, budget);
  s.yearStreams += Math.round(budget * 1_000);
  shadyDeal(w, p, "buying fake streams", 0, clamp(20 + Math.log10(Math.max(10, budget)) * 8));
  return yes("The numbers are up. Hope nobody checks.");
}

export const catalogueValue = (w: World, p: Person) => Object.values(state(w).songs)
  .filter((s) => s.artistId === p.id && s.released && !s.mastersSold && !s.labelId)
  .reduce((sum, s) => sum + s.yearStreams * PER_STREAM * 8, 0);
export function sellCatalogue(w: World, p: Person): Result {
  const value = catalogueValue(w, p);
  if (value < 1_000) return no("Nobody wants it yet. You need songs you own that still get streams.");
  for (const s of Object.values(state(w).songs)) if (s.artistId === p.id && s.released && !s.labelId) s.mastersSold = true;
  earn(w, p, value);
  report(w, `${artistOf(w, p)!.stageName} sells their catalogue`, [p.id], "business");
  return yes(`Sold for ${Math.round(value).toLocaleString()}.`);
}

// ---------- World ----------

function recruitNpc(w: World, established: boolean) {
  const taken = state(w).artists;
  const pool = adults(w).filter((p) => p.id !== w.playerId && !taken[p.id] && !p.career && p.id !== w.country.leaderId && p.age < 45)
    .sort((a, b) => b.talent - a.talent).slice(0, 8);
  if (!pool.length) return;
  const p = pick(w, pool);
  const first = p.name.split(" ")[0];
  const names = [`Lil ${first}`, `${first} Wave`, `DJ ${first}`, `${first} Gold`, `Young ${first}`, `${first} X`, first.toUpperCase()];
  const used = new Set(Object.values(taken).map((a) => a.stageName));
  const free = names.filter((n) => !used.has(n));
  const a = makeArtist(w, p, free.length ? pick(w, free) : p.name, pick(w, [...GENRES]), () => clamp(p.talent * 0.6 + between(w, 5, 40)));
  a.fans = established ? Math.pow(10, between(w, 5.3, 7.5)) : Math.pow(10, between(w, 4.5, 6.8));
}

export function initMusic(w: World) {
  w.music = {
    artists: {}, songs: {}, albums: {}, chart: [],
    trends: Object.fromEntries(GENRES.map((g) => [g, between(w, 0.7, 1.4)])) as Record<Genre, number>,
    labels: {},
  };
  const labels: Omit<Label, "id" | "roster">[] = [
    { name: "Basement Tapes", power: 12, royalty: 0.5, minFans: 5_000, advance: 5_000 },
    { name: "Northbound Records", power: 35, royalty: 0.35, minFans: 60_000, advance: 60_000 },
    { name: "Crownline Music", power: 70, royalty: 0.24, minFans: 500_000, advance: 750_000 },
    { name: "Titan Sound Group", power: 95, royalty: 0.18, minFans: 2_000_000, advance: 4_000_000 },
  ];
  for (const l of labels) { const id = newId(w, "l"); w.music.labels[id] = { ...l, id, roster: [] }; }
  for (let i = 0; i < 12; i++) recruitNpc(w, true);
  for (const a of Object.values(w.music.artists)) w.people[a.id].reputation.fame = clamp(130 * Math.pow(a.fans / WORLD_FANS, 0.35));
}

export function tickMusic(w: World) {
  const m = state(w);
  for (const g of GENRES) m.trends[g] = clamp(m.trends[g] + between(w, -0.2, 0.2), 0.5, 1.8);

  const active = Object.values(m.artists).filter((a) => w.people[a.id].alive);
  for (const a of active) {
    if (a.id === w.playerId) continue;
    for (const k of ["vocals", "writing", "production", "stage"] as Skill[]) a.skills[k] = clamp(a.skills[k] + between(w, -1.5, 2));
    for (let i = 0; i < 2; i++) {
      const s = makeSong(w, a, a.genre, songTitle(w), 82, Math.max(60, a.skills.production));
      launch(w, a, s, 150_000 + a.fans * 0.15);
      if (s.viral) report(w, `"${s.title}" by ${a.stageName} blows up overnight`, [a.id], "music", s.quality);
    }
    earn(w, w.people[a.id], a.fans * 0.15); // touring and merch
  }
  if (active.length < 12) recruitNpc(w, false);

  // Chart, awards, then money.
  const live = Object.values(m.songs).filter((s) => s.released && s.yearStreams > 0);
  live.sort((a, b) => b.yearStreams - a.yearStreams);
  m.chart = live.slice(0, 20).map((s) => s.id);
  live.slice(0, 100).forEach((s, i) => { s.peak = Math.min(s.peak ?? 999, i + 1); });
  const credit = (s: Song) => m.artists[s.artistId].stageName;
  if (live[0]) report(w, `"${live[0].title}" by ${credit(live[0])} is the biggest song of the year`, [live[0].artistId], "music", live[0].quality);

  // Awards go to quality among songs people actually heard.
  const best = live.slice(0, 40).filter((s) => w.people[s.artistId].alive && (s.released ?? 0) >= w.year - 1).sort((a, b) => b.quality - a.quality)[0];
  if (best) {
    const p = w.people[best.artistId];
    m.artists[best.artistId].awards++;
    p.reputation.fame = clamp(p.reputation.fame + 5);
    p.reputation.trust = clamp(p.reputation.trust + 3);
    report(w, `${credit(best)} wins Song of the Year at the Meridian Awards for "${best.title}"`, [best.artistId], "music", 80);
  }

  for (const s of live) {
    const p = w.people[s.artistId];
    const gross = s.yearStreams * PER_STREAM;
    let share = s.mastersSold ? 0 : gross * (1 - s.labelCut);
    const label = s.labelId ? m.labels[s.labelId] : undefined;
    if (label?.ownerId && w.people[label.ownerId].alive) earn(w, w.people[label.ownerId], gross * s.labelCut);
    const c = m.artists[s.artistId].contract;
    if (c && c.labelId === s.labelId && c.unrecouped > 0) {
      const repaid = Math.min(share, c.unrecouped);
      c.unrecouped -= repaid;
      share -= repaid;
    }
    if (p.alive) earn(w, p, share);
    s.totalStreams += s.yearStreams;
    s.yearStreams = Math.round(s.yearStreams * (0.25 + s.quality / 400)); // great songs last longer
    if (s.yearStreams < 500) s.yearStreams = 0;
    if (s.artistId !== w.playerId && (s.released ?? 0) < w.year - 3) delete m.songs[s.id];
  }

  for (const a of active) {
    const p = w.people[a.id];
    a.releasesThisYear = 0;
    a.fans *= 0.93;
    const fame = clamp(130 * Math.pow(a.fans / WORLD_FANS, 0.35));
    if (fame > p.reputation.fame) p.reputation.fame += (fame - p.reputation.fame) * 0.5;
    p.social.followers = Math.max(p.social.followers, Math.min(AUDIENCE, Math.round(a.fans * 0.3)));
    if (a.contract && --a.contract.yearsLeft <= 0) {
      const label = m.labels[a.contract.labelId];
      label.roster = label.roster.filter((id) => id !== a.id);
      if (a.contract.albumsOwed > 0) {
        p.reputation.trust = clamp(p.reputation.trust - 8);
        report(w, `${label.name} drops ${a.stageName} for missing albums`, [a.id], "music", 20);
      }
      a.contract = undefined;
    }
  }
}
