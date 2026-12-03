// My Cookbook — own + saved recipes, folders by category, visibility filters. Works offline (local DB).
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { RecipeRow } from '@/components/RecipeViews';
import { Chip, Empty, H1, Screen, SectionHead, T, Tag, VisTag } from '@/components/ui';
import * as repo from '@/db/repo';
import { label, type TKey } from '@/lib/i18n';
import { useApp, useData } from '@/lib/app';
import { archBg, shadow } from '@/theme';

type Filter = 'all' | 'PRIVATE' | 'PUBLIC' | 'family' | 'saved';
const FILTERS: { key: Filter; label: TKey; icon?: IconName }[] = [
  { key: 'all', label: 'common.all' }, { key: 'PRIVATE', label: 'common.private', icon: 'lock' }, { key: 'PUBLIC', label: 'common.public', icon: 'globe' },
  { key: 'family', label: 'common.family', icon: 'heart' }, { key: 'saved', label: 'cb.saved', icon: 'star' },
];
const FOLDER_ICON: Record<string, IconName> = { Tunisian: 'flame', Quick: 'clock', Budget: 'tag', Vegetarian: 'sparkle', Desserts: 'heart', Breakfast: 'sun' };

export default function Cookbook() {
  const { c, user, t } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [cat, setCat] = useState<number | undefined>();
  const { data } = useData(async db => {
    if (!user) return null;
    const [list, cats] = await Promise.all([repo.cookbook(db, user.id), repo.categories(db)]);
    return { list, cats };
  }, [user?.id]);

  if (!user) {
    return (
      <Screen>
        <H1 a={t('cb.my')} b={t('cb.cookbook')} />
        <Empty icon="book" title={t('cb.guestTitle')} text={t('cb.guestText')} action={t('common.createAccount')} onAction={() => router.push('/sign-in?mode=signUp')} />
      </Screen>
    );
  }

  const all = data?.list ?? [];
  const list = all.filter(r => {
    const mine = r.ownerId === user.id;
    if (cat && r.categoryId !== cat) return false;
    if (filter === 'PRIVATE') return mine && r.visibility === 'PRIVATE';
    if (filter === 'PUBLIC') return mine && r.visibility === 'PUBLIC';
    if (filter === 'family') return r.isFamily;
    if (filter === 'saved') return !mine;
    return true;
  });
  const folders = (data?.cats ?? []).map(k => ({ ...k, n: all.filter(r => r.categoryId === k.id).length })).filter(f => f.n > 0);

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <H1 a={t('cb.my')} b={t('cb.cookbook')} />
          <View style={{ marginTop: 8 }}><Tag label={t('cb.synced')} tone="olive" icon="check" /></View>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {FILTERS.map(f => <Chip key={f.key} label={t(f.label)} icon={f.icon} active={filter === f.key} onPress={() => setFilter(f.key)} />)}
      </ScrollView>

      <View style={{ paddingHorizontal: 20 }}>
        {folders.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18 }}>
            {folders.map(f => {
              const on = cat === f.id;
              return (
                <Pressable key={f.id} onPress={() => setCat(on ? undefined : f.id)} accessibilityState={{ selected: on }}
                  style={({ pressed }) => [{ width: '47.5%', backgroundColor: archBg(c, f.tone), borderRadius: 22, padding: 16, minHeight: 104, borderWidth: 2, borderColor: on ? c.ink : 'transparent', opacity: pressed ? 0.85 : 1 }]}>
                  <Icon name={FOLDER_ICON[f.name] ?? 'book'} size={20} color={c.ink} />
                  <View style={{ flex: 1 }} />
                  <T v="display" size={18} style={{ marginTop: 14 }}>{label('cat', f.name)}</T>
                  <T size={12} color={c.ink2}>{f.n === 1 ? t('cb.count1') : t('cb.count', { n: f.n })}</T>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <SectionHead title={cat ? label('cat', folders.find(f => f.id === cat)?.name ?? '') || t('common.recipes') : t('cb.recent')} action={t('cb.new')} onAction={() => router.push('/create')} />
        {data && !list.length ? (
          <Empty icon="book" title={all.length ? t('cb.emptyFilter') : t('cb.empty')} text={all.length ? t('cb.tryFilter') : t('cb.emptyText')} action={all.length ? undefined : t('cb.newRecipe')} onAction={() => router.push('/create')} />
        ) : null}
        {list.map(r => (
          <RecipeRow key={r.id} r={r} end={
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              {r.ownerId === user.id ? <VisTag visibility={r.visibility} family={r.isFamily} /> : <View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }, shadow(c)]}><Icon name="heart" size={15} color={c.harissa} fill={c.harissa} /></View>}
            </View>
          } />
        ))}
      </View>
    </Screen>
  );
}
