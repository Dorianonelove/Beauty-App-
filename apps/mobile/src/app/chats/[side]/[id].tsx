import { CHAT_PHRASES, type ChatMessage, type ChatSide, phraseText } from '@beauty/contract';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useBlockChat, useChat, useMarkRead, useMaster, useSendMessage } from '@/api/queries';
import { ComplaintSheet } from '@/features/ComplaintSheet';
import { call } from '@/features/ContactButtons';
import { Rating } from '@/features/MasterViews';
import { useI18n } from '@/i18n';
import { localDateOf, localTimeOf } from '@/lib/clock';
import { useSession } from '@/lib/session';
import { Button, Chip, IconButton, LinkButton } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { ActionError, Box, Failure, Loading, Screen, Sheet, Strip } from '@/ui/layout';
import { Text, useTextStart } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

type Content = { phrase: string } | { text: string };

export default function ChatScreen() {
  const params = useLocalSearchParams<{ side: string; id: string }>();
  const side: ChatSide = params.side === 'master' ? 'master' : 'client';
  const router = useRouter();
  const colors = useColors();
  const start = useTextStart();
  const { t, fullDate } = useI18n();
  const { me } = useSession();
  const chat = useChat(side, params.id, me !== null);
  const send = useSendMessage(side, params.id);
  const { mutate: markRead } = useMarkRead(side, params.id);
  const [text, setText] = useState('');
  const [menu, setMenu] = useState(false);
  const [complaining, setComplaining] = useState(false);

  const newest = chat.data?.pages[0];
  // The list is drawn from the bottom, so the newest message goes first.
  const messages = chat.data?.pages.flatMap((p) => p.messages.toReversed()) ?? [];
  const lastReceived = messages.find((m) => m.from !== side)?.id;
  useEffect(() => {
    if (lastReceived) markRead(lastReceived);
  }, [lastReceived, markRead]);

  // A message that did not get through is repeated with the same key, so it never arrives twice.
  const attempt = useRef<{ content: string; key: string } | null>(null);
  function submit(content: Content) {
    if (send.isPending) return;
    const same = JSON.stringify(content);
    if (attempt.current?.content !== same) attempt.current = { content: same, key: randomUUID() };
    send.mutate(
      { ...content, idempotencyKey: attempt.current.key },
      {
        onSuccess: () => {
          attempt.current = null;
          if ('text' in content) setText('');
        },
      },
    );
  }

  const peer = newest?.peer;
  const draft = text.trim();
  return (
    <Screen
      fixed
      title={peer ? peer.name || t('Аккаунт удалён') : t('Сообщения')}
      actions={
        <>
          {side === 'client' ? <CallButton masterId={params.id} /> : null}
          {newest ? <IconButton icon="more" label={t('Ещё')} onPress={() => setMenu(true)} /> : null}
        </>
      }
      footer={
        newest?.canWrite ? (
          <>
            <ActionError error={send.error} />
            <Strip gap={8}>
              {Object.entries(CHAT_PHRASES[side]).map(([code, phrase]) => (
                <Chip
                  key={code}
                  title={t(phrase)}
                  selected={false}
                  onPress={() => submit({ phrase: code })}
                />
              ))}
            </Strip>
            <Text variant="small" style={{ fontSize: 12, lineHeight: 16 }}>
              {t('Готовые фразы собеседник увидит на своём языке, свой текст уйдёт без перевода.')}
            </Text>
            <View style={[styles.input, { backgroundColor: colors.soft }]}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t('Ваше сообщение')}
                placeholderTextColor={colors.muted}
                aria-label={t('Ваше сообщение')}
                multiline
                maxLength={500}
                style={[styles.textInput, start, { color: colors.ink }]}
              />
              <Pressable
                role="button"
                aria-label={t('Отправить')}
                aria-disabled={!draft || send.isPending}
                disabled={!draft || send.isPending}
                onPress={() => submit({ text: draft })}
                style={[styles.send, { backgroundColor: colors.button, opacity: draft ? 1 : 0.5 }]}
              >
                <Icon name="send" size={22} color={colors.onButton} />
              </Pressable>
            </View>
          </>
        ) : newest ? (
          <Text variant="small">{t('Переписка остановлена')}</Text>
        ) : null
      }
    >
      {peer?.rating ? (
        <View style={{ paddingHorizontal: 60 }}>
          <Rating rating={peer.rating} />
        </View>
      ) : null}
      {newest ? (
        <FlatList
          data={messages}
          inverted={messages.length > 0}
          keyExtractor={(m) => String(m.id)}
          renderItem={({ item, index }) => {
            const day = localDateOf(new Date(item.sentAt));
            const older = messages[index + 1];
            const startsDay = !older || localDateOf(new Date(older.sentAt)) !== day;
            return (
              <View>
                {startsDay ? (
                  <Text variant="small" style={styles.date}>
                    {fullDate(day)}
                  </Text>
                ) : null}
                <Bubble message={item} mine={item.from === side} />
              </View>
            );
          }}
          ListEmptyComponent={
            <Text variant="small" style={styles.date}>
              {t('Пока нет сообщений')}
            </Text>
          }
          onEndReached={() => {
            if (chat.hasNextPage && !chat.isFetchingNextPage) void chat.fetchNextPage();
          }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 8 }}
        />
      ) : (
        <View style={{ padding: 16 }}>
          {!me ? (
            <Box>
              <Text>{t('Войдите, чтобы записываться и сохранять мастеров.')}</Text>
              <Button title={t('Войти')} compact onPress={() => router.push('/login')} />
            </Box>
          ) : chat.error ? (
            <Failure error={chat.error} onRetry={() => void chat.refetch()} />
          ) : (
            <Loading />
          )}
        </View>
      )}
      {menu && newest ? (
        <ChatMenu
          side={side}
          peerId={params.id}
          blocked={newest.blockedByMe}
          onComplain={() => {
            setMenu(false);
            setComplaining(true);
          }}
          onClose={() => setMenu(false)}
        />
      ) : null}
      {complaining ? (
        <ComplaintSheet
          target={side === 'client' ? 'master' : 'client'}
          targetId={params.id}
          onClose={() => setComplaining(false)}
        />
      ) : null}
    </Screen>
  );
}

function Bubble({ message: m, mine }: { message: ChatMessage; mine: boolean }) {
  const colors = useColors();
  const { tr } = useI18n();
  return (
    <View
      style={[
        styles.bubble,
        mine
          ? { alignSelf: 'flex-end', backgroundColor: colors.button, borderBottomEndRadius: 6 }
          : { alignSelf: 'flex-start', backgroundColor: colors.soft, borderBottomStartRadius: 6 },
      ]}
    >
      <Text color={mine ? 'onButton' : 'ink'}>{m.phrase ? tr(phraseText(m.phrase)) : m.text}</Text>
      <Text
        variant="small"
        color={mine ? 'onButton' : 'muted'}
        style={{ fontSize: 12, lineHeight: 15, alignSelf: 'flex-end' }}
      >
        {localTimeOf(new Date(m.sentAt))}
      </Text>
    </View>
  );
}

function CallButton({ masterId }: { masterId: string }) {
  const { t } = useI18n();
  const phone = useMaster(masterId).data?.phone;
  return phone ? (
    <IconButton icon="phone" color="accent" label={t('Позвонить')} onPress={() => call(phone)} />
  ) : null;
}

interface MenuProps {
  side: ChatSide;
  peerId: string;
  blocked: boolean;
  onComplain: () => void;
  onClose: () => void;
}
function ChatMenu({ side, peerId, blocked, onComplain, onClose }: MenuProps) {
  const { t } = useI18n();
  const block = useBlockChat(side, peerId);
  return (
    <Sheet title={t('Ещё')} onClose={onClose}>
      <Text>{t('После блокировки вы оба не сможете писать друг другу. Записи останутся.')}</Text>
      <ActionError error={block.error} />
      <Button
        title={t(blocked ? 'Разблокировать' : 'Заблокировать')}
        kind={blocked ? 'secondary' : 'danger'}
        loading={block.isPending}
        onPress={() => block.mutate(!blocked, { onSuccess: onClose })}
      />
      <LinkButton title={t('Пожаловаться')} danger onPress={onComplain} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '82%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, gap: 2 },
  date: { textAlign: 'center', paddingVertical: 10 },
  input: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderRadius: 24, padding: 4 },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
