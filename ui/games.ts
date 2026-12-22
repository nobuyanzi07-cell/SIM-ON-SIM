// Two small games: getting past the guard, and remembering a pattern.
import { icon } from "./art";
export interface Escape { n: number; walls: Set<string>; me: [number, number]; guard: [number, number]; out: [number, number]; moves: number; over?: "won" | "caught" }
const key = (x: number, y: number, d: "r" | "d") => `${x},${y},${d}`;
const free = (g: Escape, [x, y]: [number, number], dx: number, dy: number) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= g.n || Y >= g.n) return false; return !g.walls.has(dx === 1 ? key(x, y, "r") : dx === -1 ? key(X, Y, "r") : dy === 1 ? key(x, y, "d") : key(X, Y, "d")); };
/** The guard takes two steps for each of yours. He goes sideways first, and he isn't clever about walls. */
function chase(g: Escape, me: [number, number], at: [number, number]): [number, number] {
  let [x, y] = at;
  for (let i = 0; i < 2; i++) { const dx = Math.sign(me[0] - x), dy = Math.sign(me[1] - y); if (dx && free(g, [x, y], dx, 0)) x += dx; else if (dy && free(g, [x, y], 0, dy)) y += dy; }
  return [x, y];
}
const STEPS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]];
function solve(g: Escape): number {
  const seen = new Set<string>(), q: [[number, number], [number, number], number][] = [[g.me, g.guard, 0]];
  while (q.length) {
    const [m, c, k] = q.shift()!;
    for (const [dx, dy] of STEPS) {
      if ((dx || dy) && !free(g, m, dx, dy)) continue; const n: [number, number] = [m[0] + dx, m[1] + dy];
      if (n[0] === g.out[0] && n[1] === g.out[1]) return k + 1; if (n[0] === c[0] && n[1] === c[1]) continue;
      const d = chase(g, n, c); if (d[0] === n[0] && d[1] === n[1]) continue; const id = [...n, ...d].join(); if (!seen.has(id)) { seen.add(id); q.push([n, d, k + 1]); }
    }
  }
  return 0;
}
export function newEscape(hard: number): Escape {
  const n = hard > 1 ? 7 : 6, r = (k: number) => Math.floor(Math.random() * k); let best: Escape | undefined, most = 0;
  for (let i = 0; i < 1500; i++) {
    const g: Escape = { n, walls: new Set(), me: [0, r(n)], guard: [2 + r(n - 2), r(n)], out: [n - 1, r(n)], moves: 0 };
    for (let k = 0; k < n * 2.2; k++) g.walls.add(key(r(n), r(n), Math.random() < 0.5 ? "r" : "d"));
    if (g.guard.join() === g.me.join()) continue; const s = solve(g); if (s > most && s < 26) { most = s; best = g; } if (most >= 7 + hard * 3) break;
  }
  return best!;
}
export function stepEscape(g: Escape, dx: number, dy: number) {
  if (g.over || ((dx || dy) && !free(g, g.me, dx, dy))) return; g.me = [g.me[0] + dx, g.me[1] + dy]; g.moves++;
  if (g.me.join() === g.out.join()) { g.over = "won"; return; } if (g.me.join() === g.guard.join()) { g.over = "caught"; return; }
  g.guard = chase(g, g.me, g.guard); if (g.me.join() === g.guard.join()) g.over = "caught";
}
export function drawEscape(g: Escape): string {
  const s = 300 / g.n, c = ([x, y]: [number, number]) => `cx="${(x + 0.5) * s}" cy="${(y + 0.5) * s}"`;
  const walls = [...g.walls].map((k) => { const [x, y, d] = k.split(","), a = +x, b = +y; return d === "r" ? (a < g.n - 1 ? `M${(a + 1) * s} ${b * s}v${s}` : "") : b < g.n - 1 ? `M${a * s} ${(b + 1) * s}h${s}` : ""; }).join("");
  const grid = Array.from({ length: g.n - 1 }, (_, i) => `M${(i + 1) * s} 0v300M0 ${(i + 1) * s}h300`).join("");
  return `<p class="hush">You're gold. The guard is red, and takes two steps for each of yours. He always tries sideways first. Get to the open gate.</p><svg class="maze" viewBox="-4 -4 308 308" role="img" aria-label="Prison yard"><rect width="300" height="300" rx="6" class="yard"/><path d="${grid}" class="grid"/><rect x="${g.out[0] * s + 6}" y="${g.out[1] * s + 6}" width="${s - 12}" height="${s - 12}" rx="6" class="gate"/><path d="${walls}" class="wall"/><circle ${c(g.guard)} r="${s * 0.28}" class="guard"/><circle ${c(g.me)} r="${s * 0.28}" class="me"/></svg>
    <div class="pad"><button data-g="0,-1" aria-label="Up">${icon("up")}</button><button data-g="-1,0" aria-label="Left">${icon("left")}</button><button data-g="0,0">Wait</button><button data-g="1,0" aria-label="Right">${icon("right")}</button><button data-g="0,1" aria-label="Down">${icon("down")}</button></div>`;
}
export interface Memory { seq: number[]; at: number; showing: number; score: number; over: boolean }
export const newMemory = (): Memory => ({ seq: [Math.floor(Math.random() * 9)], at: 0, showing: -1, score: 0, over: false });
export const drawMemory = (m: Memory, watching: boolean) => `<p class="hush">${m.over ? `You got ${m.score} in a row.` : watching ? "Watch." : "Now you."}</p><div class="tiles">${Array.from({ length: 9 }, (_, i) => `<button data-m="${i}" class="${m.showing === i ? "lit" : ""}" aria-label="Tile ${i + 1}" ${watching || m.over ? "disabled" : ""}></button>`).join("")}</div>`;
