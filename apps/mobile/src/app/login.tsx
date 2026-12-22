import { type Me, personName, type verifyCodeResponse } from '@beauty/contract';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { api } from '@/api/client';
import { useConfig } from '@/api/queries';
import { normalizePhone } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Button, Checkbox, Field, LinkButton } from '@/ui/controls';
import { ActionError, Failure, Loading, Screen, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function LoginScreen() {
  const { me } = useSession();
  const [phone, setPhone] = useState<string | null>(null);
  if (me) return <NameStep initial={me.name ?? ''} />;
  if (phone) return <CodeStep phone={phone} onChangePhone={() => setPhone(null)} />;
  return <PhoneStep onSent={setPhone} />;
}

const sendCode = (phone: string, acceptedLegalVersion: string) =>
  api.post<{ retryAfterSec: number }>('/auth/code', { phone, acceptedLegalVersion });

function PhoneStep({ onSent }: { onSent: (phone: string) => void }) {
  const router = useRouter();
  const config = useConfig();
  const [input, setInput] = useState('');
  const [accepted, setAccepted] = useState(false);
  const phone = normalizePhone(input);
  const send = useMutation({
    mutationFn: () => sendCode(phone!, config.data!.legalVersion),
    onSuccess: () => onSent(phone!),
  });
  return (
    <Screen
      title="Вход"
      footer={
        <>
          <ActionError error={send.error} />
          <Button
            title="Получить код"
            disabled={!phone || !accepted || !config.data}
            loading={send.isPending}
            onPress={() => send.mutate()}
          />
        </>
      }
    >
      {config.error ? <Failure error={config.error} onRetry={() => void config.refetch()} /> : null}
      <Text>Пришлём код в SMS. Пароль придумывать не нужно.</Text>
      <Field
        label="Номер телефона"
        value={input}
        onChangeText={setInput}
        placeholder="+7 999 123-45-67"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        maxLength={24}
      />
      <Checkbox
        value={accepted}
        onChange={setAccepted}
        accessibilityLabel="Принимаю правила сервиса и согласие на обработку личных данных"
        label="Принимаю правила сервиса и согласие на обработку личных данных"
      />
      <LinkButton title="Прочитать правила и согласие" onPress={() => router.push('/legal')} />
    </Screen>
  );
}

function CodeStep({ phone, onChangePhone }: { phone: string; onChangePhone: () => void }) {
  const goBack = useGoBack();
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
      await signIn(token, me);
      if (me.name) goBack();
    },
    onError: () => setCode(''),
  });
  const resend = useMutation({
    mutationFn: () => sendCode(phone, config.data!.legalVersion),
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
      title="Код из SMS"
      footer={
        <>
          <ActionError error={verify.error ?? resend.error} />
          <Button
            title={wait > 0 ? `Новый код через ${wait} с` : 'Прислать новый код'}
            kind="secondary"
            disabled={wait > 0}
            loading={resend.isPending}
            onPress={() => resend.mutate()}
          />
        </>
      }
    >
      <Text>Отправили код на {phone}. Он действует 5 минут.</Text>
      <Field
        label="Код"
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
      <LinkButton title="Изменить номер" onPress={onChangePhone} />
    </Screen>
  );
}

function NameStep({ initial }: { initial: string }) {
  const goBack = useGoBack();
  const { setMe } = useSession();
  const [name, setName] = useState(initial);
  const save = useMutation({
    mutationFn: () => api.patch<Me>('/me', { name: name.trim() }),
    onSuccess: (me) => {
      setMe(me);
      goBack();
    },
  });
  return (
    <Screen
      title="Как вас зовут?"
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title="Готово"
            disabled={!personName.safeParse(name).success}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
        </>
      }
    >
      <Text>Имя увидит мастер, к которому вы запишетесь.</Text>
      <Field
        label="Имя"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        autoFocus
        maxLength={60}
      />
    </Screen>
  );
}
