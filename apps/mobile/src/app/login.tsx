import type { verifyCodeResponse } from '@beauty/contract';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { api } from '@/api/client';
import { useConfig } from '@/api/queries';
import { NameForm } from '@/features/NameForm';
import { useI18n } from '@/i18n';
import { PhoneField } from '@/features/PhoneField';
import { useSession } from '@/lib/session';
import { Button, Checkbox, Field, LinkButton } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function LoginScreen() {
  const { me } = useSession();
  const goBack = useGoBack();
  const [phone, setPhone] = useState<string | null>(null);
  if (me) return <NameForm onDone={goBack} />;
  if (phone) return <CodeStep phone={phone} onChangePhone={() => setPhone(null)} />;
  return <PhoneStep onSent={setPhone} />;
}

const sendCode = (phone: string, acceptedLegalVersion: string) =>
  api.post<{ retryAfterSec: number }>('/auth/code', { phone, acceptedLegalVersion });

function PhoneStep({ onSent }: { onSent: (phone: string) => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const config = useConfig();
  const [{ input, phone }, setTyped] = useState<{ input: string; phone: string | null }>({
    input: '',
    phone: null,
  });
  const [accepted, setAccepted] = useState(false);
  const send = useMutation({
    mutationFn: ({ to, version }: { to: string; version: string }) => sendCode(to, version),
    onSuccess: (_, { to }) => onSent(to),
  });
  return (
    <Screen
      title={t('Войти')}
      footer={
        <>
          <ActionError error={send.error} />
          <Button
            title={t('Получить код')}
            disabled={!phone || !accepted || !config.data}
            loading={send.isPending}
            onPress={() => {
              if (phone && config.data) send.mutate({ to: phone, version: config.data.legalVersion });
            }}
          />
        </>
      }
    >
      {config.error ? <Failure error={config.error} onRetry={() => void config.refetch()} /> : null}
      <Text>{t('Пришлём код в SMS. Пароль придумывать не нужно.')}</Text>
      <PhoneField
        value={input}
        onChange={(text, next) => setTyped({ input: text, phone: next })}
        placeholder="067 123 456"
        autoFocus
      />
      <Checkbox
        value={accepted}
        onChange={setAccepted}
        accessibilityLabel={t('Принимаю правила сервиса и согласие на обработку личных данных')}
        label={t('Принимаю правила сервиса и согласие на обработку личных данных')}
      />
      <LinkButton title={t('Правила и согласие')} onPress={() => router.push('/legal')} />
    </Screen>
  );
}

function CodeStep({ phone, onChangePhone }: { phone: string; onChangePhone: () => void }) {
  const goBack = useGoBack();
  const { t } = useI18n();
  const { signIn } = useSession();
  const config = useConfig();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const verify = useMutation({
    mutationFn: (value: string) =>
      api.post<z.infer<typeof verifyCodeResponse>>('/auth/verify', { phone, code: value }),
    onSuccess: async ({ token, me }) => {
      const person = await signIn(token, me);
      if (person.name) goBack();
    },
    onError: () => setCode(''),
  });
  const resend = useMutation({
    mutationFn: (version: string) => sendCode(phone, version),
    onSuccess: ({ retryAfterSec }) => {
      verify.reset();
      setWait(retryAfterSec);
    },
  });

  function change(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !verify.isPending) verify.mutate(digits);
  }
  return (
    <Screen
      title={t('Код из SMS')}
      footer={
        <>
          <ActionError error={verify.error ?? resend.error} />
          <Button
            title={wait > 0 ? t('Новый код через {0} с', wait) : t('Получить код')}
            kind="secondary"
            disabled={wait > 0 || !config.data}
            loading={resend.isPending}
            onPress={() => {
              if (config.data) resend.mutate(config.data.legalVersion);
            }}
          />
        </>
      }
    >
      <Text>{t('Отправили код на {0}. Он действует 5 минут.', `\u2068${phone}\u2069`)}</Text>
      <Field
        label={t('Код из SMS')}
        value={code}
        onChangeText={change}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        editable={!verify.isPending}
        style={{ fontSize: 26, letterSpacing: 8 }}
      />
      {verify.isPending ? <Loading /> : null}
      <LinkButton title={t('Изменить номер')} onPress={onChangePhone} />
    </Screen>
  );
}
