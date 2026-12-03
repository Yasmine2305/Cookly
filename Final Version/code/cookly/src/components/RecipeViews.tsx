// Recipe cards (trending carousel) and rows (lists), as in the prototype.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import * as repo from '@/db/repo';
import { useApp } from '@/lib/app';
import { label } from '@/lib/i18n';
import { reportError } from '@/lib/errors';
import { syncState, tapFeedback } from '@/lib/sync';
import type { RecipeCard as Card } from '@/models';
import { shadow } from '@/theme';
import { Arch } from './Dish';
import { Icon } from './Icon';
import { requireMember, T } from './ui';

export const openRecipe = (id: number) => router.push({ pathname: '/recipe/[id]', params: { id: String(id) } });

function Meta({ r, price }: { r: Card; price?: boolean }) {
  const { c, t } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
      {r.ratingCount ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Icon name="star" size={13} color={c.gold} fill={c.gold} />
          <T v="bold" size={12} color={c.ink2}>{r.rating.toFixed(1)}</T>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Icon name="clock" size={13} color={c.ink2} />
        <T v="bold" size={12} color={c.ink2}>{r.timeMin}′</T>
      </View>
      {price ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Icon name="tag" size={13} color={c.ink2} />
          <T v="bold" size={12} color={c.ink2}>{t('common.tnd', { n: r.cost.toFixed(1) })}</T>
        </View>
      ) : null}
    </View>
  );
}

/** Heart on cards and rows: switches instantly, saves in the background, rolls back on error. */
export function FavButton({ r, size = 34 }: { r: Card; size?: number }) {
  const { c, db, user, refresh, toast, t } = useApp();
  // the user's choice, kept until fresh data from the server arrives
  const [local, setLocal] = useState<{ base: boolean; value: boolean } | null>(null);
  const fav = local && local.base === r.isFav ? local.value : r.isFav;

  function set(on: boolean) {
    if (!user) return;
    setLocal({ base: r.isFav, value: on });
    syncState(`fav:${user.id}:${r.id}`, on, v => repo.setFavorite(db, user.id, r.id, v))
      .then(refresh)
      .catch(e => { setLocal(null); reportError(e); refresh(); });
  }
  function toggle() {
    if (!requireMember(user, toast, t('need.fav'))) return;
    const on = !fav;
    tapFeedback();
    set(on);
    toast(on ? t('r.favOn') : t('r.favOff'), { label: t('common.undo'), run: () => set(!on) });
  }
  return (
    <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={fav ? t('r.unsave') : t('r.saveFav')} accessibilityState={{ selected: fav }} hitSlop={8}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }], ...shadow(c) })}>
      <Icon name="heart" size={size * 0.5} color={fav ? c.harissa : c.ink} fill={fav ? c.harissa : undefined} />
    </Pressable>
  );
}

/** Big card with arch illustration, price badge and favourite — home "Trending". */
export function RecipeCard({ r, width = 168 }: { r: Card; width?: number }) {
  const { c, t } = useApp();
  return (
    <Pressable onPress={() => openRecipe(r.id)} style={({ pressed }) => [{ width, opacity: pressed ? 0.9 : 1 }]} accessibilityLabel={r.title}>
      <Arch dish={r.dish} tone={r.tone} coverUri={r.coverUri} seed={r.id} style={{ width, height: width * 0.98 }}>
        <View style={{ position: 'absolute', top: width * 0.12, right: 10 }}><FavButton r={r} /></View>
        <View style={{ position: 'absolute', bottom: 10, left: 10, backgroundColor: c.night, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <T v="extrabold" size={11} color={c.onNight}>{t('common.tnd', { n: r.cost.toFixed(1) })}</T>
        </View>
      </Arch>
      <T v="display" size={16} lines={2} style={{ marginTop: 10 }}>{r.title}</T>
      <Meta r={r} />
    </Pressable>
  );
}

/** List row: small arch, title, author · category, meta. */
export function RecipeRow({ r, end, onPress }: { r: Card; end?: ReactNode; onPress?: () => void }) {
  const { c, t } = useApp();
  return (
    <Pressable onPress={onPress ?? (() => openRecipe(r.id))} accessibilityLabel={r.title}
      style={({ pressed }) => [{ flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: c.card, borderRadius: 22, padding: 12, marginBottom: 12, opacity: pressed ? 0.9 : 1 }, shadow(c)]}>
      <Arch dish={r.dish} tone={r.tone} coverUri={r.coverUri} seed={r.id} radiusBottom={14} style={{ width: 72, height: 80 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="display" size={16} lines={2}>{r.title}</T>
        <T size={12} color={c.ink2} lines={1}>{t('r.by', { x: r.ownerName })}{r.category ? ` · ${label('cat', r.category)}` : ''}</T>
        <Meta r={r} price />
      </View>
      {end}
    </Pressable>
  );
}
