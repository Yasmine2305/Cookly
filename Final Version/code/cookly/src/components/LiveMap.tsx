// Real map on Android / iPhone: the map page runs in a WebView (works in Expo Go, no API key).
import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { MAP_HTML, type MapMessage, type MapState } from './mapHtml';

// react-native-webview's class typings predate React 19's; same component, explicit props.
type Handle = { injectJavaScript: (js: string) => void };
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<Handle> }>;

export function LiveMap({ state, onSelect, height }: { state: MapState; onSelect: (id: string) => void; height: number }) {
  const web = useRef<Handle>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) web.current?.injectJavaScript(`window.handle && window.handle(${JSON.stringify(state)}); true;`);
  }, [ready, state]);

  function onMessage(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as MapMessage;
      if (m.type === 'ready') setReady(true);
      if (m.type === 'select') onSelect(m.id);
    } catch { /* ignore */ }
  }

  return (
    <View style={{ height, borderRadius: 26, overflow: 'hidden', backgroundColor: '#EFE6D8' }}>
      <WebView
        ref={web}
        source={{ html: MAP_HTML, baseUrl: 'https://localhost/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onLoadStart={() => setReady(false)}
        javaScriptEnabled
        scrollEnabled={false}
        nestedScrollEnabled
        style={{ backgroundColor: 'transparent' }}
      />
    </View>
  );
}
