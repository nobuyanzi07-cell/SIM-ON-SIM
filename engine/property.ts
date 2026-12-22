// Custom houses and cars. Good taste raises value and gets people talking.
import { Asset, Person, Result, World, buyAsset, canPay, clamp, no, pay, report, yes } from "./engine";

// ---------- Houses ----------

export const LOCATIONS = {
  countryside: { name: "Countryside", land: 40, growth: 1.02, ceiling: 4e6, wow: 5 },
  suburb: { name: "Leafy suburb", land: 250, growth: 1.03, ceiling: 6e6, wow: 5 },
  city: { name: "City centre", land: 1_800, growth: 1.04, ceiling: 30e6, wow: 12 },
  beach: { name: "Beachfront", land: 1_400, growth: 1.045, ceiling: 45e6, wow: 18 },
  hills: { name: "Celebrity hills", land: 2_200, growth: 1.05, ceiling: 90e6, wow: 20 },
  island: { name: "Private island", land: 900, growth: 1.04, ceiling: 150e6, wow: 28 },
} as const;
export const STYLES = {
  modern: { cost: 1.1, wow: 8, loves: ["glass", "concrete"] },
  mediterranean: { cost: 1.05, wow: 8, loves: ["stone", "brick"] },
  classic: { cost: 1.15, wow: 7, loves: ["stone", "marble"] },
  swahili: { cost: 1, wow: 10, loves: ["coral", "wood"] },
  japanese: { cost: 1.2, wow: 11, loves: ["wood", "concrete"] },
  brutalist: { cost: 1, wow: 5, loves: ["concrete"] },
} as const;
export const MATERIALS = { brick: 900, wood: 1_100, concrete: 1_000, coral: 1_300, stone: 1_700, glass: 2_100, marble: 3_200 } as const;
export const FINISH = { basic: { cost: 1, wow: 0 }, premium: { cost: 1.5, wow: 8 }, luxury: { cost: 2.4, wow: 16 }, bespoke: { cost: 4, wow: 23 } } as const;
export const EXTRAS = {
  pool: { cost: 60_000, wow: 5, space: 80 }, infinityPool: { cost: 350_000, wow: 10, space: 120 },
  garden: { cost: 30_000, wow: 3, space: 200 }, gym: { cost: 45_000, wow: 2, space: 0 },
  cinema: { cost: 150_000, wow: 5, space: 0 }, recordingStudio: { cost: 200_000, wow: 5, space: 0 },
  wineCellar: { cost: 90_000, wow: 3, space: 0 }, footballPitch: { cost: 180_000, wow: 6, space: 2_500 },
  tennisCourt: { cost: 80_000, wow: 3, space: 650 }, carGallery: { cost: 500_000, wow: 9, space: 150 },
  helipad: { cost: 400_000, wow: 7, space: 400 }, solar: { cost: 40_000, wow: 2, space: 0 },
  smartHome: { cost: 70_000, wow: 4, space: 0 }, panicRoom: { cost: 120_000, wow: 1, space: 0 },
  aquariumWall: { cost: 250_000, wow: 8, space: 0 }, rooftopBar: { cost: 220_000, wow: 7, space: 0 },
} as const;

export interface HousePlan {
  name: string; location: keyof typeof LOCATIONS; plot: number; // square metres
  style: keyof typeof STYLES; material: keyof typeof MATERIALS;
  floors: number; bedrooms: number; bathrooms: number; garage: number;
  finish: keyof typeof FINISH; extras: (keyof typeof EXTRAS)[];
}
export interface HouseQuote { cost: number; value: number; appeal: number; size: number; notes: string[]; problem?: string }

/** Free to call, so the builder screen can update live as options change. */
export function quoteHouse(plan: HousePlan): HouseQuote {
  const place = LOCATIONS[plan.location], style = STYLES[plan.style], finish = FINISH[plan.finish];
  const extras = [...new Set(plan.extras)];
  const notes: string[] = [];
  const size = 60 + plan.bedrooms * 38 + plan.bathrooms * 12 + plan.garage * 20;
  const footprint = size / plan.floors + extras.reduce((sum, e) => sum + EXTRAS[e].space, 0);
  const land = plan.plot * place.land;
  const extrasCost = extras.reduce((sum, e) => sum + EXTRAS[e].cost, 0);
  const build = size * MATERIALS[plan.material] * style.cost * finish.cost * (1 + (plan.floors - 1) * 0.05) + extrasCost;

  let appeal = 12 + place.wow + style.wow + finish.wow + Math.min(12, size / 60);
  // Each extra adds less than the last, so taste beats ticking every box.
  extras.map((e) => EXTRAS[e].wow as number).sort((a, b) => b - a).forEach((wow, i) => { appeal += wow * Math.pow(0.82, i); });
  if ((style.loves as readonly string[]).includes(plan.material)) { appeal += 9; notes.push(`${plan.material} suits the ${plan.style} style`); }
  else { appeal -= 6; notes.push(`${plan.material} fights with the ${plan.style} style`); }
  if (plan.bathrooms < plan.bedrooms / 2) { appeal -= 8; notes.push("too few bathrooms"); }
  if (footprint > plan.plot * 0.75) { appeal -= 8; notes.push("the plot feels cramped"); }
  if (extras.includes("pool") && extras.includes("infinityPool")) { appeal -= 5; notes.push("two pools is showing off"); }
  appeal = clamp(appeal);

  let value = land + build * (0.7 + appeal / 130);
  if (value > place.ceiling) { value = place.ceiling + (value - place.ceiling) * 0.35; notes.push("overbuilt for the area, so you won't get it all back"); }
  const problem = plan.floors < 1 || plan.bedrooms < 1 || plan.bathrooms < 1 ? "It needs a floor, a bedroom and a bathroom." :
    plan.floors > 5 || plan.bedrooms > 30 || plan.bathrooms > 40 || plan.garage > 40 || plan.garage < 0 || plan.plot > 100_000 ? "That's too big to get a permit." :
    footprint > plan.plot ? `It needs ${Math.ceil(footprint)} square metres of land.` : undefined;
  return { cost: Math.round(land + build), value: Math.round(value), appeal, size: Math.round(size), notes, problem };
}

export function buildHouse(w: World, p: Person, plan: HousePlan): Result {
  const q = quoteHouse(plan);
  if (q.problem) return no(q.problem);
  const years = q.size > 500 ? 2 : 1;
  const ok = buyAsset(w, p, plan.name, q.cost, {
    kind: "house", value: q.value, yearly: LOCATIONS[plan.location].growth, appeal: q.appeal,
    spec: { ...plan, extras: [...new Set(plan.extras)], size: q.size, revealed: 0 }, readyYear: w.year + years,
  });
  return ok ? yes(`Building starts. Ready in ${years} year${years > 1 ? "s" : ""}.`) : no(`You need ${q.cost.toLocaleString()}.`);
}

/** Change anything except the location and plot. Pay for the difference plus 15%. */
export function renovate(w: World, p: Person, houseId: string, changes: Partial<Omit<HousePlan, "location" | "plot">>): Result {
  const house = p.assets.find((a) => a.id === houseId && a.kind === "house");
  if (!house || house.readyYear > w.year) return no("You can't renovate that now.");
  const before = house.spec as unknown as HousePlan;
  const after = { ...before, ...changes };
  const a = quoteHouse(before), b = quoteHouse(after);
  if (b.problem) return no(b.problem);
  const cost = Math.round(Math.max(b.cost - a.cost, 0) * 1.15 + 10_000);
  if (!canPay(w, p, cost)) return no(`You need ${cost.toLocaleString()}.`);
  pay(w, p, cost);
  house.value *= b.value / a.value; // keeps the growth you've already earned
  house.appeal = b.appeal;
  house.model = after.name;
  house.spec = { ...after, extras: [...new Set(after.extras)], size: b.size, revealed: b.appeal > a.appeal + 5 ? 0 : 1 };
  return yes(`Done for ${cost.toLocaleString()}. Now worth ${Math.round(house.value).toLocaleString()}.`);
}

// ---------- Cars ----------

export interface Engine { name: string; hp: number; kg: number; price: number; sound: number }
export const ENGINES = {
  i4: { name: "2.0 turbo four", hp: 260, kg: 140, price: 0, sound: 2 },
  hybrid: { name: "2.5 hybrid", hp: 310, kg: 230, price: 6_000, sound: 1 },
  i6: { name: "3.0 twin-turbo straight six", hp: 480, kg: 200, price: 18_000, sound: 7 },
  v8: { name: "4.0 twin-turbo V8", hp: 640, kg: 235, price: 38_000, sound: 10 },
  flat6: { name: "4.0 flat six", hp: 520, kg: 190, price: 35_000, sound: 11 },
  v10: { name: "5.2 V10", hp: 650, kg: 250, price: 70_000, sound: 14 },
  v12: { name: "6.5 V12", hp: 830, kg: 285, price: 140_000, sound: 16 },
  w16: { name: "8.0 quad-turbo W16", hp: 1_500, kg: 420, price: 900_000, sound: 13 },
  ev: { name: "Dual-motor electric", hp: 700, kg: 520, price: 30_000, sound: 0 },
} satisfies Record<string, Engine>;
export type EngineId = keyof typeof ENGINES;

export interface CarModel { id: string; brand: string; name: string; type: string; base: number; kg: number; wow: number; engines: EngineId[]; limited?: boolean }
export const CARS: CarModel[] = [
  { id: "pico", brand: "Tamura", name: "Pico", type: "hatchback", base: 18_000, kg: 1_050, wow: 2, engines: ["i4", "hybrid"] },
  { id: "kaze", brand: "Tamura", name: "Kaze R", type: "sports coupe", base: 52_000, kg: 1_350, wow: 22, engines: ["i4", "i6"] },
  { id: "dune", brand: "Tamura", name: "Dune", type: "off-roader", base: 75_000, kg: 2_000, wow: 18, engines: ["hybrid", "i6", "v8"] },
  { id: "s5", brand: "Aurion", name: "S5", type: "saloon", base: 60_000, kg: 1_600, wow: 12, engines: ["i4", "i6", "v8", "ev"] },
  { id: "gt", brand: "Aurion", name: "Grand GT", type: "grand tourer", base: 160_000, kg: 1_650, wow: 27, engines: ["v8", "v12"] },
  { id: "carve", brand: "Weissmark", name: "Carve", type: "sports car", base: 125_000, kg: 1_280, wow: 30, engines: ["i6", "flat6"] },
  { id: "regent", brand: "Hartwell", name: "Regent", type: "luxury limousine", base: 380_000, kg: 2_150, wow: 32, engines: ["v8", "v12", "ev"] },
  { id: "fury", brand: "Scorvani", name: "Furia", type: "supercar", base: 240_000, kg: 1_250, wow: 38, engines: ["v8", "v10"] },
  { id: "tempest", brand: "Scorvani", name: "Tempesta", type: "supercar", base: 420_000, kg: 1_300, wow: 43, engines: ["v12"] },
  { id: "apex", brand: "Veyrane", name: "Apex One", type: "hypercar", base: 2_400_000, kg: 1_450, wow: 50, engines: ["w16", "ev"], limited: true },
];

/** p: price, wow: looks, kg: weight, g: grip, hp: power. Prices scale up a little on expensive cars. */
interface Option { p: number; wow: number; kg?: number; g?: number; hp?: number }
export const OPTIONS = {
  gearbox: { manual: { p: 0, wow: 5 }, automatic: { p: 2_500, wow: 1 }, dualClutch: { p: 5_500, wow: 3, g: 0.02 } },
  drivetrain: { rear: { p: 0, wow: 3 }, all: { p: 4_500, wow: 1, kg: 60, g: 0.18 } },
  exhaust: { stock: { p: 0, wow: 0 }, sport: { p: 3_000, wow: 3, hp: 10 }, titanium: { p: 14_000, wow: 6, hp: 22, kg: -18 } },
  suspension: { comfort: { p: 0, wow: 0 }, sport: { p: 2_800, wow: 2, g: 0.04 }, adaptive: { p: 7_500, wow: 3, g: 0.07 }, air: { p: 9_000, wow: 5 } },
  brakes: { steel: { p: 0, wow: 0 }, carbonCeramic: { p: 11_000, wow: 4, kg: -20, g: 0.02 } },
  wheels: { alloy: { p: 0, wow: 0 }, forged: { p: 6_000, wow: 5, kg: -14 }, carbon: { p: 18_000, wow: 8, kg: -28 } },
  tyres: { road: { p: 0, wow: 0 }, performance: { p: 1_800, wow: 1, g: 0.08 }, track: { p: 3_200, wow: 1, g: 0.14 } },
  paint: { solid: { p: 0, wow: 0 }, metallic: { p: 1_500, wow: 2 }, matte: { p: 5_000, wow: 4 }, heritage: { p: 9_000, wow: 7 }, exposedCarbon: { p: 60_000, wow: 10, kg: -10 } },
  interior: { cloth: { p: 0, wow: 0 }, leather: { p: 4_000, wow: 3 }, alcantara: { p: 7_000, wow: 5, kg: -15 }, bespoke: { p: 30_000, wow: 9 } },
  body: { standard: { p: 0, wow: 0 }, carbonPack: { p: 16_000, wow: 6, kg: -40 }, widebody: { p: 22_000, wow: 8, g: 0.05 }, armoured: { p: 90_000, wow: 6, kg: 700 } },
  audio: { standard: { p: 0, wow: 0 }, concert: { p: 5_500, wow: 2, kg: 12 } },
} satisfies Record<string, Record<string, Option>>;
export type OptionGroup = keyof typeof OPTIONS;
export type CarChoices = { [K in OptionGroup]?: keyof (typeof OPTIONS)[K] };

export interface CarQuote { price: number; hp: number; kg: number; zeroTo100: number; topSpeed: number; appeal: number; notes: string[]; problem?: string }

export function quoteCar(modelId: string, engineId: EngineId, choices: CarChoices): CarQuote {
  const car = CARS.find((c) => c.id === modelId);
  const engine: Engine | undefined = ENGINES[engineId];
  if (!car || !engine || !(car.engines as string[]).includes(engineId))
    return { price: 0, hp: 0, kg: 0, zeroTo100: 0, topSpeed: 0, appeal: 0, notes: [], problem: "That engine doesn't come in that car." };
  const notes: string[] = [];
  const scale = 1 + car.base / 400_000;
  let price = car.base + engine.price, hp = engine.hp, kg = car.kg + engine.kg, grip = 1, options = 0;
  for (const group of Object.keys(OPTIONS) as OptionGroup[]) {
    const list = OPTIONS[group] as Record<string, Option>;
    const o = list[(choices[group] as string) ?? Object.keys(list)[0]];
    if (!o) continue;
    price += o.p * scale; hp += o.hp ?? 0; kg += o.kg ?? 0; grip += o.g ?? 0; options += o.wow;
  }
  let appeal = car.wow + engine.sound + options * 0.75;
  const clash = (test: boolean, points: number, note: string) => { if (test) { appeal += points; notes.push(note); } };
  const sporty = /sport|super|hyper/.test(car.type);
  clash(choices.gearbox === "manual" && sporty && engineId !== "ev", 6, "a manual sports car, purists love you");
  clash(choices.gearbox === "manual" && engineId === "ev", -6, "an electric car with a manual gearbox makes no sense");
  clash(engineId === "ev" && !!choices.exhaust && choices.exhaust !== "stock", -8, "an exhaust on an electric car");
  clash(choices.body === "armoured" && sporty, -10, "armour ruins a sports car");
  clash(choices.suspension === "air" && choices.tyres === "track", -5, "air suspension and track tyres don't mix");
  clash(choices.paint === "heritage" && choices.interior === "bespoke", 5, "a tasteful one-of-one spec");

  const traction = grip * (choices.drivetrain === "all" || engineId === "ev" ? 1.05 : 1);
  const zeroTo100 = Math.max(1.9, 0.6 + (kg / hp) * 0.92 / Math.sqrt(traction) + 0.5 / traction);
  const topSpeed = Math.round(Math.min(440, 88 + Math.cbrt(hp) * 27 * (engineId === "ev" ? 0.86 : 1) - (choices.body === "armoured" ? 25 : 0)));
  return { price: Math.round(price), hp: Math.round(hp), kg: Math.round(kg), zeroTo100: +zeroTo100.toFixed(1), topSpeed, appeal: clamp(appeal), notes };
}

export function buyCar(w: World, p: Person, modelId: string, engineId: EngineId, choices: CarChoices): Result {
  const q = quoteCar(modelId, engineId, choices);
  if (q.problem) return no(q.problem);
  const car = CARS.find((c) => c.id === modelId)!;
  const part = { ev: "electricCar", hybrid: "hybridCar" }[engineId as string];
  if (part && w.tech && w.tech.known[part] === undefined) return no("That engine hasn't been invented yet.");
  if (w.year < 2005 && engineId === "w16") return no("Nobody's mad enough to build that engine yet.");
  if (car.limited && p.reputation.fame < 40 && p.connections < 70) return no(`${car.brand} only sells the ${car.name} to people they know.`);
  // Limited cars and perfect specs hold their value.
  const yearly = car.limited ? 1.05 : clamp(0.8 + q.appeal * 0.0017, 0.8, 0.97);
  const model = `${car.brand} ${car.name}`;
  if (!buyAsset(w, p, model, q.price, { kind: "car", yearly, appeal: q.appeal, spec: { modelId, engineId, ...choices } })) return no(`You need ${q.price.toLocaleString()}.`);
  if (q.price > 80_000) {
    p.reputation.fame = clamp(p.reputation.fame + q.appeal * 0.03);
    report(w, `${p.name} takes delivery of a ${ENGINES[engineId].name} ${model}`, [p.id], "car", q.appeal);
  }
  return yes(`${q.hp} hp, 0 to 100 in ${q.zeroTo100}s, ${q.topSpeed} km/h.`);
}

/** Swap parts later, engine included. Labour is extra and you only get some of it back in value. */
export function modifyCar(w: World, p: Person, carId: string, changes: CarChoices & { engineId?: EngineId }): Result {
  const car = p.assets.find((a) => a.id === carId && a.kind === "car");
  if (!car) return no("You don't own that car.");
  const { engineId: newEngine, ...parts } = changes;
  const { modelId, engineId, ...old } = car.spec as unknown as { modelId: string; engineId: EngineId } & CarChoices;
  const before = quoteCar(modelId, engineId, old);
  const engine = newEngine ?? engineId;
  const after = quoteCar(modelId, engine, { ...old, ...parts });
  if (after.problem) return no(after.problem);
  const difference = after.price - before.price;
  const cost = Math.round(Math.max(difference, 0) * 1.2 + (engine !== engineId ? 8_000 : 800));
  if (!canPay(w, p, cost)) return no(`You need ${cost.toLocaleString()}.`);
  pay(w, p, cost);
  car.value = Math.max(500, car.value + difference * 0.6);
  car.appeal = after.appeal;
  car.spec = { modelId, engineId: engine, ...old, ...parts } as Asset["spec"];
  return yes(`${before.hp} to ${after.hp} hp, 0 to 100 in ${after.zeroTo100}s.`);
}

export function sellAsset(w: World, p: Person, assetId: string): Result {
  const a = p.assets.find((x) => x.id === assetId);
  if (!a) return no("You don't own that.");
  if (a.readyYear > w.year) return no("It's still being built.");
  const price = Math.round(a.value * 0.95);
  p.cash += price;
  p.assets = p.assets.filter((x) => x !== a);
  return yes(`Sold for ${price.toLocaleString()}.`);
}

export function tickProperty(w: World) {
  for (const p of Object.values(w.people)) {
    if (!p.alive) continue;
    for (const a of p.assets) {
      if (a.kind !== "house" || a.spec.revealed || a.readyYear > w.year) continue;
      a.spec.revealed = 1;
      if (a.value < 300_000) continue;
      p.reputation.fame = clamp(p.reputation.fame + a.appeal * 0.08);
      const mood = a.appeal > 75 ? "stuns everyone with" : a.appeal < 45 ? "gets roasted for" : "shows off";
      report(w, `${p.name} ${mood} ${a.model}`, [p.id], "house", a.appeal);
    }
  }
}
