/** Running for office and, as president, running the country. */
import { PLEDGES, ROLES } from './content/world.ts';
import { blocked, clone, done, fail, record, within } from './core.ts';
import { Rng } from './rng.ts';
import { country, fullName, money } from './selectors.ts';
import type { ActionResult, GameState, Pledge, Policy, Role } from './types.ts';
import { addNews, approvalTarget, marketReaction, movePrices } from './world.ts';

export const CAMPAIGNS = [2_000, 25_000, 250_000, 3_000_000] as const;

export function campaignBlock(s: GameState, role: Role): string | null {
  const r = ROLES[role];
  if (s.office?.role === role) return 'You hold this office.';
  if (s.office?.role === 'president') return 'You are the president.';
  if (role === 'mayor' && s.office) return 'You are already in Parliament.';
  if (s.age < r.minAge) return `Opens at age ${r.minAge}`;
  if (role === 'mp' && !s.pastOffices.includes('mayor') && s.fame < 35) return r.needs;
  if (role === 'president') {
    if (s.flags.includes('served-as-president')) return 'You have served your two terms.';
    if (!s.pastOffices.includes('mp') && s.fame < 70) return r.needs;
    if (s.world.yearsToElection > 1) return `Next election in ${s.world.yearsToElection - 1} ${s.world.yearsToElection === 2 ? 'year' : 'years'}`;
  }
  return null;
}

export function winChance(s: GameState, role: Role, spend: number): number {
  const experience = s.pastOffices.length * 0.12 + (s.office ? (s.office.approval - 50) / 200 : 0);
  const reach = Math.log10(1 + spend / 1000) * (role === 'mayor' ? 0.14 : role === 'mp' ? 0.11 : 0.09);
  return within(0.08 + ROLES[role].difficulty + s.fame / 180 + s.stats.smarts / 500 + s.stats.looks / 900 + experience + reach - Math.max(0, s.age - 70) * 0.02, 0.02, 0.92);
}

export function campaign(state: GameState, role: Role, spend: number, pledge: Pledge): ActionResult {
  const key = `campaign:${role}`;
  const reason = blocked(state, key) ?? campaignBlock(state, role);
  if (reason) return fail(reason);
  if (state.universityYearsLeft > 0) return fail('Finish university first.');
  if (state.money < spend) return fail(`You need ${money(spend)}.`);
  const s = clone(state);
  const rng = new Rng(s.rng);
  s.usedThisYear.push(key);
  s.money -= spend;
  const title = role === 'president' ? `President of ${country(s)}` : ROLES[role].title;
  const won = rng.chance(winChance(state, role, spend));
  s.rng = rng.seed;
  if (!won) {
    const message = `You ran for ${title} and lost. ${rng.pick(['The posters stayed up for months.', 'You conceded before midnight.', 'It was closer than anyone expected.'])}`;
    record(s, 'politics', message, { happiness: -6, fame: role === 'president' ? 6 : 2 });
    return done(s, message);
  }
  s.job = null;
  // A president's first year includes the election year itself, which keeps both clocks together.
  s.office = { role, yearsLeft: role === 'president' ? 6 : ROLES[role].years, terms: 1, approval: rng.int(52, 62), pledge };
  if (!s.pastOffices.includes(role)) s.pastOffices.push(role);
  const message = `You were elected ${title}. You promised ${PLEDGES.find((p) => p.id === pledge)!.label.toLowerCase()}.`;
  record(s, 'milestone', message, { happiness: 12, fame: role === 'president' ? 35 : role === 'mp' ? 10 : 6 });
  if (role === 'president') addNews(s.world, `${fullName(s)} is the new president.`);
  return done(s, message);
}

export function resign(state: GameState): ActionResult {
  const reason = blocked(state);
  if (reason) return fail(reason);
  if (!state.office) return fail('You do not hold office.');
  const s = clone(state);
  const message = `You stepped down as ${ROLES[state.office.role].title.toLowerCase()}.`;
  s.office = null;
  record(s, 'politics', message);
  return done(s, message);
}

const LIMITS = { incomeTax: [5, 60], companyTax: [5, 50], health: [1, 12], education: [1, 12], roads: [1, 10] } as const;
export type PolicyDial = keyof typeof LIMITS;
export const policyLimits = LIMITS;

export function passBudget(state: GameState, next: Policy): ActionResult {
  const reason = blocked(state, 'budget');
  if (reason) return fail(reason === blocked(state) ? reason : 'One budget a year. Age up to pass another.');
  if (!state.office || state.office.role !== 'president') return fail('Only the president can do that.');
  const s = clone(state);
  const before = s.world.policy;
  const policy: Policy = { ...next, laws: [...next.laws] };
  for (const dial of Object.keys(LIMITS) as PolicyDial[]) policy[dial] = within(Math.round(policy[dial] * 2) / 2, LIMITS[dial][0], LIMITS[dial][1]);
  if (JSON.stringify(policy) === JSON.stringify(before)) return fail('Nothing has changed.');
  s.usedThisYear.push('budget');
  const factor = marketReaction(before, policy);
  s.world.policy = policy;
  movePrices(s.world, factor);
  const taxRise = policy.incomeTax - before.incomeTax;
  const approval = Math.round(within(-taxRise * 0.8 + (policy.health - before.health) * 2 + (policy.education - before.education) * 1.5, -20, 15));
  const move = Math.round((factor - 1) * 1000) / 10;
  const market = move === 0 ? 'Markets did not move.' : `Markets ${move > 0 ? 'rose' : 'fell'} ${Math.abs(move)}%.`;
  const message = `Your budget passed: income tax ${policy.incomeTax}%, company tax ${policy.companyTax}%. ${market}`;
  record(s, 'politics', message, approval ? { approval } : {});
  addNews(s.world, message.replace('Your budget', 'The budget'));
  return done(s, message);
}

function keptPledge(s: GameState): boolean {
  const { policy, unemployment } = s.world;
  if (s.office?.pledge === 'taxes') return policy.incomeTax < 20;
  if (s.office?.pledge === 'services') return policy.health + policy.education > 10.5;
  return unemployment < 6;
}

export function advanceOffice(s: GameState, rng: Rng) {
  const o = s.office;
  if (!o) return;
  if (o.role === 'president') {
    const target = approvalTarget(s.world) + (keptPledge(s) ? 5 : -4);
    o.approval = Math.round(within(o.approval + (target - o.approval) * 0.45 + rng.int(-4, 4), 1, 99));
  } else o.approval = Math.round(within(o.approval + (52 - o.approval) * 0.15 + rng.int(-6, 6), 5, 95));
  o.yearsLeft -= 1;
  if (o.yearsLeft > 0) return;
  const title = ROLES[o.role].title.toLowerCase();
  if (o.role === 'president' && o.terms >= 2) {
    s.flags.push('served-as-president');
    s.office = null;
    record(s, 'milestone', `You left office after two terms with ${o.approval}% approval.`, { happiness: o.approval >= 50 ? 10 : -3 });
    return;
  }
  if (o.approval + rng.int(-10, 10) >= 48) {
    o.terms += 1;
    o.yearsLeft = ROLES[o.role].years;
    record(s, 'politics', `You were re-elected as ${title} with ${within(o.approval + rng.int(-3, 3), 41, 78)}% of the vote.`, { happiness: 8, fame: 3 });
  } else {
    s.office = null;
    record(s, 'politics', `You lost your seat as ${title}. Voters gave you ${o.approval}% approval.`, { happiness: -10 });
  }
}
