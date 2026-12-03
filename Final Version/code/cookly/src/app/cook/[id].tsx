// Cooking mode — dark, one big step at a time, per-step timer (±30 s), screen kept awake.
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Zellige } from '@/components/Dish';
import { Icon } from '@/components/Icon';
import { Empty, Loading, Ring, Screen, T } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp, useData } from '@/lib/app';
import { fmtTimer } from '@/lib/dates';
import { fmtQty, scaleQty } from '@/models';
import { light } from '@/theme';

const N = { ...light }; // cooking mode is always dark, whatever the app theme

export default function CookMode() {
  useKeepAwake();
  const { id, servings } = useLocalSearchParams<{ id: string; servings?: string }>();
  const { db, user, refresh, toast, t } = useApp();
  const insets = useSafeAreaInsets();
  const { data: r, loading, error, reload } = useData(d => repo.getRecipe(d, Number(id), user?.id ?? null), [id]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(0);
  const [total, setTotal] = useState(0);
  const [running, setRunning] = useState(false);

  const steps = useMemo(() => r?.steps ?? [], [r]);
  const step = steps[i];

  // reset the timer when the step changes
  const [shownStep, setShownStep] = useState(-1);
  if (step && shownStep !== i) {
    setShownStep(i);
    setLeft(step.timerSec);
    setTotal(step.timerSec);
    setRunning(false);
  }

  const leftRef = useRef(0);
  useEffect(() => { leftRef.current = left; });

  const onDone = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast(t('cook.timerDone', { i: i + 1 }), i < steps.length - 1 ? { label: t('cook.nextShort'), run: () => setI(x => x + 1) } : undefined);
    if (user && r) {
      repo.notify(db, user.id, 'STEP_TIMER', t('notif.timerTitle'), t('notif.timerBody', { i: i + 1, x: r.title }), `/recipe/${r.id}`)
        .then(refresh, () => { /* the toast already told the cook */ });
    }
  }, [i, steps.length, toast, user, r, db, refresh, t]);

  useEffect(() => {
    if (!running) return;
    const tm = setInterval(() => {
      const next = Math.max(0, leftRef.current - 1);
      leftRef.current = next;
      setLeft(next);
      if (next === 0) { setRunning(false); onDone(); }
    }, 1000);
    return () => clearInterval(tm);
  }, [running, onDone]);

  const n = Number(servings) || r?.servings || 2;
  const forStep = useMemo(() => {
    if (!r || !step) return [];
    const text = step.instruction.toLowerCase();
    return r.ingredients.filter(x => text.includes(x.key) || text.includes(x.label.toLowerCase().split(' ')[0]!));
  }, [r, step]);

  if (loading) return <Loading />;
  if (!r || !step) {
    const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
    return (
      <Screen>
        <View style={{ height: 40 }} />
        {error && !r ? <Empty icon="alert" title={t('common.loadError')} text={error} action={t('common.retry')} onAction={reload} />
          : !r ? <Empty icon="lock" title={t('common.notAvailable')} text={t('common.notAvailableText')} action={t('common.close')} onAction={close} />
            : <Empty icon="flame" title={t('cook.noSteps')} text={t('cook.noStepsText')} action={t('common.close')} onAction={close} />}
      </Screen>
    );
  }
  const last = i === steps.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: N.night }}>
      <Zellige color={N.onNight} opacity={0.06} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 22, paddingBottom: insets.bottom + 20, flexGrow: 1, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} accessibilityLabel={t('cook.close')}
            style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: 'rgba(255,238,219,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={20} color={N.onNight} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(242,179,42,0.16)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 }}>
            <Icon name="sun" size={14} color={N.gold} />
            <T v="bold" size={12} color={N.gold}>{t('cook.awake')}</T>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6, marginTop: 22 }}>
          {steps.map((_, k) => (
            <Pressable key={k} onPress={() => setI(k)} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k <= i ? N.saffron : 'rgba(255,238,219,0.18)' }} accessibilityLabel={t('cook.goStep', { i: k + 1 })} />
          ))}
        </View>
        <T v="label" color={N.saffron} style={{ marginTop: 18 }}>{t('cook.step', { i: i + 1, n: steps.length })} · {r.title}</T>
        <T v="display" size={27} color={N.onNight} style={{ marginTop: 10 }}>{step.instruction}</T>

        {forStep.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            {forStep.map(x => (
              <View key={x.ingredientId} style={{ backgroundColor: 'rgba(255,238,219,0.12)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <T v="bold" size={12} color={N.onNight}>{x.label} {x.quantity != null ? `· ${fmtQty(scaleQty(x.quantity, r.servings, n), x.unit)}` : ''}</T>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 26 }}>
          {total ? (
            <>
              <Ring pct={total ? left / total : 0} size={210} stroke={12} color={N.saffron} track="rgba(255,238,219,0.12)">
                <T v="display" size={46} color={N.onNight}>{fmtTimer(left)}</T>
                <T size={12} color="#E3C9AE">{left === 0 ? t('cook.timerFinished') : running ? t('cook.running') : t('cook.stepTimer')}</T>
              </Ring>
              <View style={{ flexDirection: 'row', gap: 14, marginTop: 22, alignItems: 'center' }}>
                <TimerBtn label="−30s" onPress={() => setLeft(l => Math.max(0, l - 30))} />
                <Pressable onPress={() => { if (left === 0) { setLeft(total); } setRunning(x => !x); }} accessibilityLabel={running ? t('cook.pause') : t('cook.start')}
                  style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: N.saffron, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={running ? 'pause' : 'play'} size={26} color="#fff" fill="#fff" />
                </Pressable>
                <TimerBtn label="+30s" onPress={() => { setLeft(l => l + 30); setTotal(tt => Math.max(tt, left + 30)); }} />
              </View>
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 8, opacity: 0.8 }}>
              <Icon name="flame" size={40} color={N.saffron} />
              <T size={14} color="#E3C9AE" center>{t('cook.noTimer')}</T>
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable disabled={i === 0} onPress={() => setI(x => x - 1)}
            style={{ flex: 1, height: 56, borderRadius: 999, backgroundColor: 'rgba(255,238,219,0.12)', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, opacity: i === 0 ? 0.4 : 1 }}>
            <Icon name="back" size={18} color={N.onNight} />
            <T v="extrabold" size={15} color={N.onNight}>{t('cook.prev')}</T>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!last) { setI(x => x + 1); return; }
              toast(t('cook.bravo'));
              router.replace({ pathname: '/reviews/[id]', params: { id: String(r.id) } });
            }}
            style={{ flex: 1.4, height: 56, borderRadius: 999, backgroundColor: N.saffron, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
            <T v="extrabold" size={15} color="#fff">{last ? t('cook.done') : t('cook.next')}</T>
            <Icon name={last ? 'star' : 'next'} size={18} color="#fff" />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function TimerBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} style={{ width: 66, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,238,219,0.12)', alignItems: 'center', justifyContent: 'center' }}>
      <T v="extrabold" size={14} color={N.onNight}>{label}</T>
    </Pressable>
  );
}
