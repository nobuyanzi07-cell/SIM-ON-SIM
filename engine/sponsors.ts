// Sponsorships, shared by every kind of famous person.
import { ID, Person, Result, World, adults, clamp, earn, no, report, spendEnergy, yes } from "./engine";

export interface Brand {
  id: ID; name: string; category: "sportswear" | "drinks" | "watches" | "cars" | "audio" | "fashion" | "betting" | "crypto";
  minFame: number; minTrust: number; pay: number;
  careers?: string[]; // only interested in these careers
  trustCost?: number; // taking this money costs you trust
}
export interface Sponsorship { brandId: ID; brand: string; yearlyFee: number; yearsLeft: number; minTrust: number }

export const BRANDS: Brand[] = [
  { id: "b1", name: "Strida", category: "sportswear", minFame: 15, minTrust: 35, pay: 1, careers: ["football"] },
  { id: "b2", name: "Volt Cola", category: "drinks", minFame: 10, minTrust: 30, pay: 0.7 },
  { id: "b3", name: "Maison Orrel", category: "watches", minFame: 50, minTrust: 55, pay: 2 },
  { id: "b4", name: "Aurion Motors", category: "cars", minFame: 40, minTrust: 45, pay: 1.6 },
  { id: "b5", name: "Hollow Audio", category: "audio", minFame: 8, minTrust: 25, pay: 0.8, careers: ["music"] },
  { id: "b6", name: "Casa Nerine", category: "fashion", minFame: 35, minTrust: 40, pay: 1.4 },
  { id: "b7", name: "BetKing Royale", category: "betting", minFame: 12, minTrust: 0, pay: 2.2, trustCost: 8 },
  { id: "b8", name: "MoonPup Coin", category: "crypto", minFame: 12, minTrust: 0, pay: 3, trustCost: 14 },
];

const fee = (p: Person, b: Brand) =>
  Math.round(b.pay * (20_000 + Math.pow(p.reputation.fame / 100, 2.5) * 15_000_000));

export function sponsorOffers(p: Person): { brand: Brand; yearlyFee: number }[] {
  const { fame, trust } = p.reputation;
  return BRANDS.filter((b) =>
    fame >= b.minFame && trust >= b.minTrust &&
    (!b.careers || b.careers.includes(p.career ?? "")) &&
    !p.sponsors.some((s) => s.brandId === b.id),
  ).map((brand) => ({ brand, yearlyFee: fee(p, brand) }));
}

export function signSponsor(w: World, p: Person, brandId: ID, years = 3): Result {
  const offer = sponsorOffers(p).find((o) => o.brand.id === brandId);
  if (!offer) return no("They aren't interested right now.");
  if (p.sponsors.length >= 5) return no("Five sponsors is the limit.");
  if (!spendEnergy(w, p, 5)) return no("No energy left this year for shoots.");
  const { brand, yearlyFee } = offer;
  p.sponsors.push({ brandId, brand: brand.name, yearlyFee, yearsLeft: Math.floor(clamp(years, 1, 5)), minTrust: brand.minTrust });
  if (brand.trustCost) p.reputation.trust = clamp(p.reputation.trust - brand.trustCost);
  report(w, `${p.name} signs with ${brand.name}`, [p.id], "business");
  return yes(`${brand.name} pays you ${yearlyFee.toLocaleString()} a year.`);
}

export function tickSponsors(w: World) {
  for (const p of adults(w)) {
    p.sponsors = p.sponsors.filter((s) => {
      if (p.reputation.trust < s.minTrust - 5 || (s.minTrust > 0 && p.reputation.heat > 45)) {
        report(w, `${s.brand} drops ${p.name}`, [p.id], "scandal");
        return false;
      }
      earn(w, p, s.yearlyFee);
      return --s.yearsLeft > 0;
    });
  }
}
