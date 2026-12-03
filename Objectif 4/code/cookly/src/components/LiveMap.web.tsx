// Real map on the web: the map page runs in an iframe and talks to the app with postMessage.
import { createElement, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { tr } from '@/lib/i18n';
import { MAP_HTML, type MapMessage, type MapState } from './mapHtml';

export function LiveMap({ state, onSelect, height }: { state: MapState; onSelect: (id: string) => void; height: number }) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; });

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      try {
        const m = JSON.parse(String(e.data)) as MapMessage;
        if (m.type === 'ready') setReady(true);
        if (m.type === 'select') onSelectRef.current(m.id);
      } catch { /* not ours */ }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage(JSON.stringify({ type: 'state', state }), '*');
  }, [ready, state]);

  return (
    <View style={{ height, borderRadius: 26, overflow: 'hidden', backgroundColor: '#EFE6D8' }}>
      {createElement('iframe', {
        ref: frame, srcDoc: MAP_HTML, title: tr('map.label'),
        style: { border: 0, width: '100%', height: '100%', display: 'block' },
      })}
    </View>
  );
}
