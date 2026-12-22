// The phone: text or DM anyone, celebrities included. Replies depend on who they are, what's happened and how they feel about you.
import {
  ID, Person, Result, World, adults, between, canPay, childrenOf, clamp, netWorth, no, parentsOf, pay, pick, rand, spendEnergy, willingness, yes,
} from "./engine";
import { jobTitle } from "./jobs";
import { crownTitle } from "./royalty";

/** What you're holding in your hand depends on the year. */
export function device(w: World): "letters" | "telephone" | "mobile" | "smartphone" {
  const k = w.tech?.known;
  return !k || k.smartphone !== undefined ? "smartphone" : k.textMessage !== undefined ? "mobile" : w.year >= 1955 ? "telephone" : "letters";
}
export const nameWithTitle = (w: World, p: Person) => [crownTitle(w, p), p.name].filter(Boolean).join(" ");

export interface Message { from: ID; text: string; year: number }
export interface Thread { withId: ID; messages: Message[]; unread: number; sentThisYear: number; plan?: "meet" | "loan"; amount?: number }
export interface PhoneState { threads: Record<ID, Thread>; contacts: ID[] }

const state = (w: World) => (w.phone ??= { threads: {}, contacts: [] });
const like = (a: Person, b: Person, by: number) => { a.relationships[b.id] = clamp((a.relationships[b.id] ?? 0) + by, -100, 100); };
export const threadWith = (w: World, id: ID): Thread => (state(w).threads[id] ??= { withId: id, messages: [], unread: 0, sentThisYear: 0 });
export const openThread = (w: World, id: ID) => { const t = threadWith(w, id); t.unread = 0; return t; };
/** Everyone's reachable. Sorted by who you know, then who's famous. */
export const directory = (w: World, me: Person) => Object.values(w.people).filter((p) => p.alive && p.age >= 13 && p.id !== me.id)
  .sort((a, b) => (b.relationships[me.id] ?? 0) + b.reputation.fame * 0.3 - (a.relationships[me.id] ?? 0) - a.reputation.fame * 0.3);

// ---------- How people type ----------

export type Voice = "lowercase" | "proper" | "warm" | "dry" | "loud";
const VOICES: Voice[] = ["lowercase", "proper", "warm", "dry", "loud"];
export const voiceOf = (p: Person): Voice => VOICES[[...p.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 5];
function speak(p: Person, text: string): string {
  switch (voiceOf(p)) {
    case "lowercase": return text.toLowerCase().replace(/\.(?=\s|$)/g, (_, i: number) => i === text.length - 1 ? "" : ",").replace(/you are|you're/g, "ur");
    case "proper": return text;
    case "warm": return text.replace(/\.$/, "") + " ❤️";
    case "dry": return text.replace(/!/g, ".");
    case "loud": return text.replace(/\.$/, "!!").replace(/\b(really|never|so|love|hate)\b/gi, (m) => m.toUpperCase());
  }
}

type Intent = "greet" | "how" | "congrats" | "sorry" | "thanks" | "money" | "meet" | "flirt" | "love" | "insult" | "praise" | "work" | "advice" | "home" | "news" | "gossip" | "yes" | "no" | "joke" | "bye" | "sad" | "question" | "other";
const PATTERNS: [Intent, RegExp][] = [
  ["insult", /\b(hate you|idiot|stupid|fool|trash|shut up|loser|clown|ugly|worst|pathetic|mjinga)\b/i],
  ["sorry", /\b(sorry|apologi[sz]e|my bad|forgive|pole|samahani)\b/i],
  ["sad", /\b(i'?m (so |really )?(sad|lonely|tired|stressed|broke|struggling|down)|bad day|rough (day|week|year)|passed away|miss (him|her|them))\b/i],
  ["money", /\b(lend|loan|borrow|send me|need (some )?(money|cash)|invest in me|spare)\b/i],
  ["meet", /\b(meet|hang ?out|dinner|lunch|coffee|drinks?|link up|come over|party|tuonane|pull up)\b/i],
  ["love", /\b(love you|miss you|nakupenda)\b/i],
  ["flirt", /\b(date|cute|beautiful|handsome|gorgeous|sexy|single|crush|kiss)\b/i],
  ["congrats", /\b(congrat\w*|well done|proud of you|hongera|big win)\b/i],
  ["thanks", /\b(thank\w*|thx|appreciate|asante)\b/i],
  ["praise", /\b(fan|admire|inspir\w*|amazing|legend|goat|favou?rite|brilliant|love your)\b/i],
  ["advice", /\b(advice|should i|how do i|how did you|help me|what would you do|tips?)\b/i],
  ["gossip", /\b(heard about|think (about|of)|what do you know|opinion on|trust)\b/i],
  ["home", /\b(house|home|car|yacht|jet|place)\b/i],
  ["work", /\b(work|job|career|collab\w*|project|business|deal|song|film|movie|album|match)\b/i],
  ["news", /\b(news|what'?s new|what happened|saw (you|that))\b/i],
  ["how", /\b(how are|how'?s|how you|you good|you ok|vipi|habari|sasa|niaje|mambo)\b/i],
  ["joke", /\b(lol|lmao|haha\w*|joke|funny)\b|😂/i],
  ["bye", /\b(bye|good ?night|later|talk soon|ttyl|usiku mwema)\b/i],
  ["yes", /^\s*(yes|yeah|yep|sure|ok(ay)?|deal|sawa|let'?s do it)\b/i],
  ["no", /^\s*(no|nah|nope|can'?t|hapana)\b/i],
  ["greet", /\b(hi|hey|hello|yo|wassup|what'?s up|morning|evening|hujambo)\b/i],
  ["question", /\?\s*$/],
];
export const readIntent = (text: string): Intent => PATTERNS.find(([, r]) => r.test(text))?.[0] ?? "other";

type Mood = "love" | "warm" | "neutral" | "cold" | "hostile";
const moodOf = (r: number): Mood => r > 55 ? "love" : r > 18 ? "warm" : r > -12 ? "neutral" : r > -45 ? "cold" : "hostile";
const REPLY: Record<Exclude<Intent, "gossip" | "money" | "meet" | "work" | "home" | "news" | "flirt" | "yes" | "no">, Record<"up" | "mid" | "down", string[]>> = {
  greet: { up: ["Heyyy, I was just about to text you.", "There you are.", "Look who's alive."], mid: ["Hey.", "Hi, who's asking?", "Hey, what's up?"], down: ["What do you want?", "Yes?", "Didn't expect this name on my screen."] },
  how: { up: ["Better now. You?", "Tired, happy, hungry. In that order. How are you, really?", "Surviving. Tell me something good."], mid: ["Can't complain. You?", "Busy, but good.", "All good here."], down: ["Fine.", "Why?", "I was good until about a minute ago."] },
  congrats: { up: ["Stop, I'm going to cry in public.", "Couldn't have done it without you. I mean that."], mid: ["Thank you, that's kind.", "Appreciate it."], down: ["Sure. Thanks.", "From you? Interesting."] },
  sorry: { up: ["Already forgotten. Come here.", "It's us. It's fine."], mid: ["Okay. Thank you for saying it.", "Alright. We move."], down: ["It'll take more than a text.", "Are you sorry, or are you in trouble?"] },
  thanks: { up: ["Always. You know that.", "Don't thank me, feed me."], mid: ["No problem.", "Any time."], down: ["Mm.", "Don't make it a habit."] },
  love: { up: ["Love you more. Don't argue.", "I needed that today."], mid: ["Aw. Okay, that's sweet.", "Have you been drinking?"], down: ["No.", "Wrong number, surely."] },
  insult: { up: ["Wow. Okay. Call me when you're done.", "That's not like you. What happened?"], mid: ["Who raised you?", "Screenshotted."], down: ["There it is. The real you.", "I've been called worse by better."] },
  praise: { up: ["You're my favourite person to be flattered by.", "Say that again, slower."], mid: ["That means a lot. Seriously.", "You've made my day, thank you."], down: ["What are you after?", "Flattery. Bold."] },
  advice: { up: ["Honestly? Do it. You'll regret not trying more than failing.", "Sleep on it. Then do the thing that scares you a bit."], mid: ["Work out what you can afford to lose, then decide.", "Ask someone who's failed at it, not someone who's winning."], down: ["You want my advice? Now?", "Stop asking people for permission."] },
  joke: { up: ["I'm wheezing. Someone's staring at me.", "You're an idiot and I adore you."], mid: ["Haha, okay, that got me.", "Good one."], down: ["Hilarious.", "..."] },
  bye: { up: ["Text me when you're home.", "Night. Dream big."], mid: ["Later.", "Take care."], down: ["Bye.", "Finally."] },
  sad: { up: ["I'm coming over. No, don't tidy up.", "Hey. I'm here. Tell me all of it, or none of it."], mid: ["I'm sorry. That sounds heavy. Do you have someone with you?", "That's rough. I'm around if you want to talk."], down: ["We're not close, but nobody deserves that. Hang in there.", "I'm sorry. I mean it."] },
  question: { up: ["Good question. I'll tell you over food.", "Yes. Probably. Ask me again tomorrow."], mid: ["Hard to say.", "Depends who's asking."], down: ["Not your business.", "Look it up."] },
  other: { up: ["Go on, I'm listening.", "You've been thinking about that all day, haven't you?", "Tell me more."], mid: ["Interesting.", "Okay, noted.", "Right. And?"], down: ["And you're telling me because?", "K.", "Okay."] },
};

function compose(w: World, me: Person, them: Person, intent: Intent, text: string, t: Thread): string {
  const rel = them.relationships[me.id] ?? 0, mood = moodOf(rel);
  const tier = mood === "love" || mood === "warm" ? "up" : mood === "neutral" ? "mid" : "down";
  const said = new Set(t.messages.filter((m) => m.from === them.id).slice(-12).map((m) => m.text));
  const choose = (lines: string[]) => { const fresh = lines.filter((l) => !said.has(speak(them, l))); return pick(w, fresh.length ? fresh : lines); };
  const asset = [...them.assets].filter((a) => a.readyYear <= w.year).sort((a, b) => b.value - a.value)[0];
  const latest = (p: Person) => [...w.news].reverse().find((n) => n.involved[0] === p.id && n.year >= w.year - 1);
  const mentioned = Object.values(w.people).find((p) => p.alive && p.id !== me.id && p.id !== them.id && (text.toLowerCase().includes(p.name.toLowerCase()) || text.toLowerCase().includes(p.name.split(" ")[0].toLowerCase()) && (them.relationships[p.id] !== undefined || p.reputation.fame > 30)));

  if (mentioned && (intent === "gossip" || intent === "question" || intent === "other")) {
    const r = them.relationships[mentioned.id] ?? 0, dirt = Object.values(w.secrets).some((s) => s.ownerId === mentioned.id && !s.exposed), first = mentioned.name.split(" ")[0];
    if (dirt && tier === "up" && rand(w) < 0.5) return `You didn't hear it from me, but ${first} is hiding something. Something with paperwork.`;
    return r > 25 ? `${first}? Solid. I'd trust ${first} with my keys.` : r < -15 ? `${first} and I don't speak. Ask me why sometime.` : `I barely know ${first}. ${mentioned.reputation.trust < 35 ? "People talk, though." : "Seems fine."}`;
  }
  switch (intent) {
    case "money": {
      if (parentsOf(w, me).includes(them) || rel > 45) {
        const sum = Math.round(Math.min(them.cash * 0.05, 50_000 + netWorth(w, me) * 0.1));
        if (sum < 50) return "I would if I could. I'm counting coins myself.";
        t.plan = "loan"; t.amount = sum;
        return `I can do ${sum.toLocaleString()}. Say yes and it's yours. Don't make it weird.`;
      }
      return tier === "down" ? "You're joking. You must be joking." : "I don't mix money and friends. Sorry.";
    }
    case "meet":
      if (rel + between(w, -10, 15) + (me.reputation.fame - them.reputation.fame) * 0.2 > 8) { t.plan = "meet"; return choose(["I'm free Saturday. You in?", "Yes. My choice of place, your bill. Deal?", "Finally. Tomorrow at eight?"]); }
      return tier === "down" ? "No." : choose(["This month's impossible. Try me again?", "I'd have to know you a bit better first.", "Send me the details and I'll see."]);
    case "flirt": {
      const kin = me.parentIds.includes(them.id) || them.parentIds.includes(me.id) || me.parentIds.some((id) => them.parentIds.includes(id));
      if (kin) return "Wrong chat, I hope?";
      if (me.age < 18 || them.age < 18) return "Let's keep this friendly.";
      if (them.partnerId && them.partnerId !== me.id) return "I'm taken, and you know it.";
      if (rel > 25) { t.plan = "meet"; return choose(["Took you long enough. Dinner?", "Careful. I might say yes. Friday?"]); }
      return tier === "down" ? "Absolutely not." : "Ha. Smooth. Buy me a coffee first, sometime.";
    }
    case "home":
      if (asset && /house|home|place|car|yacht|jet/i.test(text)) return tier === "down" ? `You mean ${asset.model}? You won't be seeing the inside.` : `${asset.model}? Best and worst money I ever spent. Come and see it.`;
      return "I'm hardly ever home, to be honest.";
    case "work": {
      const field = them.career === "music" ? "the studio" : them.career === "screen" ? "the studio lot" : them.career === "politics" ? "parliament" : undefined;
      if (/collab|project|deal|together/i.test(text)) return rel > 15 ? choose(["I'm interested. Get your people to call mine.", "Send me something. If I like it, we'll talk properly."]) : "I get forty of these a day. Make me care.";
      if (!them.job && !field) return them.age < 18 ? "Homework. So much homework." : them.pension.retired ? "I'm retired. I've never been busier." : "I'm between things. Don't tell my mum.";
      return field ? `Living at ${field}. I dream about it. How's yours?` : `Being ${/^[aeiou]/i.test(jobTitle(them)) ? "an" : "a"} ${jobTitle(them).toLowerCase()} isn't what they put in the brochure. How's yours?`;
    }
    case "news": case "congrats": {
      const n = latest(them);
      if (n && n.kind === "scandal") return tier === "up" ? "It's bad. Don't believe all of it. Believe some of it." : "No comment. Lawyers.";
      if (n) return tier === "down" ? "So you read the papers." : `You saw "${n.headline}"? Still doesn't feel real.`;
      return intent === "congrats" ? choose(REPLY.congrats[tier]) : "Nothing worth printing. You?";
    }
    case "yes": case "no": return intent === "yes" ? choose(["Good.", "Then it's settled.", "Knew you'd say that."]) : choose(["Fair enough.", "Your loss.", "Okay, no pressure."]);
    case "gossip": return choose(["About who? Names, please.", "I hear things. Ask me about someone specific."]);
    default: return choose(REPLY[intent][tier]);
  }
}

/** Something from their side, so you're not always the one carrying the conversation. */
function followUp(w: World, me: Person, them: Person): string | undefined {
  const mine = [...w.news].reverse().find((n) => n.involved[0] === me.id && n.year >= w.year - 1);
  const rel = them.relationships[me.id] ?? 0;
  if (rel < 0 || rand(w) > 0.35) return;
  if (mine && rand(w) < 0.6) return mine.kind === "scandal" ? "Also, are you okay? I saw the papers." : `Also, "${mine.headline}"? Look at you.`;
  const recent = threadWith(w, them.id).messages.slice(-30).map((m) => m.text);
  const fresh = ["Anyway, what are you up to these days?", "You eating properly?", "When are we doing something fun?", "Seen anything good lately?", "What's your plan for the weekend?"].filter((x) => !recent.includes(speak(them, x)));
  return fresh.length ? pick(w, fresh) : undefined;
}

export interface TextResult extends Result { reply?: string; seen: boolean }
/** Send any text you like, to anyone. */
export function sendText(w: World, me: Person, toId: ID, text: string): TextResult {
  const them = w.people[toId], body = text.trim().slice(0, 500);
  if (!them || them.id === me.id || !body) return { ...no("Nothing to send."), seen: false };
  if (!them.alive) return { ...no("It says delivered. It'll never say read."), seen: false };
  const t = threadWith(w, toId);
  t.messages.push({ from: me.id, text: body, year: w.year });
  t.messages = t.messages.slice(-60);
  t.sentThisYear++;
  const rel = them.relationships[me.id] ?? 0, known = state(w).contacts.includes(toId) || rel > 15;
  // Famous people get thousands of messages, but anyone can catch their eye.
  const gap = Math.max(0, them.reputation.fame - me.reputation.fame);
  const chance = me.parentIds.includes(toId) || me.childIds.includes(toId) ? 1 : known ? 0.97 - Math.max(0, -rel - 40) * 0.01 : clamp(0.92 - gap * 0.004 + me.connections * 0.002 + (me.reputation.trust - 50) * 0.002, 0.3, 0.95);
  if (rand(w) > chance) return { ...yes("Seen."), seen: true };

  const intent = readIntent(body), fade = 1 / (1 + t.sentThisYear * 0.12); // a hundred texts aren't a hundred times the friendship
  if (!state(w).contacts.includes(toId)) state(w).contacts.push(toId);
  if (intent === "yes" && t.plan) {
    const plan = t.plan; t.plan = undefined;
    let line: string;
    if (plan === "loan") { const sum = Math.min(t.amount ?? 0, them.cash); them.cash -= sum; me.cash += sum; like(them, me, -8); line = "Sent. Pay me back when you're famous."; }
    else if (spendEnergy(w, me, 5)) { like(them, me, 14); like(me, them, 14); me.connections = clamp(me.connections + them.connections * 0.02); line = pick(w, ["That was the best night I've had in ages.", "I laughed so hard that my face hurts. Again soon.", "You're nothing like the internet says. In a good way."]); }
    else line = "You sound exhausted. Next time.";
    return deliver(w, t, them, line);
  }
  const shift: Partial<Record<Intent, number>> = { insult: -18, sorry: rel < 0 ? 7 : 2, praise: 4, congrats: 4, thanks: 3, love: rel > 20 ? 4 : -1, joke: 3, how: 2, greet: 1, sad: 3, money: -3, flirt: rel > 25 ? 5 : -2 };
  like(them, me, (shift[intent] ?? 1) * fade * (1 + (me.apt.people - 50) / 150));
  const reply = compose(w, me, them, intent, body, t), more = intent === "bye" || t.plan ? undefined : followUp(w, me, them);
  return deliver(w, t, them, reply, more);
}
function deliver(w: World, t: Thread, them: Person, line: string, more?: string): TextResult {
  const reply = [line, more].filter(Boolean).map((x) => speak(them, x!));
  for (const r of reply) t.messages.push({ from: them.id, text: r, year: w.year });
  return { ...yes(reply.join("\n")), reply: reply.join("\n"), seen: true };
}

/** Plug an AI model in later: this is everything it needs to stay in character. The game still decides the effects. */
export function characterBrief(w: World, me: Person, themId: ID): string {
  const p = w.people[themId], rel = p.relationships[me.id] ?? 0;
  return [`You are ${p.name}, ${p.age}, ${jobTitle(p)} in the fictional country of ${w.country.name}. You text in a ${voiceOf(p)} style, in one or two short messages.`,
    `Fame ${Math.round(p.reputation.fame)}/100. Morals ${Math.round(p.traits.morals)}/100. Ambition ${Math.round(p.traits.ambition)}/100.`,
    `You feel ${moodOf(rel)} towards ${me.name}, ${me.age}, who is ${jobTitle(me)}.${me.age < 18 || p.age < 18 ? " Keep everything friendly and family-safe." : ""}`,
    `Recent news: ${w.news.filter((n) => n.involved.includes(p.id)).slice(-3).map((n) => n.headline).join("; ") || "none"}.`,
    `Chat so far: ${threadWith(w, themId).messages.slice(-10).map((m) => `${m.from === me.id ? me.name : p.name}: ${m.text}`).join(" | ")}`].join("\n");
}

// ---------- In person ----------

export type Interaction = "compliment" | "joke" | "gift" | "selfie" | "deepTalk" | "favour" | "argue" | "prank" | "introduce";
/** Walk up to anyone in the world. No gatekeeping, but they can still be unimpressed. */
export function interact(w: World, me: Person, themId: ID, kind: Interaction, amount = 0, otherId?: ID): Result {
  const o = w.people[themId];
  if (!o?.alive || o.id === me.id) return no("They're not here.");
  if (kind === "gift" && (!(amount > 0) || !canPay(w, me, amount))) return no("You can't afford that.");
  if (!spendEnergy(w, me, 3)) return no("You're peopled out.");
  if (!state(w).contacts.includes(o.id)) state(w).contacts.push(o.id);
  const rel = o.relationships[me.id] ?? 0, charm = (me.apt.people - 50) * 0.1 + between(w, -4, 6);
  const n = o.name.split(" ")[0];
  switch (kind) {
    case "compliment": like(o, me, 6 + charm); return yes(charm > 2 ? `${n} actually blushes.` : `${n} says thanks and checks the time.`);
    case "joke": { const ok = charm + me.apt.creativity * 0.05 > 1; like(o, me, ok ? 9 : -3); return ok ? yes(`${n} laughs with their whole body.`) : no(`${n} explains why it isn't funny.`); }
    case "gift": { pay(w, me, amount); const worth = clamp((amount / (netWorth(w, o) * 0.002 + 50)) * 8, 1, 25); like(o, me, worth); return yes(worth > 15 ? `${n} doesn't know what to say. For once.` : worth > 5 ? `${n} loves it.` : `${n} puts it with the others.`); }
    case "selfie": { const ok = rel + charm * 3 > -10; if (ok) me.reputation.fame = clamp(me.reputation.fame + Math.max(0, o.reputation.fame - me.reputation.fame) * 0.03); like(o, me, ok ? 1 : -3); return ok ? yes(`${n} leans in. It's a good one.`) : no(`${n} holds up a hand. "Not today."`); }
    case "deepTalk": { const ok = rel > 5; like(o, me, ok ? 14 : 2); like(me, o, ok ? 10 : 2); return yes(ok ? `Two hours go. ${n} tells you something they've never said out loud.` : `${n} keeps it to the weather, and the traffic.`); }
    case "favour": {
      if (rel < 35) { like(o, me, -5); return no(`${n}: "I don't know you like that."`); }
      like(o, me, -15); me.connections = clamp(me.connections + 4 + o.connections * 0.06); me.reputation.heat = clamp(me.reputation.heat - o.connections * 0.1);
      return yes(`${n} picks up the phone before you've finished asking.`);
    }
    case "argue": like(o, me, -22); me.reputation.fear = clamp(me.reputation.fear + 1); return yes(`${n} says something you'll remember in the shower for years.`);
    case "prank": { const ok = o.traits.morals + rel > 55 + between(w, -20, 20); like(o, me, ok ? 11 : -12); return ok ? yes(`${n} swears revenge, grinning.`) : no(`${n} does not see the funny side. Nor does their suit.`); }
    case "introduce": {
      const x = otherId ? w.people[otherId] : undefined;
      if (!x?.alive || x.id === o.id || x.id === me.id) return no("Introduce them to who?");
      const click = between(w, -10, 25); like(o, x, click); like(x, o, click); if (click > 5) { like(o, me, 6); like(x, me, 6); }
      return yes(click > 5 ? `${n} and ${x.name.split(" ")[0]} finish each other's sentences. They'll remember who made it happen.` : "They shake hands like magnets, the wrong way round.");
    }
  }
}

// ---------- Your phone buzzing on its own ----------

export function tickPhone(w: World) {
  const s = state(w), me = w.people[w.playerId];
  for (const t of Object.values(s.threads)) { t.sentThisYear = 0; t.plan = undefined; }
  if (!me.alive) return;
  const buzz = (p: Person, text: string) => { const t = threadWith(w, p.id); t.messages.push({ from: p.id, text: speak(p, text), year: w.year }); t.messages = t.messages.slice(-60); t.unread++; if (!s.contacts.includes(p.id)) s.contacts.push(p.id); };
  const fresh = (p: Person, lines: string[]) => { const said = threadWith(w, p.id).messages.slice(-24).map((m) => m.text), left = lines.filter((l) => !said.includes(speak(p, l))); return left.length ? left : lines; };
  const mine = w.news.filter((n) => n.year === w.year && n.involved[0] === me.id), big = mine[mine.length - 1];
  for (const p of parentsOf(w, me)) if (p.alive && rand(w) < 0.6) buzz(p, big?.kind === "scandal" ? "Call me. I don't care what time it is." : big && rand(w) < 0.5 ? `I showed the whole church "${big.headline}".` : pick(w, fresh(p, ["Have you eaten?", "Your cousin's getting married. No pressure.", ...(w.tech?.known.textMessage ? ["How do I turn the torch off on this phone?", "I sat on the phone and called you. Hello."] : []), "Proud of you. That's all.", "The neighbour asked about you again.", "I made your favourite. It's in the freezer.", "Wear something warm.", "I dreamt about you. Are you well?", "When are you coming home?"])));
  for (const p of childrenOf(w, me)) if (p.alive && p.age >= 13 && rand(w) < 0.5) buzz(p, pick(w, ["Can I have some money, it's for something educational.", "Are you home tonight?", "Everyone at school saw you on the news. Please stop."]));
  const others = adults(w).filter((p) => p.id !== me.id);
  const friend = others.filter((p) => (p.relationships[me.id] ?? 0) > 35 && !me.parentIds.includes(p.id));
  if (friend.length) { const p = pick(w, friend); buzz(p, big ? `"${big.headline}"?? Tell me everything.` : pick(w, fresh(p, ["Random, but I was thinking about you. Dinner soon?", "I've got news, and I want to tell you in person.", "You owe me lunch. I haven't forgotten.", "Remember that night? I still laugh.", "Are you avoiding me, or just busy?"]))); }
  const enemy = others.filter((p) => (p.relationships[me.id] ?? 0) < -40);
  if (enemy.length && rand(w) < 0.5) buzz(pick(w, enemy), pick(w, ["Enjoy it while it lasts.", "I know what you did.", "Funny seeing you smile on camera."]));
  // Celebrities slide in too, once they've noticed you.
  const stars = others.filter((p) => p.reputation.fame > 40 && !s.contacts.includes(p.id));
  if (stars.length && rand(w) < 0.1 + me.reputation.fame / 120) { const p = pick(w, stars); if (willingness(me, p) > -5) { like(p, me, 12); buzz(p, pick(w, ["Hey, we haven't met. Big fan of what you're doing.", "My people said don't text you directly. So, hi.", "Are you coming to the thing on Friday? You should."])); } }
}
