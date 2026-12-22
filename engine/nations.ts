// Countries: how each is governed, how that has changed since 1940, and what living there is like.
// Figures are rounded approximations for play. Leaders, royals and everyone else are invented.
import type { Country } from "./engine";

export type Government = "republic" | "parliamentary" | "monarchy" | "absolute" | "oneParty" | "military" | "colony" | "minorityRule" | "occupied";
export interface Rules {
  name: string; head: string; term: number; limit: number | null; elections: boolean; crown: boolean; about: string;
}
export const GOVERNMENTS: Record<Government, Rules> = {
  republic: { name: "Presidential republic", head: "President", term: 5, limit: 2, elections: true, crown: false, about: "The people elect a president, for two terms at most." },
  parliamentary: { name: "Parliamentary democracy", head: "Prime Minister", term: 5, limit: null, elections: true, crown: false, about: "Win your party, then win parliament. Stay as long as voters let you." },
  monarchy: { name: "Constitutional monarchy", head: "Prime Minister", term: 5, limit: null, elections: true, crown: true, about: "A monarch reigns, and an elected prime minister governs." },
  absolute: { name: "Absolute monarchy", head: "Monarch", term: 5, limit: null, elections: false, crown: true, about: "The crown rules. Power comes by birth, marriage or favour." },
  oneParty: { name: "One-party state", head: "Party Chair", term: 5, limit: null, elections: false, crown: false, about: "One party decides everything. You rise inside it, or you don't rise." },
  military: { name: "Military government", head: "Head of the Junta", term: 5, limit: null, elections: false, crown: false, about: "Generals rule. Nobody voted, and nobody will soon." },
  colony: { name: "Colony", head: "Colonial Governor", term: 5, limit: null, elections: false, crown: false, about: "Ruled from abroad. The independence movement is growing." },
  minorityRule: { name: "Minority rule", head: "Prime Minister", term: 5, limit: null, elections: false, crown: false, about: "Most people aren't allowed to vote. Many are fighting to change that." },
  occupied: { name: "Under occupation", head: "Administrator", term: 5, limit: null, elections: false, crown: false, about: "Foreign soldiers are in the streets." },
};

type Pool = { f: string[]; m: string[]; last: string[] };
const P = (f: string, m: string, last: string): Pool => ({ f: f.split(" "), m: m.split(" "), last: last.split(" ") });
const POOLS: Record<string, Pool> = {
  zandara: P("Amara Zola Neema Lena Priya Sade Elena Mila Nadia Imani", "Kofi Idris Jabari Marco Tomas Omar Kwame Tariq Felix Hugo", "Vantorre Okello Brandt Mwangaza Castellan Rourke Adeyo Silvane Kestrel Dumond"),
  east: P("Wanjiku Achieng Neema Zawadi Akinyi Njeri Halima Chebet Makena Nyambura Rehema Atieno", "Otieno Kamau Juma Kipchirchir Baraka Mwangi Hassan Odhiambo Mutua Kiprop Jabali Njoroge", "Kariuki Omondi Wekesa Mutiso Cheruiyot Njuguna Barasa Ouma Kimani Mwakio Lagat Wafula"),
  west: P("Adaeze Funke Ama Ngozi Yetunde Efua Amina Abena Chiamaka Zainab", "Chinedu Kwabena Tunde Emeka Yaw Ibrahim Segun Kojo Obinna Musa", "Okafor Mensah Adeyemi Boateng Balogun Owusu Eze Danjuma Asante Nwosu"),
  south: P("Thandiwe Nomsa Lerato Zanele Anika Naledi Ayanda Busisiwe", "Sipho Thabo Mandla Pieter Kagiso Bongani Lwazi Johan", "Khumalo Dlamini Naidoo Mokoena Vos Ndlovu Maseko Fourie"),
  horn: P("Hiwot Selam Tigist Meseret Aster Bethlehem", "Dawit Abebe Tesfaye Yonas Bekele Haile", "Tadesse Girma Alemu Desta Wolde Kebede"),
  arabic: P("Layla Noor Fatima Yasmin Salma Rania Huda Amal", "Omar Khalid Youssef Tariq Hamza Faisal Karim Samir", "Haddad Mansouri Nasser Qasimi Farouk Bennani Rashidi Saleh"),
  english: P("Eleanor Grace Margaret Ruby Charlotte Hazel Rose Audrey", "Arthur Henry Jack Theodore Walter Oliver George Samuel", "Ashworth Bennett Holloway Mercer Whitfield Carter Langley Doyle"),
  french: P("Camille Juliette Odette Manon Elise Colette", "Luc Etienne Rene Theo Marcel Gabriel", "Moreau Laurent Girard Fontaine Mercier Roussel"),
  german: P("Greta Hanna Klara Lotte Ingrid Emma", "Karl Lukas Otto Felix Jonas Emil", "Becker Hoffmann Keller Vogel Richter Lang"),
  spanish: P("Lucia Carmen Valentina Isabel Rosa Ximena", "Diego Mateo Javier Rafael Andres Emilio", "Navarro Herrera Castillo Delgado Romero Vega"),
  portuguese: P("Beatriz Larissa Ines Camila Helena Luana", "Joao Thiago Rafael Caio Bruno Davi", "Silveira Barros Teixeira Nogueira Prado Campos"),
  nordic: P("Astrid Freja Ingrid Saga Linnea Maja", "Lars Erik Nils Soren Anders Gustav", "Lindholm Bergstrom Dahl Nygaard Holm Sandberg"),
  dutch: P("Sanne Femke Lotte Anouk Maud Eva", "Daan Bram Pieter Sven Ruben Thijs", "Jansen Visser Bakker Mulder Smit Dekker"),
  japanese: P("Haruka Yuki Aiko Sakura Emi Naomi", "Kenji Hiroshi Takumi Ren Satoshi Daichi", "Tanaka Sato Nakamura Yamada Kobayashi Mori"),
  chinese: P("Mei Lin Xiu Yan Hua Jing", "Wei Jun Hao Lei Ming Bo", "Zhang Chen Liu Yang Zhao Huang"),
  korean: P("Jiwoo Soyeon Minji Haeun Yuna Eunji", "Minjun Jihoon Hyun Donghae Seojun Taeyang", "Kim Park Choi Jung Kang Yoon"),
  indian: P("Ananya Priya Lakshmi Meera Kavita Divya", "Arjun Rohan Vikram Sanjay Aditya Rahul", "Sharma Patel Iyer Reddy Banerjee Kapoor"),
  thai: P("Malee Siriporn Kanya Nok Ploy Dao", "Somchai Anan Niran Chai Kiet Prasert", "Srisuk Wattana Chaiyo Suwan Boonmee Rattana"),
  bhutan: P("Pema Dechen Sonam Yangchen Choki Kinley", "Tashi Jigdrel Ugyen Karma Tenzin Dorji", "Wangdi Tshering Penjor Namgay Choden Lhamo"),
  russian: P("Anya Natalia Irina Vera Olga Katya", "Dmitri Alexei Ivan Sergei Nikolai Mikhail", "Volkov Orlov Sokolov Lebedev Morozov Petrov"),
};

export interface NationInfo {
  code: string; name: string; flag: string; people: number; gdp: number; // millions, and billions today
  tax: number; corruption: number; military: number; freedom: number; pool: string; crownPower: number;
  history: [number, Government][]; startFrom?: number; region: Region;
}
export type Region = "africa" | "europe" | "americas" | "asia" | "middleEast" | "oceania";
const N = (code: string, name: string, flag: string, region: Region, people: number, gdp: number, tax: number, corruption: number, military: number, freedom: number, pool: string, history: string, crownPower = 0, startFrom?: number): NationInfo => ({
  code, name, flag, region, people, gdp, tax, corruption, military, freedom, pool, crownPower, startFrom,
  history: history.split(" ").map((h) => { const [y, g] = h.split(":"); return [+y, g as Government]; }),
});

export const NATIONS: NationInfo[] = [
  N("za1", "Zandara", "🏝️", "africa", 20, 900, 0.25, 10, 40, 75, "zandara", "1900:colony 1958:parliamentary 1970:republic"),
  N("ke", "Kenya", "🇰🇪", "africa", 56, 130, 0.22, 34, 32, 60, "east", "1900:colony 1963:parliamentary 1964:republic 1982:oneParty 1992:republic"),
  N("tz", "Tanzania", "🇹🇿", "africa", 68, 85, 0.2, 32, 26, 42, "east", "1900:colony 1961:parliamentary 1965:oneParty 1992:republic"),
  N("ng", "Nigeria", "🇳🇬", "africa", 230, 250, 0.18, 40, 42, 50, "west", "1900:colony 1960:parliamentary 1966:military 1979:republic 1983:military 1999:republic"),
  N("gh", "Ghana", "🇬🇭", "africa", 35, 88, 0.2, 30, 22, 74, "west", "1900:colony 1957:parliamentary 1964:oneParty 1966:military 1969:parliamentary 1972:military 1979:republic 1981:military 1993:republic"),
  N("za", "South Africa", "🇿🇦", "africa", 63, 410, 0.27, 32, 36, 78, "south", "1900:minorityRule 1994:parliamentary"),
  N("et", "Ethiopia", "🇪🇹", "africa", 132, 120, 0.18, 33, 40, 25, "horn", "1900:absolute 1974:military 1995:parliamentary", 100),
  N("eg", "Egypt", "🇪🇬", "africa", 116, 350, 0.2, 36, 62, 20, "arabic", "1900:monarchy 1953:oneParty 2005:republic", 60),
  N("ma", "Morocco", "🇲🇦", "africa", 38, 165, 0.24, 32, 40, 38, "arabic", "1900:colony 1956:monarchy", 70),
  N("sz", "Eswatini", "🇸🇿", "africa", 1.2, 5, 0.24, 36, 8, 15, "south", "1900:colony 1968:monarchy 1973:absolute", 95),
  N("gb", "United Kingdom", "🇬🇧", "europe", 69, 3800, 0.32, 14, 70, 91, "english", "1900:monarchy", 12),
  N("fr", "France", "🇫🇷", "europe", 68, 3200, 0.38, 15, 70, 89, "french", "1900:parliamentary 1940:occupied 1944:parliamentary 1958:republic", 0, 1945),
  N("de", "Germany", "🇩🇪", "europe", 84, 4800, 0.36, 12, 58, 93, "german", "1900:oneParty 1945:occupied 1949:parliamentary", 0, 1949),
  N("es", "Spain", "🇪🇸", "europe", 49, 1800, 0.34, 20, 48, 90, "spanish", "1900:oneParty 1975:monarchy", 15),
  N("nl", "Netherlands", "🇳🇱", "europe", 18, 1200, 0.36, 9, 40, 96, "dutch", "1900:monarchy 1940:occupied 1945:monarchy", 14, 1945),
  N("se", "Sweden", "🇸🇪", "europe", 10.6, 640, 0.4, 8, 42, 98, "nordic", "1900:monarchy", 8),
  N("dk", "Denmark", "🇩🇰", "europe", 6, 440, 0.41, 5, 34, 97, "nordic", "1900:monarchy 1940:occupied 1945:monarchy", 10, 1945),
  N("ru", "Russia", "🇷🇺", "europe", 144, 2100, 0.27, 40, 88, 14, "russian", "1900:oneParty 1991:republic"),
  N("us", "United States", "🇺🇸", "americas", 342, 30000, 0.27, 16, 100, 83, "english", "1900:republic"),
  N("ca", "Canada", "🇨🇦", "americas", 41, 2300, 0.32, 11, 44, 97, "english", "1900:parliamentary"),
  N("mx", "Mexico", "🇲🇽", "americas", 131, 1800, 0.2, 36, 38, 60, "spanish", "1900:oneParty 2000:republic"),
  N("br", "Brazil", "🇧🇷", "americas", 213, 2200, 0.31, 32, 48, 72, "portuguese", "1900:oneParty 1946:republic 1964:military 1985:republic"),
  N("jp", "Japan", "🇯🇵", "asia", 124, 4200, 0.31, 13, 58, 96, "japanese", "1900:absolute 1945:occupied 1947:monarchy", 6, 1947),
  N("cn", "China", "🇨🇳", "asia", 1408, 19000, 0.24, 28, 92, 9, "chinese", "1900:oneParty"),
  N("in", "India", "🇮🇳", "asia", 1450, 4200, 0.2, 30, 80, 65, "indian", "1900:colony 1947:parliamentary"),
  N("kr", "South Korea", "🇰🇷", "asia", 52, 1850, 0.28, 16, 68, 83, "korean", "1900:colony 1945:occupied 1948:republic 1961:military 1988:republic", 0, 1948),
  N("th", "Thailand", "🇹🇭", "asia", 72, 550, 0.19, 31, 44, 36, "thai", "1900:monarchy", 45),
  N("bt", "Bhutan", "🇧🇹", "asia", 0.8, 3.3, 0.17, 14, 6, 63, "bhutan", "1900:absolute 2008:monarchy", 55),
  N("sa", "Saudi Arabia", "🇸🇦", "middleEast", 35, 1100, 0.12, 22, 72, 9, "arabic", "1900:absolute", 100),
  N("jo", "Jordan", "🇯🇴", "middleEast", 11.5, 55, 0.2, 24, 38, 33, "arabic", "1900:colony 1946:monarchy", 72),
  N("au", "Australia", "🇦🇺", "oceania", 27, 1850, 0.3, 11, 46, 95, "english", "1900:parliamentary"),
];
/** Real voting calendars: a known election year, years between votes, and how many terms a president gets. */
const VOTES: Record<string, [number, number, (number | null)?]> = {
  za1: [2030, 5, 2], ke: [2027, 5, 2], tz: [2030, 5, 2], ng: [2027, 4, 2], gh: [2028, 4, 2], za: [2029, 5], et: [2026, 5], eg: [2030, 6, 2], ma: [2026, 5], gb: [2029, 5], fr: [2027, 5, 2], de: [2029, 4], es: [2027, 4],
  nl: [2029, 4], se: [2026, 4], dk: [2026, 4], ru: [2030, 6, 2], us: [2028, 4, 2], ca: [2029, 4], mx: [2030, 6, 1], br: [2026, 4, 2], jp: [2028, 4], in: [2029, 5], kr: [2030, 5, 1], th: [2027, 4], bt: [2029, 5], jo: [2028, 4], au: [2028, 3],
};
export const nationInfo = (code: string) => NATIONS.find((n) => n.code === code)!;
export const governmentIn = (info: NationInfo, year: number): Government => [...info.history].reverse().find(([y]) => y <= year)![1];
export const rulesOf = (c: { government: Government }) => GOVERNMENTS[c.government];
/** Which year you could be born, and have a childhood there the game can tell. */
export const earliestStart = (info: NationInfo) => Math.max(1940, info.startFrom ?? 1940);

export function makeCountry(code: string, year: number): Country {
  const n = nationInfo(code), government = governmentIn(n, year), past = Math.max(0, 2026 - year);
  const gdp = n.gdp * 1e9 * Math.pow(1.032, -past), perHead = (n.gdp * 1000) / n.people; // dollars a head today
  const income = Math.max(0.3, Math.min(1.35, Math.pow(perHead / 45_000, 0.4))) * Math.pow(1.011, -past);
  const rich = Math.min(1.4, perHead / 45_000), level = (base: number) => Math.max(12, Math.min(92, base + rich * 24 - past * 0.18));
  const services = Math.max(0.1, n.tax - 0.03) / 0.22;
  const [anchor, term, limit] = VOTES[code] ?? [2030, 5];
  return {
    anchor, term, limit: limit ?? null, normalTax: n.tax, baseCorruption: n.corruption,
    id: code, code, name: n.name, flag: n.flag, government, leaderId: "", taxRate: n.tax, growth: 0.03, corruption: n.corruption, approval: 55,
    gdp, baseGdp: gdp, income, debt: gdp * (year < 1970 ? 0.3 : 0.55), population: n.people * 1e6 * Math.pow(1.013, -past),
    military: n.military, stability: Math.min(90, 45 + n.freedom * 0.3 + rich * 15 - n.corruption * 0.3), crownPower: n.crownPower,
    freedom: GOVERNMENTS[government].elections ? n.freedom : Math.min(n.freedom, 25),
    budget: { schools: 0.08 * services, police: 0.05 * services, health: 0.09 * services },
    quality: { schools: level(38), police: level(40), health: level(37) }, names: POOLS[n.pool],
  };
}

/** The report card for any country, 0 to 100 unless noted. */
export function nationStats(c: Country) {
  const perHead = c.gdp / c.population, r = Math.round;
  return {
    government: GOVERNMENTS[c.government].name, population: r(c.population), economy: c.gdp, incomePerHead: r(perHead), growth: +(c.growth * 100).toFixed(1),
    taxRate: r(c.taxRate * 100), debt: r((c.debt / c.gdp) * 100), happiness: r(Math.min(100, c.stability * 0.3 + c.quality.health * 0.25 + c.freedom * 0.2 + Math.min(30, Math.log10(perHead / 500) * 13))),
    freedom: r(c.freedom), safety: r(Math.min(100, c.quality.police * 0.6 + c.stability * 0.4)), health: r(c.quality.health), education: r(c.quality.schools),
    corruption: r(c.corruption), military: r(c.military), stability: r(c.stability), costOfLiving: r(c.income * 72),
  };
}
