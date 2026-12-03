// Photos shipped inside the app (assets/recipes/, credits in CREDITS.md).
// The database stores them as "cookly://photo/<name>": they load instantly, offline, and never break.
import type { ImageSourcePropType } from 'react-native';

const BUNDLED: Record<string, ImageSourcePropType> = {
  'mtabga-stack': require('../../assets/recipes/mtabga-stack.jpg'),
  'mtabga-plate': require('../../assets/recipes/mtabga-plate.jpg'),
  'mtabga-tabouna': require('../../assets/recipes/mtabga-tabouna.jpg'),
  'mloukhia-meat': require('../../assets/recipes/mloukhia-meat.jpg'),
  'mloukhia-bowl': require('../../assets/recipes/mloukhia-bowl.jpg'),
  tajine: require('../../assets/recipes/tajine.jpg'),
  'tajine-chicken': require('../../assets/recipes/tajine-chicken.jpg'),
  slata: require('../../assets/recipes/slata.jpg'),
  bambalouni: require('../../assets/recipes/bambalouni.jpg'),
  'bambalouni-frying': require('../../assets/recipes/bambalouni-frying.jpg'),
  'season-omek': require('../../assets/recipes/season-omek.jpg'),
  'season-chakchouka': require('../../assets/recipes/season-chakchouka.jpg'),
  'season-gnaouia': require('../../assets/recipes/season-gnaouia.jpg'),
  'season-figjam': require('../../assets/recipes/season-figjam.jpg'),
  'season-fennel': require('../../assets/recipes/season-fennel.jpg'),
  'season-strawberries': require('../../assets/recipes/season-strawberries.jpg'),
  'season-pomegranate': require('../../assets/recipes/season-pomegranate.jpg'),
  'season-ojja': require('../../assets/recipes/season-ojja.jpg'),
  'season-jelbana': require('../../assets/recipes/season-jelbana.jpg'),
  'season-dates': require('../../assets/recipes/season-dates.jpg'),
};

const PREFIX = 'cookly://photo/';
export const isBundled = (uri?: string) => !!uri?.startsWith(PREFIX);

/** Image source for a stored photo: bundled asset or remote / local file. */
export function imageSource(uri: string): ImageSourcePropType {
  return isBundled(uri) ? BUNDLED[uri.slice(PREFIX.length)] ?? { uri } : { uri };
}
