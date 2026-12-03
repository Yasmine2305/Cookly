// Search that understands how Tunisians type: derja with digits (ma9rouna, 3ejja), French and
// Arabic spellings of the same dish all find the same recipes.

/** Dish / ingredient names → the words used in recipe titles and ingredient lists. */
const ALIASES: [RegExp, string[]][] = [
  [/^(ma[9kq]rou?na|makaroni|macaroni|مقرونة)$/, ['pasta', 'macaroni']],
  [/^(lablabi|lablebi|leblebi|لبلابي)$/, ['lablabi', 'chickpeas']],
  [/^(ko?sksi|kosksou|couscous|كسكسي)$/, ['couscous']],
  [/^(o?[3a]?jja|ojja|عجة)$/, ['ojja', 'eggs']],
  [/^(bri[kq]|بريك)$/, ['brik', 'malsouka']],
  [/^(chorba|chorb[aeé]|شربة|soupe?)$/, ['chorba', 'soup', 'stew']],
  [/^(kafteji|kaftaji|كفتاجي)$/, ['kafteji']],
  [/^(mechouia|m[ae]chwia|mchouia|مشوية)$/, ['mechouia', 'peppers']],
  [/^(ma[kq]roudh?|makrout|مقروض)$/, ['makroudh', 'dates']],
  [/^([3a]dham|[3a]dhem|oeufs?|œufs?|عظم|بيض)$/, ['eggs']],
  [/^(tmatem|tomates?|طماطم)$/, ['tomato']],
  [/^(hout|7out|poissons?|حوت)$/, ['fish', 'tuna']],
  [/^(l7am|lham|viande|لحم)$/, ['lamb', 'merguez', 'meat']],
  [/^(hrissa|harissa|هريسة)$/, ['harissa']],
  [/^(adess?|[3a]dess|lentilles?|عدس)$/, ['lentil']],
  [/^(batata|pommes? de terre|بطاطا)$/, ['potato']],
  [/^(felfel|poivrons?|فلفل)$/, ['pepper']],
  [/^(khobz|pain|خبز)$/, ['bread']],
  [/^(frik|فريك)$/, ['frik', 'chorba']],
  [/^(ghalla|خضرة|l[eé]gumes?)$/, ['vegetable']],
];

/** Normalise derja-in-Latin: digits used for Arabic sounds, doubled letters, accents. */
function normalise(w: string) {
  return w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/9/g, 'k').replace(/3/g, 'a').replace(/7/g, 'h').replace(/5/g, 'kh').replace(/2/g, 'a')
    .replace(/(.)\1+/g, '$1');
}

/** The words to look for, original words first. */
export function searchTerms(q: string): string[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  if (words.length) out.add(words.join(' '));
  for (const w of words) {
    for (const [re, to] of ALIASES) if (re.test(w) || re.test(normalise(w))) to.forEach(x => out.add(x));
    const n = normalise(w);
    if (n.length >= 3 && n !== w) out.add(n);
  }
  return [...out].slice(0, 8);
}
