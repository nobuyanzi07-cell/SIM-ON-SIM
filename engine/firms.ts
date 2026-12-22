// Start and run a business or a professional practice: equipment, staff, contracts, products, partners, flotation.
import {
  ID, Person, Result, World, adults, between, canPay, childrenOf, clamp, earn, newId, no, pay, pick, rand, report,
  shadyDeal, spendEnergy, willingness, yes,
} from "./engine";
import { hasLicence, LICENCES, strikeOff } from "./education";

export interface FirmType {
  name: string; field: string; licence?: string; setup: number;
  fee: number; // income from one unit of work
  output: number; // units one good worker handles a year
  wage: number; roles: string[];
  kit: [string, number][]; // equipment and its new price
  products?: boolean; sells?: boolean; fiduciary?: boolean; unit: string;
}
const T = (name: string, field: string, setup: number, fee: number, output: number, wage: number, unit: string, roles: string, kit: string, extra: Partial<FirmType> = {}): FirmType =>
  ({ name, field, setup, fee, output, wage, unit, roles: roles.split(","), kit: kit.split(",").map((k) => { const [n, p] = k.split(":"); return [n, +p] as [string, number]; }), ...extra });

export const FIRMS: Record<string, FirmType> = {
  lawFirm: T("Law firm", "law", 60_000, 9_000, 16, 62_000, "cases", "Associate,Paralegal,Litigator", "Case library:18000,Secure document system:12000,Meeting suite:25000", { licence: "bar", fiduciary: true }),
  clinic: T("Medical clinic", "medicine", 150_000, 140, 1_300, 75_000, "patients", "Doctor,Nurse,Receptionist", "Ultrasound machine:60000,X-ray machine:120000,Examination beds:15000,Lab analyser:45000", { licence: "medical" }),
  dental: T("Dental practice", "medicine", 90_000, 180, 900, 70_000, "patients", "Dentist,Hygienist", "Dental chair:28000,Digital scanner:35000,Steriliser:9000", { licence: "dental" }),
  vetPractice: T("Veterinary practice", "medicine", 80_000, 110, 1_150, 58_000, "animals", "Vet,Veterinary nurse", "Operating table:14000,Kennels:12000,Portable X-ray:40000", { licence: "veterinary" }),
  pharmacy: T("Pharmacy", "medicine", 70_000, 28, 4_200, 42_000, "prescriptions", "Pharmacist,Shop assistant", "Cold storage:12000,Dispensing robot:85000,Shop fittings:15000", { licence: "pharmacy" }),
  accountancy: T("Accountancy practice", "finance", 25_000, 2_600, 40, 48_000, "clients", "Accountant,Bookkeeper", "Audit software:9000,Secure servers:16000,Client office:20000", { licence: "accountancy", fiduciary: true }),
  architecture: T("Architecture studio", "construction", 40_000, 24_000, 5, 60_000, "projects", "Architect,Draughtsperson", "Design workstations:22000,Large-format printer:9000,3D model printer:28000", { licence: "architect" }),
  engineering: T("Engineering consultancy", "engineering", 50_000, 21_000, 6, 64_000, "projects", "Engineer,Technician", "Simulation cluster:60000,Survey drones:18000,Testing rig:75000", { licence: "engineer" }),
  estateAgency: T("Real estate agency", "realEstate", 30_000, 6_500, 13, 38_000, "sales", "Agent,Viewing assistant", "Company cars:45000,3D tour camera:6000,High street office:40000", { licence: "realtor" }),
  consultancy: T("Consultancy", "business", 20_000, 18_000, 7, 68_000, "projects", "Consultant,Analyst", "Research subscriptions:15000,Smart office:35000,Travel budget system:4000", {}),
  techStartup: T("Tech company", "technology", 40_000, 11_000, 9, 78_000, "contracts", "Engineer,Designer,Product lead", "Workstations:24000,Server cluster:70000,Prototype lab:160000", { products: true }),
  gameStudio: T("Game studio", "technology", 45_000, 9_000, 10, 60_000, "contracts", "Developer,Artist,Composer", "Development kits:15000,Motion capture stage:140000,Audio booth:20000", { products: true }),
  fashionLabel: T("Fashion label", "design", 25_000, 90, 700, 30_000, "pieces", "Tailor,Pattern cutter,Designer", "Industrial sewing machines:14000,Cutting table:9000,Embroidery machine:30000", { products: true }),
  carMaker: T("Car company", "engineering", 5_000_000, 34_000, 5, 58_000, "cars", "Engineer,Assembler,Designer", "Assembly line:4000000,Paint shop:900000,Crash test lab:1500000,Welding robots:1200000", { products: true }),
  furniture: T("Furniture workshop", "design", 20_000, 420, 150, 30_000, "pieces", "Carpenter,Finisher", "Table saw:4000,CNC router:28000,Spray booth:12000", { products: true }),
  restaurant: T("Restaurant", "hospitality", 60_000, 26, 3_100, 27_000, "covers", "Chef,Waiter,Sous chef", "Range cooker:14000,Walk-in fridge:11000,Dining room:35000,Wood oven:9000", {}),
  bakery: T("Bakery", "hospitality", 25_000, 6, 11_500, 24_000, "sales", "Baker,Counter staff", "Deck oven:16000,Dough mixer:5000,Display counter:6000", {}),
  hotel: T("Hotel", "hospitality", 900_000, 165, 720, 26_000, "nights", "Manager,Housekeeper,Concierge", "Bedrooms:600000,Spa:180000,Kitchen:90000,Booking system:12000", {}),
  farm: T("Farm", "agriculture", 70_000, 48, 1_300, 20_000, "tonnes", "Farmhand,Agronomist", "Tractor:85000,Irrigation system:40000,Combine harvester:260000,Greenhouse:55000", {}),
  construction: T("Construction company", "construction", 80_000, 42_000, 2.6, 40_000, "builds", "Builder,Foreman,Electrician", "Excavator:110000,Tower crane:380000,Scaffolding:25000,Concrete mixer:18000", {}),
  garage: T("Car garage", "transport", 35_000, 260, 330, 32_000, "repairs", "Mechanic,Apprentice", "Vehicle lift:9000,Diagnostic computer:7000,Tool wall:12000,Dyno:45000", {}),
  logistics: T("Haulage company", "transport", 90_000, 620, 190, 38_000, "deliveries", "Driver,Dispatcher", "Delivery lorries:160000,Warehouse:220000,Tracking system:14000", {}),
  airline: T("Charter airline", "aviation", 4_000_000, 9_500, 34, 95_000, "flights", "Pilot,Cabin crew,Engineer", "Turboprop aircraft:6500000,Hangar:1200000,Ground equipment:300000", { licence: "pilot" }),
  salon: T("Hair and beauty salon", "design", 18_000, 42, 1_250, 24_000, "clients", "Stylist,Beautician", "Styling chairs:8000,Basins:5000,Treatment room:12000", {}),
  gym: T("Gym", "sports", 60_000, 310, 260, 27_000, "members", "Trainer,Receptionist", "Weights floor:45000,Cardio machines:60000,Sauna:15000", {}),
  school: T("Private school", "education", 400_000, 6_800, 13, 44_000, "pupils", "Teacher,Teaching assistant", "Classrooms:250000,Science lab:90000,Sports field:120000,Library:40000", { licence: "teaching" }),
  newspaper: T("News outlet", "journalism", 50_000, 3_100, 22, 40_000, "stories", "Reporter,Editor,Photographer", "Newsroom:30000,Printing press:240000,Camera kit:18000", {}),
  security: T("Security company", "publicSafety", 30_000, 5_600, 9, 29_000, "contracts", "Guard,Controller", "Patrol cars:50000,Control room:60000,Camera network:22000", { licence: "security" }),
  kiosk: T("Kiosk", "business", 600, 2.2, 9_500, 9_000, "sales", "Shopkeeper", "Shelves:200,Soda fridge:700,Mobile money till:150", { sells: true }),
  boutique: T("Clothing shop", "business", 14_000, 48, 2_400, 22_000, "sales", "Sales assistant,Stylist", "Shop fittings:9000,Window display:4000,Till system:1500", { sells: true }),
  supermarket: T("Supermarket", "business", 220_000, 17.5, 11_000, 23_000, "baskets", "Cashier,Shelf stacker,Butcher", "Cold aisles:90000,Checkout lanes:40000,Delivery van:35000,Bakery ovens:22000", { sells: true }),
  electronics: T("Electronics shop", "technology", 45_000, 310, 520, 30_000, "sales", "Technician,Sales assistant", "Display units:15000,Repair bench:8000,Security gates:6000", { sells: true }),
  cinema: T("Cinema", "entertainment", 350_000, 11, 9_500, 21_000, "tickets", "Projectionist,Usher", "Projectors:120000,Sound system:80000,Seats:60000,Popcorn machines:6000"),
  nightclub: T("Nightclub", "hospitality", 120_000, 34, 3_600, 28_000, "guests", "DJ,Bartender,Bouncer", "Sound system:70000,Lighting rig:40000,Bar:35000,VIP room:50000"),
  busCompany: T("Bus company", "transport", 60_000, 1.6, 52_000, 21_000, "passengers", "Driver,Conductor,Mechanic", "Minibuses:70000,Coaches:260000,Garage:50000"),
  mall: T("Shopping mall", "realEstate", 6_000_000, 2_400, 420, 36_000, "leases", "Centre manager,Guard,Cleaner", "Food court:900000,Car park:1200000,Escalators:400000,Atrium:700000"),
  propertyFirm: T("Property company", "realEstate", 300_000, 14_000, 11, 42_000, "lettings", "Property manager,Surveyor", "Rental flats:800000,Maintenance vans:60000,Office:50000"),
  factory: T("Factory", "engineering", 700_000, 85, 9_000, 27_000, "goods", "Machinist,Foreman,Engineer", "Production line:600000,Robots:500000,Warehouse:200000,Quality lab:120000"),
  phoneShop: T("Mobile money agent", "finance", 900, 1.1, 16_000, 9_500, "transfers", "Agent", "Till and float:500,Safe:300"),
  charity: T("Charity", "social", 5_000, 900, 48, 28_000, "projects", "Caseworker,Fundraiser", "Community centre:45000,Minibus:28000", {}),
};
// Competition evens things out: a worker earns the business a bit under twice their wage, and more where it costs a fortune to open.
for (const t of Object.values(FIRMS)) if (!t.products && t.name !== "Charity") {
  const keeps = (t.fee * t.output * (t.sells ? 0.42 : 0.78)) / t.wage, fair = 1.82 + (0.3 * t.setup + 0.06 * t.kit.reduce((n, x) => n + x[1], 0)) / (4 * t.wage);
  t.output = +(t.output * Math.pow(fair / keeps, 0.85)).toPrecision(3);
}
export type FirmTypeId = keyof typeof FIRMS;

export const GRADES = { used: { price: 0.4, quality: 42 }, new: { price: 1, quality: 72 }, best: { price: 2.4, quality: 97 } } as const;
export interface Equipment { id: ID; name: string; grade: keyof typeof GRADES; condition: number; worth: number }
export interface Employee { id: ID; name: string; role: string; skill: number; pay: number; morale: number; personId?: ID }
export interface Product {
  id: ID; name: string; category: string; quality: number; design: number; price: number; unitCost: number;
  hype: number; launched: number; unitsLastYear: number; spec: Record<string, string>;
}
export interface Deal { id: ID; clientId: ID; text: string; value: number; units: number; walkAway: number; patience: number }
export interface Mandate { id: ID; clientId: ID; amount: number; yearsLeft: number; skimmed: number }
export interface Firm {
  id: ID; type: string; name: string; ownerId: ID; founded: number; cash: number; debt: number; value: number;
  reputation: number; fees: number; // your prices against the market, 1 is average
  equipment: Equipment[]; staff: Employee[]; products: Product[]; deals: Deal[]; mandates: Mandate[]; partnerIds: ID[];
  edge?: number; // how you compare with rivals this year, 1 is level
  stock?: { units: number; auto: boolean }; // goods on the shelf
  cities?: string[]; boss?: { name: string; role: "manager" | "ceo"; skill: number; pay: number; style: "careful" | "bold" | "kind" | "ruthless"; loyalty: number; since: number; personId?: ID };
  holdingId?: ID; reviews?: { by: ID; stars: number; text: string }[]; areaId?: string;
  branches: number; extraWork: number; buzz: number; lastProfit: number; lastRevenue: number;
}
export interface FirmState { firms: Record<ID, Firm>; candidates: Employee[] }

const state = (w: World) => w.firms!;
const mine = (w: World, p: Person, id: ID) => { const f = state(w).firms[id]; return f?.ownerId === p.id ? f : undefined; };
const NOT_YOURS = no("That's not your business.");
const money = (n: number) => Math.round(n).toLocaleString();
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const firmsOf = (w: World, p: Person) => Object.values(state(w).firms).filter((f) => f.ownerId === p.id);

// ---------- Setting up ----------

export function foundFirm(w: World, p: Person, type: FirmTypeId, name: string, capital: number): Result & { firm?: Firm } {
  const t = FIRMS[type];
  if (!t) return no("Nobody's sure what that is.");
  if (t.licence && !hasLicence(p, t.licence)) return no(`You need this first: ${LICENCES[t.licence].name.toLowerCase()}.`);
  if (!(capital >= t.setup)) return no(`You need at least ${money(t.setup)} to open the doors.`);
  if (!canPay(w, p, capital)) return no("You don't have that.");
  if (!spendEnergy(w, p, 20)) return no("Starting something takes more energy than you have left.");
  pay(w, p, capital);
  const f: Firm = {
    id: newId(w, "b"), type, name, ownerId: p.id, founded: w.year, cash: capital - t.setup * 0.5, debt: 0, value: capital * 0.6,
    // Your name in the trade brings the first customers.
    reputation: clamp(18 + (p.standing[t.field] ?? 0) * 0.45 + p.reputation.fame * 0.15), fees: 1,
    equipment: [], staff: [], products: [], deals: [], mandates: [], partnerIds: [], branches: 1, extraWork: 0, buzz: 0, lastProfit: 0, lastRevenue: 0,
  };
  state(w).firms[f.id] = f;
  makeDeals(w, f);
  report(w, `${p.name} opens ${name}`, [p.id], "business");
  return { ...yes(`${name} is open. You have a key, a sign and ${money(f.cash)} in the account.`), firm: f };
}

export function buyEquipment(w: World, p: Person, firmId: ID, item: string, grade: keyof typeof GRADES): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  const kit = FIRMS[f.type].kit.find(([n]) => n === item);
  if (!kit || !GRADES[grade]) return no("The supplier doesn't stock that.");
  const cost = kit[1] * GRADES[grade].price * f.branches;
  const old = f.equipment.find((e) => e.name === item);
  const tradeIn = old ? old.worth * 0.5 : 0;
  if (f.cash < cost - tradeIn) return no(`The business needs ${money(cost - tradeIn)}.`);
  f.cash -= cost - tradeIn;
  f.equipment = f.equipment.filter((e) => e !== old);
  f.equipment.push({ id: newId(w, "e"), name: item, grade, condition: grade === "used" ? 65 : 100, worth: cost * 0.8 });
  return yes(`${item} delivered${grade === "used" ? ". It smells of someone else's business" : ""}.`);
}
export function serviceEquipment(w: World, p: Person, firmId: ID): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  const cost = f.equipment.reduce((s, e) => s + e.worth * (100 - e.condition) * 0.0015, 0);
  if (f.cash < cost) return no(`Servicing costs ${money(cost)}.`);
  f.cash -= cost;
  f.equipment.forEach((e) => { e.condition = 100; });
  return yes(`Everything serviced for ${money(cost)}.`);
}
export function putMoneyIn(w: World, p: Person, firmId: ID, amount: number): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  if (!(amount > 0) || !canPay(w, p, amount)) return no("You don't have that.");
  pay(w, p, amount); f.cash += amount;
  return yes("Transferred.");
}
export function takeMoneyOut(w: World, p: Person, firmId: ID, amount: number): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  if (!(amount > 0) || amount > f.cash) return no("The account won't cover it.");
  f.cash -= amount;
  earn(w, p, amount / (1 + f.partnerIds.length * 0.6));
  return yes(f.partnerIds.length ? "Split with your partners, as agreed." : "Paid to you, minus tax.");
}
export function borrow(w: World, p: Person, firmId: ID, amount: number): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  const limit = Math.max(20_000, f.value * 0.6 + f.lastProfit * 1.5) * clamp(p.reputation.trust / 50, 0.2, 1.4) - f.debt;
  if (!(amount > 0) || amount > limit) return no(`The bank will go to ${money(Math.max(0, limit))}.`);
  f.debt += amount; f.cash += amount;
  return yes("Approved, at 7%. They give you a pen.");
}

// ---------- People ----------

export function hireEmployee(w: World, p: Person, firmId: ID, candidateId: ID, offer?: number): Result {
  const f = mine(w, p, firmId), s = state(w);
  if (!f) return NOT_YOURS;
  const c = s.candidates.find((x) => x.id === candidateId);
  if (!c) return no("They've taken another job.");
  const wage = FIRMS[f.type].wage * (0.55 + c.skill / 110), salary = offer ?? wage;
  if (salary < wage * 0.85) return no(`${c.name} laughs, politely. They want ${money(wage)}.`);
  if (f.cash < salary * 0.25) return no("You can't cover their first few months.");
  if (f.staff.length >= f.branches * 25) return no("There's no room. Open another branch.");
  s.candidates = s.candidates.filter((x) => x !== c);
  f.staff.push({ ...c, role: FIRMS[f.type].roles[f.staff.length % FIRMS[f.type].roles.length], pay: Math.round(salary), morale: clamp(60 + (salary / wage - 1) * 80) });
  return yes(`${c.name} starts Monday.`);
}
/** Recruit someone you actually know. They bring their name and their network. */
export function recruitCharacter(w: World, p: Person, firmId: ID, personId: ID, salary: number): Result {
  const f = mine(w, p, firmId), o = w.people[personId];
  if (!f) return NOT_YOURS;
  if (!o?.alive || o.age < 18 || o.id === p.id || o.career || f.staff.some((x) => x.personId === o.id)) return no("They're not available.");
  if (willingness(p, o) < 0) return no(`${o.name} won't work for you.`);
  if (salary < o.salary * (1.15 - (o.relationships[p.id] ?? 0) / 400)) return no(`${o.name} earns ${money(o.salary)} already. Make it worth the move.`);
  if (f.cash < salary * 0.25) return no("The business can't afford them.");
  o.job = undefined; o.career = "employee"; o.salary = 0;
  f.staff.push({ id: newId(w, "e"), name: o.name, role: FIRMS[f.type].roles[0], skill: clamp(o.talent * 0.5 + (o.standing[FIRMS[f.type].field] ?? 15) * 0.5 + 15), pay: Math.round(salary), morale: 75, personId: o.id });
  f.reputation = clamp(f.reputation + o.reputation.fame * 0.08 + o.connections * 0.03);
  like(o, p, 10);
  return yes(`${o.name} resigns and brings a box of plants.`);
}
export function trainEmployee(w: World, p: Person, firmId: ID, employeeId: ID): Result {
  const f = mine(w, p, firmId), e = f?.staff.find((x) => x.id === employeeId);
  if (!f || !e) return NOT_YOURS;
  const cost = e.pay * 0.12;
  if (f.cash < cost) return no(`The course costs ${money(cost)}.`);
  f.cash -= cost;
  const gain = between(w, 4, 9) * (1 - e.skill / 120);
  e.skill = clamp(e.skill + gain); e.morale = clamp(e.morale + 6);
  return yes(`${e.name} is ${gain.toFixed(1)} points better, and knows it.`);
}
export function adjustPay(w: World, p: Person, firmId: ID, employeeId: ID, salary: number): Result {
  const f = mine(w, p, firmId), e = f?.staff.find((x) => x.id === employeeId);
  if (!f || !e || !(salary > 0)) return NOT_YOURS;
  e.morale = clamp(e.morale + clamp((salary / e.pay - 1) * 120, -50, 30));
  e.pay = Math.round(salary);
  return yes(`${e.name} is now on ${money(salary)}.`);
}
const letGo = (w: World, f: Firm, e: Employee) => {
  f.staff = f.staff.filter((x) => x !== e);
  const o = e.personId ? w.people[e.personId] : undefined;
  if (o && o.career === "employee") { o.career = undefined; o.salary = e.pay; }
};
export function dismissEmployee(w: World, p: Person, firmId: ID, employeeId: ID): Result {
  const f = mine(w, p, firmId), e = f?.staff.find((x) => x.id === employeeId);
  if (!f || !e) return NOT_YOURS;
  f.cash -= Math.min(f.cash, e.pay * 0.2);
  letGo(w, f, e);
  f.staff.forEach((x) => { x.morale = clamp(x.morale - 4); });
  if (e.personId) like(w.people[e.personId], p, -40);
  return yes(`${e.name} hands back the key. The room's quieter afterwards.`);
}
export function makePartner(w: World, p: Person, firmId: ID, personId: ID): Result {
  const f = mine(w, p, firmId), o = w.people[personId];
  if (!f) return NOT_YOURS;
  if (!o?.alive || o.age < 18 || o.id === p.id || f.partnerIds.includes(o.id) || f.partnerIds.length >= 3) return no("That partnership won't work.");
  if (willingness(p, o) < 5) return no(`${o.name} doesn't want their name next to yours.`);
  const stake = Math.min(o.cash * 0.5, Math.max(10_000, f.value * 0.25));
  o.cash -= stake; f.cash += stake;
  f.partnerIds.push(o.id);
  f.reputation = clamp(f.reputation + 4 + o.connections * 0.08);
  like(o, p, 20);
  report(w, `${o.name} becomes a partner at ${f.name}`, [p.id, o.id], "business");
  return yes(`${o.name} buys in for ${money(stake)}. New letterhead by Friday.`);
}

// ---------- Winning work ----------

const BRIEFS: Record<string, string[]> = {
  law: ["wants you to fight a takeover", "needs a divorce handled without a single headline", "is being sued by a former driver"],
  medicine: ["wants private care for their whole company", "needs a doctor who doesn't talk"], finance: ["wants their books cleaned up, legally", "needs someone to explain where the money went"],
  hospitality: ["wants a wedding for four hundred", "is feeding a film crew for two months"], construction: ["wants a house shaped like their initials", "needs a warehouse by winter"],
  technology: ["wants an app, and thinks it's a weekend's work", "needs their systems rebuilt before anyone notices"],
};
function makeDeals(w: World, f: Firm) {
  const t = FIRMS[f.type], me = w.people[f.ownerId];
  f.deals = [];
  const rich = adults(w).filter((o) => o.id !== f.ownerId);
  for (let i = 0; i < 2; i++) {
    const client = pick(w, rich);
    if (willingness(me, client) + f.reputation * 0.5 < 5) continue;
    const units = Math.max(1, Math.round(t.output * between(w, 0.25, 0.9))), value = Math.round(units * t.fee * between(w, 0.9, 1.4) * (0.8 + f.reputation / 150));
    f.deals.push({ id: newId(w, "d"), clientId: client.id, units, value, walkAway: value * between(w, 1.05, 1.5), patience: 2, text: `${client.name} ${pick(w, BRIEFS[t.field] ?? ["wants you for a big order, and wants it soon", "has heard you're the best, and wants a discount anyway"])}. They offer ${money(value)}.` });
  }
}
/** Name your price. You can't see their limit. */
export function negotiateDeal(w: World, p: Person, firmId: ID, dealId: ID, ask: number): Result {
  const f = mine(w, p, firmId), d = f?.deals.find((x) => x.id === dealId);
  if (!f || !d) return no("They've gone elsewhere.");
  if (!spendEnergy(w, p, 5)) return no("You're too tired to bargain.");
  const client = w.people[d.clientId];
  const limit = d.walkAway * (1 + (p.apt.people - 50) / 500 + (client.relationships[p.id] ?? 0) / 600);
  if (ask <= Math.max(d.value, limit)) {
    f.deals = f.deals.filter((x) => x !== d);
    f.cash += ask * 0.3; f.extraWork += ask * 0.7; // a deposit now, the rest when the year's done
    like(client, p, 8);
    return yes(`Signed at ${money(ask)}. ${ask > d.value * 1.2 ? "They wince, and sign anyway." : "Everyone's smiling."}`);
  }
  if (--d.patience <= 0) { f.deals = f.deals.filter((x) => x !== d); return no(`${client.name} stands up, buttons their jacket and leaves.`); }
  return no(ask > limit * 1.3 ? "They look at each other. \"That's a joke, yes?\"" : "\"You're close. Not there, but close.\"");
}
export function advertise(w: World, p: Person, firmId: ID, budget: number): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  if (!(budget > 0) || budget > f.cash) return no("The business can't afford that.");
  f.cash -= budget;
  f.buzz = clamp(f.buzz + Math.sqrt(budget / (FIRMS[f.type].setup * 0.2)) * 12);
  return yes("Your logo's on the back of every bus.");
}
export function setFees(w: World, p: Person, firmId: ID, level: number): Result {
  const f = mine(w, p, firmId);
  if (!f || !Number.isFinite(level)) return NOT_YOURS;
  f.fees = clamp(level, 0.4, 5);
  return yes(level > 1.5 ? "Premium prices. You'd better be good." : level < 0.8 ? "Cheap and busy." : "About what everyone charges.");
}
export function openBranch(w: World, p: Person, firmId: ID): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  const cost = FIRMS[f.type].setup * (1 + f.branches * 0.5) + f.equipment.reduce((s, e) => s + e.worth, 0) / f.branches;
  if (f.cash < cost) return no(`Another branch costs ${money(cost)}.`);
  f.cash -= cost; f.branches++;
  f.equipment.forEach((e) => { e.worth *= f.branches / (f.branches - 1); });
  report(w, `${f.name} opens branch number ${f.branches}`, [p.id], "business");
  return yes(`Branch ${f.branches}. You can't be everywhere now, so hire well.`);
}

// ---------- Fiduciary work: looking after other people's money ----------

export function acceptMandate(w: World, p: Person, firmId: ID, clientId: ID): Result {
  const f = mine(w, p, firmId), o = w.people[clientId];
  if (!f) return NOT_YOURS;
  if (!FIRMS[f.type].fiduciary) return no("That takes a law or accountancy practice.");
  if (!o?.alive || o.id === p.id || o.cash < 100_000 || f.mandates.some((m) => m.clientId === o.id)) return no("There's no estate to manage there.");
  if (p.reputation.trust < 45 || willingness(p, o) + f.reputation * 0.3 < 15) return no(`${o.name} would rather keep it under the bed than with you.`);
  const amount = o.cash * 0.4;
  o.cash -= amount;
  f.mandates.push({ id: newId(w, "t"), clientId, amount, yearsLeft: 5, skimmed: 0 });
  return yes(`${o.name} signs. You're now trustee of ${money(amount)}, and legally bound to put them first.`);
}
/** The worst thing a fiduciary can do. */
export function skimMandate(w: World, p: Person, firmId: ID, mandateId: ID, amount: number): Result {
  const f = mine(w, p, firmId), m = f?.mandates.find((x) => x.id === mandateId);
  if (!m || !(amount > 0) || amount > m.amount) return no("There isn't that much to take.");
  m.amount -= amount; m.skimmed += amount;
  shadyDeal(w, p, "stealing from a client trust", amount, 90);
  return yes("It moves through three accounts and comes out as yours. The client sends you a Christmas card.");
}

// ---------- Products ----------

export const MATERIALS = { cheap: { cost: 0.6, quality: -12 }, standard: { cost: 1, quality: 0 }, premium: { cost: 1.7, quality: 11 }, exotic: { cost: 3, quality: 18 } } as const;
export const LOOKS = { minimal: 8, playful: 5, retro: 7, futuristic: 6, rugged: 5, luxurious: 9 } as const;
export const FEATURES = { longLife: 6, smart: 8, repairable: 5, waterproof: 4, personalised: 6, lightweight: 5, silent: 3, limitedRun: 9 } as const;
export interface ProductPlan {
  name: string; category: string; look: keyof typeof LOOKS; material: keyof typeof MATERIALS; colour: string;
  features: (keyof typeof FEATURES)[]; price: number; research: number; launchBudget: number;
}
const baseCost = (f: Firm) => FIRMS[f.type].fee * ({ techStartup: 0.035, gameStudio: 0.0008 }[f.type] ?? 0.45);

export function quoteProduct(w: World, f: Firm, plan: ProductPlan) {
  const features = [...new Set(plan.features)], m = MATERIALS[plan.material];
  const crew = f.staff.length ? f.staff.reduce((s, e) => s + e.skill, 0) / f.staff.length : 20;
  const unitCost = baseCost(f) * m.cost * (1 + features.length * 0.14);
  const quality = clamp(crew * 0.4 + kitQuality(f) * 0.2 + m.quality + Math.log10(1 + Math.max(0, plan.research) / (baseCost(f) * 50)) * 13);
  // Three good features beat eight.
  const design = clamp(28 + LOOKS[plan.look] * 2 + features.map((x) => FEATURES[x] as number).sort((a, b) => b - a).reduce((s, x, i) => s + x * Math.pow(0.75, i), 0) - Math.max(0, features.length - 4) * 6 + w.people[f.ownerId].apt.creativity * 0.25);
  return { unitCost: Math.round(unitCost * 100) / 100, quality, design, fairPrice: Math.round(unitCost * (1.4 + (quality + design) / 90)), cost: Math.max(0, plan.research) + Math.max(0, plan.launchBudget) };
}
export function launchProduct(w: World, p: Person, firmId: ID, plan: ProductPlan): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  if (!FIRMS[f.type].products) return no("This isn't the kind of business that makes products.");
  if (![plan.price, plan.research, plan.launchBudget].every(Number.isFinite)) return no("Fill in the price and both budgets.");
  const q = quoteProduct(w, f, plan);
  if (!(plan.price > 0) || f.cash < q.cost) return no(`You need ${money(q.cost)} in the business.`);
  if (f.products.length >= 8) return no("Retire an old product first.");
  if (!spendEnergy(w, p, 15)) return no("You can't face another launch this year.");
  f.cash -= q.cost;
  const hype = clamp(p.reputation.fame * 0.35 + f.reputation * 0.3 + Math.log10(1 + Math.max(0, plan.launchBudget) / (baseCost(f) * 20)) * 14);
  f.products.push({ id: newId(w, "r"), name: plan.name, category: plan.category, quality: q.quality, design: q.design, price: plan.price, unitCost: q.unitCost, hype, launched: w.year, unitsLastYear: 0, spec: { look: plan.look, material: plan.material, colour: plan.colour, features: plan.features.join(", ") } });
  const score = (q.quality + q.design) / 2;
  report(w, score > 72 ? `Queues round the block for ${f.name}'s ${plan.name}` : score < 42 ? `Reviewers tear apart ${f.name}'s ${plan.name}` : `${f.name} launches the ${plan.name}`, [p.id], "business", score);
  return yes(`You walk on stage and hold up the ${plan.name}. Reviews: ${Math.round(score)}/100.`);
}
export function retireProduct(w: World, p: Person, firmId: ID, productId: ID): Result {
  const f = mine(w, p, firmId);
  if (!f?.products.some((x) => x.id === productId)) return NOT_YOURS;
  f.products = f.products.filter((x) => x.id !== productId);
  return yes("Discontinued. Someone online starts a petition.");
}

// ---------- Exits ----------

export function sellFirm(w: World, p: Person, firmId: ID): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  p.cash += Math.max(0, f.value) / (1 + f.partnerIds.length * 0.3);
  closeFirm(w, f);
  report(w, `${p.name} sells ${f.name}`, [p.id], "business");
  return yes(`Sold for ${money(f.value)}. You drive past it slowly for years.`);
}
/** Float on the stock market. It joins the same market as everyone else's companies. */
export function goPublic(w: World, p: Person, firmId: ID): Result {
  const f = mine(w, p, firmId);
  if (!f) return NOT_YOURS;
  if (f.value < 10_000_000 || f.lastProfit <= 0) return no("The bankers want a profitable business worth at least 10 million.");
  const value = f.value * between(w, 1.1, 1.6) * (1 + p.reputation.fame / 300), shares = 1_000_000;
  // You sell 40% and keep the rest. The game tracks your shares, not the public's.
  p.cash += value * 0.4 * (1 - w.country.taxRate * 0.5);
  const id = newId(w, "co");
  w.companies[id] = { id, name: f.name, industry: f.type === "newspaper" ? "Media" : FIRMS[f.type].name, ownerId: p.id, shares, sharePrice: value * 0.6 / shares };
  closeFirm(w, f);
  p.reputation.fame = clamp(p.reputation.fame + 6);
  report(w, `${f.name} goes public at ${money(value)}`, [p.id], "business", 75);
  return yes(`You ring the bell. ${f.name} is worth ${money(value)}.`);
}
function closeFirm(w: World, f: Firm) {
  for (const e of [...f.staff]) letGo(w, f, e);
  for (const m of f.mandates) if (w.people[m.clientId].alive) w.people[m.clientId].cash += m.amount;
  delete state(w).firms[f.id];
}

// ---------- World ----------

const FIRST = ["Aisha", "Ben", "Chidi", "Dora", "Esi", "Farouk", "Gloria", "Hassan", "Irene", "Jonas", "Kendi", "Leo", "Mumbi", "Noor", "Otis", "Pendo"];
const LAST = ["Abara", "Njoroge", "Stone", "Mensah", "Patel", "Costa", "Wanjiru", "Frost", "Diallo", "Reyes"];
const newCandidate = (w: World): Employee => ({ id: newId(w, "e"), name: `${pick(w, FIRST)} ${pick(w, LAST)}`, role: "", skill: between(w, 22, 88), pay: 0, morale: 65 });
export function initFirms(w: World) {
  w.firms = { firms: {}, candidates: [] };
  while (w.firms.candidates.length < 12) w.firms.candidates.push(newCandidate(w));
}
export function kitQuality(f: Firm) {
  const kit = FIRMS[f.type].kit;
  return kit.reduce((s, [name]) => { const e = f.equipment.find((x) => x.name === name); return s + (e ? GRADES[e.grade].quality * (0.4 + e.condition / 167) : 10); }, 0) / kit.length;
}

export function tickFirms(w: World) {
  const s = state(w);
  s.candidates = Array.from({ length: 12 }, () => newCandidate(w));
  for (const f of Object.values(s.firms)) {
    let owner = w.people[f.ownerId];
    if (!owner.alive) {
      const heir = childrenOf(w, owner).find((c) => c.alive);
      if (!heir) { closeFirm(w, f); continue; }
      f.ownerId = heir.id; owner = heir;
    }
    const t = FIRMS[f.type], kit = kitQuality(f);
    for (const e of [...f.staff]) if (e.personId && !w.people[e.personId].alive) f.staff = f.staff.filter((x) => x !== e);
    f.partnerIds = f.partnerIds.filter((id) => w.people[id].alive);

    // Output is people times tools. The owner counts as a worker until it outgrows them.
    const hands = f.staff.reduce((sum, e) => sum + Math.pow(e.skill / 60, 0.7) * (0.6 + e.morale / 160), 0) * (1.05 / (1 + 0.05 * f.branches)) + (0.5 + (owner.standing[t.field] ?? 10) / 100) * (f.branches > 2 ? 0.3 : 1);
    const capacity = hands * t.output * (0.45 + kit / 110);
    const service = f.staff.length ? f.staff.reduce((sum, e) => sum + e.skill * 0.7 + e.morale * 0.3, 0) / f.staff.length : 30 + (owner.standing[t.field] ?? 0) * 0.4;
    const appeal = Math.pow(1.2 / f.fees, 1.3) * (0.35 + f.reputation / 60 + f.buzz / 80) * (1 + w.country.growth * 3);
    const demand = t.output * 4 * appeal * f.branches * (1 + f.partnerIds.length * 0.25) * between(w, 0.85, 1.15);
    let units = Math.min(capacity, demand * (f.edge ?? 1));
    // Shops can only sell what's on the shelf.
    if (t.sells && f.stock) { if (!f.stock.auto) units = Math.min(units, f.stock.units); f.stock.units = f.stock.auto ? 0 : Math.max(0, Math.round((f.stock.units - units) * 0.85)); }
    let revenue = units * t.fee * f.fees + f.extraWork;

    for (const x of f.products) {
      const fair = x.unitCost * (1.4 + (x.quality + x.design) / 90);
      const want = Math.pow((x.quality + x.design) / 100, 3) * Math.pow(fair / x.price, 1.8) * (0.2 + x.hype / 40) * (1 + f.reputation / 100);
      const market = 550_000 / Math.pow(x.unitCost, 0.75);
      const made = ((t.setup * 1.2) / x.unitCost) * (1 + hands * 0.5) * (0.4 + kit / 100); // how many you can make
      x.unitsLastYear = Math.round(Math.min(market * want, made) / Math.sqrt(f.products.length) * Math.pow(0.68, w.year - x.launched - 1));
      revenue += x.unitsLastYear * (x.price - x.unitCost);
      f.reputation = clamp(f.reputation + ((x.quality + x.design) / 2 - 52) * 0.06);
      x.hype *= 0.8;
    }

    for (const m of [...f.mandates]) {
      const client = w.people[m.clientId];
      m.amount *= 1.03 + w.country.growth;
      const fee = m.amount * 0.015;
      m.amount -= fee; revenue += fee;
      if (--m.yearsLeft > 0 && client.alive) continue;
      f.mandates = f.mandates.filter((x) => x !== m);
      if (client.alive) { client.cash += m.amount; like(client, owner, m.skimmed ? -10 : 25); }
      if (m.skimmed) for (const x of Object.values(w.secrets)) if (x.ownerId === owner.id && !x.exposed && x.act === "stealing from a client trust") x.evidence = clamp(x.evidence + 45); // now they count it
      else { f.reputation = clamp(f.reputation + 4); }
    }

    const wages = f.staff.reduce((sum, e) => sum + e.pay, 0);
    const running = t.setup * 0.12 * f.branches + units * t.fee * (t.sells ? (f.stock && !f.stock.auto ? 0.06 : 0.58) : 0.22) + (f.boss?.pay ?? 0) + f.debt * 0.07;
    const profit = revenue - wages - running;
    f.lastRevenue = Math.round(revenue); f.lastProfit = Math.round(profit);
    f.cash += profit > 0 ? profit * (1 - w.country.taxRate * 0.7) : profit;
    if (f.debt > 0 && f.cash > 0) { const back = Math.min(f.debt, f.cash * 0.2); f.debt -= back; f.cash -= back; }
    f.reputation = clamp(f.reputation + (service * 0.7 + kit * 0.3 - 48) * 0.09 - Math.max(0, f.fees - 1.2) * 3 - Math.max(0, owner.reputation.heat - 40) * 0.12);
    f.buzz *= 0.4; f.extraWork = 0;
    owner.standing[t.field] = clamp((owner.standing[t.field] ?? 0) + 1);
    owner.experience[t.field] = (owner.experience[t.field] ?? 0) + 1;

    for (const e of f.equipment) { e.condition = clamp(e.condition - between(w, 6, 16) * (e.grade === "used" ? 1.7 : 1)); e.worth *= 0.88; }
    for (const e of [...f.staff]) {
      const fair = t.wage * (0.55 + e.skill / 110);
      e.morale = clamp(e.morale + (e.pay / fair - 1) * 30 + (owner.apt.leadership - 50) * 0.06 + between(w, -6, 5));
      e.skill = clamp(e.skill + between(w, 0, 1.6));
      if (e.morale < 25 && rand(w) < 0.5) { letGo(w, f, e); if (f.ownerId === w.playerId) report(w, `${e.name} walks out of ${f.name}`, [owner.id], "business", 35); }
    }
    f.value = Math.max(0, f.cash + f.equipment.reduce((sum, e) => sum + e.worth, 0) * 0.6 + Math.max(0, f.lastProfit) * (3 + f.reputation / 25) - f.debt);

    // Being struck off closes a practice overnight.
    const stolen = Object.values(w.secrets).some((x) => x.ownerId === owner.id && x.exposed && x.act === "stealing from a client trust");
    if (stolen && t.licence && hasLicence(owner, t.licence)) strikeOff(w, owner, t.licence);
    if (t.licence && owner.education.struckOff.includes(t.licence)) { closeFirm(w, f); report(w, `${f.name} shut down by regulators`, [owner.id], "business", 10); continue; }
    if (f.cash < 0) {
      if (canPay(w, owner, -f.cash)) { pay(w, owner, -f.cash); f.cash = 0; }
      else {
        owner.reputation.trust = clamp(owner.reputation.trust - 6);
        report(w, `${f.name} goes under`, [owner.id], "business", 20);
        closeFirm(w, f);
        continue;
      }
    }
    makeDeals(w, f);
  }
}
