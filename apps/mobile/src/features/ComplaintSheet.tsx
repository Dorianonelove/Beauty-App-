import type { ComplaintBody } from '@beauty/contract';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useComplain } from '@/api/queries';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, Field } from '@/ui/controls';
import { ActionError, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';

interface Props extends Pick<ComplaintBody, 'target' | 'targetId'> {
  onClose: () => void;
}
export function ComplaintSheet({ target, targetId, onClose }: Props) {
  const router = useRouter();
  const { me } = useSession();
  const { t } = useI18n();
  const toast = useToast();
  const [text, setText] = useState('');
  const send = useComplain();
  return (
    <Sheet title={t('Пожаловаться')} onClose={onClose}>
      <Text>{t('Жалобу прочитает администратор. Другой человек о ней не узнает.')}</Text>
      {me ? (
        <>
          <Field label={t('Что произошло')} value={text} onChangeText={setText} multiline maxLength={1000} />
          <ActionError error={send.error} />
          <Button
            title={t('Отправить')}
            disabled={text.trim().length < 5}
            loading={send.isPending}
            onPress={() =>
              send.mutate(
                { target, targetId, text: text.trim() },
                {
                  onSuccess: () => {
                    toast(t('Жалоба отправлена'));
                    onClose();
                  },
                },
              )
            }
          />
        </>
      ) : (
        <Button
          title={t('Войти')}
          onPress={() => {
            onClose();
            router.push('/login');
          }}
        />
      )}
    </Sheet>
  );
}
