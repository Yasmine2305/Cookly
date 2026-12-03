// Profile & settings — stats, dark kitchen mode, text size, alerts, local data, sign out.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Avatar, Card, Empty, H1, IconBtn, Screen, Segmented, T, Toggle } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp, useData } from '@/lib/app';
import { LANG_NAMES, type Lang, type TKey } from '@/lib/i18n';
import { safely } from '@/lib/errors';
import { shadow } from '@/theme';

export default function Me() {
  const { c, db, user, themePref, setThemePref, isDark, textScale, setTextScale, signOut, toast, refreshProfile, t, lang, setLang } = useApp();
  const { data } = useData(async d => (user ? { stats: await repo.profileStats(d, user.id) } : null), [user?.id]);
  const [alerts, setAlertsLocal] = useState<boolean | null>(null); // instant switch while saving
  async function changeAlerts(v: boolean) {
    setAlertsLocal(v);
    try {
      await repo.setAlerts(db, user!.id, v);
      refreshProfile();
      toast(v ? t('me.alertsOn') : t('me.alertsOff'));
    } catch (e) { setAlertsLocal(null); throw e; }
  }

  return (
    <Screen>
      {user ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <IconBtn name="edit" label={t('me.editProfile')} onPress={() => router.push('/profile-edit')} />
          </View>
          <View style={{ alignItems: 'center', marginTop: -10 }}>
            <Avatar name={user.displayName} color={user.color} size={96} />
            <T v="display" size={26} style={{ marginTop: 12 }}>{user.displayName}</T>
            <T size={13} color={c.ink2}>@{user.username}{user.city ? ` · ${user.city}` : ''}</T>
            {user.bio ? <T size={13} color={c.ink2} center style={{ marginTop: 8, maxWidth: 320 }}>{user.bio}</T> : null}
          </View>
          <Card style={{ flexDirection: 'row', marginTop: 18, paddingVertical: 14 }}>
            {([['me.recipes', data?.stats.recipes], ['me.followers', data?.stats.followers], ['me.following', data?.stats.following], ['me.saved', data?.stats.favorites]] as [TKey, number | undefined][]).map(([l, v], i) => (
              <View key={l} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: c.line }}>
                <T v="display" size={22}>{v ?? '–'}</T>
                <T size={11} color={c.ink2}>{t(l)}</T>
              </View>
            ))}
          </Card>
        </>
      ) : (
        <>
          <H1 a={t('me.hello')} b={t('me.guestCook')} />
          <Empty icon="user" title={t('me.join')} text={t('me.joinText')} action={t('common.createAccount')} onAction={() => router.push('/sign-in?mode=signUp')} />
        </>
      )}

      <Card style={{ marginTop: 16, paddingVertical: 6 }}>
        <Row icon="globe" label={t('me.language')} tone={c.sky}>
          <View />
        </Row>
        <View style={{ paddingHorizontal: 4, paddingBottom: 10 }}>
          <Segmented<Lang> options={(['en', 'fr', 'ar'] as Lang[]).map(l => ({ key: l, label: LANG_NAMES[l] }))} value={lang} onChange={setLang} />
        </View>
        <Row icon={isDark ? 'moon' : 'sun'} label={t('me.darkMode')} tone={c.ink}>
          <Toggle value={isDark} onChange={v => setThemePref(v ? 'dark' : 'light')} label={t('me.darkMode')} />
        </Row>
        <View style={{ paddingHorizontal: 4, paddingBottom: 10 }}>
          <Segmented options={[{ key: 'light', label: t('common.light') }, { key: 'system', label: t('common.system') }, { key: 'dark', label: t('common.dark') }]} value={themePref} onChange={setThemePref} />
        </View>
        <Row icon="type" label={t('me.textSize')} tone={c.saffronD} last={!user}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <SmallBtn label="A−" onPress={() => setTextScale(textScale - 0.08)} />
            <T v="bold" size={12} color={c.ink2} style={{ width: 40, textAlign: 'center' }}>{Math.round(textScale * 100)}%</T>
            <SmallBtn label="A+" onPress={() => setTextScale(textScale + 0.08)} />
          </View>
        </Row>
        {user ? (
          <>
            <Row icon="bell" label={t('me.alerts')} tone={c.olive}>
              <Toggle value={alerts ?? user.alerts} onChange={changeAlerts} label={t('me.alerts')} />
            </Row>
            <Row icon="bell" label={t('me.notifications')} tone={c.sky} onPress={() => router.push('/notifications')}><Icon name="next" size={16} color={c.ink2} /></Row>
            <Row icon="moon" label={t('ram.mode')} tone={c.gold} onPress={() => router.push('/ramadan')}><Icon name="next" size={16} color={c.ink2} /></Row>
            <Row icon="leaf" label={t('waste.title')} tone={c.olive} onPress={() => router.push('/waste')}><Icon name="next" size={16} color={c.ink2} /></Row>
            <Row icon="database" label={t('me.cloud')} tone={c.sky} last>
              <T v="bold" size={12} color={c.olive}>Supabase</T>
            </Row>
          </>
        ) : null}
      </Card>

      <Card style={{ marginTop: 16, paddingVertical: 6 }}>
        {user ? <Row icon="logout" label={t('me.signOut')} tone={c.harissa} onPress={() => safely(signOut)} last /> : <Row icon="user" label={t('common.signIn')} tone={c.saffronD} onPress={() => router.push('/sign-in')} last />}
      </Card>
      <T size={11} color={c.ink2} center style={{ marginTop: 16 }}>{t('me.footer')}</T>
    </Screen>
  );
}

function Row({ icon, label, tone, children, onPress, last }: { icon: IconName; label: string; tone: string; children?: React.ReactNode; onPress?: () => void; last?: boolean }) {
  const { c } = useApp();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 4, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.sand, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={tone} />
      </View>
      <T v="bold" size={15} style={{ flex: 1 }} color={icon === 'logout' ? c.harissa : c.ink}>{label}</T>
      {children}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{body}</Pressable> : body;
}

function SmallBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const { c, t } = useApp();
  return (
    <Pressable onPress={onPress} accessibilityLabel={label === 'A+' ? t('me.bigger') : t('me.smaller')} style={[{ width: 38, height: 32, borderRadius: 10, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }, shadow(c)]}>
      <T v="extrabold" size={13}>{label}</T>
    </Pressable>
  );
}
