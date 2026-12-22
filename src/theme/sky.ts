/** A life is one day. The sky behind the dashboard moves from dawn to night as the character ages. */
const STOPS: { age: number; top: string; bottom: string }[] = [
  { age: 0, top: '#3E3A78', bottom: '#D97F85' },
  { age: 12, top: '#1C62A8', bottom: '#5FAFDB' },
  { age: 25, top: '#0E55A6', bottom: '#3F9FDB' },
  { age: 45, top: '#28529B', bottom: '#D79A50' },
  { age: 60, top: '#6E3468', bottom: '#EC8147' },
  { age: 75, top: '#2C2357', bottom: '#BC5674' },
  { age: 90, top: '#0B112E', bottom: '#373C78' },
];

function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function skyFor(age: number): [string, string] {
  const next = STOPS.findIndex((s) => s.age > age);
  if (next === -1) {
    const last = STOPS[STOPS.length - 1]!;
    return [last.top, last.bottom];
  }
  const to = STOPS[next]!;
  const from = STOPS[next - 1]!;
  const t = (age - from.age) / (to.age - from.age);
  return [mix(from.top, to.top, t), mix(from.bottom, to.bottom, t)];
}
