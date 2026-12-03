import { Fraunces_500Medium, Fraunces_500Medium_Italic, Fraunces_700Bold, Fraunces_700Bold_Italic } from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { AppProvider, useApp } from '@/lib/app';
import { isSupabaseConfigured } from '@/lib/supabase';
import { light } from '@/theme';

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: light.night, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={light.saffron} size="large" />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_500Medium, Fraunces_500Medium_Italic, Fraunces_700Bold, Fraunces_700Bold_Italic,
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  if (!fontsLoaded) return <Splash />;
  if (!isSupabaseConfigured) return <SetupNotice />;
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}

/** Shown when .env.local is missing: explains how to connect the Supabase project. */
function SetupNotice() {
  const t = { color: light.ink, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 15, lineHeight: 22, marginBottom: 8 } as const;
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 28, backgroundColor: light.bg }}>
      <Text style={{ fontFamily: 'Fraunces_700Bold', fontSize: 34, color: light.ink }}>Cookly</Text>
      <Text style={{ fontFamily: 'Fraunces_700Bold_Italic', fontSize: 22, color: light.saffronD, marginBottom: 16 }}>Connect Supabase</Text>
      <Text style={t}>1. In Supabase → SQL Editor, run code/supabase/schema.sql.</Text>
      <Text style={t}>2. Copy .env.example to .env.local and paste the project URL and publishable key.</Text>
      <Text style={t}>3. Restart with: npx expo start --clear</Text>
    </ScrollView>
  );
}

function RootNavigator() {
  const { ready, user, guest, c, isDark } = useApp();
  if (!ready) return <Splash />;
  const entered = !!user || guest;
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={entered} redirectTo="/welcome">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="search" />
          <Stack.Screen name="recipe/[id]" />
          <Stack.Screen name="reviews/[id]" />
          <Stack.Screen name="cook/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: c.night } }} />
          <Stack.Screen name="create" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="map" />
          <Stack.Screen name="budget" />
          <Stack.Screen name="scan" />
          <Stack.Screen name="waste" />
          <Stack.Screen name="souk" />
          <Stack.Screen name="heritage" />
          <Stack.Screen name="ramadan" />
          <Stack.Screen name="seasons" />
          <Stack.Screen name="profile-edit" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>
        <Stack.Protected guard={!entered}>
          <Stack.Screen name="welcome" options={{ animation: 'fade', contentStyle: { backgroundColor: c.night } }} />
        </Stack.Protected>
        <Stack.Screen name="sign-in" />
      </Stack>
    </>
  );
}
