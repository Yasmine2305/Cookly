// Notifications — unread highlighted, tap opens the related screen, "Mark all read".
import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Button, Empty, ErrorState, Screen, T, TopBar } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp, useData } from '@/lib/app';
import { timeAgo } from '@/lib/dates';
import { notifText } from '@/lib/i18n';
import { reportError } from '@/lib/errors';
import type { Notification, NotificationType } from '@/models';
import { shadow } from '@/theme';

const ICON: Record<NotificationType, IconName> = { NEW_COMMENT: 'chat', NEW_RATING: 'star', NEW_FOLLOWER: 'users', STEP_TIMER: 'timer', SHOPPING_REMINDER: 'cart' };

export default function Notifications() {
  const { c, db, user, refresh, t } = useApp();
  const { data, error, mutate, reload } = useData(d => (user ? repo.notifications(d, user.id) : Promise.resolve([])), [user?.id]);
  function open(n: Notification) {
    if (!n.read && user) {
      mutate(list => list.map(x => (x.id === n.id ? { ...x, read: true } : x)));
      repo.markRead(db, user.id, n.id).catch(e => { reportError(e); reload(); });
    }
    if (n.link) router.push(n.link as Href);
  }
  async function markAll() {
    await repo.markRead(db, user!.id);
    mutate(list => list.map(x => ({ ...x, read: true })));
    refresh();
  }
  const today = new Date().toDateString();
  const groups: [string, typeof data][] = [
    [t('notif.today'), data?.filter(n => new Date(n.createdAt).toDateString() === today)],
    [t('notif.earlier'), data?.filter(n => new Date(n.createdAt).toDateString() !== today)],
  ];
  return (
    <Screen bottomSpace={40}>
      <TopBar right={data?.some(n => !n.read) ? <Button title={t('notif.markAll')} kind="soft" size="sm" onPress={markAll} /> : null} />
      <T v="display" size={30}>{t('notif.title')}</T>
      <T size={12} color={c.ink2} style={{ marginBottom: 12 }}>{t('notif.sub')}</T>
      {error && !data ? <ErrorState message={error} onRetry={reload} /> : null}
      {data && !data.length ? <Empty icon="bell" title={t('notif.empty')} text={t('notif.emptyText')} /> : null}
      {groups.map(([label, list]) => (list?.length ? (
        <View key={label}>
          <T v="label" style={{ marginTop: 14, marginBottom: 8 }}>{label}</T>
          {list.map(n => (
            <Pressable key={n.id}
              onPress={() => open(n)} accessibilityRole="button"
              style={({ pressed }) => [{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 20, marginBottom: 10, backgroundColor: n.read ? c.card : c.saffL, opacity: pressed ? 0.85 : 1 }, shadow(c)]}>
              <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: n.read ? c.sand : c.card, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ICON[n.type] ?? 'bell'} size={18} color={c.saffronD} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="extrabold" size={14}>{notifText(n.title)}</T>
                {n.body ? <T size={13} color={c.ink2} style={{ marginTop: 2 }}>{notifText(n.body)}</T> : null}
                <T size={11} color={c.ink2} style={{ marginTop: 4 }}>{timeAgo(n.createdAt)}</T>
              </View>
              {!n.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.saffron, marginTop: 6 }} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null))}
    </Screen>
  );
}
