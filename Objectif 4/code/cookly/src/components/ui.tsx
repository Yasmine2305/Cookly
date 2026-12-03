// Cookly UI kit — the prototype's components rebuilt for React Native.
import { router } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useApp } from '@/lib/app';
import { reportError } from '@/lib/errors';
import { tr } from '@/lib/i18n';
import { initials } from '@/models';
import { F, shadow, type ArchTone, type Palette } from '@/theme';
import { Icon, type IconName } from './Icon';

/* ---------------------------------------------------------------- text */
/** True when the text contains Arabic letters: only those lines are laid out right-to-left
 *  (recipes written in English or French keep their punctuation in place). */
function hasArabic(node: ReactNode): boolean {
  if (typeof node === 'string') return /[؀-ۿ]/.test(node);
  if (Array.isArray(node)) return node.some(hasArabic);
  return false;
}

type Variant = 'display' | 'displayItalic' | 'quote' | 'title' | 'body' | 'regular' | 'semibold' | 'bold' | 'extrabold' | 'label';
const FONT: Record<Variant, string> = {
  display: F.display, displayItalic: F.displayItalic, quote: F.displayMediumItalic, title: F.display, body: F.body, regular: F.regular,
  semibold: F.semibold, bold: F.bold, extrabold: F.extrabold, label: F.extrabold,
};

export function T({ v = 'body', size = 14, color, style, children, lines, center }: {
  v?: Variant; size?: number; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; center?: boolean;
}) {
  const { c, textScale, lang } = useApp();
  const fs = size * textScale;
  const isDisplay = v === 'display' || v === 'displayItalic' || v === 'title' || v === 'quote';
  return (
    <Text
      numberOfLines={lines}
      style={[{
        fontFamily: FONT[v], fontSize: fs, color: color ?? (v === 'displayItalic' ? c.saffronD : c.ink),
        lineHeight: Math.round(fs * (isDisplay ? 1.12 : 1.4)),
        ...(v === 'label' ? { letterSpacing: 1.2, textTransform: 'uppercase' as const, color: color ?? c.ink2, fontSize: 11 * textScale } : null),
        ...(lang === 'ar' && hasArabic(children) ? { writingDirection: 'rtl' as const } : null),
        ...(center ? { textAlign: 'center' as const } : null),
      }, style]}
    >
      {children}
    </Text>
  );
}

/* ---------------------------------------------------------------- buttons */
/** A press handler may be sync or async. */
export type PressFn = () => unknown;

/**
 * Wraps a press handler: while an async handler runs, further presses are ignored (no double
 * submit / double toggle) and `pending` is true; any error is shown to the user as a toast.
 */
export function usePress(onPress?: PressFn) {
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const press = useCallback(() => {
    if (!onPress || lock.current) return;
    let r: unknown;
    try { r = onPress(); } catch (e) { reportError(e); return; }
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      lock.current = true;
      setPending(true);
      (r as Promise<unknown>).catch(reportError).finally(() => { lock.current = false; setPending(false); });
    }
  }, [onPress]);
  return { pending, press };
}

export function Button({ title, onPress, kind = 'primary', icon, iconRight, loading, disabled, style, size = 'md' }: {
  title: string; onPress: PressFn; kind?: 'primary' | 'dark' | 'soft' | 'ghost' | 'danger' | 'olive';
  icon?: IconName; iconRight?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; size?: 'sm' | 'md';
}) {
  const { c } = useApp();
  const { pending, press } = usePress(onPress);
  const busy = loading || pending;
  const bg = { primary: c.saffron, dark: c.ink, soft: c.sand, ghost: 'transparent', danger: c.harissa, olive: c.olive }[kind];
  const fg = { primary: '#fff', dark: c.bg, soft: c.ink, ghost: c.ink, danger: '#fff', olive: '#fff' }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy }}
      disabled={disabled || busy}
      onPress={press}
      style={({ pressed }) => [
        { backgroundColor: bg, minHeight: size === 'sm' ? 38 : 52, borderRadius: 999, paddingHorizontal: size === 'sm' ? 14 : 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'ghost' && { borderWidth: 1.5, borderColor: c.line },
        kind === 'primary' && !disabled && shadow({ ...c, shadow: c.saffronD }),
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
          <T v="extrabold" size={size === 'sm' ? 13 : 15} color={fg}>{title}</T>
          {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

export function IconBtn({ name, onPress, label, active, dark, size = 44, badge }: {
  name: IconName; onPress: PressFn; label: string; active?: boolean; dark?: boolean; size?: number; badge?: boolean;
}) {
  const { c } = useApp();
  const { pending, press } = usePress(onPress);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active, busy: pending }} onPress={press} hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2.6, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,238,219,0.12)' : c.card, opacity: pressed || pending ? 0.7 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }, !dark && shadow(c)]}
    >
      <Icon name={name} size={size * 0.45} color={active ? c.harissa : dark ? c.onNight : c.ink} fill={active && name === 'heart' ? c.harissa : undefined} />
      {badge ? <View style={{ position: 'absolute', top: size * 0.22, right: size * 0.24, width: 9, height: 9, borderRadius: 5, backgroundColor: c.harissa, borderWidth: 2, borderColor: c.card }} /> : null}
    </Pressable>
  );
}

/* ---------------------------------------------------------------- chips & segments */
export function Chip({ label, active, onPress, tone, icon, onRemove }: {
  label: string; active?: boolean; onPress?: () => void; tone?: ArchTone; icon?: IconName; onRemove?: () => void;
}) {
  const { c } = useApp();
  const toneBg = tone ? { saff: c.saffL, olive: c.oliveL, sky: c.skyL, harissa: c.harissaL, sand: c.sand }[tone] : c.card;
  const toneFg = tone ? { saff: c.saffronD, olive: c.olive, sky: c.sky, harissa: c.harissa, sand: c.ink }[tone] : c.ink;
  const bg = active ? c.ink : toneBg;
  const fg = active ? c.bg : toneFg;
  return (
    <Pressable
      onPress={onPress ?? onRemove} accessibilityRole="button" accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 999, backgroundColor: bg, borderWidth: tone || active ? 0 : 1.5, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
    >
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <T v="bold" size={13} color={fg}>{label}</T>
      {onRemove ? <Icon name="x" size={13} color={fg} /> : null}
    </Pressable>
  );
}

export function Segmented<K extends string>({ options, value, onChange, style }: {
  options: { key: K; label: string; icon?: IconName }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useApp();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: c.sand, borderRadius: 16, padding: 4 }, style]}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }, on && { backgroundColor: c.card, ...shadow(c) }]}>
            {o.icon ? <Icon name={o.icon} size={14} color={on ? c.ink : c.ink2} /> : null}
            <T v="bold" size={13} color={on ? c.ink : c.ink2}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stars({ value, size = 13, onChange }: { value: number; size?: number; onChange?: (n: number) => void }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: onChange ? 10 : 2 }}>
      {[1, 2, 3, 4, 5].map(i => {
        const on = i <= Math.round(value);
        const star = <Icon name="star" size={size} color={c.gold} fill={on ? c.gold : 'none'} strokeWidth={onChange ? 1.8 : 2} />;
        return onChange ? (
          <Pressable key={i} onPress={() => onChange(i)} accessibilityLabel={`${i} star${i > 1 ? 's' : ''}`} hitSlop={4}>{star}</Pressable>
        ) : <View key={i} style={{ opacity: on ? 1 : 0.3 }}>{star}</View>;
      })}
    </View>
  );
}

/* ---------------------------------------------------------------- inputs */
export function Field({ label, icon, error, right, style, inputStyle, ...props }: TextInputProps & {
  label?: string; icon?: IconName; error?: string | false; right?: ReactNode; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle>;
}) {
  const { c, textScale } = useApp();
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <T v="label" style={{ marginBottom: 7 }}>{label}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 16, borderWidth: 1.5, borderColor: error ? c.harissa : c.line, paddingHorizontal: 14, minHeight: 52 }}>
        {icon ? <Icon name={icon} size={18} color={c.ink2} /> : null}
        <GrowInput
          placeholderTextColor={c.ink2 + '99'}
          style={[{ flex: 1, fontFamily: F.semibold, fontSize: 15 * textScale, color: c.ink, paddingVertical: 12 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any), inputStyle]}
          {...props}
        />
        {right}
      </View>
      {error ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 6 }}>
          <Icon name="alert" size={13} color={c.harissa} />
          <T v="semibold" size={12} color={c.harissa} style={{ flex: 1 }}>{error}</T>
        </View>
      ) : null}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => unknown; label: string }) {
  const { c } = useApp();
  const { press } = usePress(() => onChange(!value));
  return (
    <Pressable onPress={press} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} hitSlop={8}
      style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: value ? c.olive : c.line, justifyContent: 'center' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: value ? 'flex-end' : 'flex-start', ...shadow(c) }} />
    </Pressable>
  );
}

/* ---------------------------------------------------------------- layout */
export function Screen({ children, scroll = true, padded = true, style, bottomSpace = 120, dark, refresh }: {
  children: ReactNode; scroll?: boolean; padded?: boolean; style?: StyleProp<ViewStyle>; bottomSpace?: number; dark?: boolean; refresh?: ReactNode;
}) {
  const { c } = useApp();
  const insets = useSafeAreaInsets();
  const bg = dark ? c.night : c.bg;
  const pad = { paddingTop: insets.top + 10, paddingHorizontal: padded ? 20 : 0 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: bg }, pad, style]}>{children}</View>;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[pad, { paddingBottom: insets.bottom + bottomSpace, maxWidth: 720, width: '100%', alignSelf: 'center' }, style]}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={refresh as any}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function TopBar({ title, right, onBack, dark }: { title?: string; right?: ReactNode; onBack?: () => void; dark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14, minHeight: 44 }}>
      <IconBtn name="back" label={tr('common.back')} dark={dark} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      <View style={{ flex: 1 }}>{title ? <T v="display" size={20}>{title}</T> : null}</View>
      {right}
    </View>
  );
}

export function H1({ a, b, size = 34, color }: { a: string; b?: string; size?: number; color?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <T v="display" size={size} color={color}>{a}</T>
      {b ? <T v="displayItalic" size={size}>{b}</T> : null}
    </View>
  );
}

export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 12 }}>
      <T v="display" size={21}>{title}</T>
      {action ? <Pressable onPress={onAction} hitSlop={8}><T v="extrabold" size={13} color={c.saffronD}>{action}</T></Pressable> : null}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: PressFn }) {
  const { c } = useApp();
  const base = [{ backgroundColor: c.card, borderRadius: 22, padding: 16 }, shadow(c), style];
  return onPress ? (
    <Pressable onPress={onPress as () => void} style={({ pressed }) => [...base, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>{children}</Pressable>
  ) : <View style={base}>{children}</View>;
}

export function Avatar({ name, color, size = 44 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.36, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <T v="display" size={size * 0.38} color="#fff">{initials(name)}</T>
    </View>
  );
}

export function Tag({ label, tone, icon }: { label: string; tone: ArchTone; icon?: IconName }) {
  const { c } = useApp();
  const bg = { saff: c.saffL, olive: c.oliveL, sky: c.skyL, harissa: c.harissaL, sand: c.sand }[tone];
  const fg = { saff: c.saffronD, olive: c.olive, sky: c.sky, harissa: c.harissa, sand: c.ink2 }[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, paddingHorizontal: 10, height: 26, borderRadius: 999 }}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <T v="extrabold" size={11} color={fg} style={{ letterSpacing: 0.4, textTransform: 'uppercase' }}>{label}</T>
    </View>
  );
}

export function VisTag({ visibility, family }: { visibility: 'PUBLIC' | 'PRIVATE'; family?: boolean }) {
  if (family) return <Tag label={tr('common.family')} tone="sky" icon="heart" />;
  return visibility === 'PUBLIC' ? <Tag label={tr('common.public')} tone="olive" icon="globe" /> : <Tag label={tr('common.private')} tone="sand" icon="lock" />;
}

export function Empty({ icon, title, text, action, onAction }: { icon: IconName; title: string; text?: string; action?: string; onAction?: PressFn }) {
  const { c } = useApp();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
      <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: c.saffL, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={c.saffronD} />
      </View>
      <T v="display" size={18} center>{title}</T>
      {text ? <T size={13} color={c.ink2} center style={{ maxWidth: 280 }}>{text}</T> : null}
      {action ? <Button title={action} onPress={onAction!} size="sm" style={{ marginTop: 8 }} /> : null}
    </Card>
  );
}

export function Loading() {
  const { c } = useApp();
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, paddingVertical: 60 }}><ActivityIndicator color={c.saffron} size="large" /></View>;
}

/** Load failed: say so and offer to try again (instead of an empty or misleading screen). */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <Empty icon="alert" title={tr('common.loadError')} text={message} action={tr('common.retry')} onAction={onRetry} />;
}

/* ---------------------------------------------------------------- bottom sheet */
export function Sheet({ visible, onClose, title, children, action }: { visible: boolean; onClose: () => void; title: string; children: ReactNode; action?: ReactNode }) {
  const { c } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: c.scrim }} onPress={onClose} accessibilityLabel={tr('common.close')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, maxHeight: 640, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: c.line, alignSelf: 'center', marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <T v="display" size={22}>{title}</T>
            {action}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------------------------------------------------------------- match ring */
export function Ring({ pct, size = 54, stroke = 5, color, track, children }: { pct: number; size?: number; stroke?: number; color: string; track: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${len}`} strokeDashoffset={len * (1 - Math.max(0, Math.min(1, pct)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

export const matchColor = (c: Palette, p: number) => (p >= 0.99 ? c.olive : p >= 0.6 ? c.saffron : c.harissa);

/** Ask the guest to create an account before a member-only action. */
export function requireMember(user: unknown, toast: (m: string, a?: { label: string; run: () => void }) => void, what: string) {
  if (user) return true;
  toast(tr('common.members', { what }), { label: tr('common.signUp'), run: () => router.push('/sign-in?mode=signUp') });
  return false;
}

export function MenuRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: PressFn; danger?: boolean }) {
  const { c } = useApp();
  const { pending, press } = usePress(onPress);
  return (
    <Pressable onPress={press} disabled={pending} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, opacity: pressed || pending ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: danger ? c.harissaL : c.sand, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={danger ? c.harissa : c.ink} />
      </View>
      <T v="bold" size={15} color={danger ? c.harissa : c.ink} style={{ flex: 1 }}>{label}</T>
      {pending ? <ActivityIndicator color={danger ? c.harissa : c.ink2} /> : null}
    </Pressable>
  );
}

/** TextInput that grows with its content when multiline (web keeps a fixed height otherwise). */
export function GrowInput({ multiline, style, onContentSizeChange, ...props }: TextInputProps) {
  const [h, setH] = useState<number | undefined>();
  return (
    <TextInput
      multiline={multiline}
      onContentSizeChange={e => {
        if (multiline) {
          const next = Math.ceil(e.nativeEvent.contentSize.height);
          setH(prev => (prev !== undefined && Math.abs(prev - next) < 3 ? prev : next)); // ignore jitter: no resize loop
        }
        onContentSizeChange?.(e);
      }}
      style={[style, multiline && h ? { height: Math.min(Math.max(h, 48), 320) } : null, multiline && Platform.OS === 'web' ? ({ overflow: 'hidden' } as any) : null]}
      {...props}
    />
  );
}
