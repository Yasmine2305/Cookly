// Ramadan mode — live countdown to iftar / end of suhoor from real prayer times at your location,
// an iftar table from the community's recipes, and healthy fasting tips.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Zellige } from '@/components/Dish';
import { Icon } from '@/components/Icon';
import { RecipeRow } from '@/components/RecipeViews';
import { ErrorState, Loading, Screen, SectionHead, Segmented, T, TopBar } from '@/components/ui';
import { pick, RAMADAN_TIPS } from '@/data/tunisia';
import * as repo from '@/db/repo';
import { useApp, useData, type RamadanPref } from '@/lib/app';
import { myPosition } from '@/lib/places';
import { countdown, hhmm, ramadanDay } from '@/lib/prayer';

const IFTAR = /chorba|brik|makroudh|lablabi|mechouia|kafteji|couscous/i;

export default function Ramadan() {
  const { c, t, lang, ramadanPref, setRamadanPref, user } = useApp();
  const { data, error, reload } = useData(async d => {
    const pos = await myPosition(d);
    const [day, recipes] = await Promise.all([ramadanDay(pos), repo.listRecipes(d, user?.id ?? null, { publicOnly: true, sort: 'rating' })]);
    return { pos, day, menu: recipes.filter(r => IFTAR.test(r.title)).slice(0, 6) };
  }, [user?.id]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const tm = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(tm); }, []);

  // after the countdown ends, fetch the next event
  const nextAt = data?.day.next.at.getTime();
  useEffect(() => { if (nextAt && now > nextAt + 1500) reload(); }, [now, nextAt, reload]);

  if (error && !data) return <Screen><TopBar title={t('ram.title')} /><ErrorState message={error} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const { day, pos } = data;
  const iftar = day.next.kind === 'iftar';

  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('ram.title')} />
      <View style={{ backgroundColor: c.night, borderRadius: 28, padding: 22, overflow: 'hidden', alignItems: 'center' }}>
        <Zellige color={c.onNight} opacity={0.07} />
        <Icon name="moon" size={30} color={c.gold} />
        <T v="label" color={c.gold} style={{ marginTop: 10 }}>{iftar ? t('ram.iftarIn') : t('ram.suhoorIn')}</T>
        <T v="display" size={52} color={c.onNight} style={{ marginTop: 4 }}>{countdown(day.next.at.getTime() - now)}</T>
        <T size={13} color="#E3C9AE">{iftar ? '🌅' : '🌙'} {hhmm(day.next.at)} · {t('ram.today', { c: pos.exact ? '📍' : pos.label })}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          {[[t('ram.imsak'), day.today.imsak], [t('ram.fajr'), day.today.fajr], [t('ram.maghrib'), day.today.maghrib]].map(([label, d]) => (
            <View key={label as string} style={{ backgroundColor: 'rgba(255,238,219,0.1)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' }}>
              <T size={11} color="#E3C9AE">{label as string}</T>
              <T v="extrabold" size={15} color={c.onNight}>{hhmm(d as Date)}</T>
            </View>
          ))}
        </View>
        <T size={12} color="#E3C9AE" style={{ marginTop: 12 }}>{t('ram.hijri', { d: day.today.hijriDay, m: day.today.hijriMonth, y: day.today.hijriYear })}</T>
      </View>
      {!day.isRamadan ? <T size={12} color={c.ink2} center style={{ marginTop: 10 }}>{t('ram.notNow')}</T> : null}

      <T v="label" style={{ marginTop: 20, marginBottom: 8 }}>{t('ram.mode')}</T>
      <Segmented<RamadanPref> options={[{ key: 'auto', label: t('common.auto') }, { key: 'on', label: t('common.on') }, { key: 'off', label: t('common.off') }]} value={ramadanPref} onChange={setRamadanPref} />

      <SectionHead title={t('ram.menu')} />
      {data.menu.map(r => <RecipeRow key={r.id} r={r} />)}

      <SectionHead title={t('ram.tips')} />
      {RAMADAN_TIPS.map((tip, k) => (
        <View key={k} style={{ flexDirection: 'row', gap: 10, backgroundColor: c.card, borderRadius: 18, padding: 14, marginBottom: 8 }}>
          <T size={16}>{['🌴', '🥣', '💧', '🍯'][k]}</T>
          <T size={14} style={{ flex: 1 }}>{pick(tip, lang)}</T>
        </View>
      ))}
    </Screen>
  );
}
