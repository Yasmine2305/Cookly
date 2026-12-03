// Tunisian food heritage: the 24 governorates and their signature dishes, the seasonal produce
// calendar and Ramadan tips. Texts: [English, French, Arabic]. Edit freely — it is plain data.
import type { Lang } from '@/lib/i18n';

type Tri = readonly [string, string, string];
export const pick = (x: Tri, lang: Lang) => x[lang === 'en' ? 0 : lang === 'fr' ? 1 : 2];

export type Governorate = { id: string; name: Tri; lat: number; lng: number; region: 'north' | 'sahel' | 'centre' | 'south'; dishes: Tri[]; match: RegExp };
const g = (id: string, name: Tri, lat: number, lng: number, region: Governorate['region'], dishes: Tri[], match?: RegExp): Governorate =>
  ({ id, name, lat, lng, region, dishes, match: match ?? new RegExp(name[0].normalize('NFD').replace(/[̀-ͯ]/g, ''), 'i') });

export const REGION_COLOR: Record<Governorate['region'], string> = { north: '#2E6BB3', sahel: '#EE7A1E', centre: '#7A4FA0', south: '#C25A0A' };

export const GOVERNORATES: Governorate[] = [
  g('tunis', ['Tunis', 'Tunis', 'تونس'], 36.8065, 10.1815, 'north', [['Lablabi', 'Lablabi', 'لبلابي'], ['Kafteji', 'Kaftéji', 'كفتاجي'], ['Bambalouni', 'Bambalouni', 'بمبالوني']], /tunis|bab souika|marsa|medina/i),
  g('ariana', ['Ariana', 'Ariana', 'أريانة'], 36.8665, 10.1647, 'north', [['Rose-water sweets', 'Douceurs à l’eau de rose', 'حلويات بماء الورد'], ['Mloukhia', 'Mloukhia', 'ملوخية']], /ariana|ghazela|ennasr|raoued/i),
  g('benarous', ['Ben Arous', 'Ben Arous', 'بن عروس'], 36.7531, 10.2189, 'north', [['Fricassé', 'Fricassé', 'فريكاسي'], ['Ojja merguez', 'Ojja merguez', 'عجة مرقاز']]),
  g('manouba', ['Manouba', 'La Manouba', 'منوبة'], 36.8101, 10.0956, 'north', [['Couscous with milk', 'Couscous au lait', 'كسكسي بالحليب'], ['Mloukhia', 'Mloukhia', 'ملوخية']]),
  g('nabeul', ['Nabeul', 'Nabeul', 'نابل'], 36.4561, 10.7376, 'north', [['Harissa', 'Harissa', 'هريسة'], ['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت']], /nabeul|hammamet|cap bon/i),
  g('zaghouan', ['Zaghouan', 'Zaghouan', 'زغوان'], 36.4029, 10.1429, 'north', [['Kaak warka', 'Kaak warka', 'كعك ورقة'], ['Rose-water sweets', 'Douceurs à l’eau de rose', 'حلويات بماء الورد']]),
  g('bizerte', ['Bizerte', 'Bizerte', 'بنزرت'], 37.2744, 9.8739, 'north', [['Grilled fish', 'Poisson grillé', 'حوت مشوي'], ['Bjawia', 'Bjawia', 'بجاوية']]),
  g('beja', ['Béja', 'Béja', 'باجة'], 36.7256, 9.1817, 'north', [['Bsissa', 'Bsissa', 'بسيسة'], ['Mhamsa', 'Mhamsa', 'محمصة']]),
  g('jendouba', ['Jendouba', 'Jendouba', 'جندوبة'], 36.5011, 8.7802, 'north', [['Bazine', 'Bazine', 'بازين'], ['Mhamsa', 'Mhamsa', 'محمصة']]),
  g('kef', ['Le Kef', 'Le Kef', 'الكاف'], 36.1826, 8.7149, 'north', [['Vegetable couscous', 'Couscous aux légumes', 'كسكسي بالخضرة'], ['Bazine', 'Bazine', 'بازين']], /\bkef\b/i),
  g('siliana', ['Siliana', 'Siliana', 'سليانة'], 36.0849, 9.3708, 'north', [['Bsissa', 'Bsissa', 'بسيسة'], ['Kesra', 'Kesra', 'كسرة']]),
  g('sousse', ['Sousse', 'Sousse', 'سوسة'], 35.8256, 10.6084, 'sahel', [['Masfouf', 'Masfouf', 'مسفوف'], ['Brik à l’œuf', 'Brik à l’œuf', 'بريك بالعظم']]),
  g('monastir', ['Monastir', 'Monastir', 'المنستير'], 35.7643, 10.8113, 'sahel', [['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت'], ['Bsissa', 'Bsissa', 'بسيسة']]),
  g('mahdia', ['Mahdia', 'Mahdia', 'المهدية'], 35.5047, 11.0622, 'sahel', [['Tajine mahdoui', 'Tajine mahdoui', 'طاجين مهدوي'], ['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت']]),
  g('sfax', ['Sfax', 'Sfax', 'صفاقس'], 34.7406, 10.7603, 'sahel', [['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت'], ['Charmoula', 'Charmoula', 'شرمولة'], ['Marka', 'Marka', 'مرقة']]),
  g('kairouan', ['Kairouan', 'Kairouan', 'القيروان'], 35.6781, 10.0963, 'centre', [['Makroudh', 'Makroudh', 'مقروض'], ['Chorba frik', 'Chorba frik', 'شربة فريك']]),
  g('kasserine', ['Kasserine', 'Kasserine', 'القصرين'], 35.1676, 8.8365, 'centre', [['Kesra', 'Kesra', 'كسرة'], ['Bazine', 'Bazine', 'بازين']]),
  g('sidibouzid', ['Sidi Bouzid', 'Sidi Bouzid', 'سيدي بوزيد'], 35.0382, 9.4849, 'centre', [['Kesra', 'Kesra', 'كسرة'], ['Mloukhia', 'Mloukhia', 'ملوخية']]),
  g('gafsa', ['Gafsa', 'Gafsa', 'قفصة'], 34.425, 8.7842, 'south', [['Mermez', 'Mermez', 'مرمز'], ['Mtabga', 'Mtabga', 'مطبقة']]),
  g('gabes', ['Gabès', 'Gabès', 'قابس'], 33.8815, 10.0982, 'south', [['Bsissa', 'Bsissa', 'بسيسة'], ['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت']]),
  g('medenine', ['Médenine', 'Médenine', 'مدنين'], 33.3549, 10.5055, 'south', [['Rouz jerbi', 'Riz djerbien', 'روز جربي'], ['Fish couscous', 'Couscous au poisson', 'كسكسي بالحوت']], /medenine|djerba|jerba|zarzis/i),
  g('tataouine', ['Tataouine', 'Tataouine', 'تطاوين'], 32.9297, 10.4518, 'south', [['Kaab ghzal', 'Cornes de gazelle', 'كعب غزال'], ['Mtabga', 'Mtabga', 'مطبقة']]),
  g('tozeur', ['Tozeur', 'Tozeur', 'توزر'], 33.9197, 8.1335, 'south', [['Deglet Nour dates', 'Dattes Deglet Nour', 'دقلة نور'], ['Mtabga', 'Mtabga', 'مطبقة']]),
  g('kebili', ['Kébili', 'Kébili', 'قبلي'], 33.7044, 8.969, 'south', [['Deglet Nour dates', 'Dattes Deglet Nour', 'دقلة نور'], ['Bazine', 'Bazine', 'بازين']]),
];

/** What Tunisian markets sell at its best each month (index 0 = January). */
const P = {
  orange: ['Oranges', 'Oranges', 'برتقال'], maltaise: ['Maltaise oranges', 'Oranges maltaises', 'مالطي'], mandarin: ['Clementines', 'Clémentines', 'مندرين'],
  artichoke: ['Artichokes', 'Artichauts', 'قنارية'], fennel: ['Fennel', 'Fenouil', 'بسباس'], carrot: ['Carrots', 'Carottes', 'سفنارية'],
  cauliflower: ['Cauliflower', 'Chou-fleur', 'شيفلور'], spinach: ['Spinach', 'Épinards', 'سلق'], broad: ['Broad beans', 'Fèves', 'فول'],
  peas: ['Peas', 'Petits pois', 'جلبانة'], strawberry: ['Strawberries', 'Fraises', 'فراولو'], loquat: ['Loquats', 'Nèfles', 'مشمشة'],
  zucchini: ['Zucchini', 'Courgettes', 'قرع'], potato: ['New potatoes', 'Pommes de terre nouvelles', 'بطاطا جديدة'], apricot: ['Apricots', 'Abricots', 'مشمش'],
  peach: ['Peaches', 'Pêches', 'خوخ'], tomato: ['Tomatoes', 'Tomates', 'طماطم'], pepper: ['Peppers', 'Poivrons', 'فلفل'],
  watermelon: ['Watermelon', 'Pastèque', 'دلاع'], melon: ['Melon', 'Melon', 'بطيخ'], fig: ['Figs', 'Figues', 'كرموس'], grape: ['Grapes', 'Raisin', 'عنب'],
  eggplant: ['Eggplant', 'Aubergines', 'بادنجان'], pricklypear: ['Prickly pears', 'Figues de Barbarie', 'هندي'], pomegranate: ['Pomegranates', 'Grenades', 'رمان'],
  okra: ['Okra', 'Gombo', 'قناوية'], dates: ['Deglet Nour dates', 'Dattes Deglet Nour', 'دقلة نور'], olive: ['Olives & new oil', 'Olives & huile nouvelle', 'زيتون وزيت جديد'],
  quince: ['Quince', 'Coings', 'سفرجل'], pumpkin: ['Pumpkin', 'Potiron', 'قرع أحمر'], turnip: ['Turnips', 'Navets', 'لفت'],
} as const satisfies Record<string, Tri>;
export const SEASONS: Tri[][] = [
  [P.orange, P.mandarin, P.artichoke, P.fennel, P.carrot, P.cauliflower, P.spinach],
  [P.maltaise, P.orange, P.artichoke, P.broad, P.peas, P.fennel],
  [P.maltaise, P.strawberry, P.broad, P.peas, P.artichoke, P.spinach],
  [P.strawberry, P.loquat, P.peas, P.broad, P.zucchini, P.potato],
  [P.apricot, P.loquat, P.strawberry, P.zucchini, P.potato, P.tomato],
  [P.apricot, P.peach, P.watermelon, P.tomato, P.pepper, P.zucchini],
  [P.watermelon, P.melon, P.fig, P.grape, P.tomato, P.pepper, P.eggplant],
  [P.fig, P.grape, P.watermelon, P.pricklypear, P.tomato, P.pepper, P.eggplant],
  [P.grape, P.fig, P.pomegranate, P.pricklypear, P.pepper, P.eggplant, P.okra],
  [P.dates, P.pomegranate, P.olive, P.quince, P.pumpkin],
  [P.olive, P.dates, P.mandarin, P.pumpkin, P.cauliflower, P.turnip],
  [P.orange, P.mandarin, P.dates, P.cauliflower, P.carrot, P.fennel, P.spinach],
];

export const RAMADAN_TIPS: Tri[] = [
  ['Break the fast with dates and water, then soup — the Tunisian way.', 'Rompez le jeûne avec dattes et eau, puis la chorba.', 'إفطر بتمرة وماء، ومن بعد الشربة.'],
  ['At suhoor, choose slow foods: bsissa, eggs, bread, yoghurt.', 'Au shour, des aliments rassasiants : bsissa, œufs, pain, yaourt.', 'في السحور: بسيسة، عظم، خبز، ياغرت.'],
  ['Drink 2 litres between iftar and suhoor, little by little.', 'Buvez 2 litres entre l’iftar et le shour, petit à petit.', 'إشرب 2 لتر بين الفطور والسحور، شوية بشوية.'],
  ['Keep fried brik and sweets for a treat, not every night.', 'Brik frite et makroudh : pour se faire plaisir, pas tous les soirs.', 'البريك والحلو مرّة على مرّة، موش كل ليلة.'],
];
