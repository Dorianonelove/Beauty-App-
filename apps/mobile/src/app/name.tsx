import { NameForm } from '@/features/NameForm';
import { useGoBack } from '@/ui/layout';

export default function NameScreen() {
  return <NameForm onDone={useGoBack()} />;
}
