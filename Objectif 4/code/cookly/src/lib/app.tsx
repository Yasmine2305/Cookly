// App-wide state: Supabase session, theme, text size, toasts, and data refresh.
import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as repo from '@/db/repo';
import { isoDay, mondayOf } from '@/lib/dates';
import { errorMessage, safely, setErrorSink } from '@/lib/errors';
import { deviceLang, setCurrentLang, tr, translate, type Lang, type TKey } from '@/lib/i18n';
import { getPref, setPref } from '@/lib/prefs';
import { supabase, type DB } from '@/lib/supabase';
import type { User } from '@/models';
import { dark, F, light, type Palette } from '@/theme';

export class AuthError extends Error {
  constructor(public field: 'email' | 'password' | 'username' | 'name' | 'form', msg: string) { super(msg); }
}

type ToastAction = { label: string; run: () => unknown };
type Toast = { id: number; msg: string; action?: ToastAction };
type ThemePref = 'light' | 'dark' | 'system';
export type RamadanPref = 'auto' | 'on' | 'off';

type AppState = {
  db: DB;
  ready: boolean;
  user: User | null;
  guest: boolean;
  /** bumps after every write so screens reload their data */
  version: number;
  refresh: () => void;
  /** reload the signed-in member's profile (after editing it) */
  refreshProfile: () => void;
  c: Palette;
  isDark: boolean;
  themePref: ThemePref;
  setThemePref: (t: ThemePref) => void;
  textScale: number;
  setTextScale: (n: number) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  /** translated text in the member's language */
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  ramadanPref: RamadanPref;
  setRamadanPref: (p: RamadanPref) => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** 'confirm' when Supabase asks the new member to confirm their email first */
  signUp: (name: string, username: string, email: string, password: string) => Promise<'ok' | 'confirm'>;
  signOut: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  toast: (msg: string, action?: ToastAction) => void;
};

const Ctx = createContext<AppState | null>(null);

function authMessage(msg: string): AuthError {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return new AuthError('form', tr('err.badLogin'));
  if (m.includes('email not confirmed')) return new AuthError('form', tr('err.confirmEmail'));
  if (m.includes('already registered') || m.includes('already been registered')) return new AuthError('email', tr('err.emailUsed'));
  if (m.includes('rate limit')) return new AuthError('form', tr('err.rateLimit'));
  if (m.includes('password')) return new AuthError('password', msg);
  return new AuthError('form', msg);
}

/** First sign-in: build the shopping list from the starter week plan. */
async function prepareKitchen(db: DB, me: string) {
  const { items } = await repo.shoppingList(db, me);
  if (!items.length) await repo.rebuildShoppingList(db, me, isoDay(mondayOf(new Date())));
}

type SessionUser = { id: string; email: string } | null;

export function AppProvider({ children }: { children: ReactNode }) {
  const db = supabase;
  const system = useColorScheme();
  const [ready, setReady] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUser>(null);
  const [user, setUser] = useState<User | null>(null);
  const [guest, setGuest] = useState(false);
  const [version, setVersion] = useState(0);
  const [profileVersion, setProfileVersion] = useState(0);
  const [themePref, setThemePrefState] = useState<ThemePref>('system');
  const [textScale, setTextScaleState] = useState(1);
  const [lang, setLangState] = useState<Lang>(deviceLang);
  const [ramadanPref, setRamadanPrefState] = useState<RamadanPref>('auto');
  setCurrentLang(lang); // plain modules (errors, dates, labels) translate with it — set before children render
  const [toastState, setToast] = useState<Toast | null>(null);

  // device preferences + current Supabase session
  useEffect(() => {
    let alive = true;
    (async () => {
      const [t, s, g, l, rp] = await Promise.all([getPref('theme'), getPref('text_scale'), getPref('guest'), getPref('lang'), getPref('ramadan')]);
      const { data } = await db.auth.getSession();
      if (!alive) return;
      setThemePrefState((t as ThemePref | null) ?? 'system');
      setTextScaleState(s ? Number(s) : 1);
      setGuest(g === '1');
      if (l === 'en' || l === 'fr' || l === 'ar') setLangState(l);
      if (rp === 'on' || rp === 'off' || rp === 'auto') setRamadanPrefState(rp);
      const u = data.session?.user;
      setSessionUser(u ? { id: u.id, email: u.email ?? '' } : null);
      if (!u) setReady(true);
    })();
    const { data: sub } = db.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setSessionUser(prev => (prev?.id === u?.id ? prev : u ? { id: u.id, email: u.email ?? '' } : null));
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [db]);

  // load the member's profile (and keep it fresh after edits)
  useEffect(() => {
    let alive = true;
    if (!sessionUser) return;
    repo.getUser(db, sessionUser.id, sessionUser.email)
      .then(u => { if (alive) { setUser(u); setReady(true); } })
      .catch(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [db, sessionUser, profileVersion]);

  const refresh = useCallback(() => setVersion(v => v + 1), []);
  const refreshProfile = useCallback(() => { setProfileVersion(v => v + 1); setVersion(v => v + 1); }, []);
  const toast = useCallback((msg: string, action?: ToastAction) => setToast({ id: Date.now() + Math.random(), msg, action }), []);
  const hideToast = useCallback((id: number) => setToast(t => (t?.id === id ? null : t)), []);
  useEffect(() => { setErrorSink(msg => toast(msg)); }, [toast]);
  const signedInUser = sessionUser ? user : null;

  const value = useMemo<AppState>(() => {
    const isDark = themePref === 'system' ? system === 'dark' : themePref === 'dark';
    const enter = async (u: { id: string; email?: string }) => {
      await setPref('guest', null);
      setGuest(false);
      setUser(await repo.getUser(db, u.id, u.email ?? ''));
      setSessionUser({ id: u.id, email: u.email ?? '' });
      prepareKitchen(db, u.id).then(refresh).catch(() => {});
    };
    return {
      db, ready, user: signedInUser, guest, version, refresh, refreshProfile, toast, textScale, themePref, isDark, c: isDark ? dark : light,
      setThemePref: t => { setThemePrefState(t); setPref('theme', t); },
      lang,
      setLang: l => { setLangState(l); setPref('lang', l); },
      t: (key, vars) => translate(lang, key, vars),
      ramadanPref,
      setRamadanPref: p => { setRamadanPrefState(p); setPref('ramadan', p); },
      setTextScale: n => { const v = Math.min(1.3, Math.max(0.85, Math.round(n * 100) / 100)); setTextScaleState(v); setPref('text_scale', String(v)); },
      async signIn(email, password) {
        const { data, error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw authMessage(error.message);
        await enter(data.user);
      },
      async signUp(name, username, email, password) {
        if (await repo.usernameTaken(db, username)) throw new AuthError('username', tr('err.usernameTaken'));
        const palette = ['#EE7A1E', '#5C8A2E', '#2E6BB3', '#D63A1F', '#C25A0A', '#7A4FA0'];
        const { data, error } = await db.auth.signUp({
          email: email.trim().toLowerCase(), password,
          options: { data: { username: username.trim().toLowerCase(), display_name: name.trim(), color: palette[Math.floor(Math.random() * palette.length)] } },
        });
        if (error) throw authMessage(error.message);
        if (!data.session || !data.user) return 'confirm';
        await enter(data.user);
        return 'ok';
      },
      async signOut() {
        await db.auth.signOut();
        await setPref('guest', null);
        setUser(null); setSessionUser(null); setGuest(false); refresh();
      },
      async continueAsGuest() {
        await setPref('guest', '1');
        setGuest(true);
      },
    };
  }, [db, ready, signedInUser, guest, version, refresh, refreshProfile, toast, textScale, themePref, system, lang, ramadanPref]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <ToastView toast={toastState} onDone={hideToast} c={value.c} />
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

/**
 * Loads data with `load(db)`; reloads when the screen regains focus or after any write (`refresh()`).
 * `deps` lists the screen's own inputs (search text, selected day…).
 * `mutate` changes the shown data at once (optimistic update) and discards answers still in flight,
 * so an older response can never overwrite what the user just did.
 */
export function useData<T>(load: (db: DB) => Promise<T>, deps: unknown[] = []) {
  const { db, version } = useApp();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const loader = useRef(load);
  useEffect(() => { loader.current = load; });
  const seq = useRef(0);
  const key = JSON.stringify(deps);
  useFocusEffect(useCallback(() => {
    const my = ++seq.current;
    loader.current(db)
      .then(d => { if (seq.current === my) { setData(d); setError(null); } })
      .catch(e => { if (seq.current === my) setError(errorMessage(e)); });
    return () => { if (seq.current === my) seq.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version/key/nonce are reload triggers
  }, [db, version, key, nonce]));
  const mutate = useCallback((fn: (d: T) => T) => {
    seq.current++;
    setData(d => (d === undefined ? d : fn(d)));
  }, []);
  const reload = useCallback(() => setNonce(n => n + 1), []);
  return { data, error, loading: data === undefined && !error, mutate, reload };
}

/** The value, once it has stopped changing for `ms` (search boxes). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function ToastView({ toast, onDone, c }: { toast: Toast | null; onDone: (id: number) => void; c: Palette }) {
  const insets = useSafeAreaInsets();
  const [y] = useState(() => new Animated.Value(0));
  const useNative = Platform.OS !== 'web';
  useEffect(() => {
    if (!toast) return;
    y.setValue(0);
    Animated.spring(y, { toValue: 1, useNativeDriver: useNative }).start();
    const t = setTimeout(() => Animated.timing(y, { toValue: 0, duration: 200, useNativeDriver: useNative }).start(() => onDone(toast.id)), toast.action ? 4500 : 3000);
    return () => clearTimeout(t);
  }, [toast, y, onDone, useNative]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[st.wrap, { bottom: insets.bottom + 96, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }]}
    >
      <View style={[st.toast, { backgroundColor: c.night }]}>
        <Text style={[st.msg, { color: c.onNight }]} numberOfLines={2}>{toast.msg}</Text>
        {toast.action ? (
          <Pressable onPress={() => { const run = toast.action!.run; onDone(toast.id); safely(run); }} hitSlop={10} accessibilityRole="button">
            <Text style={[st.act, { color: c.saffron }]}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 100 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 18, maxWidth: 460, width: '100%' },
  msg: { flex: 1, fontFamily: F.semibold, fontSize: 14 },
  act: { fontFamily: F.extrabold, fontSize: 14 },
});
