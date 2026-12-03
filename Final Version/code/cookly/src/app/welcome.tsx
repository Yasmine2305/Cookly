// Splash / welcome — dark zellige background, animated clay pot, two clear paths (sign up or explore as a guest).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Zellige } from '@/components/Dish';
import { Logo } from '@/components/Icon';
import { Button, T } from '@/components/ui';
import { useApp } from '@/lib/app';
import { light as c } from '@/theme';

export default function Welcome() {
  const { continueAsGuest, t } = useApp();
  const insets = useSafeAreaInsets();
  const [float] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true })).start();
  }, [float, spin]);

  return (
    <View style={{ flex: 1, backgroundColor: c.night }}>
      <Zellige color={c.onNight} opacity={0.08} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top + 20 }}>
        <Animated.View style={{ position: 'absolute', width: 340, height: 340, opacity: 0.9, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Orbit />
        </Animated.View>
        <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }] }}>
          <Pot />
        </Animated.View>
      </View>
      <View style={{ paddingHorizontal: 26, paddingBottom: insets.bottom + 26, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Logo size={26} />
          <T v="display" size={20} color={c.onNight}>Cookly</T>
        </View>
        <T v="display" size={38} color={c.onNight}>{t('welcome.title1')}</T>
        <T v="displayItalic" size={38} color={c.saffron}>{t('welcome.title2')}</T>
        <T size={15} color="#E3C9AE" style={{ marginTop: 12, marginBottom: 26 }}>
          {t('welcome.text')}
        </T>
        <Button title={t('welcome.start')} iconRight="next" onPress={() => router.push('/sign-in?mode=signUp')} />
        <Pressable onPress={continueAsGuest} accessibilityRole="button"
          style={({ pressed }) => ({ marginTop: 12, height: 52, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,238,219,0.35)', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          <T v="extrabold" size={15} color={c.onNight}>{t('welcome.guest')}</T>
        </Pressable>
        <Pressable onPress={() => router.push('/sign-in')} style={{ alignSelf: 'center', padding: 14 }} accessibilityRole="link">
          <T v="semibold" size={14} color="#E3C9AE">{t('welcome.haveAccount')}<T v="extrabold" size={14} color={c.saffron}>{t('common.signIn')}</T></T>
        </Pressable>
      </View>
    </View>
  );
}

/** Tunisian clay pot (tajine-style lid) — original illustration. */
function Pot() {
  return (
    <Svg width={250} height={230} viewBox="0 0 250 230">
      <Ellipse cx={125} cy={212} rx={92} ry={12} fill="#000" opacity={0.35} />
      <Path d="M40 150 Q40 205 125 205 Q210 205 210 150 Z" fill="#C25A0A" />
      <Rect x={34} y={140} width={182} height={18} rx={9} fill="#E46F17" />
      <Path d="M48 142 Q60 50 125 40 Q190 50 202 142 Z" fill="#EE7A1E" />
      <Path d="M60 128 Q125 112 190 128" stroke="#FFEEDB" strokeWidth={5} fill="none" opacity={0.85} />
      {[70, 95, 125, 155, 180].map((x, i) => (
        <Path key={x} d={`M${x} ${118 - (i === 2 ? 4 : i % 2 ? 2 : 0)}l6 -9l6 9l-6 9z`} fill="#2E6BB3" opacity={0.9} />
      ))}
      <Path d="M70 100 Q125 86 180 100" stroke="#C25A0A" strokeWidth={3} fill="none" opacity={0.5} />
      <Ellipse cx={95} cy={78} rx={18} ry={7} fill="#fff" opacity={0.22} transform="rotate(-25 95 78)" />
      <Rect x={113} y={22} width={24} height={20} rx={8} fill="#D9661A" />
      <Circle cx={125} cy={20} r={12} fill="#2E6BB3" />
      <Circle cx={121} cy={16} r={4} fill="#fff" opacity={0.35} />
      <G opacity={0.9}>
        <Path d="M96 32c0-8 6-8 6-16M150 30c0-8 6-8 6-16" stroke="#FFEEDB" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.5} />
      </G>
    </Svg>
  );
}

/** Ingredients orbiting the pot. */
function Orbit() {
  return (
    <Svg width={340} height={340} viewBox="0 0 340 340">
      <Path d="M36 120 q14 -20 40 -8 q-14 18 -40 8z" fill="#D63A1F" />
      <Path d="M70 108 l6 -6" stroke="#5C8A2E" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={292} cy={140} r={14} fill="#D63A1F" />
      <Path d="M286 128 q6 -6 12 0" stroke="#5C8A2E" strokeWidth={3} fill="none" />
      <Ellipse cx={262} cy={262} rx={18} ry={11} fill="#F2D33A" transform="rotate(-20 262 262)" />
      <Path d="M58 256 q10 -26 30 -14 q-6 22 -30 14z" fill="#5C8A2E" />
      <Circle cx={170} cy={22} r={9} fill="#F6E7C1" />
      <Circle cx={30} cy={190} r={7} fill="#F7DC92" />
      <Circle cx={312} cy={210} r={6} fill="#F7DC92" />
      <Path d="M150 318 l12 -14 l12 14 l-12 14z" fill="#B8241B" />
    </Svg>
  );
}
