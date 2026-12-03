import { Alert, Platform } from 'react-native';
import { safely } from '@/lib/errors';
import { tr } from '@/lib/i18n';

/** Destructive confirmation that also works on web (Alert buttons do nothing there). */
export function confirm(title: string, message: string, okLabel: string, onOk: () => unknown) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) safely(onOk);
    return;
  }
  Alert.alert(title, message, [{ text: tr('common.cancel'), style: 'cancel' }, { text: okLabel, style: 'destructive', onPress: () => safely(onOk) }]);
}
