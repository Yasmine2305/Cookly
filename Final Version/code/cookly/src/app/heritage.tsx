// Heritage map — the 24 governorates of Tunisia on a real map: tap one to see its signature
// dishes and the family recipes the community saved from there.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Arch } from '@/components/Dish';
import { LiveMap } from '@/components/LiveMap';
import type { MapState } from '@/components/mapHtml';
import { Card, Chip, Screen, SectionHead, T, TopBar } from '@/components/ui';
import { GOVERNORATES, pick, REGION_COLOR } from '@/data/tunisia';
import { heritageRecipes } from '@/db/smart';
import { useApp, useData } from '@/lib/app';

export default function Heritage() {
  const { c, t, lang, isDark } = useApp();
  const { data } = useData(d => heritageRecipes(d));
  const [sel, setSel] = useState('tunis');
  const gov = GOVERNORATES.find(g => g.id === sel)!;
  const counts = useMemo(() => new Map(GOVERNORATES.map(g => [g.id, (data ?? []).filter(r => g.match.test(r.origin)).length])), [data]);
  const state = useMemo<MapState>(() => ({
    shops: GOVERNORATES.map(g => ({
      id: g.id, lat: g.lat, lng: g.lng, color: REGION_COLOR[g.region], open: null,
      name: pick(g.name, lang), letter: counts.get(g.id) ? `${pick(g.name, lang).charAt(0)}·${counts.get(g.id)}` : pick(g.name, lang).charAt(0),
    })),
    selected: sel, fitAll: true, dark: isDark,
  }), [sel, lang, isDark, counts]);
  const family = (data ?? []).filter(r => gov.match.test(r.origin));

  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('heritage.title')} />
      <T size={13} color={c.ink2} style={{ marginTop: -8, marginBottom: 12 }}>{t('heritage.sub')}</T>
      <LiveMap state={state} onSelect={setSel} height={420} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {GOVERNORATES.map(g => <Chip key={g.id} label={pick(g.name, lang)} active={g.id === sel} onPress={() => setSel(g.id)} />)}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: REGION_COLOR[gov.region] }} />
        <T v="display" size={28}>{pick(gov.name, lang)}</T>
      </View>

      <SectionHead title={t('heritage.signature')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {gov.dishes.map(d => (
          <Chip key={d[0]} label={pick(d, lang)} tone="saff" icon="search" onPress={() => router.push({ pathname: '/search', params: { q: d[0].split(' ')[0] } })} />
        ))}
      </View>

      <SectionHead title={t('heritage.family')} />
      {family.length ? family.map(r => (
        <Card key={r.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: String(r.id) } })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10, padding: 12 }}>
          <Arch dish={r.dish} tone={r.tone} coverUri={r.coverUri} seed={r.id} radiusBottom={12} style={{ width: 56, height: 62 }} />
          <View style={{ flex: 1 }}>
            <T v="display" size={16}>{r.title}</T>
            <T size={12} color={c.ink2}>{r.isFamily ? '❤ ' : ''}{r.origin} · {r.ownerName}</T>
          </View>
        </Card>
      )) : <T size={13} color={c.ink2}>{t('heritage.none')}</T>}
    </Screen>
  );
}
