// Bottom tab bar with the centre "+" (create recipe), as in the prototype.
import { router, Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { requireMember, T } from '@/components/ui';
import { useApp } from '@/lib/app';
import type { TKey } from '@/lib/i18n';
import { shadow } from '@/theme';

const TABS: { name: string; label: string; key: TKey; icon: IconName }[] = [
  { name: 'index', label: 'Home', key: 'tab.home', icon: 'home' },
  { name: 'cookbook', label: 'Cookbook', key: 'tab.cookbook', icon: 'book' },
  { name: 'kitchen', label: 'Kitchen', key: 'tab.kitchen', icon: 'fridge' },
  { name: 'me', label: 'Me', key: 'tab.me', icon: 'user' },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={props => <TabBar {...props} />}>
      {TABS.map(t => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />)}
    </Tabs>
  );
}

function TabBar({ state, navigateToTab }: { state: { index: number; routes: { name: string; key: string }[] }; navigateToTab: (routeKey: string) => void }) {
  const { c, user, toast, t } = useApp();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  const tt = t;
  const item = (t: (typeof TABS)[number]) => {
    const on = current === t.name;
    return (
      <Pressable key={t.name} onPress={() => { const r = state.routes.find(x => x.name === t.name); if (r) navigateToTab(r.key); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tt(t.key)}
        style={{ flex: 1, alignItems: 'center', gap: 3, paddingTop: 10 }}>
        <Icon name={t.icon} size={22} color={on ? c.saffronD : c.ink2} />
        <T v="bold" size={11} color={on ? c.saffronD : c.ink2}>{tt(t.key)}</T>
      </Pressable>
    );
  };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }} pointerEvents="box-none">
      <View style={[{ flexDirection: 'row', backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: insets.bottom + 8, width: '100%', maxWidth: 720 }, shadow(c, true)]}>
        {item(TABS[0])}{item(TABS[1])}
        <View style={{ width: 76, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={t('tab.create')}
            onPress={() => { if (requireMember(user, toast, t('need.create'))) router.push('/create'); }}
            style={({ pressed }) => [{ marginTop: -24, width: 62, height: 62, borderRadius: 31, backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: c.bg, transform: [{ scale: pressed ? 0.94 : 1 }] }, shadow({ ...c, shadow: c.saffronD }, true)]}
          >
            <Icon name="plus" size={26} color="#fff" strokeWidth={2.6} />
          </Pressable>
        </View>
        {item(TABS[2])}{item(TABS[3])}
      </View>
    </View>
  );
}
