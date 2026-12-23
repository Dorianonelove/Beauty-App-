import { useRouter } from 'expo-router';
import { useToggleWait, useWaitlist } from '@/api/queries';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button } from '@/ui/controls';
import { ActionError } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** Puts the client on the list of a fully booked day. Freed time then shows among the bookings. */
export function WaitButton(props: { masterId: string; date: string; durationMin: number }) {
  const { masterId, date, durationMin } = props;
  const router = useRouter();
  const { me } = useSession();
  const { t } = useI18n();
  const toggle = useToggleWait();
  const waiting = useWaitlist().data?.items.some((w) => w.master.id === masterId && w.date === date) ?? false;
  return (
    <>
      <Button
        title={t(waiting ? 'Вы в листе ожидания' : 'Встать в лист ожидания')}
        kind="secondary"
        compact
        pressed={waiting}
        loading={toggle.isPending}
        onPress={() =>
          me
            ? toggle.mutate({ masterId, date, durationMin: waiting ? null : durationMin })
            : router.push('/login')
        }
      />
      <ActionError error={toggle.error} />
      <Text variant="small">{t('Если место освободится, оно появится в разделе «Записи».')}</Text>
    </>
  );
}
