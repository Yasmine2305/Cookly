import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, IconBtn, Screen, T } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp } from '@/lib/app';

export default function ProfileEdit() {
  const { db, user, refreshProfile, toast, t } = useApp();
  const [name, setName] = useState(user?.displayName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [err, setErr] = useState<string>();
  if (!user) return null;
  async function save() {
    if (name.trim().length < 2) { setErr(t('sign.nameRequired')); return; }
    setErr(undefined);
    await repo.updateProfile(db, user!.id, { displayName: name, city, bio });
    refreshProfile(); toast(t('profile.updated'));
    if (router.canGoBack()) router.back(); else router.replace('/me');
  }
  return (
    <Screen bottomSpace={40}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <IconBtn name="x" label={t('common.close')} onPress={() => router.back()} />
        <T v="extrabold" size={16} style={{ flex: 1, textAlign: 'center' }}>{t('profile.title')}</T>
        <View style={{ width: 44 }} />
      </View>
      <Field label={t('profile.name')} value={name} onChangeText={setName} error={err} />
      <Field label={t('profile.city')} value={city} onChangeText={setCity} placeholder="Ariana, El Ghazela" />
      <Field label={t('profile.bio')} value={bio} onChangeText={setBio} multiline inputStyle={{ minHeight: 80, textAlignVertical: 'top' }} placeholder={t('profile.bioPh')} />
      <Button title={t('common.save')} icon="check" onPress={save} />
    </Screen>
  );
}
