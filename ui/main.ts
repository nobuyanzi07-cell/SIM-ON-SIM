// The screen: your life in the middle, four doors round it, and a phone in your pocket.
import * as e from "../engine/engine";
import { answer, carryOn, newGame, nextYear } from "../engine/game";
import * as bank from "../engine/bank";
import * as globe from "../engine/globe";
import * as jobs from "../engine/jobs";
import * as just from "../engine/justice";
import * as life from "../engine/life";
import * as nat from "../engine/nations";
import * as ph from "../engine/phone";
import * as pol from "../engine/politics";
import * as rich from "../engine/rich";
import * as space from "../engine/space";
import * as town from "../engine/town";
import { answerControversy } from "../engine/showbiz";
import { careerById, titleAt } from "../engine/catalog";
import { F, PAGES, type Group, type Page, type Row } from "./menu";
import { APPS, mailCount, unread } from "./phone";
import { esc, fall } from "./fmt";
import { icon, portrait, scene, skyIcon } from "./art";
import { drawEscape, drawMemory, newEscape, newMemory, stepEscape, type Escape, type Memory } from "./games";

type R = e.Result | void; type Stop = [string, string];
const $ = (s: string) => document.querySelector(s) as HTMLElement, cash = fall.cash, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 40) : ms));
let w: e.World | undefined, slot = 1, stack: Stop[] = [], pstack: Stop[] = [], phoneOpen = false, busy = false, typing = false, freshFrom = -1, snaps: { age: number; year: number; json: string }[] = [];
let acts: (() => void)[] = [], pop: { title: string; text: string; options: { t: string; do: () => void; bad?: boolean; main?: boolean }[]; html?: string } | undefined, esc6: Escape | undefined, mem: Memory | undefined, watching = false;
const me = () => w!.people[w!.playerId], up1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const on = (fn: () => void) => { acts.push(fn); return `data-a="${acts.length - 1}"`; };

// ---------- Saving: three lives, kept in this browser ----------
const mini: Record<string, string> = {};
const db = new Promise<IDBDatabase | undefined>((ok) => { try { const r = indexedDB.open("a-whole-life", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); r.onblocked = () => ok(undefined); } catch { ok(undefined); } });
async function put(k: string, v: string | undefined) { if (v === undefined) delete mini[k]; else mini[k] = v; const d = await db; try { if (d) { const s = d.transaction("s", "readwrite").objectStore("s"); if (v === undefined) s.delete(k); else s.put(v, k); } else if (v === undefined) localStorage.removeItem("awl-" + k); else localStorage.setItem("awl-" + k, v); } catch { /* playing without a save is fine */ } }
async function get(k: string): Promise<string | undefined> { if (mini[k]) return mini[k]; const d = await db; try { if (d) return await new Promise((ok) => { const r = d.transaction("s").objectStore("s").get(k); r.onsuccess = () => ok(r.result as string); r.onerror = () => ok(undefined); }); return localStorage.getItem("awl-" + k) ?? undefined; } catch { return undefined; } }
interface Meta { name: string; age: number; year: number; country: string; alive: boolean }
let metas: Record<number, Meta | undefined> = {}, saving = 0;
const save = () => { clearTimeout(saving); saving = window.setTimeout(saveNow, 500); };
function saveNow() { if (!w) return; const p = me(); metas[slot] = { name: p.name, age: p.age, year: w.year, country: w.country.name, alive: p.alive }; void put("life" + slot, JSON.stringify(w)); void put("meta", JSON.stringify({ slot, metas })); }
const load = (json: string | undefined): e.World | undefined => { try { const s = json && (JSON.parse(json) as e.World); if (s && s.people?.[s.playerId] && s.life && s.town) return s; } catch { /* a broken save */ } return undefined; };

// ---------- Drawing pages ----------
const meter = ([l, v]: [string, number]) => { const n = Math.max(0, Math.min(100, v)); return `<div class="meter ${n < 25 && !/Fame|Fear|interest|Evidence|Difficulty|Corruption/.test(l) ? "low" : ""}"><span>${esc(l)}</span><i><u style="width:${n}%"></u></i><b>${Math.round(v)}</b></div>`; };
const SURE = /^(sell|divorce|quit|drop out|retire|abdicate|close the|leave|kill|let them go|declare|break up|find them|buy a fake|talk to the police|rule alone|murder)/i;
const MAIN = /^(buy it, cash|open for business|start building|send the invitations|roll camera|open the fund|order the yacht|make it official|buy$|apply honestly|become an artist|get into the business)/i;
function press(r: Row, inPhone: boolean) {
  if (r.go) return () => { if (r.go![0] === "@phone") { phoneOpen = true; pstack = [["messages", ""], ["chat", r.go![1] ?? ""]]; } else { const s = inPhone ? pstack : stack, to: Stop = [r.go![0], r.go![1] ?? ""], top = s[s.length - 1]; if (top?.[0] === to[0] && ["everyone", "contacts", "stocks"].includes(to[0])) s[s.length - 1] = to; else s.push(to); if (to[0] === "@escape") esc6 = newEscape(me().jail?.security === "maximum" ? 2 : me().jail?.security === "medium" ? 1 : 0); if (to[0] === "@memory") { mem = newMemory(); void showSeq(); } } draw(); };
  const fn = r.do; if (!fn) return undefined;
  const run = () => act(fn, r.t);
  return r.bad && SURE.test(r.t) ? () => { pop = { title: r.t + "?", text: "You can't take this back.", options: [{ t: "Do it", do: () => { pop = undefined; run(); }, bad: true }, { t: "Leave it", do: () => { pop = undefined; draw(); } }] }; draw(); } : run;
}
function rowHtml(r: Row, inPhone: boolean) { const fn = press(r, inPhone), tag = fn ? "button" : "div"; return `<${tag} class="row ${MAIN.test(r.t) ? "main" : ""} ${r.bad ? "bad" : ""} ${r.on ? "on" : ""}" ${fn ? on(fn) : ""} ${r.off ? "disabled" : ""}>${r.face ? portrait(w!, r.face, "sm") : ""}<span><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ""}</span>${r.r ? `<em>${esc(r.r)}</em>` : ""}${r.go ? icon("go") : r.on ? icon("check") : ""}</${tag}>`; }
const chipHtml = (r: Row, inPhone: boolean) => { const fn = press(r, inPhone); return `<button class="chip ${r.bad ? "bad" : ""} ${r.on ? "on" : ""}" ${fn ? on(fn) : "disabled"} ${r.off ? "disabled" : ""}>${esc(r.t)}${r.r ? ` <em>${esc(r.r)}</em>` : ""}</button>`; };
const groupHtml = (g: Group, inPhone: boolean) => `<section class="g">${g.h ? `<h2>${esc(g.h)}</h2>` : ""}${g.figure ? `<div class="figure"><small>${esc(g.figure[0])}</small><strong>${esc(g.figure[1])}</strong>${g.figure[2] ? `<span>${esc(g.figure[2])}</span>` : ""}</div>` : ""}${g.note ? `<p class="hush">${esc(g.note)}</p>` : ""}${g.html ?? ""}${g.meters?.length ? `<div class="meters">${g.meters.map(meter).join("")}</div>` : ""}${g.input ? `<label>${esc(g.input.label)}<input data-f="${g.input.id}" id="${inPhone ? "p" : "s"}-${g.input.id}" value="${esc(g.input.value)}" ${g.input.num ? 'inputmode="decimal"' : ""} autocomplete="off"></label>` : ""}${g.rows?.length ? `<div class="rows">${g.rows.map((r) => rowHtml(r, inPhone)).join("")}</div>` : ""}${g.chips?.length ? `<div class="chips">${g.chips.map((r) => chipHtml(r, inPhone)).join("")}</div>` : ""}</section>`;
const special: Record<string, () => Page> = {
  "@time": () => ({ title: "Time machine", groups: [{ note: snaps.length ? "Go back, and live it again. Everything after that is gone." : "Live a year or two first. Then you can come back to it.", rows: [...snaps].reverse().map((s) => ({ t: `Back to when you were ${s.age}`, s: String(s.year), do: () => { const old = load(s.json); if (!old) return e.no("The machine coughs."); w = old; snaps = snaps.filter((x) => x.year < s.year); stack = []; freshFrom = -1; return e.yes("The light goes strange. You know exactly what everyone's about to say."); } })) }] }),
  "@saves": () => ({ title: "Your lives", groups: [{ note: "Each life saves by itself in this browser.", rows: [1, 2, 3].map((n) => { const m = metas[n]; return { t: m ? `${m.name}, ${m.age}` : "Empty", s: m ? `${m.country}, ${m.year}${m.alive ? "" : ". This life is over"}` : "Start a new life here", r: n === slot ? "Playing now" : "", on: n === slot, do: n === slot ? undefined : () => { void swap(n); } }; }) }, { rows: [{ t: "Start again in this place", s: "Ends this life, and begins another", bad: true, do: () => { pop = { title: "End this life?", text: `${me().name}'s story will be gone.`, options: [{ t: "Start a new life", bad: true, do: () => { pop = undefined; w = undefined; stack = []; snaps = []; metas[slot] = undefined; void put("life" + slot, undefined); draw(); } }, { t: "Keep living", do: () => { pop = undefined; draw(); } }] }; } }] }] }),
  "@escape": () => ({ title: "Over the wall", groups: [{ html: esc6 ? drawEscape(esc6) : "" }] }),
  "@memory": () => ({ title: "Memory test", groups: [{ html: mem ? drawMemory(mem, watching) : "" }] }),
};
const pageOf = ([id, arg]: Stop): Page => { try { return special[id]?.() ?? PAGES[id](w!, me(), arg); } catch (x) { console.error(id, arg, x); return { title: "Closed", groups: [{ note: "There's nothing here any more." }] }; } };

// ---------- Doing things ----------
let hide = 0;
function toast(r: e.Result) { const t = $("#toast"); t.textContent = r.message; t.className = r.ok ? "on" : "on no"; clearTimeout(hide); hide = window.setTimeout(() => { t.className = ""; }, 2400 + r.message.length * 42); }
const mark = () => { const p = me(), c = w!.town!.clock; return `${Math.round(p.cash)}|${Math.round(p.energy)}|${c.month}|${c.day}|${c.hour}|${p.jail?.monthsLeft}`; };
/** Anything that ends an age, a month or a sentence gets written down. */
function wrote(r: e.Result, before: string) { if (w && r.message.length > 12 && (r.ok || mark() !== before)) life.note(w, r.message, r.ok ? "plain" : "bad"); awards(); }
function awards() { if (!w) return; const got = life.check(w); if (got.length) { for (const g of got) life.note(w, `Achievement: ${g}.`, "good"); confetti(); } }
function act(fn: () => R, _label = "") {
  if (busy || !w) return;
  try { const b = mark(), y = w.year, r = fn(); if (w && me().alive) { if (r) { wrote(r, b); toast(r); } if (w.year !== y) freshFrom = -1; } } catch (x) { console.error(x); toast(e.no("Something slipped. Try that again.")); }
  draw(); save();
}
function waiting(): typeof pop {
  if (!w || !me().alive) return undefined;
  const p = me(), c = just.myCase(w), q = (title: string, text: string, opts: string[], fn: (i: number) => R, log = true, html = ""): typeof pop => ({ title, text, html, options: opts.map((t, i) => ({ t, do: () => settle(() => fn(i), log ? text : "") })) });
  if (c?.stage === "trial" && just.TRIAL[c.step]) return q("In court", just.TRIAL[c.step].ask, just.TRIAL[c.step].options, (i) => just.argue(w!, p, i), false);
  if (w.space?.flight) return q(w.space.flight.mission.name, space.flightAsk(w), space.flightChoices(w), (i) => space.decideInFlight(w!, p, i));
  const d = w.politics?.campaign?.debate; if (d) return q("The debate", d.question, d.options, (i) => pol.answerDebate(w!, p, i));
  if (w.globe?.draft) return q("Called up", w.globe.draft.text, w.globe.draft.options, (i) => globe.answerDraft(w!, p, i));
  const v = w.jobs?.interview; if (v) { const job = titleAt(careerById(v.vacancy.careerId), v.vacancy.rung), at = w.jobs!.employers[v.vacancy.employerId].name; if (!v.offer) return q(`Interview: ${job}`, v.asked[v.step].question, v.asked[v.step].options, (i) => jobs.answer(w!, p, i), false); const o = v.offer; return q("You got it", `${at} wants you as ${/^[aeiou]/i.test(job) ? "an" : "a"} ${job.toLowerCase()}. ${cash(o.salary)} a year, with a ${Math.round(o.bonus * 100)}% bonus.`, ["Take the job", "Ask for 8% more", "Ask for 20% more", "Turn it down"], (i) => (i === 0 ? jobs.acceptOffer(w!, p) : i === 3 ? jobs.declineOffer(w!) : jobs.negotiateOffer(w!, p, { salary: Math.round(o.salary * (i === 1 ? 1.08 : 1.2)) })), false); }
  const t = w.town!.todo[0]; if (t) return q({ surprise: "One day", court: "In court", caught: "At home" }[t.kind] ?? "Your choice", t.text, t.options, (i) => answer(w!, t.id, i));
  const s = w.jobs?.situations[0]; if (s) return q("At work", s.text, s.options, (i) => jobs.answerSituation(w!, p, s.id, i));
  const m = w.rich?.moments[0]; if (m) return q("Someone wants you", m.text, m.options, (i) => rich.answerMoment(w!, p, m.id, i));
  const x = w.showbiz?.controversies[0]; if (x) return q("Everyone's talking", x.text, x.options, (i) => answerControversy(w!, p, x.id, i));
  return undefined;
}
/** Answer a pop-up, and see what came of it in the same place. */
function settle(fn: () => R, asked = "") {
  const b = mark(); let r: R;
  try { r = fn(); } catch (x) { console.error(x); r = e.no("Something slipped. It passes."); w!.town!.todo.shift(); }
  if (r && w) { wrote({ ...r, message: [asked, r.message].filter(Boolean).join(" ") }, b + "x"); pop = { title: r.ok ? "" : "Oh", text: r.message, options: [{ t: "Carry on", main: true, do: () => { pop = undefined; draw(); } }] }; }
  draw(); save();
}
function liveYear() {
  if (!w || busy || !me().alive) return;
  busy = true; $("#toast").className = "";
  snaps = [...snaps, { age: me().age, year: w.year, json: JSON.stringify(w) }].slice(-5);
  const len = w.life!.log.length, was = w.life!.log[len - 1];
  try { nextYear(w); } catch (x) { console.error(x); const back = load(snaps.pop()!.json); if (back) w = back; toast(e.no("The year slipped. Try again.")); }
  const log = w.life!.log; freshFrom = log.indexOf(was) + 1;
  if (me().alive && [1, 18, 30, 50, 100].includes(me().age)) confetti();
  if (me().alive) awards();
  busy = false; stack = []; phoneOpen = false; draw(); const h = $("#hero"); if (h) { h.classList.remove("turn"); void h.offsetWidth; h.classList.add("turn"); } save();
}
async function swap(n: number) { saveNow(); slot = n; stack = []; snaps = []; phoneOpen = false; freshFrom = -1; w = load(await get("life" + n)); void put("meta", JSON.stringify({ slot, metas })); draw(); }

// ---------- The phone ----------
async function text(words: string) {
  const id = pstack[pstack.length - 1]?.[1]; if (!w || !id || busy || !words.trim()) return;
  busy = true; const before = ph.threadWith(w, id).messages.length, r = ph.sendText(w, me(), id, words), t = ph.threadWith(w, id), replies = t.messages.splice(before + 1); draw();
  for (const m of replies) { typing = true; draw(); await wait(600 + Math.min(1200, m.text.length * 20)); typing = false; t.messages.push(m); if (phoneOpen) draw(); }
  if (!replies.length) toast(e.no(r.ok ? { letters: "No reply comes.", telephone: "It rings, and rings.", mobile: "No answer.", smartphone: "Seen." }[ph.device(w)] : r.message));
  busy = false; draw(); save();
}
function chatHtml(id: string) {
  const o = w!.people[id], t = ph.openThread(w!, id), say = (x: string) => `<button class="chip" ${on(() => void text(x))}>${esc(x)}</button>`;
  return { body: `<div class="chat">${t.messages.map((m, i) => `<p class="bub ${m.from === me().id ? "out" : "in"} ${i >= t.messages.length - 1 ? "new" : ""}">${esc(m.text)}</p>`).join("") || `<p class="hush">Say anything you like to ${esc(o.name.split(" ")[0])}. They'll answer in their own way.</p>`}${typing ? `<p class="bub in dots"><i></i><i></i><i></i></p>` : ""}</div>`, foot: `<div class="quick">${["Hey, how are you?", "Want to get dinner?", "I'm a big fan", "I'm sorry", "Yes"].map(say).join("")}</div><form id="write"><input id="msg" placeholder="${ph.device(w!) === "letters" ? "Dear…" : "Message"}" autocomplete="off" aria-label="Message"><button aria-label="Send">${icon("send")}</button></form>` };
}
function phoneHtml() {
  const f = town.forecast(w!), top = pstack[pstack.length - 1], bar = `<div class="pbar"><span>${f.time}</span><span>${skyIcon(w!)}${f.temp}°</span></div>`, home = `<button class="homebar" ${on(() => { if (pstack.length) pstack = []; else phoneOpen = false; draw(); })} aria-label="${pstack.length ? "Phone home screen" : "Put the phone away"}"><i></i></button>`;
  if (!top) return `${bar}<div class="phome"><div class="pclock"><b>${f.time}</b><span>${esc(f.date)}</span></div><div class="grid">${APPS(w!).map(([id, n, ic, c]) => `<button class="app" ${on(() => { pstack = [[id, ""]]; draw(); })}><i>${icon(ic)}${c ? `<em>${c > 9 ? "9+" : c}</em>` : ""}</i><span>${esc(n)}</span></button>`).join("")}</div><button class="chip away" ${on(() => { phoneOpen = false; draw(); })}>Put it away</button></div>${home}`;
  const pg = pageOf(top), chat = top[0] === "chat" ? chatHtml(top[1]) : undefined;
  return `${bar}<header><button ${on(() => { pstack.pop(); draw(); })} aria-label="Back">${icon("back")}</button><h1>${esc(pg.title)}</h1></header><div class="body" data-k="p${top.join()}">${chat?.body ?? pg.groups.map((g) => groupHtml(g, true)).join("")}</div>${chat?.foot ?? ""}${home}`;
}

// ---------- The dashboard ----------
function ideas(p: e.Person): Row[] {
  const T = w!.town!, n = T.needs, L = w!.life!, out: Row[] = [], add = (t: string, s: string, page: string, arg = "") => out.push({ t, s, go: [page, arg] });
  if (p.jail) return [{ t: "Get through the day", s: "Work, study, stay out of trouble", go: ["prison", ""] }];
  if (just.myCase(w!)) add("Deal with the law", "Someone's asking questions", "case");
  if (p.age < 4) return [{ t: "See your family", s: "They're very big", go: ["people", ""] }];
  if (n.food < 35) add("Eat something", "You're hungry", "home"); if (n.rest < 30) add("Get some sleep", "You're worn out", "home");
  if (p.health < 50) add("Look after yourself", "Your body's asking", "self"); if (p.happiness < 40) add("Do something fun", "It's been a heavy while", "out");
  if (p.age < 18) { add("Do something today", "Play, study, explore", "work"); if (p.age > 5) add("School life", "Friends, clubs and bullies", "school"); }
  else { if (bank.bankOf(p).arrears > 0) out.push({ t: "Pay what you owe", s: "Bills are piling up", do: () => { phoneOpen = true; pstack = [["bank", ""]]; } }); if (!p.job && !p.career && !p.education.enrolled && !p.pension.retired && p.age < 64) { add("Find a job", `${w!.jobs!.vacancies.length} openings today`, "findjob"); if (!p.education.degrees.length && p.age < 30) add("Go to university", `Your grade is ${Math.round(p.education.grade)}`, "education"); } if (!p.partnerId && !L.dates.length) add("Meet someone", "Apps, friends, blind dates", "love"); const mate = p.partnerId ?? L.dates[0]; if (mate && (w!.people[mate].relationships[p.id] ?? 0) < 30) add("Plan a date", w!.people[mate].name.split(" ")[0], "person", mate); if (!p.driving?.licence) add("Learn to drive", "Take your test", "driving"); if (p.home?.kind !== "own" && p.cash > 60_000 * e.wealth(w!)) add("Buy a home", "You can afford to look", "buyhome"); if (p.cash > 2_500 * e.wealth(w!) && !Object.values(w!.firms?.firms ?? {}).some((x) => x.ownerId === p.id)) add("Start a business", "From a kiosk to a mall", "firms"); if (p.age > 55 && !p.will) add("Write a will", "While you're feeling well", "will"); }
  if (!L.pets.length && p.age > 7) add("Adopt a pet", `${L.shelter.length} waiting at the shelter`, "shelter"); if (T.sky === "clear") add("Go out", `${T.temp} degrees and clear`, "out");
  return out.slice(0, 5);
}
function dashHtml() {
  const p = me(), L = w!.life!, f = town.forecast(w!), log = L.log, from = Math.max(0, log.length - 160), b = p.bank, stat: [string, number][] = [["Happiness", p.happiness], ["Health", p.health], ["Smarts", p.apt.brains], ["Looks", L.looks], ["Energy", Math.min(100, p.energy)]];
  let lastAge = -1, h = ""; for (let i = from; i < log.length; i++) { const x = log[i], new_ = freshFrom >= 0 && i >= freshFrom; if (x.age !== lastAge) { h += `<h3 class="${new_ ? "in" : ""}" style="--i:0">Age ${x.age}<small>${x.year}</small></h3>`; lastAge = x.age; } h += `<p class="${x.tone} ${new_ ? "in" : ""}" style="--i:${new_ ? Math.min(i - freshFrom + 1, 12) : 0}">${esc(x.text)}</p>`; }
  if (lastAge !== p.age) h += `<h3>Age ${p.age}<small>${w!.year}</small></h3>`;
  const toBank = on(() => { phoneOpen = true; pstack = [["bank", ""]]; draw(); }), open = (id: string) => on(() => { stack = [[id, ""]]; draw(); });
  return `<div id="hero">${scene(w!)}<div class="sky"><button ${open(p.jail ? "prison" : "travel")}>${icon("map")}${esc(p.jail ? "Prison" : town.here(w!).name)}</button><span>${skyIcon(w!)}${f.temp}°</span></div></div>
    <div class="who"><button class="pic" ${open("me")} aria-label="About you">${portrait(w!, p)}</button><button class="id" ${open("me")}><strong>${esc(ph.nameWithTitle(w!, p))}</strong><small>${p.age === 0 ? "Newborn" : `${p.age}, ${esc((p.jail ? "In prison" : pol.politicalTitle(w!, p) !== "Citizen" && pol.seatOf(w!, p) ? pol.politicalTitle(w!, p) : up1(jobs.jobTitle(p))))}`}</small></button><button class="cash" ${toBank}><strong>${cash(p.cash)}</strong><small>${(b?.offshore ?? 0) > 0 ? `${cash(b!.offshore)} offshore` : esc(f.date)}</small></button></div>
    <div class="stats">${stat.map(([l, v]) => `<div class="${v < 25 ? "low" : ""}"><span>${l}</span><i><u style="width:${Math.max(3, v)}%"></u></i></div>`).join("")}</div>
    <div class="ideas">${ideas(p).map((r) => `<button ${on(press(r.go ? { ...r, go: r.go } : r, false)!)}><b>${esc(r.t)}</b><small>${esc(r.s)}</small></button>`).join("")}</div>
    <div id="log" aria-live="polite">${h}</div>`;
}
function navHtml() { const cur = stack[0]?.[0], n = unread(w!) + mailCount(w!), b = (id: string, l: string) => `<button class="${cur === id ? "on" : ""}" ${on(() => { stack = cur === id && stack.length === 1 ? [] : [[id, ""]]; draw(); })}>${icon(id)}<span>${l}</span></button>`; return `<nav>${b("work", "Work")}${b("assets", "Assets")}<button class="age" ${on(liveYear)} aria-label="Live a year"><b>+1</b><span>Year</span></button>${b("people", "People")}${b("do", "Activities")}</nav><button class="pocket" ${on(() => { phoneOpen = true; draw(); })} aria-label="Open your phone">${icon("phone")}${n ? `<em>${n > 9 ? "9+" : n}</em>` : ""}</button>`; }

// ---------- Beginning and end ----------
const form: Record<string, string> = { name: "", country: "ke", born: "2005", start: "6", bg: "luck", sex: "m", real: "0" };
function setupHtml() {
  const info = nat.nationInfo(form.country), first = nat.earliestStart(info), born = Math.max(first - 18, Math.min(2026, +form.born || 2005)), start = Math.max(born + +form.start, first), gov = nat.GOVERNMENTS[nat.governmentIn(info, start)]; if (form.bg === "royal" && !gov.crown) form.bg = "luck";
  const one = (k: string, items: [string, string][]) => `<div class="chips">${items.map(([v, l]) => `<button class="chip ${form[k] === v ? "on" : ""}" ${on(() => { form[k] = v; draw(); })}>${esc(l)}</button>`).join("")}</div>`, others = [1, 2, 3].filter((n) => n !== slot && metas[n]);
  return `<div class="setup"><h1>A whole life</h1><p class="hush">Everything you do is remembered by someone.</p><label>Your name<input data-s="name" value="${esc(form.name)}" placeholder="Nathan" autocomplete="off"></label>${one("sex", [["m", "Boy"], ["f", "Girl"]])}<label>Born in<select data-s="country">${nat.NATIONS.map((n) => `<option value="${n.code}" ${n.code === form.country ? "selected" : ""}>${n.flag} ${esc(n.name)}${n.code === "za1" ? " (made up)" : ""}</option>`).join("")}</select></label><label>In the year <b id="bornOut">${born}</b><input data-s="born" type="range" min="${first - 18}" max="2026" value="${born}"></label>
    <h2>Start at</h2>${one("start", [["0", "Birth"], ["6", "School"], ["18", "Eighteen"]])}<h2>Your family</h2>${one("bg", [["luck", "Luck decides"], ["poor", "Poor"], ["middle", "Middle"], ["rich", "Rich"], ...(gov.crown ? [["royal", "Royal"] as [string, string]] : [])])}<h2>World events</h2>${one("real", [["0", "Made up"], ["1", "Real history"]])}
    <button class="go" ${on(begin)}>Be born</button><p class="hush">You'll start in ${start}. ${esc(info.name)} is ${/^[AEIOU]/.test(gov.name) ? "an" : "a"} ${esc(gov.name.toLowerCase())}.</p>${others.length ? `<h2>Or go back to</h2><div class="rows">${others.map((n) => `<button class="row" ${on(() => void swap(n))}><span><b>${esc(metas[n]!.name)}, ${metas[n]!.age}</b><small>${esc(metas[n]!.country)}, ${metas[n]!.year}</small></span>${icon("go")}</button>`).join("")}</div>` : ""}</div>`;
}
function begin() { const n = form.name.trim() || "Nathan"; w = newGame(Math.floor(Math.random() * 1e9), n, { country: form.country, born: +form.born, startAge: +form.start, sex: form.sex as e.Sex, realHistory: form.real === "1", background: form.bg === "luck" ? undefined : (form.bg as "poor") }); stack = []; pstack = []; snaps = []; freshFrom = 0; for (const k of Object.keys(F)) delete F[k]; draw(); save(); }
function goneHtml() {
  const p = me(), [name, line] = life.ribbonFor(w!, p), kids = e.childrenOf(w!, p).filter((c) => c.alive), L = w!.life!;
  return `<div class="setup end">${portrait(w!, p)}<h1>${esc(p.name)}</h1><p class="hush">${w!.year - p.age} to ${w!.year}. ${p.age} years.</p><div class="ribbon"><b>${esc(name)}</b><span>${esc(line)}</span></div><dl class="sums"><div><dt>Left behind</dt><dd>${cash(e.netWorth(w!, p))}</dd></div><div><dt>Children</dt><dd>${p.childIds.length}</dd></div><div><dt>Achievements</dt><dd>${L.done.length} of ${life.ACHIEVEMENTS.length}</dd></div></dl>
    <h2>The big days</h2>${L.log.filter((x) => x.tone === "big").slice(-9).map((x) => `<p class="head"><b>${x.age}</b> ${esc(x.text)}</p>`).join("")}${kids.length ? `<h2>Carry on as</h2><div class="rows">${kids.map((c) => `<button class="row" ${on(() => { if (carryOn(w!, c.id)) { stack = []; snaps = []; freshFrom = w!.life!.log.length - 1; draw(); save(); } })}>${portrait(w!, c, "sm")}<span><b>${esc(c.name)}</b><small>Your ${c.sex === "f" ? "daughter" : "son"}, ${c.age}</small></span>${icon("go")}</button>`).join("")}</div>` : ""}${snaps.length ? `<button class="chip wide" ${on(() => { const s = snaps.pop()!, old = load(s.json); if (old) { w = old; freshFrom = -1; draw(); save(); } })}>Use the time machine, one year back</button>` : ""}<button class="go" ${on(() => { w = undefined; snaps = []; metas[slot] = undefined; void put("life" + slot, undefined); draw(); })}>Start a new life</button></div>`;
}

// ---------- Putting it on the screen ----------
let shownPage = "", shownPhone = "", shownLog = -1, shownPop = "";
function draw() {
  acts = []; const root = $("#app"), wide = innerWidth >= 900, keep = (s: string) => (root.querySelector(s) as HTMLElement | null)?.scrollTop ?? 0, tops = { sheet: keep("#sheet .body"), phone: keep("#pocket .body"), log: keep("#log"), set: keep(".setup") }, foc = document.activeElement as HTMLInputElement | null, fid = foc?.id && root.contains(foc) ? foc.id : "", caret = foc?.selectionStart ?? null, idx = (root.querySelector(".ideas") as HTMLElement | null)?.scrollLeft ?? 0, msg = (root.querySelector("#msg") as HTMLInputElement | null)?.value ?? "";
  if (!w || !me().alive) { root.className = "plain"; root.innerHTML = w ? goneHtml() : setupHtml(); (root.querySelector(".setup") as HTMLElement).scrollTop = shownPage === (w ? "gone" : "setup") ? tops.set : 0; shownPage = w ? "gone" : "setup"; if (w && shownLog !== -2) { shownLog = -2; } return; }
  if (me().jail && stack[0]?.[0] === "do" && stack.length === 1) stack = [["prison", ""]];
  const top = stack[stack.length - 1] ?? (wide ? ([me().jail ? "prison" : "do", ""] as Stop) : undefined), pg = top && pageOf(top), key = top?.join() ?? "", pkey = phoneOpen ? "p" + (pstack[pstack.length - 1]?.join() ?? "home") : "", ask = pop ?? waiting(), akey = ask ? ask.title + ask.text : "";
  root.className = `${me().jail ? "jailed" : ""} ${pg ? "paged" : ""}`;
  root.innerHTML = `<div id="dash">${dashHtml()}${navHtml()}</div>${pg ? `<div id="sheet" class="${key === shownPage ? "" : "enter"}"><header>${stack.length ? `<button ${on(() => { stack.pop(); draw(); })} aria-label="Back">${icon(stack.length > 1 ? "back" : "close")}</button>` : ""}<h1>${esc(pg.title)}</h1><span>${Math.round(me().energy)} energy</span>${wide ? "" : `<button class="ph" ${on(() => { phoneOpen = true; draw(); })} aria-label="Open your phone">${icon("phone")}${unread(w) + mailCount(w) ? "<em></em>" : ""}</button>`}</header><div class="body">${pg.groups.map((g) => groupHtml(g, false)).join("")}</div></div>` : ""}${phoneOpen ? `<div id="scrim" ${on(() => { phoneOpen = false; draw(); })}></div><div id="pocket" class="${shownPhone ? "" : "enter"}" role="dialog" aria-label="Your phone">${phoneHtml()}</div>` : ""}${ask ? `<div id="pop" class="${akey === shownPop ? "" : "enter"}"><div role="dialog" aria-modal="true" aria-label="${esc(ask.title || "What happened")}">${ask.title ? `<h2>${esc(ask.title)}</h2>` : ""}<p>${esc(ask.text)}</p>${ask.html ?? ""}<div class="opts">${ask.options.map((o) => `<button class="${o.bad ? "bad" : ""} ${o.main ? "main" : ""}" ${on(o.do)}>${esc(o.t)}</button>`).join("")}</div></div></div>` : ""}`;
  const set = (s: string, v: number) => { const x = root.querySelector(s) as HTMLElement | null; if (x) x.scrollTop = v; };
  if (key === shownPage) set("#sheet .body", tops.sheet); if (pkey === shownPhone) set("#pocket .body", tops.phone); if (pstack[pstack.length - 1]?.[0] === "chat") set("#pocket .body", 1e6);
  const L = w.life!.log.length; if (L === shownLog) set("#log", tops.log); else set("#log", 1e7); const ide = root.querySelector(".ideas"); if (ide && L === shownLog) ide.scrollLeft = idx;
  shownLog = L; shownPage = key; shownPhone = pkey; if (ask && akey !== shownPop) (root.querySelector("#pop [role=dialog]") as HTMLElement).tabIndex = -1, (root.querySelector("#pop [role=dialog]") as HTMLElement).focus({ preventScroll: true }); shownPop = akey; freshFrom = -1;
  const mb = root.querySelector("#msg") as HTMLInputElement | null; if (mb && msg && !busy) mb.value = msg; if (fid && !ask) { const x = document.getElementById(fid) as HTMLInputElement | null; x?.focus({ preventScroll: true }); if (caret !== null) try { x?.setSelectionRange(caret, caret); } catch { /* not a text box */ } }
}
async function showSeq() { watching = true; await wait(500); for (const n of mem?.seq ?? []) { if (!mem) return; mem.showing = n; draw(); await new Promise((r) => setTimeout(r, 430)); mem.showing = -1; draw(); await new Promise((r) => setTimeout(r, 170)); } watching = false; draw(); }
function confetti() { if (calm) return; const box = $("#confetti"); box.innerHTML = Array.from({ length: 40 }, (_, i) => `<i class="c${i % 4}" style="--x:${Math.round(Math.random() * 100)}%;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(Math.random() * 0.5).toFixed(2)}s;--s:${Math.round(Math.random() * 80 - 40)}px"></i>`).join(""); setTimeout(() => { box.innerHTML = ""; }, 3200); }

document.addEventListener("click", (ev) => {
  const el = (ev.target as HTMLElement).closest("[data-a],[data-g],[data-m]") as HTMLElement | null; if (!el || (el as HTMLButtonElement).disabled) return;
  if (el.dataset.a) acts[+el.dataset.a]?.();
  else if (el.dataset.g && esc6 && w) { const [x, y] = el.dataset.g.split(",").map(Number); stepEscape(esc6, x, y); if (esc6.over) { const won = esc6.over === "won"; esc6 = undefined; stack = []; settle(() => just.inside(w!, me(), "escape", won)); } else draw(); }
  else if (el.dataset.m && mem && !watching) { const n = +el.dataset.m; if (mem.seq[mem.at] === n) { mem.at++; if (mem.at === mem.seq.length) { mem.score = mem.seq.length; mem.at = 0; mem.seq.push(Math.floor(Math.random() * 9)); void showSeq(); } } else { const s = mem.score; mem = undefined; stack.pop(); act(() => life.selfCare(w!, me(), "memoryTest", String(s))); } }
});
document.addEventListener("submit", (ev) => { ev.preventDefault(); const m = $("#msg") as HTMLInputElement, v = m.value; m.value = ""; void text(v); });
document.addEventListener("input", (ev) => { const el = ev.target as HTMLInputElement; if (el.dataset.f) { F[el.dataset.f] = el.value; if (el.dataset.f === "find") draw(); } if (el.dataset.s) { form[el.dataset.s] = el.value; if (el.dataset.s === "born") $("#bornOut").textContent = el.value; } });
document.addEventListener("change", (ev) => { const el = ev.target as HTMLInputElement; if (el.dataset.s && el.dataset.s !== "name") draw(); });
function back() { if (pop && pop.options.length > 1) pop = undefined; else if (phoneOpen) { if (pstack.length) pstack.pop(); else phoneOpen = false; } else if (stack.length) stack.pop(); else return false; draw(); return true; }
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") back(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); });
let wideNow = innerWidth >= 900; addEventListener("resize", () => { if (innerWidth >= 900 !== wideNow) { wideNow = innerWidth >= 900; draw(); } });
type Hot = { snapshot(f: () => unknown): void; ready?(f: (d: unknown) => void): void; data?: unknown };
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
async function start(d?: unknown) {
  const h = (d as { w?: e.World } | undefined)?.w; try { const m = JSON.parse((await get("meta")) ?? "null") as { slot: number; metas: typeof metas } | null; if (m) { slot = m.slot || 1; metas = m.metas ?? {}; } } catch { /* first time */ }
  w = h?.life && h.town ? h : load(await get("life" + slot)); draw();
}
Object.assign(window, { lifeBack: back, lifeSave: saveNow }); // the Android app calls these
hot?.snapshot(() => ({ w }));
if (hot?.ready) hot.ready((d) => void start(d)); else void start(hot?.data);
