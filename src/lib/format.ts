import type { Equipment, Settings } from '../data/types';

export const KG_PER_LB = 0.45359237;

export const toDisplay = (kg: number, units: Settings['units']) => (units === 'kg' ? kg : kg / KG_PER_LB);
export const fromDisplay = (v: number, units: Settings['units']) => (units === 'kg' ? v : v * KG_PER_LB);

export function fmtNum(n: number, max = 1) {
  return n.toLocaleString(undefined, { maximumFractionDigits: max });
}

export function fmtWeight(kg: number | null | undefined, units: Settings['units'], withUnit = true) {
  if (kg === null || kg === undefined) return '—';
  const v = toDisplay(kg, units);
  return fmtNum(Math.round(v * 4) / 4, 2) + (withUnit ? ` ${units}` : '');
}

/** Estimated maxes are estimates: show whole numbers. */
export function fmtE1(kg: number, units: Settings['units'], withUnit = true) {
  return fmtNum(Math.round(toDisplay(kg, units)), 0) + (withUnit ? ` ${units}` : '');
}

/** Big numbers like weekly volume: 12.4k */
export function fmtCompact(kg: number, units: Settings['units']) {
  const v = toDisplay(kg, units);
  return v >= 10000 ? `${fmtNum(v / 1000, 1)}k` : fmtNum(Math.round(v), 0);
}

/** Smallest practical load jump, in kg, for the user's unit system. */
export function increment(eq: Equipment, units: Settings['units']) {
  if (units === 'lb') return (eq === 'dumbbell' || eq === 'kettlebell' ? 5 : 5) * KG_PER_LB;
  switch (eq) {
    case 'barbell': return 2.5;
    case 'dumbbell': return 2;
    case 'kettlebell': return 4;
    default: return 2.5;
  }
}

/** Round a kg load to a loadable number in the user's units. */
export function roundLoad(kg: number, eq: Equipment, units: Settings['units']) {
  const step = units === 'lb' ? 5 : eq === 'dumbbell' ? 2 : eq === 'kettlebell' ? 4 : 2.5;
  const v = toDisplay(kg, units);
  return fromDisplay(Math.max(step, Math.round(v / step) * step), units);
}

export function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtMinutes(ms: number) {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

export function fmtDate(ts: number, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(ts).toLocaleDateString(undefined, opts);
}

export function relDay(ts: number) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const d1 = new Date(ts); d1.setHours(0, 0, 0, 0);
  const diff = Math.round((d0.getTime() - d1.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return fmtDate(ts);
}
