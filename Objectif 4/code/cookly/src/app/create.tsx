// Create / edit a recipe — SD2: validate, then save recipe + ingredients + steps (+ family story) in one transaction.
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, Chip, Field, GrowInput, IconBtn, Screen, Segmented, T, Toggle } from '@/components/ui';
import * as repo from '@/db/repo';
import { useApp, useData } from '@/lib/app';
import { reportError } from '@/lib/errors';
import { label } from '@/lib/i18n';
import { getSetting, setSetting } from '@/db/repo';
import { DIFFICULTIES, validateDraft, type DraftField, type RecipeDraft } from '@/models';
import { F, shadow } from '@/theme';
import { imageSource } from '@/lib/images';

const EMPTY: RecipeDraft = {
  title: '', description: '', timeMin: '30', servings: '2', cost: '', difficulty: 'EASY', visibility: 'PRIVATE',
  isFamily: false, cookName: '', story: '', region: '', lines: [{ quantity: '', unit: '', name: '' }], steps: [{ text: '', timerMin: '' }],
};
const DRAFT_KEY = 'create_draft';

export default function Create() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editId = edit ? Number(edit) : undefined;
  const { c, db, user, refresh, toast, textScale, t } = useApp();
  const [d, setD] = useState<RecipeDraft>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [errors, setErrors] = useState<DraftField[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: cats } = useData(repo.categories);

  // load the recipe to edit, or the saved draft (once per recipe — never over what is being typed)
  const me = user?.id;
  useEffect(() => {
    let alive = true;
    (async () => {
      if (editId && me) {
        const r = await repo.getRecipe(db, editId, me);
        if (!alive) return;
        if (r) setD({
          title: r.title, description: r.description ?? '', categoryId: r.categoryId, timeMin: String(r.timeMin), servings: String(r.servings),
          cost: String(r.cost), difficulty: r.difficulty, visibility: r.visibility, isFamily: r.isFamily, cookName: r.family?.cookName ?? '',
          story: r.family?.story ?? '', region: r.family?.region ?? '', coverUri: r.coverUri,
          lines: r.ingredients.map(i => ({ quantity: i.quantity == null ? '' : String(i.quantity), unit: i.unit, name: i.label })),
          steps: r.steps.map(s => ({ text: s.instruction, timerMin: s.timerSec ? String(Math.round(s.timerSec / 60)) : '' })),
        });
      } else {
        const saved = await getSetting(db, DRAFT_KEY);
        if (saved && alive) {
          try { setD({ ...EMPTY, ...JSON.parse(saved) }); } catch { await setSetting(db, DRAFT_KEY, null); } // damaged draft: start fresh
        }
      }
    })()
      .catch(reportError)
      .finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, [db, editId, me]);

  const set = <K extends keyof RecipeDraft>(k: K, v: RecipeDraft[K]) => setD(x => ({ ...x, [k]: v }));
  const has = (f: DraftField) => errors.includes(f);

  async function saveDraft() {
    await setSetting(db, DRAFT_KEY, JSON.stringify(d));
    toast(t('c.draftSaved'));
    router.back();
  }
  async function pickCover() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 });
    if (!res.canceled && res.assets[0]) set('coverUri', res.assets[0].uri);
  }
  async function save() {
    if (busy) return;
    const e = validateDraft(d);
    setErrors(e);
    if (e.length) { toast(t('c.toFix', { n: e.length })); return; }
    setBusy(true);
    try {
      const id = await repo.saveRecipe(db, user!.id, d, editId);
      if (!editId) await setSetting(db, DRAFT_KEY, null);
      refresh();
      toast(editId ? t('c.updated') : d.visibility === 'PUBLIC' ? t('c.publishedMsg') : t('c.savedPrivate'));
      router.replace({ pathname: '/recipe/[id]', params: { id: String(id) } });
    } catch (err) {
      reportError(err);
    } finally { setBusy(false); }
  }

  if (!loaded) return null;
  const n = errors.length;
  const inputStyle = [{ backgroundColor: c.card, borderRadius: 14, borderWidth: 1.5, borderColor: c.line, paddingHorizontal: 12, minHeight: 48, fontFamily: F.semibold, fontSize: 14 * textScale, color: c.ink }, { outlineStyle: 'none' } as any];

  return (
    <Screen bottomSpace={60}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <IconBtn name="x" label={t('common.close')} onPress={() => router.back()} />
        <T v="extrabold" size={16} style={{ flex: 1, textAlign: 'center' }}>{editId ? t('c.edit') : t('c.new')}</T>
        {!editId ? <Button title={t('c.saveDraft')} kind="soft" size="sm" onPress={saveDraft} /> : <View style={{ width: 44 }} />}
      </View>

      {n ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: c.harissaL, padding: 14, borderRadius: 16, marginBottom: 16 }}>
          <Icon name="alert" size={18} color={c.harissa} />
          <T v="bold" size={13} color={c.harissa} style={{ flex: 1 }}>{t('c.attention', { n })}</T>
        </View>
      ) : null}

      <Pressable onPress={pickCover} accessibilityLabel={t('c.cover')}
        style={{ height: 180, borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', borderColor: c.saffron, backgroundColor: c.saffL, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 18 }}>
        {d.coverUri ? <Image source={imageSource(d.coverUri)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' } as any} /> : (
          <>
            <Icon name="camera" size={28} color={c.saffronD} />
            <T v="extrabold" size={14} color={c.saffronD} style={{ marginTop: 8 }}>{t('c.cover')}</T>
            <T size={12} color={c.saffronD}>{t('c.coverSub')}</T>
          </>
        )}
      </Pressable>

      <Field label={t('c.title')} value={d.title} onChangeText={v => set('title', v)} placeholder={t('c.titlePh')} error={has('title') && t('c.titleErr')} />
      <Field label={t('c.description')} value={d.description} onChangeText={v => set('description', v)} placeholder={t('c.descriptionPh')} multiline inputStyle={{ minHeight: 60, textAlignVertical: 'top' }} />

      <T v="label" style={{ marginBottom: 8 }}>{t('c.category')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
        {cats?.map(k => <Chip key={k.id} label={label('cat', k.name)} active={d.categoryId === k.id} onPress={() => set('categoryId', d.categoryId === k.id ? undefined : k.id)} />)}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field style={{ flex: 1 }} label={t('c.time')} icon="clock" value={d.timeMin} onChangeText={v => set('timeMin', v)} keyboardType="number-pad" error={has('timeMin') && '> 0'} />
        <Field style={{ flex: 1 }} label={t('c.servings')} icon="users" value={d.servings} onChangeText={v => set('servings', v)} keyboardType="number-pad" error={has('servings') && '> 0'} />
        <Field style={{ flex: 1 }} label={t('c.costPer')} icon="tag" value={d.cost} onChangeText={v => set('cost', v)} keyboardType="decimal-pad" placeholder="3" />
      </View>

      <T v="label" style={{ marginBottom: 8 }}>{t('c.difficulty')}</T>
      <Segmented options={DIFFICULTIES.map(x => ({ key: x, label: label('diff', x) }))} value={d.difficulty} onChange={v => set('difficulty', v)} style={{ marginBottom: 16 }} />

      <T v="label" style={{ marginBottom: 8 }}>{t('c.visibility')}</T>
      <Segmented options={[{ key: 'PRIVATE', label: t('common.private'), icon: 'lock' }, { key: 'PUBLIC', label: t('common.public'), icon: 'globe' }]} value={d.visibility} onChange={v => set('visibility', v)} />
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, marginBottom: 16, alignItems: 'center' }}>
        <Icon name="info" size={13} color={c.ink2} />
        <T size={12} color={c.ink2} style={{ flex: 1 }}>{d.visibility === 'PUBLIC' ? t('c.publicInfo') : t('c.privateInfo')}</T>
      </View>

      <View style={[{ backgroundColor: c.card, borderRadius: 20, padding: 16, marginBottom: 18, borderWidth: 1.5, borderColor: has('family') ? c.harissa : 'transparent' }, shadow(c)]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T v="extrabold" size={14}>{t('c.family')}</T>
            <T size={12} color={c.ink2}>{t('c.familySub')}</T>
          </View>
          <Toggle value={d.isFamily} onChange={v => set('isFamily', v)} label={t('c.family')} />
        </View>
        {d.isFamily ? (
          <View style={{ marginTop: 14 }}>
            <Field label={t('c.cookName')} value={d.cookName} onChangeText={v => set('cookName', v)} placeholder={t('c.cookNamePh')} />
            <Field label={t('c.region')} value={d.region} onChangeText={v => set('region', v)} placeholder="Bab Souika, Tunis" />
            <Field label={t('c.story')} value={d.story} onChangeText={v => set('story', v)} placeholder={t('c.storyPh')} multiline inputStyle={{ minHeight: 70, textAlignVertical: 'top' }}
              error={has('family') && t('c.familyErr')} style={{ marginBottom: 0 }} />
          </View>
        ) : null}
      </View>

      <T v="label" style={{ marginBottom: 8 }} color={has('lines') ? c.harissa : undefined}>{t('c.ingredients')}</T>
      {d.lines.map((l, k) => (
        <View key={k} style={{ flexDirection: 'row', gap: 8, marginBottom: 8, alignItems: 'center' }}>
          <TextInput value={l.quantity} onChangeText={v => set('lines', d.lines.map((x, i) => (i === k ? { ...x, quantity: v } : x)))} placeholder={t('c.qty')} keyboardType="decimal-pad" placeholderTextColor={c.ink2 + '99'} style={[...inputStyle, { width: 54 }]} />
          <TextInput value={l.unit} onChangeText={v => set('lines', d.lines.map((x, i) => (i === k ? { ...x, unit: v } : x)))} placeholder={t('c.unit')} autoCapitalize="none" placeholderTextColor={c.ink2 + '99'} style={[...inputStyle, { width: 70 }]} />
          <TextInput value={l.name} onChangeText={v => set('lines', d.lines.map((x, i) => (i === k ? { ...x, name: v } : x)))} placeholder={t('c.ingredient')} placeholderTextColor={c.ink2 + '99'}
            style={[...inputStyle, { flex: 1 }, has('lines') && !l.name.trim() ? { borderColor: c.harissa } : null]} />
          <Pressable onPress={() => set('lines', d.lines.length > 1 ? d.lines.filter((_, i) => i !== k) : d.lines)} hitSlop={8} accessibilityLabel={t('c.removeIngredient')}>
            <Icon name="x" size={18} color={c.ink2} />
          </Pressable>
        </View>
      ))}
      {has('lines') ? <T v="semibold" size={12} color={c.harissa} style={{ marginBottom: 6 }}>{t('c.linesErr')}</T> : null}
      <Pressable onPress={() => set('lines', [...d.lines, { quantity: '', unit: '', name: '' }])} style={{ paddingVertical: 8, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Icon name="plus" size={16} color={c.saffronD} /><T v="extrabold" size={13} color={c.saffronD}>{t('c.addIngredient')}</T>
      </Pressable>

      <T v="label" style={{ marginBottom: 8, marginTop: 14 }} color={has('steps') ? c.harissa : undefined}>{t('c.steps')}</T>
      {d.steps.map((s, k) => (
        <View key={k} style={{ flexDirection: 'row', gap: 8, marginBottom: 8, alignItems: 'flex-start' }}>
          <View style={{ width: 28, height: 28, borderRadius: 10, backgroundColor: c.saffron, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
            <T v="extrabold" size={12} color="#fff">{k + 1}</T>
          </View>
          <GrowInput value={s.text} onChangeText={v => set('steps', d.steps.map((x, i) => (i === k ? { ...x, text: v } : x)))} placeholder={t('c.stepPh', { n: k + 1 })} multiline placeholderTextColor={c.ink2 + '99'}
            style={[...inputStyle, { flex: 1, paddingVertical: 12, textAlignVertical: 'top' }, has('steps') && !s.text.trim() ? { borderColor: c.harissa } : null]} />
          <TextInput value={s.timerMin} onChangeText={v => set('steps', d.steps.map((x, i) => (i === k ? { ...x, timerMin: v } : x)))} placeholder={t('c.timerMin')} keyboardType="number-pad" placeholderTextColor={c.ink2 + '99'}
            style={[...inputStyle, { width: 58 }]} accessibilityLabel={t('c.timerLabel')} />
          <Pressable onPress={() => set('steps', d.steps.length > 1 ? d.steps.filter((_, i) => i !== k) : d.steps)} hitSlop={8} style={{ marginTop: 14 }} accessibilityLabel={t('c.removeStep')}>
            <Icon name="x" size={18} color={c.ink2} />
          </Pressable>
        </View>
      ))}
      {has('steps') ? <T v="semibold" size={12} color={c.harissa} style={{ marginBottom: 6 }}>{t('c.stepsErr')}</T> : null}
      <Pressable onPress={() => set('steps', [...d.steps, { text: '', timerMin: '' }])} style={{ paddingVertical: 8, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Icon name="plus" size={16} color={c.saffronD} /><T v="extrabold" size={13} color={c.saffronD}>{t('c.addStep')}</T>
      </Pressable>
      <T size={12} color={c.ink2} style={{ marginTop: 2, marginBottom: 20 }}>{t('c.tip')}</T>

      <Button title={editId ? t('c.saveChanges') : d.visibility === 'PUBLIC' ? t('c.publish') : t('c.saveRecipe')} icon="check" onPress={save} loading={busy} />
    </Screen>
  );
}
