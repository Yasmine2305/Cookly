// Food saved — the anti-waste score: what you ate before it spoiled vs what you threw away,
// this month and week by week, plus what to use next.
import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, Card, ErrorState, Loading, Ring, Screen, SectionHead, T, TopBar } from '@/components/ui';
import { daysLeft, fridgeWithDates, wasteStats } from '@/db/smart';
import { useApp, useData } from '@/lib/app';
import { timeAgo } from '@/lib/dates';
import { ingName } from '@/lib/i18n';
import { shadow } from '@/theme';

export default function Waste() {
  const { c, user, t } = useApp();
  const { data, error, reload } = useData(async d => {
    if (!user) return null;
    const [stats, fridge] = await Promise.all([wasteStats(d, user.id), fridgeWithDates(d, user.id)]);
    return { stats, soon: fridge.filter(f => (daysLeft(f.expiresOn) ?? 99) <= 3) };
  }, [user?.id]);

  if (error && !data) return <Screen><TopBar title={t('waste.title')} /><ErrorState message={t('souk.setup', { x: error })} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const s = data.stats;
  const max = Math.max(1, ...s.weeks.map(w => w.used + w.wasted));
  const grade = s.score >= 90 ? '🏆' : s.score >= 75 ? '🌿' : s.score >= 50 ? '🙂' : '⚠️';

  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('waste.title')} />
      <View style={[{ backgroundColor: c.olive, borderRadius: 28, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 }, shadow({ ...c, shadow: c.olive })]}>
        <View style={{ flex: 1 }}>
          <T v="display" size={44} color="#fff">{s.savedValue.toFixed(1)} <T v="display" size={20} color="#fff">{t('common.tnd', { n: '' }).trim()}</T></T>
          <T v="bold" size={14} color="#E6F0D8">{t('waste.saved')} · {s.savedKg.toFixed(1)} kg</T>
        </View>
        <Ring pct={s.score / 100} size={92} stroke={9} color="#fff" track="rgba(255,255,255,0.25)">
          <T v="display" size={22} color="#fff">{s.score}%</T>
          <T size={10} color="#E6F0D8">{grade}</T>
        </Ring>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T v="display" size={26} color={c.olive}>{s.used}</T>
          <T size={12} color={c.ink2}>{t('waste.used')}</T>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T v="display" size={26} color={c.harissa}>{s.wasted}</T>
          <T size={12} color={c.ink2}>{t('waste.wasted')} · {t('common.tnd', { n: s.wastedValue.toFixed(1) })}</T>
        </Card>
      </View>

      <SectionHead title={t('waste.score')} />
      <Card style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, height: 160, paddingBottom: 12 }}>
        {s.weeks.map(w => (
          <View key={w.label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ width: '70%', height: 100, justifyContent: 'flex-end' }}>
              <View style={{ height: (w.wasted / max) * 100, backgroundColor: c.harissa, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} />
              <View style={{ height: (w.used / max) * 100, backgroundColor: c.olive, borderTopLeftRadius: w.wasted ? 0 : 6, borderTopRightRadius: w.wasted ? 0 : 6 }} />
            </View>
            <T v="bold" size={11} color={c.ink2}>{w.label}</T>
          </View>
        ))}
      </Card>

      {data.soon.length ? (
        <>
          <SectionHead title={t('waste.useSoon')} />
          {data.soon.map(f => {
            const k = daysLeft(f.expiresOn)!;
            return (
              <View key={f.ingredientId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: f.color }} />
                <T v="bold" size={14} style={{ flex: 1 }}>{ingName(f.name)}</T>
                <T v="extrabold" size={12} color={k <= 1 ? c.harissa : c.saffronD}>{k < 0 ? t('waste.expired') : k === 0 ? t('waste.today') : t('waste.inDays', { n: k })}</T>
              </View>
            );
          })}
          <Button title={t('waste.rescue')} icon="leaf" kind="olive" style={{ marginTop: 8 }} onPress={() => router.push('/kitchen?tab=fridge')} />
        </>
      ) : null}

      <SectionHead title={t('common.history')} />
      {s.recent.length ? s.recent.map((r, k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 }}>
          <Icon name={r.outcome === 'USED' ? 'check' : 'trash'} size={15} color={r.outcome === 'USED' ? c.olive : c.harissa} />
          <T v="semibold" size={14} style={{ flex: 1 }}>{ingName(r.name)}</T>
          <T size={12} color={c.ink2}>{timeAgo(r.at)}</T>
        </View>
      )) : <T size={13} color={c.ink2}>{t('waste.historyEmpty')}</T>}
    </Screen>
  );
}
