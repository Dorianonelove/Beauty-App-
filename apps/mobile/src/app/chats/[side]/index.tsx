import { type ChatSide, phraseText } from '@beauty/contract';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useChats } from '@/api/queries';
import { Avatar } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { localDateOf, localTimeOf } from '@/lib/clock';
import { Badge, Button } from '@/ui/controls';
import { Box, Failure, Loading, Screen } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

/** Conversations of one side: a master may also be somebody's client. */
export default function ChatsScreen() {
  const side: ChatSide = useLocalSearchParams<{ side: string }>().side === 'master' ? 'master' : 'client';
  const router = useRouter();
  const colors = useColors();
  const { t, tr, date } = useI18n();
  const chats = useChats(side);
  const today = localDateOf(new Date());
  const time = (sentAt: string) => {
    const at = new Date(sentAt);
    const day = localDateOf(at);
    return day === today ? localTimeOf(at) : date(day, { day: 'numeric', month: 'short' });
  };
  return (
    <Screen title={t('Сообщения')} refreshing={chats.isRefetching} onRefresh={() => void chats.refetch()}>
      {chats.error ? <Failure error={chats.error} onRetry={() => void chats.refetch()} /> : null}
      {!chats.data && !chats.error ? <Loading /> : null}
      {chats.data?.items.length === 0 ? (
        <Box>
          <Text variant="strong">{t('Пока нет сообщений')}</Text>
          {side === 'client' ? (
            <Button title={t('Найти мастера')} compact onPress={() => router.navigate('/')} />
          ) : null}
        </Box>
      ) : null}
      <View>
        {chats.data?.items.map(({ peer, last, unread }) => (
          <Pressable
            key={peer.id}
            role="link"
            onPress={() => router.push({ pathname: '/chats/[side]/[id]', params: { side, id: peer.id } })}
            style={[styles.row, { borderColor: colors.line }]}
          >
            <Avatar id={peer.id} name={peer.name || '–'} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="strong">{peer.name || t('Аккаунт удалён')}</Text>
              <Text variant="small" numberOfLines={1}>
                {last.from === side ? '✓ ' : ''}
                {last.phrase ? tr(phraseText(last.phrase)) : last.text}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text variant="small">{time(last.sentAt)}</Text>
              <Badge count={unread} />
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, borderBottomWidth: 1 },
});
