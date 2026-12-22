export const fall = {
  cash: (n: number) => { const a = Math.abs(n), s = n < 0 ? "−" : "", t = (x: number) => x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0).replace(/\.0+$/, ""); return s + "$" + (a >= 1e12 ? t(a / 1e12) + "T" : a >= 1e9 ? t(a / 1e9) + "B" : a >= 1e6 ? t(a / 1e6) + "M" : a >= 1e4 ? t(a / 1e3) + "K" : a >= 10 || a === 0 ? Math.round(a).toLocaleString() : a.toFixed(2).replace(/\.00$/, "")); },
  pct: (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`,
};
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
