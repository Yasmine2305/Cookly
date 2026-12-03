// Real-world places: the member's GPS position, the food shops around it (OpenStreetMap),
// their opening hours, and real road routes (OSRM). No API key is needed for any of them.
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import * as repo from '@/db/repo';
import { tr } from '@/lib/i18n';
import { getPref, setPref } from '@/lib/prefs';
import type { DB } from '@/lib/supabase';

export type LatLng = { lat: number; lng: number };
export type Position = LatLng & { label: string; /** true = GPS, false = profile address */ exact: boolean };
export type ShopKind = 'supermarket' | 'grocery' | 'greengrocer' | 'butcher' | 'bakery' | 'fish';
export interface Shop extends LatLng {
  id: string;
  name: string;
  kind: ShopKind;
  address?: string;
  /** null = the shop's opening hours are not published on OpenStreetMap */
  open: boolean | null;
  hoursToday?: string;
  distanceKm: number;
  letter: string;
  color: string;
}
export interface Route { distanceKm: number; minutes: number; mode: 'walking' | 'driving'; path: [number, number][] }

/* ------------------------------------------------------------------ helpers */
export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
async function fetchJson(url: string, init: RequestInit = {}, ms = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new Error('timeout');
    throw e;
  } finally { clearTimeout(t); }
}
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/* ------------------------------------------------------------------ where am I? */
/** Ask for the position again next time (e.g. after the user turned location on). */
export function forgetPosition() { cache.delete('position'); }

/** GPS position when the member allows it; otherwise the home address of their profile. */
export async function myPosition(db: DB): Promise<Position> {
  return cached('position', 60_000, async () => {
    const gps = async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return null;
      const last = await Location.getLastKnownPositionAsync({ maxAge: 120_000, requiredAccuracy: 200 }).catch(() => null);
      return last ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    };
    // never wait forever (unanswered permission prompt, no GPS signal indoors…)
    const fix = await Promise.race([gps().catch(() => null), new Promise<null>(r => setTimeout(() => r(null), 8_000))]);
    if (fix) return { lat: fix.coords.latitude, lng: fix.coords.longitude, label: 'your location', exact: true };
    const h = await repo.home(db);
    return { ...h, exact: false };
  });
}

/* ------------------------------------------------------------------ shops (OpenStreetMap) */
const OVERPASS = ['https://overpass-api.de/api/interpreter'];
const KIND: Record<string, ShopKind> = {
  supermarket: 'supermarket', convenience: 'grocery', general: 'grocery', grocery: 'grocery', deli: 'grocery',
  greengrocer: 'greengrocer', butcher: 'butcher', bakery: 'bakery', seafood: 'fish',
};
const KIND_COLOR: Record<ShopKind, string> = {
  supermarket: '#2E6BB3', grocery: '#7A4FA0', greengrocer: '#5C8A2E', butcher: '#D63A1F', bakery: '#C25A0A', fish: '#1F8A9A',
};
const BRAND_COLOR: [RegExp, string][] = [
  [/monoprix/i, '#D63A1F'], [/carrefour/i, '#2E6BB3'], [/aziza/i, '#5C8A2E'], [/magasin g[ée]n[ée]ral|\bMG\b/i, '#C25A0A'], [/g[ée]ant/i, '#7A4FA0'],
];
export const kindLabel = (k: ShopKind) => tr(`kind.${k}`);

/** One OSM object, whatever service it came from. */
type RawPlace = { type: string; id: number | string; lat: number; lon: number; tags: Record<string, string> };

let overpassDown = false; // a server refused us: use the fallback for the rest of the session
async function overpass(me: LatLng, radius: number): Promise<RawPlace[]> {
  const query = `[out:json][timeout:15];nwr["shop"~"^(${Object.keys(KIND).join('|')})$"](around:${radius},${me.lat},${me.lng});out center tags 300;`;
  let last: unknown;
  for (const url of OVERPASS) {
    try {
      const res = await fetchJson(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(query)}` }, 12_000);
      return ((res.elements ?? []) as any[]).map(el => ({ type: el.type, id: el.id, lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon, tags: el.tags ?? {} }));
    } catch (e) { last = e; }
  }
  overpassDown = true;
  throw last ?? new Error(tr('err.mapService'));
}

/** Fallback: OpenStreetMap's own search (Nominatim), one shop type at a time (its usage policy: ≤ 1 request/s). */
async function nominatim(me: LatLng, radius: number): Promise<RawPlace[]> {
  const dLat = radius / 111_000, dLng = radius / (111_000 * Math.cos((me.lat * Math.PI) / 180));
  const box = [me.lng - dLng, me.lat + dLat, me.lng + dLng, me.lat - dLat].map(x => x.toFixed(5)).join(',');
  const out: RawPlace[] = [];
  const kinds = [['supermarket', 'supermarket'], ['convenience', 'convenience store'], ['greengrocer', 'greengrocer']] as const;
  for (const [i, [k, what]] of kinds.entries()) {
    if (i) await new Promise(r => setTimeout(r, 1100));
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(what)}&viewbox=${box}&bounded=1&limit=40&extratags=1&addressdetails=1&namedetails=1&accept-language=fr`;
    const rows = (await fetchJson(url, {}, 12_000)) as any[];
    for (const r of rows) {
      if (r.category !== 'shop') continue;
      const a = r.address ?? {};
      out.push({
        type: r.osm_type, id: r.osm_id, lat: Number(r.lat), lon: Number(r.lon),
        tags: {
          shop: r.type ?? k, name: r.namedetails?.['name:fr'] || r.namedetails?.name || r.name || '', ...(r.extratags ?? {}),
          'addr:housenumber': a.house_number ?? '', 'addr:street': a.road ?? '', 'addr:city': a.suburb || a.city_district || a.town || a.city || '',
        },
      });
    }
  }
  return out;
}

function toShop(el: RawPlace, me: LatLng): Shop | null {
  const t = el.tags ?? {};
  const kind = KIND[t.shop!];
  const lat = el.lat, lng = el.lon;
  if (!kind || lat == null || lng == null) return null;
  const name: string = t['name:fr'] || t.name || t['name:en'] || t.brand || '';
  if (!name && kind !== 'supermarket') return null; // nameless corner shops are hard to find: skip them
  const display = name || kindLabel(kind);
  const hours = t.opening_hours ? openingStatus(t.opening_hours) : null;
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
  const address = [street, t['addr:city'] || t['addr:suburb']].filter(Boolean).join(', ') || undefined;
  return {
    id: `${el.type}/${el.id}`, name: display, kind, lat, lng, address,
    open: hours ? hours.open : null, hoursToday: hours?.today,
    distanceKm: Math.round(distanceKm(me, { lat, lng }) * 10) / 10,
    letter: display.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '•',
    color: BRAND_COLOR.find(([re]) => re.test(display))?.[1] ?? KIND_COLOR[kind],
  };
}

function toShops(raw: RawPlace[], me: LatLng): Shop[] {
  const seen = new Set<string>();
  return raw
    .map(el => toShop(el, me))
    .filter((s): s is Shop => !!s)
    .filter(s => { const k = `${s.name}|${s.lat.toFixed(4)}|${s.lng.toFixed(4)}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 40);
}

/** Download the shops of the area (looks further out when there are few supermarkets). */
async function downloadArea(me: LatLng): Promise<RawPlace[]> {
  if (!overpassDown) {
    try {
      let raw = await overpass(me, 3000);
      if (toShops(raw, me).filter(s => s.kind === 'supermarket').length < 3) raw = await overpass(me, 7000);
      return raw;
    } catch { /* fall back to Nominatim below */ }
  }
  return nominatim(me, 3500);
}

const AREA_TTL = 6 * 3600_000; // shops don't move: re-download an area at most every 6 hours
type SavedArea = { at: number; raw: RawPlace[] };

/**
 * Food shops around a position, nearest first. The raw OpenStreetMap data is kept on the device
 * (per ~1 km area), so reopening the screen is instant and doesn't hit the free services' rate limits;
 * open/closed and distances are recomputed on every call.
 */
export async function nearbyShops(me: LatLng): Promise<Shop[]> {
  const area = `places_${me.lat.toFixed(2)}_${me.lng.toFixed(2)}`;
  const raw = await cached(area, AREA_TTL, async () => {
    let saved: SavedArea | null = null;
    try { saved = JSON.parse((await getPref(area)) ?? 'null'); } catch { saved = null; }
    if (saved && Date.now() - saved.at < AREA_TTL) return saved.raw;
    try {
      const fresh = await downloadArea(me);
      await setPref(area, JSON.stringify({ at: Date.now(), raw: fresh } satisfies SavedArea));
      return fresh;
    } catch (e) {
      if (saved) return saved.raw; // offline / rate-limited: older data beats no data
      throw e;
    }
  });
  return toShops(raw, me);
}

/* ------------------------------------------------------------------ opening hours */
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h! * 60 + (m ?? 0); };

/**
 * Reads the common forms of the OpenStreetMap `opening_hours` tag
 * ("24/7", "Mo-Sa 08:00-21:00; Su 09:00-13:00", "Mo-Fr 08:00-12:00,14:00-19:00; Sa off").
 * Returns null for forms it does not understand (then the app says "hours not listed").
 */
export function openingStatus(spec: string, now = new Date()): { open: boolean; today: string } | null {
  const s = spec.trim();
  if (s === '24/7') return { open: true, today: tr('store.open24') };
  const today = (now.getDay() + 6) % 7; // Monday = 0
  const yesterday = (today + 6) % 7;
  const mins = now.getHours() * 60 + now.getMinutes();
  const byDay = new Map<number, [number, number][] | 'off'>();
  for (const raw of s.split(';')) {
    const rule = raw.trim();
    if (!rule || /^PH\b|^SH\b/.test(rule)) continue; // public / school holidays: ignored
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/);
    if (!m) return null;
    const days = new Set<number>();
    if (m[1]) {
      for (const part of m[1].split(',').filter(Boolean)) {
        const [a, b] = part.split('-').map(d => DAYS.indexOf(d));
        if (a! < 0) return null;
        if (b === undefined) days.add(a!);
        else for (let d = a!; ; d = (d + 1) % 7) { days.add(d); if (d === b) break; }
      }
    } else DAYS.forEach((_, i) => days.add(i));
    const times = m[2]!.trim();
    let value: [number, number][] | 'off';
    if (/^(off|closed)$/i.test(times)) value = 'off';
    else {
      const ranges = times.split(',').map(r => r.trim().match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/));
      if (!ranges.length || ranges.some(r => !r)) return null;
      value = ranges.map(r => [toMin(r![1]!), toMin(r![2]!)] as [number, number]);
    }
    days.forEach(d => byDay.set(d, value));
  }
  if (!byDay.size) return null;
  const fmt = (x: number) => `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  const t = byDay.get(today);
  const y = byDay.get(yesterday);
  // still open after midnight from yesterday's late range?
  const lateFromYesterday = Array.isArray(y) && y.some(([a, b]) => b <= a && mins < b);
  const openNow = lateFromYesterday || (Array.isArray(t) && t.some(([a, b]) => (b > a ? mins >= a && mins < b : mins >= a)));
  const todayText = t === undefined || t === 'off' ? tr('store.closedToday') : t.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(', ');
  return { open: openNow, today: todayText };
}

/* ------------------------------------------------------------------ routes (OSRM, real roads) */
/** Walking route under 1.5 km, driving route beyond, following the real street network. */
export async function route(from: LatLng, to: LatLng): Promise<Route> {
  const mode: Route['mode'] = distanceKm(from, to) < 1.5 ? 'walking' : 'driving';
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  return cached(`route:${mode}:${coords}`, 10 * 60_000, async () => {
    const urls = mode === 'walking'
      ? [`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}?overview=full&geometries=geojson`]
      : [`https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=full&geometries=geojson`,
        `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`];
    let last: unknown;
    for (const url of urls) {
      try {
        const res = await fetchJson(url);
        const r = res.routes?.[0];
        if (!r) throw new Error('No route found');
        return {
          mode, distanceKm: Math.round((r.distance / 1000) * 10) / 10, minutes: Math.max(1, Math.round(r.duration / 60)),
          path: (r.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng] as [number, number]),
        };
      } catch (e) { last = e; }
    }
    throw last ?? new Error('No route found');
  });
}

/** Route from me to the selected shop, recomputed when either changes. */
export function useRoute(me: LatLng | undefined, shop: Shop | undefined) {
  const [state, setState] = useState<{ key: string; route?: Route; error?: string }>({ key: '' });
  const key = me && shop ? `${me.lat},${me.lng}>${shop.id}` : '';
  useEffect(() => {
    if (!me || !shop) return;
    let alive = true;
    route(me, shop)
      .then(r => { if (alive) setState({ key, route: r }); })
      .catch(() => { if (alive) setState({ key, error: 'Route unavailable' }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies me + shop
  }, [key]);
  const current = state.key === key ? state : { key };
  return { route: current.route, error: current.error, loading: !!key && !current.route && !current.error };
}

/** Google Maps turn-by-turn directions from where I am to the shop. */
export function directionsUrl(me: Position, shop: Shop, mode: Route['mode'] = shop.distanceKm < 1.5 ? 'walking' : 'driving') {
  const origin = me.exact ? `&origin=${me.lat},${me.lng}` : ''; // no origin = Google uses the phone's own GPS
  return `https://www.google.com/maps/dir/?api=1${origin}&destination=${shop.lat},${shop.lng}&travelmode=${mode}`;
}
