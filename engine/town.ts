// Everyday life: a clock and calendar, weather, neighbourhoods, places to go, getting around, shopping and home.
import { Asset, ID, Person, Result, Sex, World, adults, between, clamp, hooks, newId, no, pick, rand, report, wealth, yes } from "./engine";
import { nationInfo } from "./nations";
import { hasTech } from "./tech";
import { remember } from "./society";
import { drive } from "./justice";

export type PlaceKind =
  | "kiosk" | "market" | "supermarket" | "mall" | "restaurant" | "cafe" | "cinema" | "club" | "gym" | "park" | "library" | "clinic" | "hospital" | "worship"
  | "bank" | "police" | "court" | "busStop" | "trainStation" | "airport" | "salon" | "garage" | "school" | "beach";
export type Stage = "village" | "small town" | "town" | "city district" | "prime district";
export type AreaKind = "village" | "estate" | "flats" | "townCentre" | "downtown" | "suburb" | "hills" | "waterfront";
export interface Place { id: ID; kind: PlaceKind; name: string; quality: number; price: number; crowd: number; opened: number; ownerId?: ID; firmId?: ID }
export interface Area { id: string; name: string; kind: AreaKind; develop: number; stage: Stage; people: number; safety: number; rent: number; homePrice: number; distance: number; places: Place[]; projects: string[] }
export type Sky = "clear" | "cloudy" | "rain" | "storm" | "fog" | "snow" | "heat" | "wind";
export interface Clock { month: number; day: number; hour: number }
export interface Home { areaId: string; kind: "family" | "rent" | "own" | "street"; rent: number; assetId?: ID; roomQuality: number }
export interface Thing { id: ID; name: string; group: Shelf; value: number; style: number; year: number; room?: Room; worn?: boolean }
export type Shelf = "clothes" | "shoes" | "accessories" | "electronics" | "furniture" | "books" | "sport" | "gifts" | "groceries";
export type Room = "living room" | "bedroom" | "kitchen" | "bathroom" | "study" | "garden";
export interface Decision { id: ID; kind: string; text: string; options: string[]; data: Record<string, string | number> }
export interface Mail { id: ID; from: string; subject: string; body: string; year: number; month: number; read: boolean }
export interface Entry { year: number; month: number; day: number; title: string }
export interface TownState {
  clock: Clock; sky: Sky; temp: number; areas: Area[]; at: { areaId: string; placeId?: ID }; needs: { food: number; rest: number; fun: number; clean: number };
  pantry: number; todo: Decision[]; mail: Mail[]; calendar: Entry[]; done: Record<string, number>; monthsLived: number;
}
const state = (w: World) => w.town!;
const me = (w: World) => w.people[w.playerId];
const money = (n: number) => Math.round(n).toLocaleString();
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const areaOf = (w: World, id: string) => state(w).areas.find((a) => a.id === id)!;
export const here = (w: World) => areaOf(w, state(w).at.areaId);
export const decide = (w: World, kind: string, text: string, options: string[], data: Decision["data"] = {}) => { if (state(w).todo.length < 8) state(w).todo.push({ id: newId(w, "d"), kind, text, options, data }); };
export const email = (w: World, from: string, subject: string, body: string) => { state(w).mail.unshift({ id: newId(w, "mail"), from, subject, body, year: w.year, month: state(w).clock.month, read: false }); state(w).mail = state(w).mail.slice(0, 60); };
export const plan = (w: World, title: string, month: number, day = 1, year = w.year) => { state(w).calendar.push({ year, month, day, title }); state(w).calendar = state(w).calendar.filter((c) => c.year >= w.year).slice(-60); };
const mood = (p: Person, happy: number, health = 0) => { p.happiness = clamp(p.happiness + happy); p.health = clamp(p.health + health); };

// ---------- Weather and seasons ----------

type Climate = "highland" | "tropical" | "desert" | "temperate" | "nordic" | "monsoon" | "mediterranean" | "south";
const CLIMATE: Record<string, Climate> = { za1: "tropical", ke: "highland", tz: "tropical", ng: "tropical", gh: "tropical", za: "south", et: "highland", eg: "desert", ma: "mediterranean", sz: "south", gb: "temperate", fr: "temperate", de: "temperate", es: "mediterranean", nl: "temperate", se: "nordic", dk: "temperate", ru: "nordic", us: "temperate", ca: "nordic", mx: "tropical", br: "tropical", jp: "temperate", cn: "temperate", in: "monsoon", kr: "temperate", th: "monsoon", bt: "nordic", sa: "desert", jo: "desert", au: "south" };
export const climateOf = (w: World) => CLIMATE[w.country.code] ?? "temperate";
export function seasonOf(w: World, month = state(w).clock.month): string {
  switch (climateOf(w)) {
    case "highland": return month >= 3 && month <= 5 ? "Long rains" : month >= 10 && month <= 12 ? "Short rains" : month >= 6 && month <= 9 ? "Cool dry season" : "Hot dry season";
    case "tropical": return month >= 4 && month <= 10 ? "Rainy season" : "Dry season";
    case "monsoon": return month >= 6 && month <= 10 ? "Monsoon" : month >= 3 && month <= 5 ? "Hot season" : "Cool season";
    case "desert": return month >= 5 && month <= 9 ? "Fierce summer" : "Mild winter";
    case "south": return ["Summer", "Autumn", "Winter", "Spring"][Math.floor((month % 12) / 3)];
    default: return ["Winter", "Spring", "Summer", "Autumn"][Math.floor((month % 12) / 3)];
  }
}
function newWeather(w: World) {
  const s = state(w), m = s.clock.month, c = climateOf(w), warm = Math.cos(((m - 7) / 12) * Math.PI * 2) * (c === "south" ? -1 : 1);
  const [mid, swing] = { highland: [20, -2], tropical: [28, 1], desert: [26, 11], temperate: [11, 9], nordic: [4, 14], monsoon: [27, 4], mediterranean: [18, 8], south: [18, 6] }[c];
  s.temp = Math.round(mid + swing * warm + between(w, -3, 3));
  const wet = /rain|monsoon/i.test(seasonOf(w)) ? 0.55 : c === "desert" ? 0.03 : ["temperate", "nordic"].includes(c) ? 0.38 : 0.14, r = rand(w);
  s.sky = r < wet ? (s.temp < 1 ? "snow" : rand(w) < 0.2 ? "storm" : "rain") : s.temp > 35 ? "heat" : r < wet + 0.2 ? "cloudy" : r < wet + 0.25 ? "wind" : s.temp < 12 && r < wet + 0.32 ? "fog" : "clear";
}
export const partOfDay = (h: number) => (h < 5 ? "night" : h < 8 ? "dawn" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 20 ? "evening" : "night");
/** 0 is an empty road, 100 is standing still. */
export function traffic(w: World, hour = state(w).clock.hour): number {
  const s = state(w), rush = (hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 19) ? 55 : hour >= 10 && hour <= 15 ? 28 : 8;
  return clamp(rush + ({ rain: 18, storm: 30, snow: 28, fog: 14 } as Partial<Record<Sky, number>>)[s.sky]! * 1 || rush) * clamp(0.5 + here(w).develop / 100, 0.5, 1.4);
}
export const forecast = (w: World) => ({ sky: state(w).sky, temp: state(w).temp, season: seasonOf(w), time: `${String(state(w).clock.hour).padStart(2, "0")}:00`, part: partOfDay(state(w).clock.hour), date: `${state(w).clock.day} ${MONTHS[Math.min(11, state(w).clock.month - 1)]} ${w.year}`, traffic: Math.round(traffic(w)) });

// ---------- Neighbourhoods ----------

const AREA_NAMES: Record<AreaKind, string[]> = {
  village: ["Riverbend", "Old Well", "Three Trees", "Stonefield"], estate: ["Umoja Court", "Railway Estate", "Hope Estate", "Eastfield"], flats: ["Tumaini Heights", "Block Nine", "Skyline Flats"],
  townCentre: ["Market Square", "Station Road", "Clocktower"], downtown: ["Central", "The Exchange", "Parliament Road"], suburb: ["Jacaranda Park", "Maple Drive", "Greenlands"], hills: ["Kestrel Hills", "Embassy Ridge", "Crown Hill"], waterfront: ["Harbour Point", "Lakeside", "Palm Shore"],
};
const SHAPE: Record<AreaKind, { develop: number; rent: number; price: number; safety: number; people: number; distance: number }> = {
  village: { develop: 10, rent: 900, price: 18_000, safety: 72, people: 1_800, distance: 38 }, estate: { develop: 34, rent: 2_600, price: 48_000, safety: 42, people: 22_000, distance: 12 },
  flats: { develop: 48, rent: 5_200, price: 95_000, safety: 55, people: 30_000, distance: 8 }, townCentre: { develop: 60, rent: 7_000, price: 120_000, safety: 54, people: 26_000, distance: 5 },
  downtown: { develop: 82, rent: 15_000, price: 310_000, safety: 60, people: 40_000, distance: 0 }, suburb: { develop: 66, rent: 19_000, price: 420_000, safety: 80, people: 14_000, distance: 14 },
  hills: { develop: 84, rent: 85_000, price: 2_400_000, safety: 93, people: 3_500, distance: 11 }, waterfront: { develop: 74, rent: 38_000, price: 1_100_000, safety: 78, people: 8_000, distance: 16 },
};
export const stageOf = (d: number): Stage => (d < 22 ? "village" : d < 42 ? "small town" : d < 62 ? "town" : d < 82 ? "city district" : "prime district");
const KIND: Record<PlaceKind, { from: number; price: number; words: string[]; max: number }> = {
  kiosk: { from: 0, price: 1, words: ["Mama {n}'s Kiosk", "{n} Corner Shop"], max: 3 }, market: { from: 0, price: 1, words: ["{a} Market"], max: 1 }, worship: { from: 0, price: 1, words: ["{a} House of Prayer"], max: 1 }, busStop: { from: 0, price: 1, words: ["{a} Stage"], max: 1 }, school: { from: 0, price: 1, words: ["{a} School"], max: 1 },
  clinic: { from: 20, price: 1, words: ["{a} Clinic"], max: 1 }, salon: { from: 18, price: 1, words: ["{n}'s Cuts", "Salon {n}"], max: 2 }, restaurant: { from: 24, price: 1.2, words: ["{n}'s Kitchen", "The Copper Pot", "Table {n}"], max: 4 }, cafe: { from: 34, price: 1.2, words: ["Cafe {n}", "Slow Coffee"], max: 3 },
  garage: { from: 20, price: 1, words: ["{n} Motors"], max: 1 }, park: { from: 30, price: 0, words: ["{a} Park"], max: 1 }, supermarket: { from: 38, price: 1, words: ["FreshWay {a}", "Tujaze Supermarket"], max: 2 }, gym: { from: 45, price: 1.2, words: ["Iron House", "{a} Fitness"], max: 2 }, police: { from: 30, price: 0, words: ["{a} Police Station"], max: 1 },
  library: { from: 42, price: 0, words: ["{a} Library"], max: 1 }, bank: { from: 40, price: 1, words: ["Barton Bank {a}"], max: 1 }, cinema: { from: 55, price: 1.2, words: ["The Lantern", "{a} Screens"], max: 1 }, club: { from: 52, price: 1.6, words: ["Velvet", "Club {n}", "Basement"], max: 2 }, mall: { from: 62, price: 1.4, words: ["{a} Mall", "The Galleria"], max: 1 },
  hospital: { from: 58, price: 1.4, words: ["{a} Hospital"], max: 1 }, court: { from: 75, price: 0, words: ["{a} Law Courts"], max: 1 }, trainStation: { from: 58, price: 1, words: ["{a} Station"], max: 1 }, airport: { from: 101, price: 1, words: ["{a} International Airport"], max: 1 }, beach: { from: 101, price: 0, words: ["{a} Beach"], max: 1 },
};
function openPlace(w: World, a: Area, kind: PlaceKind, quiet = true): Place {
  const n = pick(w, [...w.country.names.f, ...w.country.names.m]), owner = ["kiosk", "restaurant", "cafe", "salon", "club", "gym", "garage", "supermarket", "cinema", "mall"].includes(kind) && rand(w) < 0.4 ? pick(w, adults(w).filter((p) => p.id !== w.playerId)) : undefined;
  const p: Place = { id: newId(w, "pl"), kind, name: pick(w, KIND[kind].words).replace("{n}", owner && rand(w) < 0.7 ? owner.name.split(" ")[0] : n).replace("{a}", a.name), quality: clamp(a.develop * 0.6 + between(w, 5, 42)), price: KIND[kind].price * (0.7 + a.develop / 110), crowd: between(w, 20, 80), opened: w.year, ownerId: owner?.id };
  a.places.push(p);
  if (!quiet) report(w, `${p.name} opens in ${a.name}`, owner ? [owner.id] : [], "business", 60);
  return p;
}
const allowed = (w: World, k: PlaceKind) => !(k === "mall" && w.year < 1960) && !(k === "gym" && w.year < 1965) && !(k === "supermarket" && w.year < 1955) && !(k === "airport" && w.year < 1946);
function fillArea(w: World, a: Area, quiet: boolean) {
  for (const k of Object.keys(KIND) as PlaceKind[]) {
    if (!allowed(w, k)) continue;
    const special = (k === "airport" && a.kind === "suburb") || (k === "beach" && a.kind === "waterfront"), has = a.places.filter((p) => p.kind === k).length;
    const want = special ? 1 : a.develop < KIND[k].from ? 0 : Math.min(KIND[k].max, 1 + Math.floor((a.develop - KIND[k].from) / 25));
    if (has < want && (quiet || rand(w) < 0.5)) for (let i = has; i < (quiet ? want : has + 1); i++) openPlace(w, a, k, quiet);
  }
}
export function initTown(w: World) {
  const rich = clamp(w.country.income * 60, 20, 75), old = Math.max(0, 2000 - w.year) * 0.45;
  const areas = (Object.keys(SHAPE) as AreaKind[]).map((kind): Area => {
    const x = SHAPE[kind], develop = clamp(x.develop + (rich - 45) * 0.35 - old * (kind === "village" ? 0.15 : 0.5), 4, 97);
    return { id: kind, name: pick(w, AREA_NAMES[kind]), kind, develop, stage: stageOf(develop), people: Math.round(x.people * (kind === "village" ? 1 : clamp(1 - old / 60, 0.3, 1))), safety: clamp(x.safety + (w.country.quality.police - 45) * 0.4), rent: x.rent, homePrice: x.price, distance: x.distance, places: [], projects: [] };
  });
  w.town = { clock: { month: 1, day: 1, hour: 8 }, sky: "clear", temp: 20, areas, at: { areaId: "estate" }, needs: { food: 75, rest: 85, fun: 60, clean: 85 }, pantry: 14, todo: [], mail: [], calendar: [], done: {}, monthsLived: 0 };
  for (const a of areas) fillArea(w, a, true);
  settleIn(w, me(w)); newWeather(w);
}
/** Where a life begins, or picks up after a move. */
export function settleIn(w: World, p: Person) {
  const kind: AreaKind = p.background === "rich" ? (rand(w) < 0.6 ? "hills" : "suburb") : p.background === "middle" ? pick(w, ["flats", "suburb", "townCentre"]) : pick(w, ["village", "estate", "estate"]);
  const parents = p.parentIds.some((id) => w.people[id]?.alive);
  p.home = { areaId: kind, kind: parents ? "family" : "rent", rent: parents ? 0 : SHAPE[kind].rent, roomQuality: { poor: 25, middle: 50, rich: 80 }[p.background] };
  p.things ??= []; state(w).at = { areaId: kind };
}
export const rentIn = (w: World, a: Area) => Math.round(a.rent * (0.6 + a.develop / 90) * wealth(w));
export const priceIn = (w: World, a: Area) => Math.round(a.homePrice * (0.55 + a.develop / 85) * Math.max(0.3, wealth(w)));

export type Project = "borehole" | "streetlights" | "road" | "clinicWing" | "marketHall" | "school" | "parkland" | "internet" | "busRoute";
export const PROJECTS: Record<Project, { name: string; cost: number; gain: number; say: string }> = {
  borehole: { name: "Clean water borehole", cost: 9_000, gain: 3, say: "The first bucket comes up clear. An old woman cries." }, streetlights: { name: "Street lights", cost: 25_000, gain: 2.5, say: "Children play outside after dark for the first time." },
  road: { name: "Paved road", cost: 180_000, gain: 6, say: "The bus comes all the way in now. So does everything else." }, clinicWing: { name: "Clinic", cost: 120_000, gain: 4, say: "Nobody has to walk nine kilometres in labour again." }, marketHall: { name: "Covered market", cost: 90_000, gain: 4, say: "Forty stalls, one roof, no more ruined tomatoes." },
  school: { name: "New school block", cost: 160_000, gain: 5, say: "Two hundred desks. They fill in a week." }, parkland: { name: "Public park", cost: 70_000, gain: 2.5, say: "Someone's already carved a heart into the bench." }, internet: { name: "Fast internet", cost: 60_000, gain: 4, say: "The barber starts a podcast." }, busRoute: { name: "Bus route", cost: 45_000, gain: 3, say: "Twenty minutes to town. It used to be two hours." },
};
/** Build up a place you care about, brick by brick. */
export function improveArea(w: World, p: Person, areaId: string, what: Project): Result {
  const a = state(w).areas.find((x) => x.id === areaId), x = PROJECTS[what];
  if (!a || !x) return no("There's no such plan.");
  if (a.projects.includes(what)) return no("They already have one.");
  if (what === "internet" && !hasTech(w, "web")) return no("Nobody's sure what that means yet.");
  const cost = x.cost * wealth(w);
  if (!spend(w, p, cost)) return no(`It takes ${money(cost)}.`);
  a.projects.push(what); a.develop = clamp(a.develop + x.gain); a.safety = clamp(a.safety + (what === "streetlights" ? 8 : 2));
  p.reputation.trust = clamp(p.reputation.trust + 3); mood(p, 5);
  for (const o of adults(w).filter((o) => o.id !== p.id).slice(0, 4)) { o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + 6, -100, 100); remember(w, o, p, `You built ${x.name.toLowerCase()} in ${a.name}`, 12); }
  report(w, `${p.name} pays for ${x.name.toLowerCase()} in ${a.name}`, [p.id], "lifestyle", 85);
  return yes(x.say);
}

// ---------- Time ----------

/** Let hours pass. Days, months and years roll over by themselves. */
export function passTime(w: World, hours: number) {
  const s = state(w), p = me(w);
  for (let left = Math.max(0, Math.round(hours)); left > 0; left--) {
    const c = state(w).clock;
    c.hour++;
    s.needs.food = clamp(s.needs.food - 2.6); s.needs.rest = clamp(s.needs.rest - 3); s.needs.fun = clamp(s.needs.fun - 1.1); s.needs.clean = clamp(s.needs.clean - 1.6);
    if (c.hour < 24) continue;
    c.hour = 0; c.day++; s.done = {};
    if (s.needs.rest < 8) mood(p, -1.5, -0.8);
    if (s.needs.fun < 12) mood(p, -0.7);
    newWeather(w);
    if (c.day <= 30) continue;
    c.day = 1; endMonth(w);
    if (c.month > 12) { hooks.year?.(w); if (!me(w).alive) return; }
  }
}
export function endMonth(w: World) {
  const s = state(w);
  if (s.clock.month > 12) return;
  for (const f of hooks.month) f(w);
  s.monthsLived++; s.clock.month++;
}
/** Used when a whole year is lived at once. */
export function finishYear(w: World) { while (state(w).clock.month <= 12) endMonth(w); }
export function startYear(w: World) { const s = state(w); s.clock = { month: 1, day: 1, hour: 8 }; s.needs = { food: 80, rest: 85, fun: 60, clean: 85 }; newWeather(w); }
export function sleep(w: World, p: Person): Result {
  const s = state(w), street = p.home?.kind === "street", h = s.clock.hour >= 20 ? 31 - s.clock.hour : s.clock.hour < 5 ? 7 - s.clock.hour + 1 : 2, nap = h === 2;
  passTime(w, h);
  if (!p.alive) return no("You don't wake up.");
  s.needs.rest = clamp(s.needs.rest + (nap ? 22 : 100) * (street ? 0.5 : 1));
  mood(p, street ? -2 : 1, street ? -1 : nap ? 0 : 0.4);
  return yes(nap ? "Twenty minutes, you said. Two hours, you meant." : street ? "Cardboard, one eye open." : { rain: "Rain on the roof. The best sleep there is.", storm: "Thunder at three. You count the seconds.", snow: "The world's gone quiet and white." }[s.sky as "rain"] ?? pick(w, ["You wake a minute before the alarm.", "You dream about a door you can't find.", "Morning, already."]));
}
export function skip(w: World, p: Person, what: "day" | "week" | "month"): Result {
  const s = state(w);
  passTime(w, { day: 24, week: 168, month: 720 }[what]);
  if (!p.alive) return no("Time ran out.");
  s.needs = { food: 70, rest: 75, fun: clamp(s.needs.fun + 25), clean: 75 };
  return yes(`${forecast(w).date}. ${seasonOf(w)}.`);
}

// ---------- Getting around ----------

export type Ride = "walk" | "bicycle" | "motorbikeTaxi" | "bus" | "train" | "taxi" | "ownCar";
export const RIDES: Record<Ride, { name: string; speed: number; fare: number; from: number }> = {
  walk: { name: "Walk", speed: 5, fare: 0, from: 0 }, bicycle: { name: "Cycle", speed: 14, fare: 0, from: 0 }, motorbikeTaxi: { name: "Motorbike taxi", speed: 34, fare: 0.35, from: 1970 }, bus: { name: "Bus", speed: 24, fare: 0.06, from: 0 }, train: { name: "Train", speed: 48, fare: 0.09, from: 0 }, taxi: { name: "Taxi", speed: 36, fare: 1.1, from: 0 }, ownCar: { name: "Drive", speed: 38, fare: 0.16, from: 0 },
};
export function travelTo(w: World, p: Person, areaId: string, ride: Ride, fast = false): Result {
  const s = state(w), a = s.areas.find((x) => x.id === areaId), r = RIDES[ride], from = here(w);
  if (p.jail) return no("The door's locked from the other side.");
  if (!a || !r || w.year < r.from) return no("You can't get there like that.");
  if (a === from) return no("You're already there.");
  const km = Math.max(2, Math.abs(a.distance - from.distance) + 3), jam = ["walk", "bicycle", "train"].includes(ride) ? 1 : 1 + traffic(w) / (ride === "motorbikeTaxi" ? 220 : 70);
  if (ride === "walk" && km > 16) return no(`It's ${km} kilometres. You'd get there tomorrow.`);
  if (ride === "train" && !(from.places.some((x) => x.kind === "trainStation") && a.places.some((x) => x.kind === "trainStation"))) return no("The line doesn't run there.");
  if (ride === "ownCar" && !p.assets.some((x) => x.kind === "car")) return no("You don't have a car.");
  const fare = r.fare * km * (0.4 + wealth(w) * 0.8);
  if (!spend(w, p, fare)) return no("You can't cover the fare.");
  const hours = Math.max(1, Math.round((km / (r.speed * (fast ? 1.6 : 1))) * jam));
  s.at = { areaId };
  passTime(w, hours);
  if (!p.alive) return no("You never arrive.");
  if (ride === "walk" || ride === "bicycle") { p.health = clamp(p.health + 0.4); if (["rain", "storm"].includes(s.sky)) { mood(p, -1); return yes("You arrive soaked to the skin."); } }
  if (ride === "ownCar") { const stop = drive(w, p, fast); if (stop) return stop; }
  return yes(traffic(w) > 60 && !["walk", "train", "bicycle"].includes(ride) ? `${hours} hour${hours > 1 ? "s" : ""}. You could've walked faster past the roundabout.` : { bus: "The music's too loud, and everyone knows the words.", taxi: "The driver has opinions about everything, and he's right about most.", motorbikeTaxi: "You hold on, and don't look.", train: "Head against the window, the whole country going past.", walk: "You notice a house you've never seen before.", bicycle: "Downhill all the way. It'll be uphill later.", ownCar: "Windows down, your song on the radio." }[ride]);
}
/** A holiday abroad. You come home at the end of it. */
export function flyAway(w: World, p: Person, code: string, days: number, seat: "economy" | "business" | "first"): Result {
  const s = state(w), n = nationInfo(code);
  if (!n || code === w.country.code) return no("You're already in this country.");
  if (p.jail || p.age < 16) return no("Not without permission.");
  if (w.globe?.wars.some((x) => !x.until && !x.real && [...x.a, ...x.b].includes(code))) return no("No airline flies there now.");
  if (w.year < 1950 && days < 14) return no("The ship alone takes two weeks.");
  days = Math.round(clamp(days, 2, 28));
  const cost = ({ economy: 750, business: 3_200, first: 9_500 }[seat] + days * 130 * (n.gdp * 1000 / n.people > 30_000 ? 1.8 : 0.8)) * 1;
  if (!spend(w, p, cost)) return no(`${n.name} costs ${money(cost)}.`);
  passTime(w, days * 24);
  if (!p.alive) return no("You don't come back.");
  mood(p, 6 + days * 0.35, 0.5); s.needs.fun = 100; s.needs.rest = 70; p.apt.people = clamp(p.apt.people + 0.5);
  return yes(`${n.flag} ${pick(w, ["You get lost on the first day, and it's the best part.", "You learn four words, and use them on everyone.", "You eat something you can't name, twice.", "You buy a hat you'll never wear again."])}${seat === "first" ? " The seat turned into a bed, and you cried a little." : ""}`);
}

// ---------- Going out ----------

/** Pay from your account, then your wallet and phone. */
export function spend(w: World, p: Person, n: number): boolean {
  if (!(n >= 0)) return false;
  if (w.god.enabled && w.god.infiniteMoney && p.id === w.playerId) return true;
  const b = p.bank, all = p.cash + (b ? b.wallet + b.mobile + (b.card.limit - b.card.owed) * (b.card.on ? 1 : 0) : 0);
  if (all < n) return false;
  let left = n; const take = (have: number) => { const x = Math.min(have, left); left -= x; return x; };
  if (b) { b.wallet -= take(b.wallet); b.mobile -= take(b.mobile); }
  p.cash -= take(p.cash);
  if (b && left > 0.005) { b.card.owed += left; }
  return true;
}
interface Outing { id: string; name: string; at: PlaceKind[]; hours: number; cost: number; open: [number, number]; do: (w: World, p: Person, x: Place) => string; once?: boolean; age?: number }
const n = (w: World) => state(w).needs;
const O = (id: string, name: string, at: string, hours: number, cost: number, open: [number, number], fn: Outing["do"], o: Partial<Outing> = {}): Outing => ({ id, name, at: at.split(",") as PlaceKind[], hours, cost, open, do: fn, ...o });
const grow = (p: Person, k: keyof Person["apt"], g: number) => { p.apt[k] = clamp(p.apt[k] + g * (1 - p.apt[k] / 120)); };
export const OUTINGS: Outing[] = [
  O("snack", "Buy a snack", "kiosk,market,cafe", 1, 1.5, [6, 23], (w) => { n(w).food = clamp(n(w).food + 25); return "Hot, salty, gone in four bites."; }),
  O("chat", "Talk to the shopkeeper", "kiosk,market", 1, 0, [6, 23], (w, p) => { mood(p, 2); grow(p, "people", 0.3); return "They know who's pregnant, who's moving, and who owes who."; }),
  O("groceries", "Do the shopping", "market,supermarket,mall", 2, 55, [7, 21], (w, _p, x) => { state(w).pantry = Math.min(45, state(w).pantry + (x.kind === "market" ? 14 : 11)); return x.kind === "market" ? "You bargain hard over tomatoes, and win." : "You went in for milk. You leave with everything except milk."; }),
  O("meal", "Eat out", "restaurant,mall", 2, 14, [11, 23], (w, p, x) => { n(w).food = 100; mood(p, 2 + x.quality * 0.03); return x.quality > 70 ? "Nobody talks for the first five minutes." : x.quality > 40 ? "Big plate, plastic chair, perfect." : "You'll be thinking about that fish tonight. Not fondly."; }),
  O("fineDining", "Order the tasting menu", "restaurant", 3, 140, [18, 23], (w, p, x) => { n(w).food = 100; mood(p, 6); if (x.quality > 65) p.connections = clamp(p.connections + 0.5); return "Eleven small plates. One of them is smoke."; }, { age: 18 }),
  O("coffee", "Sit with a coffee", "cafe", 1, 4, [6, 20], (w, p) => { n(w).rest = clamp(n(w).rest + 8); mood(p, 1.5); return state(w).sky === "rain" ? "Rain on the window, both hands round the cup." : "You watch people walk like they're late for something."; }),
  O("film", "Watch a film", "cinema", 3, 9, [12, 24], (w, p) => { n(w).fun = clamp(n(w).fun + 45); mood(p, 4); const f = Object.values(w.showbiz?.films ?? {}).filter((x) => x.year >= w.year - 1), m = f.length ? pick(w, f) : undefined; return m ? `${m.title}. ${m.quality > 68 ? "You sit through the credits." : m.quality > 45 ? "It's fine. The popcorn's better." : "Someone at the back says what everyone's thinking."}` : "The lights go down, and you forget everything."; }),
  O("dance", "Dance all night", "club", 5, 25, [21, 28], (w, p) => { n(w).fun = 100; n(w).rest = clamp(n(w).rest - 25); mood(p, 6, -0.4); p.connections = clamp(p.connections + 0.8); return "The beat drops, a stranger grabs your hands, and it's four in the morning."; }, { age: 18 }),
  O("vip", "Take the VIP table", "club", 5, 900, [21, 28], (w, p) => { n(w).fun = 100; mood(p, 7, -0.6); p.connections = clamp(p.connections + 2.5); p.reputation.fame = clamp(p.reputation.fame + 0.6); return "Sparklers in the bottles. Everyone looks. That's the point."; }, { age: 18 }),
  O("workout", "Work out", "gym", 2, 8, [5, 23], (w, p) => { grow(p, "fitness", 1.2); mood(p, 2, 1); n(w).rest = clamp(n(w).rest - 10); n(w).clean = clamp(n(w).clean - 30); return "One more. No, one more."; }, { once: true }),
  O("run", "Go for a run", "park,beach", 1, 0, [5, 21], (w, p) => { grow(p, "fitness", 0.8); mood(p, ["rain", "storm"].includes(state(w).sky) ? 0 : 2.5, 0.8); return state(w).sky === "clear" ? "Golden light, your own footsteps." : "It's miserable, and you feel amazing."; }, { once: true }),
  O("bench", "Sit in the park", "park", 1, 0, [6, 21], (w, p) => { mood(p, 3); n(w).fun = clamp(n(w).fun + 12); return "A child gives you a leaf. You keep it."; }),
  O("swim", "Swim in the sea", "beach", 2, 0, [6, 19], (w, p) => { if (["storm", "snow"].includes(state(w).sky)) return "Red flags all along the shore. You just watch the waves."; n(w).fun = clamp(n(w).fun + 40); mood(p, 5, 0.6); return "You float on your back until your ears go quiet."; }),
  O("readBooks", "Read", "library", 3, 0, [8, 20], (w, p) => { grow(p, "brains", 1); if (p.age < 19) p.education.grade = clamp(p.education.grade + 0.3); return "You come out squinting, with someone else's life in your head."; }, { once: true }),
  O("haircut", "Get your hair done", "salon", 2, 12, [8, 20], (w, p) => { n(w).clean = 100; mood(p, 4); return "They spin the chair round. Oh. Hello."; }, { once: true }),
  O("pray", "Pray", "worship", 2, 0, [5, 21], (w, p) => { mood(p, 3); p.reputation.trust = clamp(p.reputation.trust + 0.2); return "The singing starts at the back, and moves forward like weather."; }, { once: true }),
  O("checkup", "See a doctor", "clinic,hospital", 2, 60, [8, 18], (w, p, x) => { const g = 3 + x.quality * 0.06 + w.country.quality.health * 0.05; p.health = clamp(p.health + g); return p.health > 75 ? "\"You're in good shape. Whatever you're doing, keep doing it.\"" : "They write three things down. You promise to do two."; }, { once: true }),
  O("treatment", "Have treatment", "hospital", 24, 2_400, [0, 24], (w, p, x) => { p.health = clamp(p.health + 12 + x.quality * 0.2); return "Two days of ceiling tiles. You go home lighter."; }, { once: true }),
  O("windowShop", "Wander the mall", "mall", 2, 0, [10, 21], (w, p) => { mood(p, 1.5); n(w).fun = clamp(n(w).fun + 18); return "You try on a jacket that costs a month's rent. It fits, damn it."; }),
  O("carService", "Service the car", "garage", 3, 180, [8, 18], (_w, p) => { const c = p.assets.find((a) => a.kind === "car"); if (!c) return "You came without a car. The mechanic's confused, but kind."; c.spec.condition = 100; return "\"This noise? No, no. That noise is expensive.\" They fix it anyway."; }),
];
/** What you can do right now, where you're standing. */
export function outingsHere(w: World) {
  const s = state(w), h = s.clock.hour;
  return here(w).places.flatMap((x) => OUTINGS.filter((o) => o.at.includes(x.kind)).map((o) => ({ placeId: x.id, place: x.name, id: o.id, name: o.name, hours: o.hours, cost: priceOf(w, o, x), open: isOpen(o, h) && !(o.once && s.done[o.id]) && (me(w).age >= (o.age ?? 0)) })));
}
const isOpen = (o: Outing, h: number) => (h >= o.open[0] && h < o.open[1]) || h + 24 < o.open[1];
const priceOf = (w: World, o: Outing, x: Place) => Math.round(o.cost * (x.price || 1) * (0.35 + wealth(w) * 0.8) * 100) / 100;
export function goOut(w: World, p: Person, placeId: ID, outingId: string, withId?: ID): Result {
  const s = state(w), x = here(w).places.find((q) => q.id === placeId), o = OUTINGS.find((q) => q.id === outingId);
  if (p.jail) return no("You can see the street from the third floor. That's all.");
  if (!x || !o || !o.at.includes(x.kind)) return no("You can't do that here.");
  if (p.age < (o.age ?? 0)) return no("\"ID, please.\" You don't have one.");
  if (!isOpen(o, s.clock.hour)) return no(`${x.name} is closed at this hour.`);
  if (o.once && s.done[o.id]) return no("You've already done that today.");
  const friend = withId ? w.people[withId] : undefined;
  if (friend && (!friend.alive || friend.jail || friend.movedAway)) return no("They can't come.");
  if (friend && (friend.relationships[p.id] ?? 0) < 5) return no(`${friend.name} says they're washing their hair.`);
  const cost = priceOf(w, o, x) * (friend ? 2 : 1);
  if (!spend(w, p, cost)) return no(`You need ${money(Math.ceil(cost))}.`);
  s.at.placeId = x.id; s.done[o.id] = 1;
  if (x.ownerId) w.people[x.ownerId].cash += cost * 0.3;
  let said = o.do(w, p, x);
  if (friend) { friend.relationships[p.id] = clamp((friend.relationships[p.id] ?? 0) + 7, -100, 100); p.relationships[friend.id] = clamp((p.relationships[friend.id] ?? 0) + 7, -100, 100); mood(p, 2); if (rand(w) < 0.3) remember(w, friend, p, `That day at ${x.name}`, 8); said += ` ${friend.name.split(" ")[0]} ${pick(w, ["won't stop talking about it.", "steals half of yours.", "pays you back with a story."])}`; }
  else if (rand(w) < 0.12) { const q = pick(w, adults(w).filter((q) => q.id !== p.id && !q.jail && !q.movedAway)); q.relationships[p.id] = clamp((q.relationships[p.id] ?? 0) + 4, -100, 100); said += ` You bump into ${q.name}.`; }
  else if (s.clock.hour >= 21 && rand(w) < (100 - here(w).safety) / 700) { const lost = Math.min(p.cash * 0.05 + (p.bank?.wallet ?? 0), 400); if (p.bank) p.bank.wallet = 0; p.cash = Math.max(0, p.cash - lost * 0.5); mood(p, -8, -1); said += " On the way home, two men step out of a doorway. They take what's in your pockets."; }
  passTime(w, o.hours);
  return yes(said);
}

// ---------- At home ----------

export type Chore = "cook" | "shower" | "tidy" | "tv" | "phoneScroll" | "familyTime" | "garden" | "learnOnline" | "hobby";
export function atHome(w: World, p: Person, what: Chore): Result {
  const s = state(w), k = s.needs;
  if (p.jail) return no("This isn't home.");
  if (p.home?.kind === "street" && what !== "phoneScroll") return no("You need somewhere to live first.");
  if (s.at.areaId !== p.home!.areaId) return no("You're not home.");
  const done = (h: number, t: string) => { passTime(w, h); return yes(t); };
  const has = (group: Shelf, word: RegExp) => (p.things ?? []).some((t) => t.group === group && word.test(t.name));
  switch (what) {
    case "cook": if (s.pantry <= 0) return no("One onion, and a jar of something. You need groceries."); s.pantry--; k.food = 100; grow(p, "craft", 0.3); mood(p, 1.5, 0.3); return done(1, pick(w, ["You burn the first one. The second's perfect.", "Your grandmother's recipe, minus the thing she never told you.", "The whole house smells like Sunday."]));
    case "shower": k.clean = 100; mood(p, 1); return done(1, w.country.quality.health < 25 ? "Two buckets, one cold." : "You win every argument you've ever lost.");
    case "tidy": p.home!.roomQuality = clamp(p.home!.roomQuality + 0.5); mood(p, 1); return done(2, "You find a photo behind the sofa, and don't tidy for an hour.");
    case "tv": if (w.year < 1950) return done(1, "The radio crackles. Everyone leans in."); if (!has("electronics", /tv|television|screen/i) && p.home!.kind !== "family") return no("You don't have a television."); k.fun = clamp(k.fun + 25); mood(p, 1.5); return done(2, "One episode. Four episodes.");
    case "phoneScroll": if (!hasTech(w, "smartphone")) return no("There's nothing to scroll. Look out of the window."); k.fun = clamp(k.fun + 12); mood(p, -0.8); return done(1, "You look up, and it's dark.");
    case "familyTime": { const f = [...p.parentIds, ...p.childIds, ...(p.partnerId ? [p.partnerId] : [])].map((id) => w.people[id]).filter((o) => o.alive && !o.jail); if (!f.length) return no("The house is quiet. There's nobody to call down for dinner."); for (const o of f) { o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + 2, -100, 100); if (rand(w) < 0.05) remember(w, o, p, "Evenings at home, all of us", 10); } k.fun = clamp(k.fun + 20); mood(p, 4); return done(2, pick(w, ["Someone cheats at cards. Everyone knows who.", "The old stories, told slightly wrong.", "Nobody looks at a phone for two hours."])); }
    case "garden": grow(p, "craft", 0.5); s.pantry = Math.min(45, s.pantry + 1); mood(p, 2.5, 0.4); return done(2, "Dirt under your nails, and one very proud tomato.");
    case "learnOnline": if (!hasTech(w, "web")) return no("There's a set of encyclopedias. Volume M is missing."); grow(p, "brains", 0.8); return done(2, "You meant to learn accounting. You now know a lot about volcanoes.");
    case "hobby": grow(p, "creativity", 1); k.fun = clamp(k.fun + 22); mood(p, 2.5); return done(2, "It's not good yet. It's yours, though.");
  }
}
/** Things worth doing next, for the home screen. */
export function suggestions(w: World): { text: string; why: string }[] {
  const s = state(w), p = me(w), k = s.needs, out: { text: string; why: string }[] = [];
  if (p.jail) return [{ text: "Work on your parole", why: "Good behaviour counts" }];
  if (k.food < 35) out.push({ text: s.pantry ? "Cook something" : "Buy groceries", why: "You're hungry" });
  if (k.rest < 30) out.push({ text: "Sleep", why: "You're running on nothing" });
  if (k.clean < 30) out.push({ text: "Have a shower", why: "People are standing further away" });
  if (p.health < 55) out.push({ text: "See a doctor", why: "Your body's asking" });
  if (p.happiness < 40) out.push({ text: "See a friend", why: "It's been a heavy while" });
  if (s.sky === "clear" && s.clock.hour > 7 && s.clock.hour < 18) out.push({ text: "Go to the park", why: `${s.temp} degrees and clear` });
  if (p.bank && p.bank.card.owed > p.bank.card.limit * 0.7) out.push({ text: "Pay down your card", why: "Interest is eating you" });
  return out.slice(0, 4);
}

// ---------- Shopping and belongings ----------

export interface Good { id: string; name: string; group: Shelf; price: number; style: number; at: PlaceKind[]; tech?: string; from?: number; room?: Room }
const G = (id: string, name: string, group: Shelf, price: number, style: number, at: string, o: Partial<Good> = {}): Good => ({ id, name, group, price, style, at: at.split(",") as PlaceKind[], ...o });
export const GOODS: Good[] = [
  G("tee", "Second-hand T-shirt", "clothes", 4, 12, "market"), G("shirt", "Good white shirt", "clothes", 35, 40, "mall,market"), G("suit", "Tailored suit", "clothes", 650, 74, "mall"), G("gown", "Evening gown", "clothes", 900, 82, "mall"), G("couture", "One-off couture piece", "clothes", 18_000, 97, "mall"), G("jacket", "Leather jacket", "clothes", 280, 66, "mall"), G("kanga", "Hand-printed wrap", "clothes", 14, 58, "market"),
  G("sandals", "Tyre sandals", "shoes", 3, 22, "market,kiosk"), G("trainers", "Fresh trainers", "shoes", 110, 60, "mall", { from: 1970 }), G("oxfords", "Handmade oxfords", "shoes", 540, 80, "mall"),
  G("watch", "Everyday watch", "accessories", 60, 35, "mall,market"), G("chrono", "Maison Orrel chronograph", "accessories", 14_000, 90, "mall"), G("chain", "Gold chain", "accessories", 1_800, 68, "mall"), G("bag", "Designer bag", "accessories", 3_200, 82, "mall"), G("shades", "Sunglasses", "accessories", 25, 45, "market,mall,kiosk"),
  G("radio", "Radio", "electronics", 25, 15, "market,supermarket,mall", { room: "living room" }), G("tv", "Television", "electronics", 420, 40, "mall,supermarket", { from: 1950, room: "living room" }), G("bigtv", "Wall-sized screen", "electronics", 5_500, 75, "mall", { from: 2005, room: "living room" }), G("computer", "Computer", "electronics", 900, 40, "mall", { tech: "homeComputer", room: "study" }), G("phone", "Smartphone", "electronics", 480, 50, "mall,market", { tech: "smartphone" }), G("flagship", "Top-end smartphone", "electronics", 1_350, 78, "mall", { tech: "smartphone" }), G("console", "Games console", "electronics", 450, 48, "mall", { from: 1980, room: "living room" }), G("fridge", "Fridge", "electronics", 380, 30, "supermarket,mall", { from: 1945, room: "kitchen" }),
  G("mattress", "Decent mattress", "furniture", 180, 30, "market,mall", { room: "bedroom" }), G("bed", "Carved hardwood bed", "furniture", 1_400, 70, "mall", { room: "bedroom" }), G("sofa", "Three-seat sofa", "furniture", 520, 45, "mall,market", { room: "living room" }), G("italianSofa", "Italian leather sofa", "furniture", 9_800, 88, "mall", { room: "living room" }), G("table", "Dining table", "furniture", 340, 42, "market,mall", { room: "kitchen" }), G("chefKitchen", "Chef's kitchen", "furniture", 24_000, 90, "mall", { room: "kitchen" }), G("desk", "Writing desk", "furniture", 260, 45, "market,mall", { room: "study" }), G("tub", "Stone bathtub", "furniture", 6_500, 85, "mall", { room: "bathroom" }), G("firepit", "Garden fire pit", "furniture", 480, 55, "mall", { room: "garden" }), G("rug", "Hand-knotted rug", "furniture", 2_200, 76, "market,mall", { room: "living room" }),
  G("novel", "Novel", "books", 9, 30, "market,mall,supermarket"), G("ball", "Football", "sport", 15, 20, "market,mall,kiosk"), G("weights", "Home weights", "sport", 160, 25, "mall"), G("flowers", "Flowers", "gifts", 12, 50, "market,supermarket,kiosk"), G("perfume", "Perfume", "gifts", 95, 65, "mall"), G("toy", "Wooden toy", "gifts", 10, 35, "market"),
];
export const shopShelves = (w: World) => GOODS.filter((g) => here(w).places.some((x) => g.at.includes(x.kind)) && (!g.tech || hasTech(w, g.tech)) && w.year >= (g.from ?? 0)).map((g) => ({ ...g, price: Math.max(1, Math.round(g.price * (0.45 + wealth(w) * 0.6))) }));
export function buyThing(w: World, p: Person, goodId: string): Result {
  const g = shopShelves(w).find((x) => x.id === goodId);
  if (p.jail) return no("The canteen sells noodles and stamps.");
  if (!g) return no("Nobody sells that round here.");
  if (!spend(w, p, g.price)) return no(`It's ${money(g.price)}.`);
  (p.things ??= []).push({ id: newId(w, "th"), name: g.name, group: g.group, value: g.price * 0.7, style: g.style, year: w.year, room: g.room });
  if (g.room && p.home) p.home.roomQuality = clamp(p.home.roomQuality + (g.style - p.home.roomQuality) * 0.12);
  mood(p, 1 + g.style * 0.03); passTime(w, 1);
  return yes(g.group === "furniture" ? "Four people, one doorway, a lot of shouting. It's in." : g.style > 85 ? "They wrap it like it's alive." : "You wear it out of the shop, or you would if you could.");
}
export function wear(p: Person, thingId: ID): Result {
  const t = p.things?.find((x) => x.id === thingId);
  if (!t || !["clothes", "shoes", "accessories"].includes(t.group)) return no("You can't wear that.");
  for (const o of p.things!) if (o.group === t.group) o.worn = false;
  t.worn = true;
  return yes(`${t.name}. Yes. Definitely.`);
}
/** How put together you look today. People notice. */
export const lookOf = (p: Person) => { const on = (p.things ?? []).filter((t) => t.worn); return on.length ? on.reduce((s, t) => s + t.style, 0) / 3 : 15; };
export function placeIn(p: Person, thingId: ID, room: Room): Result { const t = p.things?.find((x) => x.id === thingId); if (!t || !["furniture", "electronics"].includes(t.group)) return no("That doesn't go in a room."); t.room = room; return yes(`Into the ${room}. A bit left. There.`); }
export const roomsOf = (p: Person) => (["living room", "bedroom", "kitchen", "bathroom", "study", "garden"] as Room[]).map((room) => { const t = (p.things ?? []).filter((x) => x.room === room); return { room, things: t, style: Math.round(clamp((p.home?.roomQuality ?? 20) * 0.5 + (t.length ? t.reduce((s, x) => s + x.style, 0) / t.length : 0) * 0.5)) }; });
export function sellThing(p: Person, thingId: ID): Result { const t = p.things?.find((x) => x.id === thingId); if (!t) return no("You don't own that."); p.things = p.things!.filter((x) => x !== t); p.cash += t.value * 0.6; return yes(`Sold for ${money(t.value * 0.6)}, to a man with a van.`); }
export function giveThing(w: World, p: Person, thingId: ID, toId: ID): Result {
  const t = p.things?.find((x) => x.id === thingId), o = w.people[toId];
  if (!t || !o?.alive || o.id === p.id) return no("You can't give that.");
  p.things = p.things!.filter((x) => x !== t); (o.things ??= []).push(t); o.things = o.things.slice(-12);
  o.relationships[p.id] = clamp((o.relationships[p.id] ?? 0) + 4 + t.style * 0.12, -100, 100); remember(w, o, p, `You gave me the ${t.name.toLowerCase()}`, 10);
  return yes(`${o.name.split(" ")[0]} turns it over in their hands. "For me?"`);
}

// ---------- A place to live ----------

export function rentHome(w: World, p: Person, areaId: string): Result {
  const a = state(w).areas.find((x) => x.id === areaId);
  if (!a || p.age < 18 || p.jail) return no("You can't sign that lease.");
  const rent = rentIn(w, a), deposit = rent / 4;
  if (p.bank && p.bank.score < 480 && a.rent > 6_000) return no("The agent checks your credit, and closes the folder.");
  if (!spend(w, p, deposit)) return no(`Three months upfront: ${money(deposit)}.`);
  p.home = { areaId, kind: "rent", rent, roomQuality: clamp(a.develop * 0.7) }; state(w).at = { areaId };
  mood(p, 5);
  return yes(`Keys. ${a.name}, second floor, a tap that drips. ${money(rent / 12)} a month.`);
}
export const homesForSale = (w: World) => state(w).areas.flatMap((a) => (["small", "family", "grand"] as const).map((size) => ({ areaId: a.id, area: a.name, size, price: Math.round(priceIn(w, a) * { small: 0.6, family: 1, grand: 2.4 }[size]) })));
export function homeAsset(w: World, areaId: string, size: "small" | "family" | "grand", price: number): Asset {
  const a = areaOf(w, areaId), beds = { small: 1, family: 3, grand: 6 }[size];
  return { id: newId(w, "a"), kind: "house", model: `${{ small: "Small", family: "Family", grand: "Grand" }[size]} home in ${a.name}`, value: price, yearly: 1.02, appeal: clamp(a.develop * 0.5 + { small: 0, family: 12, grand: 30 }[size]), readyYear: w.year,
    spec: { name: `${a.name} house`, location: ({ village: "countryside", estate: "suburb", flats: "city", townCentre: "city", downtown: "city", suburb: "suburb", hills: "hills", waterfront: "beach" } as const)[a.kind], plot: 400 + beds * 200, style: "modern", material: "concrete", floors: 1, bedrooms: beds, bathrooms: Math.max(1, beds - 1), garage: 1, finish: "basic", extras: [], revealed: 1, areaId } };
}
export function moveInto(w: World, p: Person, assetId: ID): Result {
  const h = p.assets.find((x) => x.id === assetId && x.kind === "house");
  if (!h || h.readyYear > w.year || h.spec.let) return no("You can't move in there yet.");
  const areaId = (h.spec.areaId as string) ?? ({ countryside: "village", suburb: "suburb", city: "downtown", beach: "waterfront", hills: "hills", island: "waterfront" } as Record<string, string>)[String(h.spec.location)] ?? "suburb";
  p.home = { areaId, kind: "own", rent: 0, assetId, roomQuality: h.appeal }; state(w).at = { areaId }; mood(p, 8);
  return yes("You carry the first box in yourself. It echoes.");
}
export function moveBackHome(w: World, p: Person): Result {
  const o = p.parentIds.map((id) => w.people[id]).find((x) => x.alive);
  if (!o) return no("There's no one to go home to.");
  if ((o.relationships[p.id] ?? 0) < -30) return no(`${o.name} doesn't open the door.`);
  p.home = { areaId: { poor: "estate", middle: "flats", rich: "suburb" }[p.background], kind: "family", rent: 0, roomQuality: 40 }; state(w).at = { areaId: p.home.areaId };
  return yes("Same bed. Same posters. Your feet hang off the end now.");
}

// ---------- The town changing ----------

export function tickTown(w: World) {
  const s = state(w), p = me(w), firms = Object.values(w.firms?.firms ?? {});
  for (const a of s.areas) {
    const before = a.stage, jobs = firms.filter((f) => f.areaId === a.id).length;
    // Growth comes from the economy, from work nearby, and from anyone who bothers to build.
    a.develop = clamp(a.develop + w.country.growth * 16 * (1 - a.develop / 115) + jobs * 0.5 + a.projects.length * 0.12 + (w.country.quality.schools - 45) * 0.006 + between(w, -0.35, 0.35) - (w.country.stability < 35 ? 0.6 : 0), 3, 99);
    a.people = Math.round(a.people * (1 + 0.008 + (a.develop < 60 ? a.projects.length * 0.006 + jobs * 0.01 : 0)));
    a.safety = clamp(a.safety + (w.country.quality.police * 0.7 + 22 + (a.kind === "hills" ? 25 : 0) - a.safety) * 0.05 + between(w, -1.5, 1.5));
    a.stage = stageOf(a.develop);
    if (a.stage !== before) { const up = a.develop > 20 && stageOrder(a.stage) > stageOrder(before); report(w, up ? `${a.name} has grown from a ${before} into a ${a.stage}` : `${a.name} is fading back into a ${a.stage}`, [], "general", p.home?.areaId === a.id ? 96 : 58); if (up && p.home?.areaId === a.id) p.happiness = clamp(p.happiness + 4); }
    // Shops close, and others open where there's money to be made.
    for (const x of [...a.places]) {
      x.quality = clamp(x.quality + between(w, -3, 3.4)); x.crowd = clamp(x.crowd + between(w, -12, 12) + (x.quality - 50) * 0.08);
      if (x.ownerId && !w.people[x.ownerId]?.alive) x.ownerId = undefined;
      if (x.firmId && !w.firms?.firms[x.firmId]) { a.places = a.places.filter((q) => q !== x); continue; }
      if (!x.firmId && ["kiosk", "restaurant", "cafe", "club", "gym", "salon", "cinema", "supermarket"].includes(x.kind) && x.crowd < 18 && rand(w) < 0.4) { a.places = a.places.filter((q) => q !== x); if (p.home?.areaId === a.id) report(w, `${x.name} in ${a.name} closes after ${Math.max(1, w.year - x.opened)} years`, x.ownerId ? [x.ownerId] : [], "business", 40); }
    }
    fillArea(w, a, false);
  }
  for (const h of p.assets) if (h.kind === "house" && h.spec.areaId) { const a = s.areas.find((x) => x.id === h.spec.areaId); if (a) h.value *= 1 + (a.develop - 50) * 0.0004; }
  if (p.home?.kind === "rent") p.home.rent = Math.round(p.home.rent * 0.7 + rentIn(w, areaOf(w, p.home.areaId)) * 0.3);
  if (p.home?.kind === "own" && !p.assets.some((x) => x.id === p.home!.assetId)) p.home = { ...p.home, kind: "rent", assetId: undefined, rent: rentIn(w, areaOf(w, p.home.areaId)) };
  if (p.home?.kind === "family" && p.age >= 18 && !p.parentIds.some((id) => w.people[id].alive)) p.home.kind = "own";
}
const stageOrder = (s: Stage) => ["village", "small town", "town", "city district", "prime district"].indexOf(s);
/** Everything the main dashboard needs, in one call. */
export function dashboard(w: World) {
  const p = me(w), s = state(w), f = forecast(w);
  return { name: p.name, age: p.age, sex: p.sex as Sex, home: p.home, location: p.jail ? "Prison" : here(w).name, date: f.date, time: f.time, part: f.part, weather: { sky: f.sky, temp: f.temp, season: f.season }, balance: p.cash, offshore: p.bank?.offshore ?? 0, health: Math.round(p.health), happiness: Math.round(p.happiness), energy: Math.round(p.energy), intelligence: Math.round(p.apt.brains), needs: s.needs, look: Math.round(lookOf(p)), alerts: s.todo.length + s.mail.filter((m) => !m.read).length, events: w.news.filter((x) => x.involved.includes(p.id)).slice(-6).reverse(), suggestions: suggestions(w), inPrison: !!p.jail };
}
