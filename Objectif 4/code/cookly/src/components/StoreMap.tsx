// Nearby shops — real map, real shops from OpenStreetMap around the member's GPS position,
// real road route to the selected shop, and Google Maps turn-by-turn directions.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { useApp, useData } from '@/lib/app';
import { safely } from '@/lib/errors';
import { tr } from '@/lib/i18n';
import { directionsUrl, forgetPosition, kindLabel, myPosition, nearbyShops, useRoute, type Route, type Shop } from '@/lib/places';
import { shadow } from '@/theme';
import { Icon } from './Icon';
import { LiveMap } from './LiveMap';
import type { MapState } from './mapHtml';
import { Button, Chip, ErrorState, T } from './ui';

const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);
const routeText = (r: Route) => `${tr(r.mode === 'walking' ? 'store.walk' : 'store.drive', { n: r.minutes })} · ${fmtKm(r.distanceKm)}`;

export function NearbyStores({ mapHeight = 300, limit, full }: { mapHeight?: number; limit?: number; full?: boolean }) {
  const { c, isDark, t } = useApp();
  const { data, error, reload } = useData(async d => {
    const me = await myPosition(d);
    return { me, shops: await nearbyShops(me) };
  });
  const [openOnly, setOpenOnly] = useState(false);
  const [sel, setSel] = useState<string>();
  const list = useMemo(() => (data?.shops ?? []).filter(s => !openOnly || s.open === true), [data, openOnly]);
  const current = list.find(s => s.id === sel) ?? list[0];
  const { route, loading: routing, error: routeError } = useRoute(data?.me, current);
  const state = useMemo<MapState | undefined>(() => (data ? {
    me: data.me, shops: list, selected: current?.id, route: route?.path, dark: isDark,
  } : undefined), [data, list, current?.id, route, isDark]);

  if (error && !data) return <ErrorState message={t('store.cantFind', { x: error })} onRetry={reload} />;
  if (!data || !state) {
    return (
      <View style={{ height: mapHeight, borderRadius: 26, backgroundColor: c.sand, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <ActivityIndicator color={c.saffron} />
        <T v="semibold" size={13} color={c.ink2}>{t('store.finding')}</T>
      </View>
    );
  }
  const shown = limit ? list.slice(0, limit) : list;
  return (
    <View>
      {!data.me.exact ? (
        <Pressable onPress={() => { forgetPosition(); reload(); }} accessibilityRole="button"
          style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.saffL, borderRadius: 16, padding: 12, marginBottom: 12 }}>
          <Icon name="pin" size={16} color={c.saffronD} />
          <T v="semibold" size={12} color={c.saffronD} style={{ flex: 1 }}>
            {t('store.locationOff', { x: data.me.label })}
          </T>
        </Pressable>
      ) : null}

      <LiveMap state={state} onSelect={setSel} height={mapHeight} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 12, gap: 10 }}>
        <T v="display" size={20} style={{ flex: 1 }}>{t('store.near', { n: list.length, x: data.me.exact ? t('store.nearYou') : data.me.label })}</T>
        {full
          ? <Chip label={t('store.openNow')} icon="clock" active={openOnly} onPress={() => setOpenOnly(o => !o)} />
          : <Button title={t('store.fullMap')} size="sm" kind="soft" icon="pin" onPress={() => router.push('/map')} />}
      </View>

      {current ? (
        <View style={[{ backgroundColor: c.card, borderRadius: 22, padding: 14, marginBottom: 14, borderWidth: 2, borderColor: c.saffron }, shadow(c)]}>
          <ShopLine s={current} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Icon name={route?.mode === 'walking' ? 'users' : 'nav'} size={15} color={c.saffronD} />
            {routing ? <ActivityIndicator size="small" color={c.saffronD} /> : null}
            <T v="bold" size={13} color={routeError ? c.ink2 : c.saffronD} style={{ flex: 1 }}>
              {route ? t('store.byRoad', { x: routeText(route) }) : routing ? t('store.calculating') : t('store.straight', { x: fmtKm(current.distanceKm) })}
            </T>
          </View>
          <Button title={t('store.directions')} icon="nav" size="sm" style={{ marginTop: 12 }}
            onPress={() => safely(() => Linking.openURL(directionsUrl(data.me, current, route?.mode)))} />
        </View>
      ) : null}

      {!list.length ? (
        <T size={13} color={c.ink2} style={{ marginBottom: 12 }}>
          {openOnly ? t('store.noneOpen') : t('store.none')}
        </T>
      ) : null}
      <StoreList stores={shown} selected={current?.id} onSelect={setSel} />
      {limit && list.length > limit ? (
        <Button title={t('store.seeAll', { n: list.length })} kind="ghost" size="sm" onPress={() => router.push('/map')} />
      ) : null}
      <T size={11} color={c.ink2} style={{ marginTop: 10, textAlign: 'center' }}>
        {t('store.credits')}
      </T>
    </View>
  );
}

function ShopLine({ s }: { s: Shop }) {
  const { c, t } = useApp();
  const status = s.open === null
    ? <T v="extrabold" size={12} color={c.ink2}>{t('store.hoursUnknown')}</T>
    : <T v="extrabold" size={12} color={s.open ? c.olive : c.harissa}>{s.open ? t('common.open') : t('common.closed')}{s.hoursToday ? <T size={12} color={c.ink2}> · {s.hoursToday}</T> : null}</T>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: s.color, alignItems: 'center', justifyContent: 'center' }}>
        <T v="display" size={18} color="#fff">{s.letter}</T>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="extrabold" size={14} lines={1}>{s.name}</T>
        <T size={12} color={c.ink2} lines={1}>{kindLabel(s.kind)}{s.address ? ` · ${s.address}` : ''}</T>
        {status}
      </View>
      <T v="extrabold" size={14}>{fmtKm(s.distanceKm)}</T>
    </View>
  );
}

export function StoreList({ stores, selected, onSelect }: { stores: Shop[]; selected?: string; onSelect: (id: string) => void }) {
  const { c } = useApp();
  return (
    <View>
      {stores.filter(s => s.id !== selected).map(s => (
        <Pressable key={s.id} onPress={() => onSelect(s.id)} accessibilityRole="button" accessibilityLabel={s.name}
          style={({ pressed }) => [{ backgroundColor: c.card, borderRadius: 20, padding: 12, marginBottom: 10, opacity: pressed ? 0.85 : 1 }, shadow(c)]}>
          <ShopLine s={s} />
        </Pressable>
      ))}
    </View>
  );
}
