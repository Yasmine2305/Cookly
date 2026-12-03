// Real prayer times (Aladhan API, free, Tunisian ministry method) → iftar & suhoor countdowns.
import { isoDay } from './dates';
import { tr } from './i18n';
import { getPref, setPref } from './prefs';
import type { LatLng } from './places';

export type DayTimes = { date: string; imsak: Date; fajr: Date; maghrib: Date; hijriMonth: number; hijriDay: number; hijriYear: number };

const at = (day: Date, hhmm: string) => { const [h, m] = hhmm.slice(0, 5).split(':').map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); };

async function timesFor(day: Date, pos: LatLng): Promise<DayTimes> {
  const key = `prayer_${isoDay(day)}_${pos.lat.toFixed(2)}_${pos.lng.toFixed(2)}`;
  let raw: any = null;
  try { raw = JSON.parse((await getPref(key)) ?? 'null'); } catch { raw = null; }
  if (!raw) {
    const d = `${String(day.getDate()).padStart(2, '0')}-${String(day.getMonth() + 1).padStart(2, '0')}-${day.getFullYear()}`;
    const res = await fetch(`https://api.aladhan.com/v1/timings/${d}?latitude=${pos.lat}&longitude=${pos.lng}&method=18`);
    if (!res.ok) throw new Error(tr('err.prayer'));
    raw = (await res.json()).data;
    await setPref(key, JSON.stringify(raw));
  }
  return {
    date: isoDay(day), imsak: at(day, raw.timings.Imsak), fajr: at(day, raw.timings.Fajr), maghrib: at(day, raw.timings.Maghrib),
    hijriMonth: Number(raw.date.hijri.month.number), hijriDay: Number(raw.date.hijri.day), hijriYear: Number(raw.date.hijri.year),
  };
}

/** Today's times, and the next event to count down to (iftar = maghrib, end of suhoor = imsak). */
export async function ramadanDay(pos: LatLng) {
  const now = new Date();
  const today = await timesFor(now, pos);
  let next: { kind: 'iftar' | 'suhoor'; at: Date };
  if (now < today.imsak) next = { kind: 'suhoor', at: today.imsak };
  else if (now < today.maghrib) next = { kind: 'iftar', at: today.maghrib };
  else {
    const tomorrow = await timesFor(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), pos);
    next = { kind: 'suhoor', at: tomorrow.imsak };
  }
  return { today, next, isRamadan: today.hijriMonth === 9 };
}

export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(x).padStart(2, '0')}`;
}
