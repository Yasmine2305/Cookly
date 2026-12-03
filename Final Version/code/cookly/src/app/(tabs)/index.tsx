// Home · Discover — greeting, search, smart tools, Ramadan & anti-waste banners, fridge card,
// categories, trending, family heritage.
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { RecipeCard, RecipeRow } from '@/components/RecipeViews';
import { Avatar, Chip, IconBtn, Screen, SectionHead, T } from '@/components/ui';
import * as repo from '@/db/repo';
import { expiryAlerts } from '@/db/smart';
import { useApp, useData } from '@/lib/app';
import { greeting } from '@/lib/dates';
import { ingName, label, type TKey } from '@/lib/i18n';
import { countdown, hhmm, ramadanDay } from '@/lib/prayer';
import { shadow } from '@/theme';

const TOOLS: { label: TKey; icon: IconName; href: Href; tone: 'saff' | 'olive' | 'sky' | 'harissa' | 'sand'; member?: boolean }[] = [
  { label: 'tool.budget', icon: 'wallet', href: '/budget', tone: 'saff' },
  { label: 'tool.scan', icon: 'barcode', href: '/scan', tone: 'sky', member: true },
  { label: 'tool.waste', icon: 'leaf', href: '/waste', tone: 'olive', member: true },
  { label: 'tool.souk', icon: 'tag', href: '/souk', tone: 'harissa' },
  { label: 'tool.heritage', icon: 'map', href: '/heritage', tone: 'sky' },
  { label: 'tool.ramadan', icon: 'moon', href: '/ramadan', tone: 'sand' },
  { label: 'tool.seasons', icon: 'sun', href: '/seasons', tone: 'olive' },
];

export default function Home() {
  const { c, user, t, ramadanPref } = useApp();
  const { data } = useData(async db => {
    const me = user?.id ?? null;
    const [trending, recent, family, cats, matches, unread, expiring, ramadan] = await Promise.all([
      repo.listRecipes(db, me, { sort: 'rating', limit: 8, publicOnly: true }),
      repo.listRecipes(db, me, { sort: 'new', limit: 4, publicOnly: true }),
      repo.listRecipes(db, me, { familyOnly: true, publicOnly: true, limit: 4 }),
      repo.categories(db),
      me ? repo.fridgeMatches(db, me) : Promise.resolve([]),
      me ? repo.unreadCount(db, me) : Promise.resolve(0),
      me ? expiryAlerts(db, me).catch(() => []) : Promise.resolve([]), // needs upgrade_v2.sql
      ramadanPref === 'off' ? Promise.resolve(null) : repo.home(db).then(ramadanDay).catch(() => null),
    ]);
    return { trending, recent, family, cats, ready: matches.filter(m => m.pct >= 0.75).length, unread, expiring, ramadan };
  }, [user?.id, ramadanPref]);
  const showRamadan = !!data?.ramadan && (ramadanPref === 'on' || data.ramadan.isRamadan);

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <Pressable onPress={() => router.push('/me')} accessibilityLabel={t('home.profile')}>
            <Avatar name={user?.displayName ?? 'Guest'} color={user?.color ?? c.ink2} size={44} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T size={12} color={c.ink2}>{greeting()} 👋</T>
            <T v="extrabold" size={16}>{user ? user.displayName.split(' ')[0] : t('home.guest')}</T>
          </View>
          <IconBtn name="bell" label={t('home.notifications')} badge={!!data?.unread} onPress={() => (user ? router.push('/notifications') : router.push('/sign-in?mode=signUp'))} />
        </View>

        <T v="display" size={32}>{t('home.title1')}</T>
        <T v="displayItalic" size={32}>{t('home.title2')}</T>

        <Pressable onPress={() => router.push('/search')} accessibilityRole="search"
          style={[{ marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 18, paddingLeft: 16, paddingRight: 6, height: 54 }, shadow(c)]}>
          <Icon name="search" size={18} color={c.ink2} />
          <T size={14} color={c.ink2} style={{ flex: 1 }}>{t('home.search')}</T>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="filter" size={18} color={c.bg} />
          </View>
        </Pressable>

        {showRamadan ? <RamadanBanner next={data!.ramadan!.next} /> : null}

        {data?.expiring.length ? (
          <Pressable onPress={() => router.push('/kitchen?tab=fridge')} accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 14, flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: c.harissaL, borderRadius: 20, padding: 14, opacity: pressed ? 0.9 : 1 })}>
            <Icon name="leaf" size={20} color={c.harissa} />
            <View style={{ flex: 1 }}>
              <T v="extrabold" size={14} color={c.harissa}>{t('home.expiring', { n: data.expiring.length })}: {data.expiring.slice(0, 3).map(e => ingName(e.name)).join(', ')}</T>
              <T size={12} color={c.harissa}>{t('home.expiringSub')}</T>
            </View>
            <Icon name="next" size={16} color={c.harissa} />
          </Pressable>
        ) : null}

        <Pressable onPress={() => (user ? router.push('/kitchen') : router.push('/sign-in?mode=signUp'))}
          style={({ pressed }) => [{ marginTop: 14, backgroundColor: c.olive, borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.9 : 1 }, shadow({ ...c, shadow: c.olive })]}>
          <T v="display" size={44} color="#fff">{user ? String(data?.ready ?? '–') : '?'}</T>
          <View style={{ flex: 1 }}>
            <T v="extrabold" size={16} color="#fff">{user ? t('home.ready') : t('home.canCook')}</T>
            <T size={13} color="#E6F0D8">{user ? t('home.readySub') : t('home.canCookSub')}</T>
          </View>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="next" size={18} color="#fff" />
          </View>
        </Pressable>

        <SectionHead title={t('home.tools')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: 4 }}>
        {TOOLS.map(tool => <Tool key={tool.label} {...tool} />)}
      </ScrollView>

      <View style={{ paddingHorizontal: 20 }}>
        <SectionHead title={t('home.categories')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {data?.cats.map(cat => (
          <Chip key={cat.id} label={label('cat', cat.name)} tone={cat.tone} onPress={() => router.push({ pathname: '/search', params: { cat: String(cat.id) } })} />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 20 }}>
        <SectionHead title={t('home.trending')} action={t('common.seeAll')} onAction={() => router.push('/search')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingBottom: 6 }}>
        {data?.trending.map(r => <RecipeCard key={r.id} r={r} />)}
      </ScrollView>

      <View style={{ paddingHorizontal: 20 }}>
        {data?.family.length ? (
          <>
            <SectionHead title={t('home.family')} action={t('tool.heritage')} onAction={() => router.push('/heritage')} />
            {data.family.map(r => <RecipeRow key={r.id} r={r} />)}
          </>
        ) : null}
        <SectionHead title={t('home.fresh')} />
        {data?.recent.map(r => <RecipeRow key={r.id} r={r} />)}
      </View>
    </Screen>
  );
}

function Tool({ label: k, icon, href, tone, member }: (typeof TOOLS)[number]) {
  const { c, t, user, toast } = useApp();
  const bg = { saff: c.saffL, olive: c.oliveL, sky: c.skyL, harissa: c.harissaL, sand: c.sand }[tone];
  const fg = { saff: c.saffronD, olive: c.olive, sky: c.sky, harissa: c.harissa, sand: c.ink }[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t(k)}
      onPress={() => { if (member && !user) { toast(t('common.membersFirst'), { label: t('common.signUp'), run: () => router.push('/sign-in?mode=signUp') }); return; } router.push(href); }}
      style={({ pressed }) => ({ width: 104, height: 104, borderRadius: 24, backgroundColor: bg, padding: 12, justifyContent: 'space-between', opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={fg} />
      </View>
      <T v="extrabold" size={13} color={fg} lines={2}>{t(k)}</T>
    </Pressable>
  );
}

function RamadanBanner({ next }: { next: { kind: 'iftar' | 'suhoor'; at: Date } }) {
  const { c, t } = useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const tm = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(tm); }, []);
  return (
    <Pressable onPress={() => router.push('/ramadan')} accessibilityRole="button"
      style={({ pressed }) => ({ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.night, borderRadius: 22, padding: 16, opacity: pressed ? 0.9 : 1 })}>
      <Icon name="moon" size={26} color={c.gold} />
      <View style={{ flex: 1 }}>
        <T v="label" color={c.gold}>{next.kind === 'iftar' ? t('ram.iftarIn') : t('ram.suhoorIn')} · {hhmm(next.at)}</T>
        <T v="display" size={26} color={c.onNight}>{countdown(next.at.getTime() - now)}</T>
      </View>
      <Icon name="next" size={16} color={c.onNight} />
    </Pressable>
  );
}
