import { currentLang, tr } from './i18n';

export function mondayOf(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // 0 = Monday
  x.setDate(x.getDate() - dow);
  return x;
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayIndex = (d: Date) => (d.getDay() + 6) % 7;

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return tr('common.now');
  if (s < 3600) return tr('common.agoMin', { n: Math.floor(s / 60) });
  if (s < 86400) return tr('common.agoH', { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return tr('common.agoD', { n: Math.floor(s / 86400) });
  return fmtDate(new Date(iso));
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return tr('greet.morning');
  if (h < 18) return tr('greet.day');
  return tr('greet.evening');
}

/** Short date in the member's language. */
export function fmtDate(d: Date) {
  const l = currentLang();
  try { return d.toLocaleDateString(l === 'ar' ? 'ar-TN' : l === 'fr' ? 'fr-FR' : 'en-GB'); } catch { return d.toLocaleDateString(); }
}

/** "1500" → "25:00", "4000" → "1h06" */
export function fmtTimer(s: number) {
  const m = Math.floor(s / 60), x = Math.floor(s % 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
}
