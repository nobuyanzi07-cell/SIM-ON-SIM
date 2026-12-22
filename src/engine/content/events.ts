import type { Effects, EventKind, GameState } from '../types.ts';

export interface EventChoice {
  label: string;
  outcome: string;
  /** Remembered for the rest of the life, so later events can follow from it. */
  flag?: string;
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
  priority?: boolean;
  when?: (state: GameState) => boolean;
}

const employed = (s: GameState) => s.job !== null;
const has = (flag: string) => (s: GameState) => s.flags.includes(flag);
const president = (s: GameState) => s.office?.role === 'president';
const inOffice = (s: GameState) => s.office !== null;
const runsCompany = (s: GameState) => s.ventures.length > 0;
const parent = (s: GameState) => s.people.some((p) => p.relation === 'child' && p.alive && p.age < 18);
const owns = (kind: string) => (s: GameState) => s.assets.some((a) => a.kind === kind);

export const EVENTS: EventDefinition[] = [
  // Early years
  { id: 'first-word', kind: 'milestone', minAge: 1, maxAge: 2, text: 'You said your first word. It was "no".', effects: { smarts: 2 } },
  { id: 'first-steps', kind: 'milestone', minAge: 1, maxAge: 2, text: 'You took four steps and sat down, satisfied.', effects: { health: 2 } },
  { id: 'imaginary', kind: 'life', minAge: 3, maxAge: 6, text: 'You had an imaginary friend who was blamed for everything.', effects: { happiness: 3 } },
  { id: 'chickenpox', kind: 'health', minAge: 3, maxAge: 9, text: 'You caught chickenpox and missed two weeks of everything.', effects: { health: -5, happiness: -2 } },
  { id: 'stray-cat', kind: 'life', minAge: 5, maxAge: 11, title: 'A stray cat', text: 'A thin grey cat has followed you home.', choices: [
    { label: 'Ask to keep it', outcome: 'You asked so many times that they gave in. The cat sleeps on your bed.', flag: 'cat', effects: { happiness: 7 } },
    { label: 'Find its owner', outcome: 'You put up posters. The owner cried and gave you $20.', effects: { smarts: 2, happiness: 3, money: 20 } },
  ] },
  { id: 'spelling', kind: 'education', minAge: 7, maxAge: 11, text: 'You came second in the school spelling contest.', effects: { smarts: 3, happiness: 1 } },
  { id: 'broken-arm', kind: 'health', minAge: 6, maxAge: 13, text: 'You fell out of a tree and broke your arm. Everyone signed the cast.', effects: { health: -6, happiness: 1 } },
  { id: 'found-wallet', kind: 'life', minAge: 8, maxAge: 16, title: 'A lost wallet', text: 'There is a wallet on the bus seat with $80 in it.', choices: [
    { label: 'Hand it in', outcome: 'The driver called you honest in front of the whole bus.', flag: 'honest', effects: { happiness: 5 } },
    { label: 'Keep the cash', outcome: 'You kept the money and thought about it for weeks.', effects: { money: 80, happiness: -4 } },
  ] },

  // Teens
  { id: 'school-play', kind: 'education', minAge: 12, maxAge: 17, title: 'The school play', text: 'The drama teacher wants you for the lead.', choices: [
    { label: 'Take the part', outcome: 'You forgot one line and nobody noticed. The applause was real.', flag: 'actor', effects: { happiness: 7, looks: 2 } },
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
    { label: 'Lend it', outcome: 'You lent the money. You did not write it down.', flag: 'lent', effects: { money: -1000, happiness: 5 } },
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
  // Stories that remember earlier choices
  { id: 'cat-kittens', kind: 'life', minAge: 8, maxAge: 20, when: has('cat'), priority: true, title: 'The cat again', text: 'The grey cat has had four kittens in your wardrobe.', choices: [
    { label: 'Keep one more', outcome: 'You kept the smallest one. Now there are two on the bed.', effects: { happiness: 5 } },
    { label: 'Find homes for all four', outcome: 'You interviewed each family. You were strict.', effects: { smarts: 3 } },
  ] },
  { id: 'honest-job', kind: 'money', minAge: 18, maxAge: 40, when: has('honest'), priority: true, text: 'The owner of that lost wallet recognised you, years later, and paid for your dinner and much more.', effects: { money: 2500, happiness: 6 } },
  { id: 'loan-back', kind: 'money', minAge: 21, maxAge: 75, when: has('lent'), priority: true, text: 'The friend you once lent $1,000 sold a business and sent you $10,000. The note said "interest".', effects: { money: 10000, happiness: 8 } },
  { id: 'film-role', kind: 'fame', minAge: 18, maxAge: 45, when: has('actor'), priority: true, title: 'A film role', text: 'A director remembers you from the school play and offers a small part.', choices: [
    { label: 'Take it', outcome: 'You had six lines. One of them became a joke everybody quotes.', effects: { fame: 10, money: 8000, happiness: 6 } },
    { label: 'Turn it down', outcome: 'You said no. You watched the film twice.', effects: { happiness: -2 } },
  ] },

  // Family
  { id: 'school-call', kind: 'family', minAge: 24, maxAge: 65, when: parent, title: 'The school called', text: 'Your child has started a sweet shop in the playground and undercut the canteen.', choices: [
    { label: 'Tell them to stop', outcome: 'They stopped, and asked what a licence costs.', effects: { happiness: 2 } },
    { label: 'Help with the books', outcome: 'You taught them profit and loss at the kitchen table.', effects: { happiness: 7, smarts: 1 } },
  ] },
  { id: 'recital', kind: 'family', minAge: 24, maxAge: 65, when: parent, text: 'Your child played one song at the school concert. You filmed your own thumb.', effects: { happiness: 6 } },

  // Business
  { id: 'poach', kind: 'business', minAge: 18, maxAge: 99, when: runsCompany, repeat: true, title: 'A rival calls', text: 'A rival is trying to hire away your best people.', choices: [
    { label: 'Pay them to stay', outcome: 'You paid bonuses out of your own pocket. Nobody left.', effects: { money: -12000, happiness: 2 } },
    { label: 'Let them go', outcome: 'Two people left. One came back within a month.', effects: { happiness: -4 } },
  ] },
  { id: 'magazine', kind: 'fame', minAge: 18, maxAge: 99, when: runsCompany, title: 'Cover story', text: 'A business magazine wants you on the cover.', choices: [
    { label: 'Do the shoot', outcome: 'They photographed you looking out of a window for five hours.', effects: { fame: 9, happiness: 4 } },
    { label: 'Send the team instead', outcome: 'The team had it framed for every floor.', effects: { fame: 2, happiness: 6 } },
  ] },

  // Office
  { id: 'pothole', kind: 'politics', minAge: 25, maxAge: 99, when: (s) => s.office?.role === 'mayor', title: 'The pothole', text: 'A pothole on Main Street now has its own fan page.', choices: [
    { label: 'Fill it yourself', outcome: 'You turned up with a shovel. The clip was everywhere.', effects: { approval: 7, fame: 4 } },
    { label: 'Follow the process', outcome: 'It was fixed in fourteen months, exactly as scheduled.', effects: { approval: -3 } },
  ] },
  { id: 'gift', kind: 'politics', minAge: 25, maxAge: 99, when: inOffice, priority: true, title: 'A generous gift', text: 'A contractor offers you $80,000 "for the family". There is a road contract next week.', choices: [
    { label: 'Report it', outcome: 'You reported it. The contractor lost the contract and you gained some trust.', effects: { approval: 8 } },
    { label: 'Take it', outcome: 'You took the money. Three people know.', flag: 'bribe', effects: { money: 80000, happiness: -4 } },
  ] },
  { id: 'gift-found', kind: 'politics', minAge: 25, maxAge: 99, when: (s) => s.office !== null && s.flags.includes('bribe'), priority: true, text: 'A newspaper published the contractor\u2019s ledger. Your name is on page two.', effects: { approval: -30, happiness: -12, money: -120000, fame: 6 } },
  { id: 'drought', kind: 'politics', minAge: 35, maxAge: 99, when: president, repeat: true, priority: true, title: 'Drought', text: 'The rains have failed in the north and food prices are climbing.', choices: [
    { label: 'Fund full relief', outcome: 'Trucks reached every district within two weeks. The bill was enormous.', effects: { approval: 9, countryDebt: 4 } },
    { label: 'Release grain reserves', outcome: 'The reserves covered most of it. Prices settled by winter.', effects: { approval: 3, growth: -0.3 } },
    { label: 'Leave it to the market', outcome: 'Prices doubled before they fell. People remember who said to wait.', effects: { approval: -12, growth: -0.6 } },
  ] },
  { id: 'strike', kind: 'politics', minAge: 35, maxAge: 99, when: president, repeat: true, priority: true, title: 'General strike', text: 'Teachers and nurses have walked out over pay.', choices: [
    { label: 'Meet their demands', outcome: 'You signed at four in the morning. Classrooms opened on Monday.', effects: { approval: 6, countryDebt: 2 } },
    { label: 'Hold the line', outcome: 'It lasted seven weeks. They went back without a deal.', effects: { approval: -8, growth: -0.7 } },
  ] },
  { id: 'trade-deal', kind: 'politics', minAge: 35, maxAge: 99, when: president, repeat: true, priority: true, title: 'A trade deal', text: 'Your neighbours want to drop tariffs. Local factories are nervous.', choices: [
    { label: 'Sign it', outcome: 'Exports jumped. Two old factories closed.', effects: { growth: 1.2, approval: -3 } },
    { label: 'Protect local factories', outcome: 'You kept the tariffs. The factories put up a banner with your face on it.', effects: { growth: -0.4, approval: 4 } },
  ] },
  { id: 'summit', kind: 'politics', minAge: 35, maxAge: 99, when: president, repeat: true, title: 'World summit', text: 'You have eleven minutes at the podium.', choices: [
    { label: 'Give the written speech', outcome: 'It was solid. Four countries nodded.', effects: { approval: 2, fame: 2 } },
    { label: 'Speak from the heart', outcome: 'You put the paper down. Half the hall stood up.', effects: { approval: 6, fame: 6 } },
  ] },

  // Fame
  { id: 'lookalike', kind: 'fame', minAge: 18, maxAge: 99, when: (s) => s.fame >= 35, text: 'You came third in a contest for people who look like you.', effects: { happiness: 5, fame: 2 } },
  { id: 'perfume', kind: 'fame', minAge: 18, maxAge: 85, when: (s) => s.fame >= 45 && !s.office, title: 'Your own perfume', text: 'A brand wants to sell a perfume with your name on it.', choices: [
    { label: 'Sign the deal', outcome: 'It smells of cedar and money. It sold out in a week.', effects: { money: 220000, fame: 4 } },
    { label: 'Say no', outcome: 'You said no. They called it "Almost" and sold it anyway.', effects: { happiness: 3 } },
  ] },
  { id: 'paparazzi', kind: 'fame', minAge: 18, maxAge: 99, when: (s) => s.fame >= 50, repeat: true, text: 'Photographers followed you to the dentist.', effects: { happiness: -5, fame: 1 } },

  // More ordinary life
  { id: 'tooth', kind: 'life', minAge: 5, maxAge: 8, text: 'You sold your own tooth for twice the usual rate.', effects: { money: 4, smarts: 2 } },
  { id: 'swim', kind: 'milestone', minAge: 5, maxAge: 12, text: 'You learned to swim by being braver than your cousin.', effects: { health: 3, happiness: 3 } },
  { id: 'haircut', kind: 'life', minAge: 9, maxAge: 17, text: 'You cut your own hair. The photos have been hidden.', effects: { looks: -5, smarts: 1 } },
  { id: 'bike-race', kind: 'life', minAge: 8, maxAge: 15, title: 'The hill race', text: 'The big kids dare you to race down the hill.', choices: [
    { label: 'Race them', outcome: 'You came second and lost some skin. Worth it.', effects: { happiness: 6, health: -3 } },
    { label: 'Time the race', outcome: 'You ran the stopwatch and everyone accused you of cheating.', effects: { smarts: 2 } },
  ] },
  { id: 'driving', kind: 'milestone', minAge: 18, maxAge: 24, text: 'You passed your driving test on the third try. The examiner hugged you.', effects: { happiness: 5 } },
  { id: 'side-gig', kind: 'money', minAge: 16, maxAge: 35, title: 'A side job', text: 'A neighbour will pay you to paint their fence. It is a very long fence.', choices: [
    { label: 'Paint it', outcome: 'It took nine days. You see that colour when you close your eyes.', effects: { money: 700, health: 1 } },
    { label: 'Hire a friend to do it', outcome: 'You kept a quarter and learned what margin means.', effects: { money: 175, smarts: 3 } },
  ] },
  { id: 'cooking', kind: 'life', minAge: 20, maxAge: 60, text: 'You finally got your grandmother\u2019s recipe right. The secret was more of everything.', effects: { happiness: 5 } },
  { id: 'night-sky', kind: 'life', minAge: 16, maxAge: 90, text: 'The power went out across the city and you saw the stars from your own street.', effects: { happiness: 4 } },
  { id: 'scam', kind: 'money', minAge: 22, maxAge: 85, title: 'A sure thing', text: 'A man in a very good suit promises to double $2,000 in a month.', when: (s) => s.money >= 2000, choices: [
    { label: 'Give him the money', outcome: 'The suit was rented. So was the office.', effects: { money: -2000, happiness: -6, smarts: 2 } },
    { label: 'Walk away', outcome: 'You walked away and saw him on the news in the spring.', effects: { smarts: 2, happiness: 2 } },
  ] },
  { id: 'language', kind: 'life', minAge: 25, maxAge: 75, text: 'You learned enough of a new language to argue about a taxi fare.', effects: { smarts: 4 } },
  { id: 'dance', kind: 'life', minAge: 60, maxAge: 95, text: 'You took up ballroom dancing and became a menace.', effects: { health: 4, happiness: 5 } },
];

export const eventById = (id: string): EventDefinition => {
  const event = EVENTS.find((e) => e.id === id);
  if (!event) throw new Error(`Unknown event: ${id}`);
  return event;
};
