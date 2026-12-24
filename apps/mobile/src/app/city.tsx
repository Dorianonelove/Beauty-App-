import { CityPicker } from '@/features/CityPicker';
import { useGoBack } from '@/ui/layout';

export default function CityScreen() {
	const goBack = useGoBack();
	return <CityPicker onDone={goBack} />;
}
