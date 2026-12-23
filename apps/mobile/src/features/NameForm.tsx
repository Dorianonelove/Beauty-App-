import { personName } from '@beauty/contract';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, Field } from '@/ui/controls';
import { ActionError, Screen } from '@/ui/layout';
import { Logo } from '@/ui/Logo';
import { Text } from '@/ui/Text';

/** On the first start it greets and can be skipped; later it opens from the profile. */
export function NameForm({ first = false, onDone }: { first?: boolean; onDone?: () => void }) {
  const { t } = useI18n();
  const { me, name: known, saveName, skipName } = useSession();
  const [name, setName] = useState(known ?? '');
  const save = useMutation({
    mutationFn: () => saveName(name.trim()),
    onSuccess: () => onDone?.(),
  });
  // A guest may take the name back. An account keeps one, because masters see it in bookings.
  const clearing = !first && !me && !name.trim();
  const valid = clearing || personName.safeParse(name).success;
  const title = t('Как к вам обращаться?');
  const hint = t('Так вас увидят мастера. Изменить можно в профиле.');
  return (
    <Screen
      {...(first ? {} : { title })}
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title={t(first ? 'Продолжить' : 'Сохранить')}
            disabled={!valid}
            loading={save.isPending}
            onPress={() => save.mutate()}
          />
          {first ? <Button title={t('Пропустить')} kind="secondary" onPress={skipName} /> : null}
        </>
      }
    >
      {first ? (
        <>
          <Logo size={64} />
          <View style={{ gap: 4 }}>
            <Text variant="title">{title}</Text>
            <Text variant="small">{hint}</Text>
          </View>
        </>
      ) : (
        <Text>{hint}</Text>
      )}
      <Field
        label={t('Имя или ник')}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={() => valid && !save.isPending && save.mutate()}
        autoFocus
        maxLength={60}
      />
    </Screen>
  );
}
