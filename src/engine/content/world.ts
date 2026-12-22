import type { ListedCompany, Pledge, Role, Topic, Tycoon } from '../types.ts';

/** Every company and person here is invented. */
export const START_COMPANIES: Omit<ListedCompany, 'history'>[] = [
  { id: 'c1', name: 'Kilele Energy', ticker: 'KLE', sector: 'energy', price: 8200, volatility: 0.1, ownerId: 't1' },
  { id: 'c2', name: 'Copperline Bank', ticker: 'CPB', sector: 'finance', price: 4100, volatility: 0.12, ownerId: 't2' },
  { id: 'c3', name: 'Northlight Software', ticker: 'NLS', sector: 'software', price: 2600, volatility: 0.2, ownerId: 't3' },
  { id: 'c4', name: 'Okoru Cement', ticker: 'OKC', sector: 'construction', price: 940, volatility: 0.14, ownerId: 't4' },
  { id: 'c5', name: 'Saltpan Shipping', ticker: 'SPS', sector: 'transport', price: 610, volatility: 0.15, ownerId: 't5' },
  { id: 'c6', name: 'Juniper Loom', ticker: 'JNL', sector: 'fashion', price: 230, volatility: 0.17, ownerId: 't6' },
  { id: 'c7', name: 'Quill & Oak Media', ticker: 'QOM', sector: 'media', price: 88, volatility: 0.18, ownerId: 't7' },
  { id: 'c8', name: 'Tidemark Foods', ticker: 'TMF', sector: 'food', price: 34, volatility: 0.11, ownerId: 't8' },
  { id: 'c9', name: 'Fernway Rail', ticker: 'FWR', sector: 'transport', price: 156, volatility: 0.1, ownerId: null },
  { id: 'c10', name: 'Pocket Orchard', ticker: 'POR', sector: 'software', price: 19, volatility: 0.34, ownerId: null },
];

export const START_TYCOONS: Omit<Tycoon, 'closeness' | 'met'>[] = [
  { id: 't1', name: 'Wambui Karanja-Holt', bio: 'Drilled one dry well, then forty good ones.', likes: 'charity', fortune: 900_000_000 },
  { id: 't2', name: 'Sir Edmund Vale', bio: 'Third-generation banker. Returns calls by letter.', likes: 'art', fortune: 1_300_000_000 },
  { id: 't3', name: 'Priyanka Rao', bio: 'Wrote the first version in a hospital car park.', likes: 'business', fortune: 420_000_000 },
  { id: 't4', name: 'Chidi Okoru', bio: 'Half the bridges you have crossed are his.', likes: 'sport', fortune: 210_000_000 },
  { id: 't5', name: 'Marguerite Lindqvist', bio: 'Owns nineteen ships and gets seasick.', likes: 'art', fortune: 160_000_000 },
  { id: 't6', name: 'Tomás Belmonte', bio: 'Sells coats in countries without winters.', likes: 'art', fortune: 180_000_000 },
  { id: 't7', name: 'Achieng Oduya', bio: 'Knows every editor, and what they owe her.', likes: 'business', fortune: 110_000_000 },
  { id: 't8', name: 'Joe Tidemark', bio: 'Still tastes every new biscuit himself.', likes: 'charity', fortune: 60_000_000 },
];

export const TOPICS: { id: Topic; label: string; good: string; flat: string }[] = [
  { id: 'business', label: 'Talk business', good: 'compared notes on margins until the restaurant closed', flat: 'talked business, and they checked the time twice' },
  { id: 'art', label: 'Talk about art', good: 'argued happily about one painting for two hours', flat: 'talked about art, mostly to yourself' },
  { id: 'sport', label: 'Talk about sport', good: 'relived a cup final kick by kick', flat: 'talked about sport and got polite nods' },
  { id: 'charity', label: 'Talk about giving', good: 'sketched a plan for a school on a napkin', flat: 'talked about giving, and the subject changed quickly' },
];

export interface Law {
  id: string;
  name: string;
  note: string;
  /** Yearly cost as a share of the economy. Negative raises money. */
  cost: number;
  growth: number;
  unemployment: number;
  approval: number;
}

export const LAWS: Law[] = [
  { id: 'meals', name: 'Free school meals', note: 'Costs money, popular with parents', cost: 0.4, growth: 0.05, unemployment: 0, approval: 4 },
  { id: 'wage', name: 'Higher minimum wage', note: 'Popular, slightly fewer jobs', cost: 0, growth: -0.1, unemployment: 0.5, approval: 5 },
  { id: 'licence', name: 'One-day business licences', note: 'Easier to start companies', cost: 0.05, growth: 0.3, unemployment: -0.3, approval: 1 },
  { id: 'rail', name: 'National rail plan', note: 'Expensive, helps growth', cost: 1, growth: 0.4, unemployment: -0.4, approval: 3 },
  { id: 'solar', name: 'Solar on public buildings', note: 'Costs now, saves slowly', cost: 0.5, growth: 0.15, unemployment: -0.1, approval: 2 },
  { id: 'wealth', name: 'Wealth tax', note: '1% a year on net worth over $10M, yours too', cost: -0.7, growth: -0.2, unemployment: 0.1, approval: 3 },
];

export const ROLES: Record<Role, { title: string; icon: string; minAge: number; salary: number; years: number; difficulty: number; needs: string }> = {
  mayor: { title: 'Mayor', icon: 'business', minAge: 25, salary: 72000, years: 5, difficulty: 0.06, needs: 'Open from age 25' },
  mp: { title: 'Member of Parliament', icon: 'people-circle', minAge: 28, salary: 110000, years: 5, difficulty: -0.3, needs: 'Needs time as mayor, or 35 fame' },
  president: { title: 'President', icon: 'flag', minAge: 35, salary: 260000, years: 5, difficulty: -0.84, needs: 'Needs time in Parliament, or 70 fame' },
};

export const PLEDGES: { id: Pledge; label: string }[] = [
  { id: 'taxes', label: 'Lower taxes' },
  { id: 'services', label: 'Better hospitals and schools' },
  { id: 'jobs', label: 'More jobs' },
];
