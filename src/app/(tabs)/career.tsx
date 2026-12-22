import { Text } from 'react-native';
import { Button, Card, LinkRow, Row, Screen, Section } from '@/components/ui.tsx';
import { CAREERS, careerById } from '@/engine/content/careers.ts';
import { UNIVERSITY_COST, applyForJob, careerBlock, enrolUniversity, quitJob } from '@/engine/engine.ts';
import { formatMoney, occupation, salary } from '@/engine/selectors.ts';
import { useGame } from '@/store/gameStore.ts';
import { space, type } from '@/theme/index.ts';

export default function CareerScreen() {
  const life = useGame((g) => g.life);
  const act = useGame((g) => g.act);
  if (!life) return null;
  const canStudy = life.alive && life.education === 'secondary' && life.universityYearsLeft === 0 && life.age < 65;
  const others = CAREERS.filter((c) => c.id !== life.job?.careerId);
  const ladder = life.job ? careerById(life.job.careerId).levels : [];
  const next = life.job ? ladder[life.job.level + 1] : undefined;

  return (
    <Screen title="Career">
      <Card style={{ gap: space.s }}>
        <Text style={type.heading}>{occupation(life)}</Text>
        {life.job ? (
          <>
            <Text style={type.body}>{formatMoney(salary(life))} a year, before tax.</Text>
            <Text style={type.small}>{next ? `Next step: ${next.title.toLowerCase()}, ${formatMoney(next.salary)}. Smarts speed up promotion.` : 'You are at the top of this ladder.'}</Text>
            <Button label="Resign" tone="danger" onPress={() => act(quitJob)} />
          </>
        ) : (
          <Text style={type.body}>
            {!life.alive ? 'This working life is over.' : life.universityYearsLeft > 0 ? `${life.universityYearsLeft} ${life.universityYearsLeft === 1 ? 'year' : 'years'} until you graduate.` : life.age < 16 ? 'Work opens at 16. For now, school is the job.' : 'You are not working at the moment.'}
          </Text>
        )}
      </Card>

      {canStudy && (
        <Section title="Education">
          <Card style={{ paddingVertical: 4 }}>
            <Row last icon="school" title="University" detail={`Four years, ${formatMoney(UNIVERSITY_COST)} loan. Needs 35 smarts.${life.job ? ' You would leave your job.' : ''}`}>
              <Button label="Enrol" disabled={life.stats.smarts < 35} onPress={() => act(enrolUniversity)} />
            </Row>
          </Card>
        </Section>
      )}

      <Section title="Work for yourself">
        <Card style={{ paddingVertical: 4 }}>
          <LinkRow icon="storefront" title="Business" detail="Found, grow and list companies" href="/business" />
          <LinkRow last icon="flag" title="Politics" detail="Run for mayor, MP or president" href="/politics" />
        </Card>
      </Section>

      <Section title="Openings">
        <Card style={{ paddingVertical: 4 }}>
          {others.map((c, i) => {
            const reason = careerBlock(life, c.id);
            const tried = life.usedThisYear.includes(`apply:${c.id}`);
            const first = c.levels[0]!;
            return (
              <Row key={c.id} last={i === others.length - 1} icon={c.icon} title={first.title} detail={reason ?? (tried ? 'Applied this year' : `${formatMoney(first.salary)} a year`)}>
                {!reason && <Button label="Apply" accessibilityLabel={`Apply for ${first.title}`} disabled={tried || !life.alive} onPress={() => act((s) => applyForJob(s, c.id))} />}
              </Row>
            );
          })}
        </Card>
      </Section>
    </Screen>
  );
}
