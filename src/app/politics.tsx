import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Chips, Stat, Stats, Stepper, Toggles } from '@/components/forms.tsx';
import { Button, Card, IconBadge, Meter, Screen, Section } from '@/components/ui.tsx';
import { LAWS, PLEDGES, ROLES } from '@/engine/content/world.ts';
import { CAMPAIGNS, campaign, campaignBlock, passBudget, policyLimits, resign, winChance, type PolicyDial } from '@/engine/politics.ts';
import { country, money, occupation } from '@/engine/selectors.ts';
import type { Pledge, Policy, Role } from '@/engine/types.ts';
import { approvalTarget, countryBudget, growthTarget, marketReaction } from '@/engine/world.ts';
import { useGame } from '@/store/gameStore.ts';
import { color, space, type } from '@/theme/index.ts';

const DIALS: { id: PolicyDial; label: string; detail: string; step: number }[] = [
  { id: 'incomeTax', label: 'Income tax', detail: 'Everyone pays it, including you', step: 1 },
  { id: 'companyTax', label: 'Company tax', detail: 'Moves share prices most', step: 1 },
  { id: 'health', label: 'Hospitals', detail: 'Share of the economy', step: 0.5 },
  { id: 'education', label: 'Schools', detail: 'Share of the economy', step: 0.5 },
  { id: 'roads', label: 'Roads and power', detail: 'Share of the economy', step: 0.5 },
];

function BudgetDesk() {
  const life = useGame((g) => g.life)!;
  const act = useGame((g) => g.act);
  const now = life.world.policy;
  const [draft, setDraft] = useState<Policy>(now);
  useEffect(() => setDraft(now), [now]);
  const done = life.usedThisYear.includes('budget');
  const budget = countryBudget(life.world, draft);
  const move = Math.round((marketReaction(now, draft) - 1) * 1000) / 10;
  const changed = JSON.stringify(draft) !== JSON.stringify(now);
  return (
    <Section title="The budget">
      <Card style={{ gap: space.s }}>
        {DIALS.map((d) => (
          <Stepper key={d.id} label={d.label} detail={d.detail} value={draft[d.id]} display={`${draft[d.id]}%`} step={d.step} min={policyLimits[d.id][0]} max={policyLimits[d.id][1]} disabled={done} onChange={(n) => setDraft({ ...draft, [d.id]: n })} />
        ))}
        <View style={{ height: space.s }} />
        <Toggles label="Laws" options={LAWS.map((l) => ({ id: l.id, label: l.name, detail: l.note }))} value={draft.laws} onChange={(laws) => { if (!done) setDraft({ ...draft, laws }); }} />
      </Card>
      <Card style={{ gap: space.l }}>
        <Text style={type.item}>What your advisers expect</Text>
        <Stats>
          <Stat label="Markets today" value={`${move > 0 ? '+' : ''}${move}%`} tone={move < 0 ? 'bad' : move > 0 ? 'good' : undefined} />
          <Stat label="Growth, in time" value={`${growthTarget(life.world, draft)}%`} tone={growthTarget(life.world, draft) < 0 ? 'bad' : undefined} />
          <Stat label="Approval, in time" value={`${Math.round(approvalTarget(life.world, draft))}%`} />
          <Stat label="Comes in" value={`${budget.income}%`} />
          <Stat label="Goes out" value={`${budget.spending}%`} />
          <Stat label={budget.balance < 0 ? 'Borrowed' : 'Left over'} value={`${Math.abs(budget.balance)}%`} tone={budget.balance < 0 ? 'bad' : 'good'} />
        </Stats>
        <Button label={done ? 'Budget passed this year' : 'Pass the budget'} disabled={done || !changed || !life.alive} onPress={() => act((s) => passBudget(s, draft))} />
        {changed && !done && <Button label="Undo changes" tone="plain" onPress={() => setDraft(now)} />}
      </Card>
    </Section>
  );
}

export default function PoliticsScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  const [spend, setSpend] = useState<number>(CAMPAIGNS[0]);
  const [pledge, setPledge] = useState<Pledge>('jobs');
  const [leaving, setLeaving] = useState(false);
  if (!life) return <Redirect href="/new-life" />;
  const w = life.world;
  const o = life.office;
  const roles = (Object.keys(ROLES) as Role[]).filter((r) => r !== o?.role);
  return (
    <Screen back title={o?.role === 'president' ? `Running ${country(life)}` : 'Politics'} subtitle={o ? occupation(life) : country(life)}>
      {o && (
        <Card style={{ gap: space.l }}>
          <Meter label="Approval" value={o.approval} tint={o.approval >= 50 ? color.good : color.bad} />
          <Stats>
            <Stat label="Next election" value={`${o.yearsLeft} ${o.yearsLeft === 1 ? 'year' : 'years'}`} />
            <Stat label="Term" value={String(o.terms)} />
            <Stat label="You promised" value={PLEDGES.find((p) => p.id === o.pledge)!.label.split(' ').slice(-1)[0]!} />
          </Stats>
        </Card>
      )}
      <Section title="The country">
        <Card style={{ gap: space.l }}>
          <Stats>
            <Stat label="Growth" value={`${w.growth}%`} tone={w.growth < 0 ? 'bad' : 'good'} />
            <Stat label="Unemployment" value={`${w.unemployment}%`} tone={w.unemployment > 9 ? 'bad' : undefined} />
            <Stat label="Inflation" value={`${w.inflation}%`} tone={w.inflation > 6 ? 'bad' : undefined} />
            <Stat label="Interest" value={`${w.interest}%`} />
            <Stat label="Income tax" value={`${w.policy.incomeTax}%`} />
            <Stat label="National debt" value={`${Math.round(w.countryDebt)}%`} tone={w.countryDebt > 100 ? 'bad' : undefined} />
          </Stats>
        </Card>
      </Section>

      {o?.role === 'president' && <BudgetDesk />}

      {o?.role !== 'president' && (
        <Section title="Run for office">
          <Card style={{ gap: space.l }}>
            <Chips label="Campaign budget" options={CAMPAIGNS.map((n) => ({ id: n as number, label: money(n), disabled: n > life.money }))} value={spend} onChange={setSpend} />
            <Chips label="Your promise" options={PLEDGES} value={pledge} onChange={setPledge} />
          </Card>
          {roles.map((role) => {
            const reason = campaignBlock(life, role);
            const ran = life.usedThisYear.includes(`campaign:${role}`);
            return (
              <Card key={role} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                <IconBadge name={ROLES[role].icon} />
                <View style={{ flex: 1 }}>
                  <Text style={type.item}>{ROLES[role].title}</Text>
                  <Text style={type.small}>{reason ?? (ran ? 'You ran this year' : `${Math.round(winChance(life, role, spend) * 100)}% chance, ${money(ROLES[role].salary)} a year`)}</Text>
                </View>
                {!reason && <Button label="Run" accessibilityLabel={`Run for ${ROLES[role].title}`} disabled={ran || !life.alive || life.money < spend} onPress={() => act((s) => campaign(s, role, spend, pledge))} />}
              </Card>
            );
          })}
        </Section>
      )}

      {w.news.length > 0 && (
        <Section title="In the news">
          <Card style={{ gap: space.m }}>{w.news.slice(0, 5).map((n, i) => <Text key={i} style={type.body}>{n}</Text>)}</Card>
        </Section>
      )}
      {o && (leaving ? (
        <Card style={{ gap: space.m }}>
          <Text style={type.body}>Step down now? You would have to win an election to come back.</Text>
          <Button label="Step down" tone="danger" onPress={() => { setLeaving(false); act(resign); }} />
          <Button label="Stay" tone="plain" onPress={() => setLeaving(false)} />
        </Card>
      ) : <Button label="Step down" tone="danger" disabled={!life.alive} onPress={() => setLeaving(true)} />)}
    </Screen>
  );
}
