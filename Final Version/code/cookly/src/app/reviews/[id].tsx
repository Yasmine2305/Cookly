// Reviews & tips — summary + histogram, one rating per member (SD4), comments with tried-it photo (SD3).
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';
import { Arch } from '@/components/Dish';
import { Icon } from '@/components/Icon';
import { Avatar, Button, Card, Empty, ErrorState, Screen, Stars, T, TopBar } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp, useData } from '@/lib/app';
import { confirm } from '@/lib/confirm';
import { timeAgo } from '@/lib/dates';
import { reportError } from '@/lib/errors';
import { rollbackTo, syncState, tapFeedback } from '@/lib/sync';
import type { Comment } from '@/models';
import { F } from '@/theme';
import { imageSource } from '@/lib/images';

export default function Reviews() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rid = Number(id);
  const { c, db, user, refresh, toast, textScale, t } = useApp();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string>();
  const { data, error, reload, mutate } = useData(async d => {
    const me = user?.id ?? null;
    const [r, sum, list] = await Promise.all([repo.getRecipe(d, rid, me), repo.ratingSummary(d, rid), repo.comments(d, rid, me)]);
    return { r, sum, list };
  }, [rid, user?.id]);

  const mineStars = stars || data?.r?.myRating || 0;
  const isAuthor = !!user && data?.r?.ownerId === user.id;

  async function post() {
    if (!user) { router.push('/sign-in?mode=signUp'); return; }
    const body = text.trim();
    if (!stars && !body) return;
    if (stars) {
      await repo.rate(db, user.id, rid, stars);
      mutate(d => (d.r ? { ...d, r: { ...d.r, myRating: stars } } : d));
      setStars(0);
    }
    if (body) {
      await repo.addComment(db, user.id, rid, body, photo);
      setText(''); setPhoto(undefined);
    }
    refresh();
    toast(isAuthor ? t('rv.posted') : t('rv.postedNotified'));
  }
  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  }

  /** The heart reacts at once; the server follows (last tap wins, even after fast double taps). */
  function like(cm: Comment) {
    if (!user) { router.push('/sign-in?mode=signUp'); return; }
    const show = (liked: boolean) => mutate(d => ({
      ...d,
      list: d.list.map(x => (x.id === cm.id && x.liked !== liked ? { ...x, liked, likes: Math.max(0, x.likes + (liked ? 1 : -1)) } : x)),
    }));
    const on = !cm.liked;
    tapFeedback();
    show(on);
    syncState(`like:${user.id}:${cm.id}`, on, v => repo.setLike(db, user.id, cm.id, v))
      .catch(e => { show(rollbackTo(e, !on)); reportError(e); });
  }
  function remove(cm: Comment) {
    confirm(t('rv.confirmDelete'), t('rv.confirmDeleteText'), t('common.delete'), async () => {
      await repo.deleteComment(db, user!.id, cm.id);
      mutate(d => ({ ...d, list: d.list.filter(x => x.id !== cm.id) }));
      toast(t('rv.deleted'));
    });
  }

  if (error && !data) {
    return (
      <Screen bottomSpace={40}>
        <TopBar />
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }

  const max = Math.max(1, ...(data?.sum.hist ?? [1]));
  return (
    <Screen bottomSpace={40}>
      <TopBar />
      <T size={12} color={c.ink2} style={{ marginTop: -6 }}>{data?.r?.title}</T>
      <T v="display" size={28} style={{ marginBottom: 16 }}>{t('r.reviews')}</T>

      <Card style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
        <View style={{ alignItems: 'center' }}>
          <T v="display" size={46}>{data?.sum.avg ? data.sum.avg.toFixed(1) : '–'}</T>
          <Stars value={data?.sum.avg ?? 0} size={14} />
          <T size={11} color={c.ink2} style={{ marginTop: 4 }}>{t('rv.ratings', { n: data?.sum.count ?? 0 })}</T>
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          {[5, 4, 3, 2, 1].map(k => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="bold" size={11} color={c.ink2}>{k}</T>
              <View style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: c.sand, overflow: 'hidden' }}>
                <View style={{ width: `${((data?.sum.hist[k - 1] ?? 0) / max) * 100}%`, height: '100%', backgroundColor: c.gold, borderRadius: 4 }} />
              </View>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ marginTop: 14 }}>
        <T v="extrabold" size={15}>{isAuthor ? t('rv.addTip') : data?.r?.myRating ? t('rv.yourRating') : t('rv.rateIt')}</T>
        {!isAuthor ? <View style={{ marginTop: 10 }}><Stars value={mineStars} size={30} onChange={n => (user ? setStars(n) : router.push('/sign-in?mode=signUp'))} /></View> : null}
        <TextInput
          value={text} onChangeText={setText} multiline placeholder={user ? t('rv.placeholder') : t('rv.signToComment')} editable={!!user}
          placeholderTextColor={c.ink2 + '99'}
          style={[{ marginTop: 14, minHeight: 80, borderWidth: 1.5, borderColor: c.line, borderRadius: 16, padding: 12, fontFamily: F.semibold, fontSize: 14 * textScale, color: c.ink, textAlignVertical: 'top' }, { outlineStyle: 'none' } as any]}
        />
        {photo ? (
          <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Image source={{ uri: photo }} style={{ width: 64, height: 64, borderRadius: 14 }} />
            <Pressable onPress={() => setPhoto(undefined)}><T v="bold" size={13} color={c.harissa}>{t('rv.removePhoto')}</T></Pressable>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <Button title={t('rv.photo')} icon="camera" kind="soft" size="sm" onPress={pick} disabled={!user} />
          <View style={{ flex: 1 }} />
          <Button title={user ? t('rv.post') : t('common.signIn')} size="sm" onPress={post} disabled={!!user && !stars && !text.trim()} />
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, alignItems: 'flex-start' }}>
          <Icon name="bell" size={13} color={c.ink2} />
          <T size={11} color={c.ink2} style={{ flex: 1 }}>{t('rv.notice')}</T>
        </View>
      </Card>

      <View style={{ height: 18 }} />
      {data && !data.list.length ? <Empty icon="chat" title={t('rv.empty')} text={t('rv.emptyText')} /> : null}
      {data?.list.map(cm => (
        <View key={cm.id} style={{ flexDirection: 'row', gap: 12, marginBottom: 18 }}>
          <Avatar name={cm.author} color={cm.color} size={40} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="extrabold" size={14}>{cm.userId === user?.id ? t('common.you') : cm.author}</T>
              {cm.stars ? <Stars value={cm.stars} size={11} /> : null}
              <View style={{ flex: 1 }} />
              <T size={11} color={c.ink2}>{timeAgo(cm.createdAt)}</T>
            </View>
            <T size={14} style={{ marginTop: 4 }}>{cm.content}</T>
            {cm.photoUri ? <Image source={imageSource(cm.photoUri)} style={{ width: 96, height: 96, borderRadius: 16, marginTop: 8 }} /> : null}
            {!cm.photoUri && cm.photoDish ? <Arch dish={cm.photoDish} tone="sky" seed={3} radiusBottom={16} style={{ width: 84, height: 92, marginTop: 8, borderTopLeftRadius: 16, borderTopRightRadius: 16 }} /> : null}
            <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>
              <Pressable onPress={() => like(cm)} hitSlop={10} accessibilityRole="button"
                accessibilityLabel={cm.liked ? t('rv.unlike') : t('rv.like')} accessibilityState={{ selected: cm.liked }}
                style={({ pressed }) => ({ flexDirection: 'row', gap: 5, alignItems: 'center', paddingVertical: 4, paddingRight: 6, opacity: pressed ? 0.6 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                <Icon name="heart" size={16} color={cm.liked ? c.harissa : c.ink2} fill={cm.liked ? c.harissa : undefined} />
                <T v="bold" size={12} color={cm.liked ? c.harissa : c.ink2}>{cm.likes}</T>
              </Pressable>
              {cm.userId === user?.id || user?.role === 'ADMIN' ? (
                <Pressable hitSlop={10} accessibilityRole="button" accessibilityLabel={t('rv.deleteComment')}
                  style={({ pressed }) => ({ flexDirection: 'row', gap: 5, alignItems: 'center', paddingVertical: 4, opacity: pressed ? 0.6 : 1 })}
                  onPress={() => remove(cm)}>
                  <Icon name="trash" size={15} color={c.ink2} />
                  <T v="bold" size={12} color={c.ink2}>{t('common.delete')}</T>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      ))}
    </Screen>
  );
}
