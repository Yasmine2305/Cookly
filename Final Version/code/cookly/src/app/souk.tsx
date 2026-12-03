// Souk prices — what ingredients really cost today at Tunisian markets, reported by the community.
// The shopping list uses these live prices (median of the last 30 days).
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, Chip, ErrorState, Field, Loading, Screen, Sheet, T, TopBar, requireMember } from '@/components/ui';
import { reportPrice, soukPrices, type SoukPrice } from '@/db/smart';
import { useApp, useData } from '@/lib/app';
import { ingName, packLabel } from '@/lib/i18n';
import { timeAgo } from '@/lib/dates';
import { getPref, setPref } from '@/lib/prefs';
import { F, shadow } from '@/theme';

const MARKETS = ['Marché central de Tunis', 'Souk Ariana', 'Marché Ennasr', 'Marché de Sfax', 'Souk El Ghazela'];

export default function Souk() {
  const { c, db, user, t, toast, textScale } = useApp();
  const { data, error, reload } = useData(d => soukPrices(d));
  const [q, setQ] = useState('');
  const [item, setItem] = useState<SoukPrice | null>(null);

  if (error && !data) return <Screen><TopBar title={t('souk.title')} /><ErrorState message={t('souk.setup', { x: error })} onRetry={reload} /></Screen>;
  if (!data) return <Loading />;
  const list = data.filter(p => !q.trim() || (p.name + ' ' + ingName(p.name)).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('souk.title')} />
      <T size={13} color={c.ink2} style={{ marginTop: -8, marginBottom: 12 }}>{t('souk.sub')}</T>
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 14, height: 50, marginBottom: 14 }, shadow(c)]}>
        <Icon name="search" size={18} color={c.ink2} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('souk.search')} placeholderTextColor={c.ink2 + '99'}
          style={[{ flex: 1, fontFamily: F.semibold, fontSize: 15 * textScale, color: c.ink }, { outlineStyle: 'none' } as any]} />
      </View>

      {list.map(p => {
        const price = p.live ?? p.ref;
        const diff = p.live ? Math.round(((p.live - p.ref) / p.ref) * 100) : 0;
        return (
          <Pressable key={p.ingredientId} onPress={() => { if (requireMember(user, toast, t('souk.members'))) setItem(p); }} accessibilityRole="button" accessibilityLabel={`${p.name} ${price} TND`}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card, borderRadius: 18, padding: 12, marginBottom: 8, opacity: pressed ? 0.85 : 1 }, shadow(c)]}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: p.color }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="extrabold" size={14} lines={1}>{ingName(p.name)} <T size={12} color={c.ink2}>· {packLabel(p.pack)}</T></T>
              <T size={11} color={c.ink2} lines={1}>
                {p.reports ? `${t('souk.reports', { n: p.reports })}${p.lastMarket ? ` · ${p.lastMarket}` : ''}${p.lastAt ? ` · ${timeAgo(p.lastAt)}` : ''}` : t('souk.ref')}
              </T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="extrabold" size={15}>{price.toFixed(2)} <T size={11} color={c.ink2}>{t('common.tnd', { n: '' }).trim()}</T></T>
              {p.live && diff ? <T v="bold" size={11} color={diff > 0 ? c.harissa : c.olive}>{diff > 0 ? '▲' : '▼'} {Math.abs(diff)}%</T> : null}
            </View>
          </Pressable>
        );
      })}

      {item ? <ReportSheet item={item} onClose={() => setItem(null)} onDone={async (market, price) => {
        await reportPrice(db, user!.id, item.ingredientId, market, price);
        await setPref('last_market', market);
        setItem(null); reload(); toast(t('souk.thanks'));
      }} /> : null}
    </Screen>
  );
}

function ReportSheet({ item, onClose, onDone }: { item: SoukPrice; onClose: () => void; onDone: (market: string, price: number) => Promise<void> }) {
  const { t } = useApp();
  const [market, setMarket] = useState('');
  const [price, setPrice] = useState('');
  const [err, setErr] = useState<string>();
  useEffect(() => { getPref('last_market').then(m => { if (m) setMarket(x => x || m); }); }, []);
  async function submit() {
    const v = Number(price.replace(',', '.'));
    if (market.trim().length < 2) { setErr(t('souk.market')); return; }
    if (!(v > 0 && v < 1000)) { setErr(t('souk.price')); return; }
    await onDone(market, v);
  }
  return (
    <Sheet visible onClose={onClose} title={t('souk.report')}>
      <T v="extrabold" size={16} style={{ marginBottom: 12 }}>{ingName(item.name)} · {packLabel(item.pack)}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {MARKETS.map(m => <Chip key={m} label={m} active={market === m} onPress={() => setMarket(m)} />)}
      </View>
      <Field label={t('souk.market')} value={market} onChangeText={setMarket} icon="pin" />
      <Field label={t('souk.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" icon="tag" placeholder={(item.live ?? item.ref).toFixed(2)} error={err} />
      <Button title={t('souk.report')} icon="check" onPress={submit} />
    </Sheet>
  );
}
