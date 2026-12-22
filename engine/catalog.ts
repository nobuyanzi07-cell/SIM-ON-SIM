// Every career in the game, as data. Add a line to add a career.
import type { Aptitude } from "./engine";

export type Field =
  | "medicine" | "law" | "business" | "finance" | "politics" | "entertainment" | "sports" | "technology" | "engineering"
  | "aviation" | "construction" | "realEstate" | "journalism" | "education" | "military" | "agriculture" | "hospitality"
  | "science" | "publicSafety" | "design" | "transport" | "social";
/** How you follow the career. Most are jobs, some have a whole system of their own. */
export type Path = "job" | "music" | "football" | "coach" | "clubOwner" | "politics" | "screen" | "space" | "fund";

export interface Career {
  id: string; name: string; field: Field; path: Path;
  start: number; top: number; // yearly pay at the bottom and top of the ladder
  apt: Aptitude[];
  subjects: string[]; level: number; // 0 school, 1 certificate, 2 diploma, 3 degree, 4 master's, 5 doctorate or professional degree
  licence?: string; licenceFrom: number; // rung where the licence becomes compulsory
}

export const LADDERS: Record<Field, string[]> = {
  medicine: ["Trainee {x}", "{x}", "Senior {x}", "Consultant {x}", "Head {x}", "Chief of Medicine"],
  law: ["Junior {x}", "{x}", "Senior {x}", "Partner-track {x}", "Lead {x}", "Head of Chambers"],
  business: ["Junior {x}", "{x}", "Senior {x}", "Director, {x}", "Vice President", "Chief Executive"],
  finance: ["{x} Analyst Trainee", "{x}", "Senior {x}", "Director, {x}", "Managing Director", "Chief Financial Officer"],
  politics: ["Assistant {x}", "{x}", "Senior {x}", "Principal {x}", "Chief {x}", "Permanent Secretary"],
  entertainment: ["Assistant {x}", "{x}", "Established {x}", "Leading {x}", "Renowned {x}"],
  sports: ["Prospect {x}", "{x}", "First-choice {x}", "Star {x}", "Legendary {x}"],
  technology: ["Junior {x}", "{x}", "Senior {x}", "Lead {x}", "Principal {x}", "Chief Technology Officer"],
  engineering: ["Graduate {x}", "{x}", "Senior {x}", "Principal {x}", "Engineering Director"],
  aviation: ["Cadet {x}", "{x}", "Senior {x}", "Chief {x}", "Director of Flight Operations"],
  construction: ["Apprentice {x}", "{x}", "Master {x}", "Site Foreman", "Construction Director"],
  realEstate: ["Trainee {x}", "{x}", "Senior {x}", "Lead {x}", "Regional Director"],
  journalism: ["Trainee {x}", "{x}", "Senior {x}", "Section Editor", "Editor in Chief"],
  education: ["Trainee {x}", "{x}", "Senior {x}", "Head of Department", "Principal"],
  military: ["Recruit, {x}", "Corporal, {x}", "Lieutenant, {x}", "Major, {x}", "Colonel, {x}", "General"],
  agriculture: ["Hand, {x}", "{x}", "Senior {x}", "Estate Manager", "Agricultural Director"],
  hospitality: ["Trainee {x}", "{x}", "Senior {x}", "Head {x}", "General Manager"],
  science: ["Research Assistant, {x}", "{x}", "Senior {x}", "Principal {x}", "Institute Director"],
  publicSafety: ["Cadet {x}", "{x}", "Sergeant, {x}", "Inspector, {x}", "Commissioner"],
  design: ["Junior {x}", "{x}", "Senior {x}", "Art Director", "Creative Director"],
  transport: ["Trainee {x}", "{x}", "Senior {x}", "Depot Manager", "Operations Director"],
  social: ["Assistant {x}", "{x}", "Senior {x}", "Service Manager", "Programme Director"],
};

// name ; start pay in thousands ; top pay ; aptitudes ; subject/subject:level ; licence@rung
// aptitudes: b brains, p people, c craft, v creativity, f fitness, l leadership
const ROWS: Record<Field, string> = {
  medicine: `General Practitioner;65;260;bp;medicine:5;medical
Surgeon;80;650;bc;medicine:5;medical
Cardiologist;80;560;b;medicine:5;medical
Neurologist;80;540;b;medicine:5;medical
Paediatrician;70;320;pb;medicine:5;medical
Psychiatrist;72;380;pb;medicine:5;medical
Anaesthetist;78;480;bc;medicine:5;medical
Oncologist;78;500;bp;medicine:5;medical
Radiologist;76;470;b;medicine:5;medical
Obstetrician;75;430;cp;medicine:5;medical
Plastic Surgeon;85;900;cv;medicine:5;medical
Forensic Pathologist;60;240;b;medicine:5;medical
Dentist;60;330;cp;dentistry:5;dental
Orthodontist;70;390;c;dentistry:5;dental
Nurse;28;95;pf;nursing:2;nursing
Midwife;29;90;p;nursing:3;nursing
Paramedic;27;75;fc;nursing:2;nursing
Pharmacist;45;140;b;pharmacy:3;pharmacy
Physiotherapist;34;110;pf;nursing/sport:3
Optometrist;42;130;bc;medicine/science:3
Vet;42;160;bc;veterinary:5;veterinary
Radiographer;32;88;c;nursing/science:2
Medical Lab Technician;26;70;bc;science:2
Nutritionist;27;100;pb;science/nursing:3`,
  law: `Solicitor;42;320;bp;law:3;bar
Barrister;40;600;pb;law:3;bar
Corporate Lawyer;70;850;b;law:3;bar
Criminal Defence Lawyer;38;400;p;law:3;bar
Prosecutor;42;190;bp;law:3;bar
Human Rights Lawyer;32;140;p;law:3;bar
Entertainment Lawyer;50;550;pb;law:3;bar
Tax Lawyer;60;500;b;law/finance:3;bar
Magistrate;70;170;bl;law:4;bar
Judge;95;260;bl;law:4;bar
Trust and Estate Fiduciary;44;280;b;law/finance:3;bar@2
Notary;34;110;b;law:3;bar
Paralegal;25;68;b;law:2
Legal Mediator;36;150;p;law/psychology:3
Compliance Officer;40;210;b;law/business:3`,
  business: `Management Consultant;60;700;bp;business:3
Marketing Manager;34;260;vp;business/media:3
Sales Executive;28;320;p;:0
Human Resources Officer;30;170;p;business/psychology:3
Operations Manager;38;280;lb;business:3
Supply Chain Manager;36;230;b;business:3
Procurement Officer;33;160;b;business:3
Product Manager;55;420;lv;business/computing:3
Public Relations Officer;30;220;pv;media/business:3
Brand Strategist;36;260;v;business/design:3
Event Planner;25;140;pl;hospitality/business:2
Retail Manager;24;110;lp;:0
Shop Assistant;15;48;p;:0
Customer Service Agent;16;55;p;:0
Office Administrator;20;65;b;:0
Executive Assistant;28;110;p;business:2
Import and Export Trader;30;400;bp;business:2
Franchise Manager;34;190;l;business:2
Market Researcher;30;140;b;business/science:3
Business Analyst;42;220;b;business/computing:3`,
  finance: `Investment Banker;90;2500;b;finance/business:3;finance@1
Accountant;36;210;b;finance:3;accountancy@2
Auditor;38;230;b;finance:3;accountancy@2
Forensic Accountant;45;260;b;finance:3;accountancy@1
Stockbroker;45;900;pb;finance:3;finance
Quantitative Trader;110;3000;b;science/computing/finance:4
Private Banker;50;600;p;finance:3;finance@1
Bank Teller;19;50;p;:0
Loan Officer;28;120;p;finance/business:2
Actuary;55;320;b;science/finance:3
Insurance Underwriter;34;180;b;finance/business:3
Financial Adviser;32;350;p;finance:3;finance
Venture Capitalist;80;2200;pb;finance/business:4
Economist;48;260;b;finance/politics:4
Tax Inspector;32;120;b;finance/law:3
Hedge Fund Manager;0;0;b;finance:3;finance;fund`,
  politics: `Civil Servant;28;130;b;politics/law/business:3
Diplomat;45;200;pb;politics/law:3
Policy Analyst;36;150;b;politics/finance:3
Political Strategist;40;420;bp;politics/media:3
Campaign Manager;38;380;lp;politics/media:3
Speechwriter;34;170;v;politics/media:3
Press Secretary;42;210;p;politics/media:3
Lobbyist;50;650;p;politics/law:3
Parliamentary Clerk;26;95;b;politics/law:2
Pollster;33;160;b;politics/science:3
Intelligence Officer;44;190;bf;politics/computing:3;security
Town Planner;34;130;bv;architecture/politics:3
Member of Parliament;0;0;p;:0;;politics
Senator;0;0;pl;:0;;politics
Mayor;0;0;lp;:0;;politics
Governor;0;0;l;:0;;politics
President;0;0;l;:0;;politics
Deputy President;0;0;l;:0;;politics
Cabinet Secretary;0;0;l;:0;;politics
Ambassador;0;0;p;:0;;politics
Local Councillor;0;0;p;:0;;politics`,
  entertainment: `Actor;0;0;v;:0;;screen
Film Director;0;0;vl;:0;;screen
Film Producer;0;0;l;:0;;screen
Musician;0;0;v;:0;;music
Stand-up Comedian;0;0;vp;:0;;screen
Screenwriter;28;700;v;media/arts:2
Cinematographer;32;380;vc;media:2
Film Editor;30;260;vc;media:2
Sound Engineer;27;170;c;media:1
Stunt Performer;30;240;f;:0
Dancer;18;130;fv;performing:1
Choreographer;26;280;v;performing:2
Theatre Director;28;230;vl;performing:3
Radio Host;22;420;p;media:1
Television Presenter;34;1200;p;media:2
Talent Agent;30;800;p;business/media:2
Record Producer;28;1400;vc;media/performing:1
Fashion Model;25;1800;fv;:0
Voice Actor;24;320;v;performing:1
Magician;16;500;cv;:0
Costume Designer;27;190;v;design:2
Video Game Streamer;12;1500;p;:0
Casting Director;33;260;p;media/performing:2
Concert Promoter;28;700;pl;business:0`,
  sports: `Footballer;0;0;f;:0;;football
Football Coach;0;0;l;:0;;coach
Football Club Owner;0;0;l;:0;;clubOwner
Marathon Runner;14;420;f;:0
Boxer;12;5000;f;:0
Tennis Player;18;6000;f;:0
Golfer;18;4500;c;:0
Basketball Player;45;9000;f;:0
Rugby Player;32;700;f;:0
Cricketer;28;2200;fc;:0
Racing Driver;40;8000;cf;:0
Swimmer;12;300;f;:0
Sports Agent;34;2500;p;business/law/sport:2
Referee;22;200;fl;sport:1
Personal Trainer;20;140;fp;sport:1
Sports Physiotherapist;34;190;p;nursing/sport:3
Sports Scientist;32;150;b;sport/science:3
Sports Commentator;26;600;p;media:2
Football Scout;22;160;b;sport:1
Esports Player;20;900;c;:0`,
  technology: `Software Engineer;55;420;b;computing:3
Mobile App Developer;48;320;bv;computing:2
Web Developer;38;230;bv;computing:1
Data Scientist;62;400;b;computing/science:3
Machine Learning Engineer;80;650;b;computing/science:4
Cybersecurity Analyst;55;330;b;computing:3
Database Administrator;46;210;b;computing:2
Cloud Architect;75;430;b;computing:3
Game Developer;40;300;bv;computing:2
IT Support Technician;24;90;p;computing:1
Network Engineer;40;200;bc;computing:2
UX Designer;42;260;v;design/computing:2
Quality Assurance Tester;30;130;b;computing:1
Robotics Engineer;65;380;bc;engineering/computing:3
Blockchain Developer;60;450;b;computing:3
Technical Writer;34;140;b;computing/media:3
Systems Administrator;38;170;b;computing:2
Hardware Engineer;58;340;bc;engineering:3`,
  engineering: `Civil Engineer;42;230;b;engineering:3;engineer@2
Mechanical Engineer;44;240;bc;engineering:3;engineer@2
Electrical Engineer;45;250;b;engineering:3;engineer@2
Chemical Engineer;50;280;b;engineering:3;engineer@2
Aerospace Engineer;58;320;b;engineering:3;engineer@2
Biomedical Engineer;48;250;b;engineering/medicine:3
Petroleum Engineer;80;480;b;engineering:3;engineer@2
Nuclear Engineer;70;350;b;engineering:4;engineer@1
Automotive Engineer;46;270;bc;engineering:3
Marine Engineer;48;240;c;engineering/maritime:3
Environmental Engineer;40;190;b;engineering/science:3
Structural Engineer;46;260;b;engineering:3;engineer@2
Mining Engineer;58;320;b;engineering:3
Renewable Energy Engineer;46;260;b;engineering:3`,
  aviation: `Airline Pilot;60;380;cb;aviation:2;pilot
Helicopter Pilot;50;200;c;aviation:2;pilot
Private Jet Pilot;65;320;cp;aviation:2;pilot
Bush Pilot;32;110;c;aviation:2;pilot
Cabin Crew;22;75;p;:0
Air Traffic Controller;55;210;b;aviation:2
Aircraft Mechanic;36;140;c;aviation/trades:2
Flight Instructor;34;120;pc;aviation:2;pilot
Drone Operator;26;120;c;aviation:1
Airport Manager;45;230;l;business/aviation:3
Astronaut;0;0;bf;science/engineering/aviation/medicine/military:3;;space`,
  construction: `Bricklayer;20;75;cf;:0
Carpenter;22;90;c;:0
Electrician;27;120;cb;trades:1;trade@1
Plumber;26;125;c;trades:1;trade@1
Welder;25;115;c;trades:1
Roofer;22;80;f;:0
Painter and Decorator;18;70;c;:0
Crane Operator;34;110;c;trades:1;trade@1
Quantity Surveyor;38;200;b;construction/engineering:3
Architect;40;360;vb;architecture:4;architect@2
Interior Designer;28;320;v;design/architecture:2
Site Manager;44;190;l;construction/engineering:2
Landscape Gardener;17;85;cv;:0
Building Inspector;34;110;b;construction/engineering:2
Demolition Expert;32;130;c;trades:1;trade@1`,
  realEstate: `Estate Agent;22;450;p;:0;realtor@1
Property Developer;45;1500;lb;business/construction:2
Property Manager;28;130;p;business:1
Valuer;34;170;b;business/finance:3;realtor
Luxury Broker;35;2000;p;:0;realtor
Commercial Leasing Agent;34;480;p;business:2;realtor
Mortgage Broker;28;300;p;finance:2;finance
Land Surveyor;34;150;bc;engineering/construction:3
Auctioneer;24;420;p;:0`,
  journalism: `Investigative Reporter;28;190;bp;media:3
War Correspondent;34;210;fp;media:3
News Anchor;40;1400;p;media:3
Sports Journalist;25;180;p;media:3
Photojournalist;22;140;vc;media:2
Columnist;30;320;v;media:3
Fact Checker;24;80;b;media:3
Political Correspondent;32;240;bp;media/politics:3
Food Critic;24;170;v;media/hospitality:2
Podcaster;12;1100;p;:0
Paparazzo;16;260;f;:0
Book Editor;28;160;b;media/arts:3
Novelist;10;2500;v;:0
Weather Presenter;28;220;p;media/science:3`,
  education: `Nursery Teacher;19;55;p;teaching:2;teaching
Primary School Teacher;24;75;p;teaching:3;teaching
Secondary School Teacher;26;85;pb;teaching:3;teaching
Special Needs Teacher;27;88;p;teaching:3;teaching
University Lecturer;42;190;b;science/law/business/arts/engineering/politics/medicine:5
School Counsellor;28;85;p;psychology:3
Private Tutor;16;120;b;:0
Librarian;22;70;b;arts/teaching:3
Driving Instructor;20;60;p;:0;driving
Language Teacher;20;80;p;arts/teaching:3
School Inspector;44;125;b;teaching:4;teaching
Curriculum Designer;34;120;bv;teaching:4`,
  military: `Infantry Soldier;22;160;f;:0
Army Officer;38;210;lf;military:3
Fighter Pilot;55;230;cf;military/aviation:3;pilot
Naval Officer;40;210;l;military/maritime:3
Submariner;38;170;b;military/maritime:2
Military Doctor;65;240;bf;medicine:5;medical
Special Forces Operator;42;190;f;:0
Army Engineer;34;180;cb;engineering/military:2
Military Intelligence Analyst;38;190;b;military/politics:3;security
Peacekeeper;30;140;pf;:0
Logistics Officer;34;180;b;military/business:3
Bomb Disposal Technician;44;150;c;military/trades:1`,
  agriculture: `Dairy Farmer;18;160;f;:0
Coffee Grower;16;240;c;:0
Crop Scientist;34;150;b;agriculture/science:3
Tea Plantation Manager;28;130;l;agriculture:2
Beekeeper;12;95;c;:0
Fisherman;15;110;f;:0
Winemaker;22;320;cv;agriculture:2
Horse Breeder;20;450;p;:0
Agronomist;32;140;b;agriculture:3
Forester;22;80;f;agriculture:2
Florist;15;95;v;:0
Agricultural Drone Specialist;28;120;cb;agriculture/computing:2
Butcher;17;75;c;:0`,
  hospitality: `Chef;20;420;cv;hospitality:1
Pastry Chef;19;190;cv;hospitality:1
Waiter;13;55;p;:0
Bartender;14;85;p;:0
Sommelier;26;200;b;hospitality:1
Hotel Manager;34;280;l;hospitality/business:3
Concierge;20;95;p;:0
Barista;13;48;c;:0
Tour Guide;15;85;p;:0
Travel Agent;20;105;p;:0
Housekeeper;12;42;c;:0
Casino Dealer;20;95;c;:0
Nightclub Promoter;15;300;p;:0
Safari Guide;18;110;pf;:0
Cruise Director;38;170;pl;hospitality:2`,
  science: `Physicist;45;230;b;science:5
Chemist;38;190;b;science:3
Marine Biologist;32;130;b;science:4
Astronomer;44;190;b;science:5
Geologist;42;230;bf;science:3
Archaeologist;28;120;b;arts/science:4
Climate Scientist;40;170;b;science:4
Geneticist;50;280;b;science/medicine:5
Epidemiologist;48;210;b;medicine/science:4
Mathematician;45;240;b;science:5
Zoologist;30;115;b;science:3
Historian;30;130;b;arts:4
Forensic Scientist;34;130;b;science:3
Food Scientist;34;140;b;science/agriculture:3`,
  publicSafety: `Police Officer;26;170;fp;:0
Detective;36;180;b;law/psychology:2
Firefighter;28;130;f;:0
Prison Officer;23;90;f;:0
Bodyguard;28;210;f;:0;security
Private Investigator;24;190;b;:0;security
Customs Officer;26;110;b;:0
Coast Guard;28;130;f;maritime:1
Security Guard;15;60;f;:0
Emergency Dispatcher;24;70;p;:0
Park Ranger;22;85;f;:0
Lifeguard;14;45;f;:0`,
  design: `Fashion Designer;24;1500;v;design:2
Graphic Designer;26;150;v;design:2
Industrial Designer;38;260;vc;design/engineering:3
Jeweller;22;320;c;design:1
Painter;8;2200;v;:0
Sculptor;8;1300;cv;:0
Tattoo Artist;18;230;cv;:0
Photographer;18;320;v;:0
Hairdresser;14;160;cp;trades:1
Makeup Artist;16;280;v;trades:1
Animator;32;220;v;design/computing:2
Illustrator;20;190;v;design:2
Potter;10;90;c;:0`,
  transport: `Truck Driver;24;85;c;:0;driving
Bus Driver;20;60;p;:0;driving
Taxi Driver;14;50;p;:0
Motorcycle Courier;11;40;f;:0
Train Driver;38;110;c;trades:1
Ship Captain;60;260;l;maritime:3;mariner
Deckhand;18;65;f;:0
Harbour Master;44;150;l;maritime:3;mariner
Car Mechanic;20;120;c;trades:1
Racing Mechanic;34;230;c;trades/engineering:2
Warehouse Worker;17;58;f;:0
Chauffeur;24;90;p;:0;driving`,
  social: `Social Worker;27;85;p;psychology:3
Psychologist;42;230;pb;psychology:4;psychology
Charity Director;30;190;lp;business/politics:3
Community Organiser;18;90;p;:0
Clergy;16;95;p;:0
Funeral Director;28;130;p;:0
Translator;26;130;b;arts:3
Childminder;14;45;p;:0
Care Worker;16;50;p;:0
Life Coach;15;420;p;:0
Astrologer;9;260;p;:0
Matchmaker;14;210;p;:0`,
};

const LETTER: Record<string, Aptitude> = { b: "brains", p: "people", c: "craft", v: "creativity", f: "fitness", l: "leadership" };
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const CAREERS: Career[] = (Object.keys(ROWS) as Field[]).flatMap((field) =>
  ROWS[field].split("\n").map((row) => {
    const [name, start, top, apt, study, licence, path] = row.split(";");
    const [subjects, level] = study.split(":");
    const [licenceId, from] = (licence ?? "").split("@");
    return {
      id: slug(name), name, field, path: (path ?? "job") as Path, start: +start * 1000, top: +top * 1000,
      apt: [...apt].map((l) => LETTER[l]), subjects: subjects ? subjects.split("/") : [], level: +level,
      licence: licenceId || undefined, licenceFrom: +(from ?? 0),
    };
  }));
/** Jobs that don't exist until something's been invented. */
export const NEEDS_TECH: Record<string, string> = {
  "software-engineer": "microchip", "mobile-app-developer": "smartphone", "web-developer": "web", "data-scientist": "web", "machine-learning-engineer": "smartphone", "cybersecurity-analyst": "web", "database-administrator": "microchip",
  "cloud-architect": "socialNetworks", "game-developer": "microchip", "it-support-technician": "homeComputer", "network-engineer": "internetwork", "ux-designer": "web", "quality-assurance-tester": "microchip", "robotics-engineer": "microchip",
  "blockchain-developer": "crypto", "systems-administrator": "microchip", "hardware-engineer": "transistor", "video-game-streamer": "smartphone", "esports-player": "web", "podcaster": "smartphone", "drone-operator": "smartphone",
  "agricultural-drone-specialist": "smartphone", "nuclear-engineer": "nuclear", "renewable-energy-engineer": "microchip", "geneticist": "dnaTesting", "astronaut": "satellite", "paparazzo": "jetliner", "quantitative-trader": "microchip",
};
export const careerExists = (known: Record<string, number> | undefined, id: string) => !known || !NEEDS_TECH[id] || known[NEEDS_TECH[id]] !== undefined;
const byId = new Map(CAREERS.map((c) => [c.id, c]));
export const careerById = (id: string): Career => byId.get(id)!;
export const jobCareers = CAREERS.filter((c) => c.path === "job");
export const payAt = (c: Career, rung: number) => {
  const last = LADDERS[c.field].length - 1;
  return Math.round(c.start * Math.pow(c.top / c.start, Math.pow(rung / last, 1.25)));
};
export const titleAt = (c: Career, rung: number) => LADDERS[c.field][rung].replace("{x}", c.name);
