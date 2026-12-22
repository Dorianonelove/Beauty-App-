import { useMutation } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useFavorites } from '@/api/queries';
import { MasterListItem, Rating } from '@/features/MasterViews';
import { useSession } from '@/lib/session';
import { Button, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';

export default function ProfileScreen() {
  const router = useRouter();
  const { me, signOut, refresh } = useSession();
  const favorites = useFavorites();
  const userId = me?.id;
  useFocusEffect(
    useCallback(() => {
      if (userId) void refresh();
    }, [userId, refresh]),
  );
  const [deleting, setDeleting] = useState(false);

  if (!me) {
    return (
      <Screen>
        <Text variant="title">Профиль</Text>
        <Box>
          <Text>Войдите, чтобы записываться, сохранять мастеров или принимать клиенток.</Text>
          <Button title="Войти" compact onPress={() => router.push('/login')} />
        </Box>
        <LinkButton title="Правила и согласие" onPress={() => router.push('/legal')} />
      </Screen>
    );
  }
  return (
    <Screen>
      <View>
        <Text variant="title">{me.name ?? 'Профиль'}</Text>
        <Text variant="small">{me.phone}</Text>
      </View>
      <Box>
        <View style={styles.row}>
          <Text variant="strong" style={{ flex: 1 }}>
            Ваша надёжность
          </Text>
          {me.reliability === null ? null : <Rating rating={me.reliability} />}
        </View>
        <Text variant="small">
          {me.reliability === null
            ? 'Появится после первого визита. Её видят только мастера, к которым вы записались.'
            : 'Считается по отметкам о визитах. Её видят только мастера, к которым вы записались.'}
        </Text>
      </Box>
      <Button
        title={me.isMaster ? 'Кабинет мастера' : 'Я мастер, хочу принимать записи'}
        onPress={() => router.push('/cabinet')}
      />
      <View>
        <Text variant="heading">Избранные мастера</Text>
        {favorites.error ? (
          <Failure error={favorites.error} onRetry={() => void favorites.refetch()} />
        ) : null}
        {favorites.data?.items.map((m) => (
          <MasterListItem key={m.id} master={m} today={favorites.data.today} />
        ))}
        {favorites.data?.items.length === 0 ? (
          <Text variant="small">Нажмите на сердечко в профиле мастера, чтобы сохранить его здесь.</Text>
        ) : null}
      </View>
      <View>
        <LinkButton title="Изменить имя" onPress={() => router.push('/login')} />
        <LinkButton title="Правила и согласие" onPress={() => router.push('/legal')} />
        <LinkButton title="Выйти" onPress={() => void signOut()} />
        <LinkButton title="Удалить аккаунт" danger onPress={() => setDeleting(true)} />
      </View>
      {deleting ? <DeleteSheet onClose={() => setDeleting(false)} /> : null}
    </Screen>
  );
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const { signOut } = useSession();
  const remove = useMutation({ mutationFn: () => api.delete('/me'), onSuccess: () => signOut() });
  return (
    <Sheet title="Удалить аккаунт?" visible onClose={onClose}>
      <Text>
        Сотрём имя и телефон, отменим будущие записи и уберём профиль мастера, если он есть. Вернуть аккаунт
        не получится.
      </Text>
      <ActionError error={remove.error} />
      <Button
        title="Удалить навсегда"
        kind="danger"
        loading={remove.isPending}
        onPress={() => remove.mutate()}
      />
      <Button title="Не удалять" kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
