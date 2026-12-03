// Sign in / Create account — sequence diagram SD1, with Supabase Auth.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, Field, Screen, Segmented, T, TopBar } from '@/components/ui';
import { DEMO_EMAIL, DEMO_PASSWORD } from '@/lib/demo';
import { AuthError, useApp } from '@/lib/app';
import { tr } from '@/lib/i18n';

type Errors = Partial<Record<'name' | 'username' | 'email' | 'password' | 'form', string>>;

/** SD1 step 2 — validateForm(): checked on the device before anything else. */
function validate(mode: 'signIn' | 'signUp', f: { name: string; username: string; email: string; password: string }): Errors {
  const e: Errors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = tr('sign.badEmail');
  if (f.password.length < 6) e.password = tr('sign.min6');
  if (mode === 'signUp') {
    if (f.name.trim().length < 2) e.name = tr('sign.nameRequired');
    if (!/^[a-z0-9_.]{3,20}$/i.test(f.username.trim())) e.username = tr('sign.usernameRule');
  }
  return e;
}

export default function SignIn() {
  const { c, signIn, signUp, user, t } = useApp();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signIn' | 'signUp'>(params.mode === 'signUp' ? 'signUp' : 'signIn');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit() {
    const e = validate(mode, { name, username, email, password });
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (mode === 'signIn') await signIn(email, password);
      else if ((await signUp(name, username, email, password)) === 'confirm') {
        setNotice(t('sign.confirmSent'));
        setMode('signIn');
        return;
      }
      router.replace('/');
    } catch (err) {
      if (err instanceof AuthError) setErrors({ [err.field]: err.message });
      else setErrors({ form: String(err) });
    } finally {
      setBusy(false);
    }
  }

  const up = mode === 'signUp';
  return (
    <Screen bottomSpace={40}>
      <TopBar />
      <T v="display" size={34}>{up ? t('sign.joinA') : t('sign.backA')}</T>
      <T v="displayItalic" size={34}>{up ? t('sign.joinB') : t('sign.backB')}</T>
      <T size={14} color={c.ink2} style={{ marginTop: 8, marginBottom: 20 }}>
        {up ? t('sign.subUp') : t('sign.subIn')}
      </T>
      {user ? <T v="semibold" size={13} color={c.olive} style={{ marginBottom: 12 }}>{t('sign.already', { name: user.displayName })}</T> : null}

      <Segmented
        options={[{ key: 'signIn', label: t('common.signIn') }, { key: 'signUp', label: t('sign.createAccount') }]}
        value={mode} onChange={m => { setMode(m); setErrors({}); }} style={{ marginBottom: 20 }}
      />

      {notice ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.oliveL, padding: 14, borderRadius: 16, marginBottom: 16 }}>
          <Icon name="mail" size={18} color={c.olive} />
          <T v="bold" size={13} color={c.olive} style={{ flex: 1 }}>{notice}</T>
        </View>
      ) : null}
      {errors.form ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.harissaL, padding: 14, borderRadius: 16, marginBottom: 16 }}>
          <Icon name="alert" size={18} color={c.harissa} />
          <T v="bold" size={13} color={c.harissa} style={{ flex: 1 }}>{errors.form}</T>
        </View>
      ) : null}

      {up ? (
        <>
          <Field label={t('sign.name')} icon="user" value={name} onChangeText={setName} placeholder="Karim Mansour" error={errors.name} autoComplete="name" />
          <Field label={t('sign.username')} icon="tag" value={username} onChangeText={setUsername} placeholder="karim.cooks" autoCapitalize="none" error={errors.username} />
        </>
      ) : null}
      <Field label={t('sign.email')} icon="mail" value={email} onChangeText={setEmail} placeholder="karim@cookly.tn" autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={errors.email} />
      <Field
        label={t('sign.password')} icon="lock" value={password} onChangeText={setPassword} placeholder={t('sign.min6')} secureTextEntry={!show}
        autoComplete={up ? 'new-password' : 'current-password'} error={errors.password} onSubmitEditing={submit}
        right={<Pressable onPress={() => setShow(s => !s)} accessibilityLabel={show ? t('sign.hidePw') : t('sign.showPw')} hitSlop={8}><Icon name="eye" size={18} color={c.ink2} /></Pressable>}
      />

      <Button title={up ? t('sign.createAccount') : t('common.signIn')} onPress={submit} loading={busy} style={{ marginTop: 6 }} />

      {!up ? (
        <Pressable
          onPress={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); setErrors({}); }}
          style={({ pressed }) => ({ marginTop: 18, padding: 14, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, flexDirection: 'row', gap: 10, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}
        >
          <Icon name="sparkle" size={18} color={c.saffronD} />
          <View style={{ flex: 1 }}>
            <T v="bold" size={13}>{t('sign.demo')}</T>
            <T size={12} color={c.ink2}>{t('sign.demoText')}</T>
          </View>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 18, alignItems: 'flex-start' }}>
        <Icon name="info" size={14} color={c.ink2} />
        <T size={12} color={c.ink2} style={{ flex: 1 }}>{t('sign.info')}</T>
      </View>
    </Screen>
  );
}
