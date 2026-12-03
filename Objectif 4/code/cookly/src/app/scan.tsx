// Scan a product — camera barcode scanner (or typed barcode) → Open Food Facts (free product
// database) → add to the fridge with an expiry date, or to the shopping list.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, Card, Chip, Field, Screen, T, TopBar, requireMember } from '@/components/ui';
import * as repo from '@/db/repo';
import { addToFridgeDated } from '@/db/smart';
import { useApp } from '@/lib/app';
import { addDays, isoDay } from '@/lib/dates';

type Product = { code: string; name: string; ingredient: string; brand?: string; quantity?: string; image?: string; kcal?: number; nutriscore?: string };

/** Open Food Facts category → Cookly ingredient name. */
const CATEGORY: [RegExp, string][] = [
  [/pasta|spaghetti|macaroni/, 'Pasta'], [/canned-tuna|tunas/, 'Tuna'], [/^en:milks?$|-milks?$/, 'Milk'], [/harissa/, 'Harissa'],
  [/olive-oils?/, 'Olive oil'], [/couscous/, 'Couscous'], [/^en:eggs$/, 'Eggs'], [/cheeses?/, 'Grated cheese'], [/breads?$/, 'Bread'],
  [/tomato-(pastes?|concentrates?)/, 'Tomato paste'], [/honeys?/, 'Honey'], [/dates/, 'Date paste'], [/chickpeas/, 'Chickpeas'],
  [/lentils/, 'Red lentils'], [/semolina/, 'Semolina'], [/capers/, 'Capers'], [/^en:salts?$/, 'Salt'],
];

async function lookup(code: string): Promise<Product | null> {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_fr,generic_name,brands,quantity,categories_tags,image_front_small_url,nutriments,nutriscore_grade`);
  if (!res.ok) return null;
  const j = await res.json();
  if (j.status !== 1 || !j.product) return null;
  const p = j.product;
  const name = p.product_name_fr || p.product_name || p.generic_name || '';
  const cat = ((p.categories_tags ?? []) as string[]).reverse();
  const ingredient = cat.map(tag => CATEGORY.find(([re]) => re.test(tag))?.[1]).find(Boolean) ?? name;
  return {
    code, name, ingredient, brand: p.brands?.split(',')[0], quantity: p.quantity, image: p.image_front_small_url,
    kcal: p.nutriments?.['energy-kcal_100g'] ? Math.round(p.nutriments['energy-kcal_100g']) : undefined, nutriscore: p.nutriscore_grade,
  };
}

const EXPIRY = [['+3d', 3], ['+1 wk', 7], ['+2 wk', 14], ['+1 mo', 30], ['+6 mo', 182]] as const;

export default function Scan() {
  const { c, db, user, t, toast, refresh } = useApp();
  const [perm, ask] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [missing, setMissing] = useState(false);
  const [name, setName] = useState('');
  const [days, setDays] = useState<number | null>(null);
  const lastScan = useRef('');

  async function find(raw: string) {
    const v = raw.replace(/\D/g, '');
    if (v.length < 8 || busy || v === lastScan.current) return;
    lastScan.current = v; setCode(v); setBusy(true); setMissing(false);
    try {
      const p = await lookup(v);
      setProduct(p); setMissing(!p); setName(p?.ingredient ?? ''); setDays(null);
    } finally { setBusy(false); }
  }
  async function toFridge() {
    if (!requireMember(user, toast, t('waste.members'))) return;
    const n = name.trim();
    if (!n) return;
    await addToFridgeDated(db, user!.id, n, { expiresOn: days ? isoDay(addDays(new Date(), days)) : undefined, barcode: code || undefined, product: product?.name || undefined });
    refresh(); toast(t('scan.addedFridge', { x: n }), { label: t('common.view'), run: () => router.push('/kitchen?tab=fridge') });
    reset();
  }
  async function toList() {
    if (!requireMember(user, toast, t('need.list'))) return;
    const n = name.trim();
    if (!n) return;
    await repo.addShoppingItem(db, user!.id, n);
    refresh(); toast(t('scan.addedList', { x: n })); reset();
  }
  const reset = () => { setProduct(null); setMissing(false); setName(''); setCode(''); lastScan.current = ''; };
  const showCamera = Platform.OS !== 'web' && !product && !missing;

  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('scan.title')} />
      {showCamera ? (
        perm?.granted ? (
          <View style={{ height: 300, borderRadius: 28, overflow: 'hidden', backgroundColor: '#000' }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={busy ? undefined : e => find(e.data)} />
            <View pointerEvents="none" style={{ position: 'absolute', left: '12%', right: '12%', top: '38%', height: '24%', borderWidth: 3, borderColor: c.saffron, borderRadius: 20 }} />
            <View style={{ position: 'absolute', bottom: 14, left: 0, right: 0, alignItems: 'center' }}>
              <T v="bold" size={13} color="#fff">{busy ? '…' : t('scan.aim')}</T>
            </View>
          </View>
        ) : (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <Icon name="camera" size={30} color={c.saffronD} />
            <T v="bold" size={14} center>{t('scan.permission')}</T>
            <Button title="OK" size="sm" onPress={ask} />
          </Card>
        )
      ) : null}

      {!product ? (
        <View style={{ marginTop: 16 }}>
          <Field label={t('scan.manual')} icon="barcode" value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="3017620422003" returnKeyType="search" onSubmitEditing={() => find(code)} />
          <Button title={t('common.search')} icon="search" kind="dark" onPress={() => { lastScan.current = ''; return find(code); }} loading={busy} disabled={code.replace(/\D/g, '').length < 8} />
          {busy ? <ActivityIndicator color={c.saffron} style={{ marginTop: 12 }} /> : null}
        </View>
      ) : null}

      {product || missing ? (
        <Card style={{ marginTop: 16, gap: 12 }}>
          {product ? (
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {product.image ? <Image source={{ uri: product.image }} style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: c.sand }} resizeMode="contain" /> : null}
              <View style={{ flex: 1 }}>
                <T v="extrabold" size={16}>{product.name || code}</T>
                <T size={12} color={c.ink2}>{[product.brand, product.quantity].filter(Boolean).join(' · ')}</T>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  {product.kcal != null ? <Chip label={`${product.kcal} kcal/100 g`} /> : null}
                  {product.nutriscore && product.nutriscore.length === 1 ? <Chip label={`Nutri-Score ${product.nutriscore.toUpperCase()}`} tone={'ab'.includes(product.nutriscore) ? 'olive' : 'harissa'} /> : null}
                </View>
              </View>
            </View>
          ) : <T size={13} color={c.harissa}>{t('scan.notFound')}</T>}
          <Field label={t('scan.name')} value={name} onChangeText={setName} icon="fridge" style={{ marginBottom: 0 }} />
          <T v="label">{t('waste.setExpiry')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label={t('common.auto')} active={days === null} onPress={() => setDays(null)} />
            {EXPIRY.map(([l, d]) => <Chip key={l} label={l} active={days === d} onPress={() => setDays(d)} />)}
          </View>
          <Button title={t('scan.toFridge')} icon="fridge" onPress={toFridge} disabled={!name.trim()} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={t('scan.toList')} icon="cart" kind="soft" size="sm" style={{ flex: 1 }} onPress={toList} disabled={!name.trim()} />
            <Button title={t('scan.again')} icon="barcode" kind="ghost" size="sm" onPress={reset} />
          </View>
        </Card>
      ) : null}
      <T size={11} color={c.ink2} center style={{ marginTop: 14 }}>{t('scan.credit')}</T>
    </Screen>
  );
}
