// Small device-only preferences (theme, text size, guest mode, recipe draft).
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getPref(key: string) {
  try { return await AsyncStorage.getItem(`cookly:${key}`); } catch { return null; }
}
export async function setPref(key: string, value: string | null) {
  try {
    if (value == null) await AsyncStorage.removeItem(`cookly:${key}`);
    else await AsyncStorage.setItem(`cookly:${key}`, value);
  } catch { /* storage unavailable: preference is simply not kept */ }
}
