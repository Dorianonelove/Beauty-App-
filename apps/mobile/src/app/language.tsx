import { LanguagePicker } from '@/features/LanguagePicker';
import { useGoBack } from '@/ui/layout';

export default function LanguageScreen() {
  const goBack = useGoBack();
  return <LanguagePicker onDone={goBack} />;
}
