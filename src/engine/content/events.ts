import type { Effects, EventKind, GameState } from '../types.ts';

export interface EventChoice {
  label: string;
  outcome: string;
  effects: Effects;
}

export interface EventDefinition {
  id: string;
  kind: EventKind;
  minAge: number;
  maxAge: number;
  text: string;
  /** Shown on the choice sheet. */
  title?: string;
  effects?: Effects;
  choices?: EventChoice[];
  /** Repeatable events can happen in more than one year. */
  repeat?: boolean;
  when?: (state: GameState) => boolean;
}

const employed = (s: GameState) => s.job !== null;
const owns = (kind: string) => (s: GameState) => s.assets.some((a) => a.kind === kind);

export const EVENTS: EventDefinition[] = [
  // Early years
  { id: 'first-word', kind: 'milestone', minAge: 1, maxAge: 2, text: 'You said your first word. It was "no".', effects: { smarts: 2 } },
  { id: 'first-steps', kind: 'milestone', minAge: 1, maxAge: 2, text: 'You took four steps and sat down, satisfied.', effects: { health: 2 } },
  { id: 'imaginary', kind: 'life', minAge: 3, maxAge: 6, text: 'You had an imaginary friend who was blamed for everything.', effects: { happiness: 3 } },
  { id: 'chickenpox', kind: 'health', minAge: 3, maxAge: 9, text: 'You caught chickenpox and missed two weeks of everything.', effects: { health: -5, happiness: -2 } },
  { id: 'stray-cat', kind: 'life', minAge: 5, maxAge: 11, title: 'A stray cat', text: 'A thin grey cat has followed you home.', choices: [
    { label: 'Ask to keep it', outcome: 'You asked so many times that they gave in. The cat sleeps on your bed.', effects: { happiness: 7 } },
    { label: 'Find its owner', outcome: 'You put up posters. The owner cried and gave you $20.', effects: { smarts: 2, happiness: 3, money: 20 } },
  ] },
  { id: 'spelling', kind: 'education', minAge: 7, maxAge: 11, text: 'You came second in the school spelling contest.', effects: { smarts: 3, happiness: 1 } },
  { id: 'broken-arm', kind: 'health', minAge: 6, maxAge: 13, text: 'You fell out of a tree and broke your arm. Everyone signed the cast.', effects: { health: -6, happiness: 1 } },
  { id: 'found-wallet', kind: 'life', minAge: 8, maxAge: 16, title: 'A lost wallet', text: 'There is a wallet on the bus seat with $80 in it.', choices: [
    { label: 'Hand it in', outcome: 'The driver called you honest in front of the whole bus.', effects: { happiness: 5 } },
    { label: 'Keep the cash', outcome: 'You kept the money and thought about it for weeks.', effects: { money: 80, happiness: -4 } },
  ] },

  // Teens
  { id: 'school-play', kind: 'education', minAge: 12, maxAge: 17, title: 'The school play', text: 'The drama teacher wants you for the lead.', choices: [
    { label: 'Take the part', outcome: 'You forgot one line and nobody noticed. The applause was real.', effects: { happiness: 7, looks: 2 } },
    { label: 'Work backstage', outcome: 'You ran the lights and learned how everything worked.', effects: { smarts: 4 } },
  ] },
  { id: 'exam-week', kind: 'education', minAge: 14, maxAge: 17, title: 'Exam week', text: 'Your exams start on Monday. Your friends are going to the coast.', choices: [
    { label: 'Stay and study', outcome: 'You studied all weekend and your results showed it.', effects: { smarts: 7, happiness: -3 } },
    { label: 'Go to the coast', outcome: 'It was the best weekend of the year. Your results were less good.', effects: { happiness: 8, smarts: -3 } },
  ] },
  { id: 'braces', kind: 'health', minAge: 12, maxAge: 15, text: 'You got braces. Soup was a theme this year.', effects: { looks: 4, happiness: -2 } },
  { id: 'guitar', kind: 'life', minAge: 13, maxAge: 19, text: 'You learned four chords and played them constantly.', effects: { happiness: 4, smarts: 1 } },

  // Adult life
  { id: 'friend-loan', kind: 'money', minAge: 20, maxAge: 60, title: 'A friend needs money', text: 'An old friend asks to borrow $1,000.', when: (s) => s.money >= 1000, choices: [
    { label: 'Lend it', outcome: 'You lent the money. It came back in pieces, but it came back.', effects: { money: -200, happiness: 5 } },
    { label: 'Say no', outcome: 'You said no. The calls got shorter after that.', effects: { happiness: -4 } },
  ] },
  { id: 'overtime', kind: 'career', minAge: 18, maxAge: 64, title: 'A big project', text: 'Your manager asks you to lead a project that will eat your weekends.', when: employed, repeat: true, choices: [
    { label: 'Lead it', outcome: 'The project shipped. You got a bonus and slept for two days.', effects: { money: 3000, happiness: -5, health: -2, smarts: 2 } },
    { label: 'Protect your weekends', outcome: 'You kept your weekends and used every one of them.', effects: { happiness: 5 } },
  ] },
  { id: 'burst-pipe', kind: 'money', minAge: 18, maxAge: 99, text: 'A pipe burst in the night and flooded the kitchen.', when: owns('property'), repeat: true, effects: { money: -1800, happiness: -4 } },
  { id: 'parking', kind: 'money', minAge: 18, maxAge: 90, text: 'You collected three parking fines in one month.', when: owns('vehicle'), effects: { money: -240, happiness: -2 } },
  { id: 'tax-refund', kind: 'money', minAge: 20, maxAge: 70, text: 'A tax refund arrived that you had completely forgotten about.', when: employed, repeat: true, effects: { money: 900, happiness: 3 } },
  { id: 'marathon', kind: 'health', minAge: 22, maxAge: 55, title: 'City marathon', text: 'There is one place left in the city marathon.', choices: [
    { label: 'Sign up', outcome: 'You finished in just under five hours and could not use stairs for a week.', effects: { health: 6, happiness: 6 } },
    { label: 'Cheer from the side', outcome: 'You held a sign and shouted at strangers. It was lovely.', effects: { happiness: 3 } },
  ] },
  { id: 'flu', kind: 'health', minAge: 18, maxAge: 99, text: 'A bad flu kept you in bed for ten days.', repeat: true, effects: { health: -6, happiness: -2 } },
  { id: 'reunion', kind: 'life', minAge: 28, maxAge: 50, text: 'You went to a school reunion. Everybody looked surprised to be old.', effects: { happiness: 4 } },
  { id: 'garden', kind: 'life', minAge: 35, maxAge: 85, text: 'You grew tomatoes and gave them to everyone you know.', effects: { happiness: 4, health: 1 } },
  { id: 'back-pain', kind: 'health', minAge: 40, maxAge: 80, text: 'Your back went while you were picking up a sock.', effects: { health: -5, happiness: -3 } },
  { id: 'inheritance', kind: 'money', minAge: 35, maxAge: 70, text: 'A distant aunt left you some money and a very ugly lamp.', effects: { money: 12000, happiness: 2 } },

  // Later life
  { id: 'memoir', kind: 'life', minAge: 65, maxAge: 95, title: 'Your story', text: 'A local writer wants to record your memories.', choices: [
    { label: 'Tell everything', outcome: 'You talked for eleven afternoons. The book is on a shelf in the library.', effects: { happiness: 9 } },
    { label: 'Keep some secrets', outcome: 'You told the good parts and kept the best one to yourself.', effects: { happiness: 5, smarts: 1 } },
  ] },
  { id: 'chess', kind: 'life', minAge: 62, maxAge: 99, text: 'You became feared at the chess tables in the park.', effects: { smarts: 3, happiness: 4 } },
  { id: 'hip', kind: 'health', minAge: 68, maxAge: 99, text: 'You had a hip replaced and were walking within the month.', effects: { health: -6, money: -1500 } },
];

export const eventById = (id: string): EventDefinition => {
  const event = EVENTS.find((e) => e.id === id);
  if (!event) throw new Error(`Unknown event: ${id}`);
  return event;
};
