// Where to buy — real map of the food shops around you, open-now filter, real route + Google Maps directions.
import { NearbyStores } from '@/components/StoreMap';
import { Screen, TopBar } from '@/components/ui';
import { useApp } from '@/lib/app';

export default function MapScreen() {
  const { t } = useApp();
  return (
    <Screen bottomSpace={40}>
      <TopBar title={t('map.title')} />
      <NearbyStores mapHeight={380} full />
    </Screen>
  );
}
