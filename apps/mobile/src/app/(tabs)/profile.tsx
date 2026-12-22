import { useMutation } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useFavorites, useFavoriteWorks, useUnread } from '@/api/queries';
import { Rating } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { useSession } from '@/lib/session';
import { Button, LinkButton, MenuRow } from '@/ui/controls';
import { ActionError, Box, Screen, Sheet } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { type Look, LOOKS, paletteOf, useTheme } from '@/ui/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { t, language } = useI18n();
  const { look } = useTheme();
  const { me, signOut, refresh } = useSession();
  const saved = (useFavorites().data?.items.length ?? 0) + (useFavoriteWorks().data?.items.length ?? 0);
  const unread = useUnread('client');
  const [sheet, setSheet] = useState<'look' | 'delete' | null>(null);
  const userId = me?.id;
  useFocusEffect(
    useCallback(() => {
      if (userId) void refresh();
    }, [userId, refresh]),
  );

  return (
    <Screen>
      <View>
        <Text variant="title">{me?.name ?? t('Профиль')}</Text>
        {me ? <Text variant="small">{`\u2068${me.phone}\u2069`}</Text> : null}
      </View>
      {me ? (
        // A new client has no visits yet, so there is nothing to show.
        me.reliability === null ? null : (
          <Box>
            <View style={styles.row}>
              <Text variant="strong" style={{ flex: 1 }}>
                {t('Ваша надёжность')}
              </Text>
              <Rating rating={me.reliability} />
            </View>
            <Text variant="small">{t('Видят только мастера')}</Text>
          </Box>
        )
      ) : (
        <Box>
          <Text>{t('Войдите, чтобы записываться и сохранять мастеров.')}</Text>
          <Button title={t('Войти')} compact onPress={() => router.push('/login')} />
        </Box>
      )}
      <Button title={t('Я мастер: открыть кабинет')} onPress={() => router.push('/cabinet')} />
      <View>
        <MenuRow
          icon="bookmark"
          title={t('Избранное')}
          {...(saved ? { value: String(saved) } : {})}
          onPress={() => router.push('/favorites')}
        />
        {me ? (
          <MenuRow
            icon="talk"
            title={t('Сообщения')}
            badge={unread}
            onPress={() => router.push({ pathname: '/chats/[side]', params: { side: 'client' } })}
          />
        ) : null}
        <MenuRow title={t('Язык')} value={language.name} onPress={() => router.push('/language')} />
        <MenuRow title={t('Оформление')} value={t(LOOKS[look])} onPress={() => setSheet('look')} />
        {me ? <MenuRow title={t('Имя')} value={me.name ?? ''} onPress={() => router.push('/login')} /> : null}
        <MenuRow title={t('Правила и согласие')} onPress={() => router.push('/legal')} />
      </View>
      {me ? (
        <View>
          <LinkButton title={t('Выйти')} onPress={() => void signOut()} />
          <LinkButton title={t('Удалить аккаунт')} danger onPress={() => setSheet('delete')} />
        </View>
      ) : null}
      {sheet === 'look' ? <LookSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'delete' ? <DeleteSheet onClose={() => setSheet(null)} /> : null}
    </Screen>
  );
}

function LookSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { look, setLook, colors } = useTheme();
  return (
    <Sheet title={t('Оформление')} onClose={onClose}>
      <View style={styles.looks}>
        {(Object.keys(LOOKS) as Look[]).map((option) => (
          <Pressable
            key={option}
            role="radio"
            aria-checked={option === look}
            aria-label={t(LOOKS[option])}
            onPress={() => setLook(option)}
            style={[styles.look, { borderColor: option === look ? colors.accent : 'transparent' }]}
          >
            <Swatch look={option} />
            <Text variant="label" style={{ textAlign: 'center' }}>
              {t(LOOKS[option])}
            </Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** A circle with the background, a card and a button of the theme; two halves for "as in the phone". */
function Swatch({ look }: { look: Look }) {
  const halves = look === 'auto' ? (['light', 'dark'] as const) : ([look, look] as const);
  return (
    <View style={styles.swatch}>
      {halves.map((half, i) => {
        const p = paletteOf(half);
        return (
          <View key={i} style={[styles.half, { backgroundColor: p.background }]}>
            <View style={[styles.stripe, { backgroundColor: p.soft }]} />
            <View style={[styles.stripe, { backgroundColor: p.button }]} />
          </View>
        );
      })}
    </View>
  );
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { signOut } = useSession();
  const remove = useMutation({
    mutationFn: () => api.delete('/me'),
    onSuccess: async () => {
      onClose();
      await signOut();
    },
  });
  return (
    <Sheet title={t('Удалить аккаунт')} onClose={onClose}>
      <Text>
        {t(
          'Сотрём имя, телефон и переписку, отменим будущие записи и уберём профиль мастера. Вернуть аккаунт не получится.',
        )}
      </Text>
      <ActionError error={remove.error} />
      <Button title={t('Удалить')} kind="danger" loading={remove.isPending} onPress={() => remove.mutate()} />
      <Button title={t('Не удалять')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  looks: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  look: {
    width: '32%',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 2,
  },
  swatch: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: '#88888888',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  half: { flex: 1, justifyContent: 'center', gap: 8 },
  stripe: { height: 11 },
});
