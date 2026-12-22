/** Fame, the rich list, and building or optioning things worth being famous for. */
import { assetById, isLand } from './content/assets.ts';
import { COST_PER_M2, HOUSE_EXTRAS, HOUSE_GROUPS, MODELS, PLOTS, type Model } from './content/builder.ts';
import { TOPICS } from './content/world.ts';
import { takeOver } from './business.ts';
import { blocked, clamp, clone, done, fail, record, within } from './core.ts';
import { Rng } from './rng.ts';
import { followers, formatCount, money, netWorth, richList } from './selectors.ts';
import type { ActionResult, CustomSpec, GameState, Topic } from './types.ts';
import { SHARES, addNews, playerGoverns } from './world.ts';

export type Design = Pick<CustomSpec, 'name' | 'choices' | 'extras' | 'size'>;

export const modelById = (id: string): Model | undefined => MODELS.find((m) => m.id === id);
export const plotById = (id: string) => PLOTS.find((p) => p.id === id);

const shareOf = (groups: Model['groups'], choices: Record<string, string>) =>
  groups.reduce((sum, g) => sum + (g.options.find((o) => o.id === choices[g.id]) ?? g.options[0]!).share, 0);

export function vehiclePrice(model: Model, d: Design): number {
  const extras = model.extras.filter((e) => d.extras.includes(e.id)).reduce((sum, e) => sum + e.price, 0);
  return Math.round(model.base * (1 + shareOf(model.groups, d.choices)) + extras);
}

export function housePrice(plotId: string, d: Design): number {
  const plot = plotById(plotId)!;
  const size = within(d.size ?? 80, 60, plot.max);
  const extras = HOUSE_EXTRAS.filter((e) => d.extras.includes(e.id)).reduce((sum, e) => sum + e.price, 0);
  return Math.round(size * COST_PER_M2 * plot.factor * (1 + shareOf(HOUSE_GROUPS, d.choices)) + extras);
}

/** Expensive things get noticed. */
function maybeViral(s: GameState, rng: Rng, price: number, what: string): boolean {
  if (price < 150_000 || !rng.chance(within(0.2 + Math.log10(price / 150_000) * 0.25, 0, 0.9))) return false;
  const views = Math.round(Math.pow(price, 0.72) * (20 + rng.int(0, 40)));
  record(s, 'fame', `Photos of ${what} went viral, with ${formatCount(views)} views.`, { fame: Math.round(within(3 + Math.log10(price / 150_000) * 4, 3, 14)), happiness: 3 });
  return true;
}

export function orderVehicle(state: GameState, modelId: string, d: Design): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const model = modelById(modelId);
  if (!model) return fail('That model is not made any more.');
  if (state.age < 18) return fail('You need to be 18.');
  const price = vehiclePrice(model, d);
  if (state.money < price) return fail(`You need ${money(price - state.money)} more.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  const name = d.name.trim().slice(0, 28) || `${model.maker} ${model.name}`;
  s.money -= price;
  s.assets.push({
    id: `a${s.nextId++}`, kind: 'vehicle', catalogId: model.id, value: price,
    custom: { name, choices: d.choices, extras: d.extras, upkeep: Math.round(price * model.upkeepShare), happiness: model.happiness },
  });
  const joy = s.usedThisYear.includes('bought:vehicle') ? 0 : model.happiness;
  s.usedThisYear.push('bought:vehicle');
  const message = `You took delivery of your ${model.maker} ${model.name}${d.name.trim() ? `, "${name}"` : ''}, for ${money(price)}.`;
  record(s, 'money', message, joy ? { happiness: joy } : {});
  const viral = maybeViral(s, rng, price, `your ${model.name}`);
  s.rng = rng.seed;
  return done(s, viral ? `${message} It went viral.` : message);
}

export function buildHouse(state: GameState, assetId: string, d: Design): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  const land = state.assets.find((a) => a.id === assetId);
  if (!land || !isLand(land)) return fail('You need an empty plot to build on.');
  const price = housePrice(land.catalogId, d);
  if (state.money < price) return fail(`You need ${money(price - state.money)} more.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  const a = s.assets.find((x) => x.id === assetId)!;
  const name = d.name.trim().slice(0, 28) || 'The new house';
  const happiness = Math.round(within(6 + Math.log10(price / 50_000) * 6, 5, 20));
  s.money -= price;
  a.value += price;
  a.custom = { name, choices: d.choices, extras: d.extras, size: within(d.size ?? 80, 60, plotById(a.catalogId)!.max), upkeep: Math.round(a.value * (d.extras.includes('solar') ? 0.011 : 0.014)), happiness };
  const message = `You built ${name} on your ${assetById(a.catalogId).name.toLowerCase()} for ${money(price)}.`;
  record(s, 'milestone', message, { happiness });
  const viral = maybeViral(s, rng, price, name);
  s.rng = rng.seed;
  return done(s, viral ? `${message} It went viral.` : message);
}

export const POSTS = [
  { id: 'day', label: 'Share an ordinary day', minWorth: 0, reach: 1, risk: 0.04 },
  { id: 'opinion', label: 'Post a strong opinion', minWorth: 0, reach: 3, risk: 0.35 },
  { id: 'flex', label: 'Show off what you own', minWorth: 250_000, reach: 4, risk: 0.18 },
  { id: 'give', label: 'Give $50,000 to a stranger', minWorth: 500_000, reach: 6, risk: 0.05 },
] as const;

export function post(state: GameState, id: (typeof POSTS)[number]['id']): ActionResult {
  const kind = POSTS.find((p) => p.id === id)!;
  const reason = blocked(state, `post:${id}`);
  if (reason) return fail(reason);
  if (state.age < 13) return fail('You need to be 13.');
  if (id === 'give' && state.money < 50_000) return fail('You need $50,000 in cash.');
  if (netWorth(state) < kind.minWorth) return fail(`Come back when you are worth ${money(kind.minWorth)}.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push(`post:${id}`);
  const cost = id === 'give' ? { money: -50_000 } : {};
  let message: string;
  if (rng.chance(kind.risk)) {
    message = rng.pick(['Your post was screenshotted, cropped and hated for a week.', 'Your post annoyed people you have never met.']);
    record(s, 'fame', message, { ...cost, happiness: -5, fame: 1, approval: -4 });
  } else {
    // Posting alone stops working once people know you.
    const fame = Math.round(rng.int(0, kind.reach) * Math.max(0, 1 - s.fame / 60));
    message = `Your post reached ${formatCount(Math.round(followers(s) * (0.6 + rng.next()) + 40))} people.`;
    record(s, 'fame', message, { ...cost, happiness: 2, ...(fame ? { fame } : {}), ...(id === 'give' ? { approval: 2 } : {}) });
  }
  s.rng = rng.seed;
  return done(s, message);
}

// The rich list

export const canMeet = (s: GameState) => netWorth(s) >= 1_000_000 || s.fame >= 25 || s.office !== null;

export function meetTycoon(state: GameState, id: string): ActionResult {
  const reason = blocked(state, `tycoon:${id}`);
  if (reason) return fail(reason);
  if (state.age < 18) return fail('You need to be 18.');
  if (!canMeet(state)) return fail('Their office did not reply. Be worth $1M, reach 25 fame, or win office first.');
  const s = clone(state);
  const t = s.world.tycoons.find((x) => x.id === id);
  if (!t) return fail('They are no longer on the list.');
  t.met = true;
  t.closeness = clamp(12 + s.fame / 8 + (s.office ? 10 : 0));
  const message = `You met ${t.name} at a dinner where nobody ate.`;
  record(s, 'fame', message, { happiness: 3, fame: 1 });
  return done(s, message);
}

export function talkToTycoon(state: GameState, id: string, topic: Topic): ActionResult {
  const reason = blocked(state, `tycoon:${id}`);
  if (reason) return fail(reason);
  const s = clone(state);
  const t = s.world.tycoons.find((x) => x.id === id);
  if (!t?.met) return fail('You have not met yet.');
  const rng = new Rng(s.rng);
  s.usedThisYear.push(`tycoon:${id}`);
  const words = TOPICS.find((x) => x.id === topic)!;
  const liked = t.likes === topic || rng.chance(0.25);
  t.closeness = clamp(t.closeness + (liked ? rng.int(12, 20) : rng.int(-2, 4)));
  const first = t.name.replace('Sir ', '').split(' ')[0];
  const message = `You and ${first} ${liked ? words.good : words.flat}.`;
  record(s, 'fame', message, liked ? { happiness: 3, ...(topic === 'business' ? { smarts: 2 } : {}) } : {});
  s.rng = rng.seed;
  return done(s, message);
}

export function pitchTycoon(state: GameState, id: string, ventureId: string): ActionResult {
  const reason = blocked(state, `pitch:${id}`);
  if (reason) return fail(reason);
  const s = clone(state);
  const t = s.world.tycoons.find((x) => x.id === id);
  const v = s.ventures.find((x) => x.id === ventureId);
  if (!t?.met || !v) return fail('You have not met yet.');
  if (v.ticker) return fail('Investors can buy a listed company on the market.');
  if (v.ownership < 0.4) return fail('You have already sold too much of it.');
  s.usedThisYear.push(`pitch:${id}`);
  const rng = new Rng(s.rng);
  const yes = rng.chance(within(t.closeness / 110 + v.reputation / 400 + (v.profit > 0 ? 0.1 : -0.15), 0.02, 0.9));
  s.rng = rng.seed;
  if (!yes) return done(s, `${t.name} listened, then said no.`);
  const amount = Math.max(50_000, Math.round(v.value * 0.25));
  v.cash += amount;
  v.value += amount;
  v.ownership = Math.round(v.ownership * 0.85 * 1000) / 1000;
  const message = `${t.name} put ${money(amount)} into ${v.name} for a 15% share.`;
  record(s, 'business', message, { fame: 2, happiness: 5 });
  return done(s, message);
}

export const OFFERS = [1.1, 1.3, 1.6] as const;
export const offerChance = (closeness: number, premium: number) => within((premium - 1.05) * 1.1 + closeness / 160, 0.02, 0.95);

export function buyCompany(state: GameState, companyId: string, premium: number): ActionResult {
  const reason = blocked(state, `offer:${companyId}`);
  if (reason) return fail(reason);
  if (playerGoverns(state)) return fail('Presidents cannot buy companies.');
  if (!state.holdingName) return fail('Set up a holding company first. It is what buys other companies.');
  if (state.ventures.some((v) => v.id === companyId)) return fail('You already run it.');
  const company = state.world.companies.find((c) => c.id === companyId);
  if (!company) return fail('That company is no longer listed.');
  const owner = state.world.tycoons.find((t) => t.id === company.ownerId);
  if (owner && !owner.met) return fail(`Meet ${owner.name} first.`);
  const price = Math.round(company.price * SHARES * premium);
  if (state.money < price) return fail(`You need ${money(price - state.money)} more.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push(`offer:${companyId}`);
  const yes = rng.chance(offerChance(owner?.closeness ?? 45, premium));
  s.rng = rng.seed;
  if (!yes) {
    const t = s.world.tycoons.find((x) => x.id === owner?.id);
    if (t && premium < 1.3) t.closeness = clamp(t.closeness - 6);
    return done(s, `${owner ? owner.name : `The board of ${company.name}`} turned down ${money(price)}.`);
  }
  s.money -= price;
  const seller = s.world.tycoons.find((t) => t.id === owner?.id);
  if (seller) seller.fortune += Math.round(price * 0.6);
  takeOver(s, companyId);
  const message = `${s.holdingName} bought ${company.name} for ${money(price)}.`;
  record(s, 'milestone', message, { fame: 8, happiness: 10 });
  addNews(s.world, message);
  return done(s, message);
}

export function advanceFame(s: GameState, rng: Rng) {
  const rank = richList(s).findIndex((r) => r.you);
  if (rank < s.world.tycoons.length && netWorth(s) > 0 && !s.flags.includes('rich-list')) {
    s.flags.push('rich-list');
    record(s, 'fame', `You entered the rich list at number ${rank + 1}. Your phone has not stopped.`, { fame: 12, happiness: 6 });
  }
  if (rank === 0 && !s.flags.includes('richest')) {
    s.flags.push('richest');
    record(s, 'milestone', 'You are now the richest person on the list.', { fame: 15, happiness: 8 });
  }
  const floor = s.office?.role === 'president' ? 60 : rank < s.world.tycoons.length ? 25 : 0;
  if (s.fame > floor) s.fame = clamp(Math.max(floor, s.fame - rng.int(0, s.fame > 50 ? 3 : 2)));
}
