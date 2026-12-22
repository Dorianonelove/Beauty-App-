import {
  type MasterBooking,
  type MasterDay,
  MIN_PHOTOS,
  needsDocuments,
  type MyMaster,
  type VisitOutcome,
} from '@beauty/contract';
import { useRouter } from 'expo-router';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import {
  useCalendarMutation,
  useMasterDay,
  useMyMaster,
  usePendingRequests,
  useSaveMaster,
  useUnread,
} from '@/api/queries';
import { DocumentsBox } from '@/features/DocumentsBox';
import { call } from '@/features/ContactButtons';
import { Avatar, Rating } from '@/features/MasterViews';
import { useServiceNames } from '@/features/ServicePicker';
import { DayButton } from '@/features/SlotPicker';
import { addDays, capitalize, type Message, useI18n } from '@/i18n';
import { minutes, timeOptions } from '@/lib/schedule';
import { useSession } from '@/lib/session';
import { Button, Chip, IconButton, LinkButton, MenuRow } from '@/ui/controls';
import { ActionError, Box, Chips, Failure, Loading, Screen, Sheet, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export default function CabinetScreen() {
  const router = useRouter();
  const { me } = useSession();
  const { t } = useI18n();
  const master = useMyMaster();
  if (!me) {
    return (
      <Screen title={t('Кабинет мастера')}>
        <Button title={t('Войти')} onPress={() => router.push('/login')} />
      </Screen>
    );
  }
  if (me.isMaster && !master.data) {
    return (
      <Screen title={t('Кабинет мастера')}>
        {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const status = master.data?.status;
  if (!master.data || status === 'draft' || status === 'rejected') return <Onboarding master={master.data} />;
  return <Calendar master={master.data} />;
}

/** Four short steps and a button that sends the profile for a check. */
function Onboarding({ master }: { master: MyMaster | undefined }) {
  const router = useRouter();
  const { t } = useI18n();
  const submit = useSaveMaster(() => api.post<MyMaster>('/master/submit'));
  const hasServices = (master?.services.length ?? 0) > 0;
  const hasPhotos = (master?.photoCount ?? 0) >= MIN_PHOTOS;
  const hasSchedule = (master?.schedule.length ?? 0) > 0;
  // Without documents the server refuses, so the button waits for them too.
  const lacksDocuments =
    master !== undefined &&
    master.services.some((s) => needsDocuments(s.category)) &&
    (master.documents.status === 'none' || master.documents.status === 'rejected');
  return (
    <Screen
      title={t('Кабинет мастера')}
      footer={
        <>
          <ActionError error={submit.error} />
          <Button
            title={t('Отправить на проверку')}
            disabled={!hasServices || !hasSchedule || !hasPhotos || lacksDocuments}
            loading={submit.isPending}
            onPress={() => submit.mutate()}
          />
        </>
      }
    >
      {master?.status === 'rejected' ? (
        <Box tone="pink">
          <Text color="onPink">{t('Профиль не прошёл проверку. Поправьте его и отправьте ещё раз.')}</Text>
        </Box>
      ) : (
        <Text>{t('Заполните все разделы. После проверки клиентки увидят вас и смогут записываться.')}</Text>
      )}
      <Step
        title={`1. ${t('О себе и адрес')}`}
        done={!!master}
        onPress={() => router.push('/cabinet/settings')}
      />
      <Step
        title={`2. ${t('Услуги и цены')}`}
        done={hasServices}
        disabled={!master}
        onPress={() => router.push('/cabinet/services')}
      />
      <Step
        title={`3. ${t('График работы')}`}
        done={hasSchedule}
        disabled={!master}
        onPress={() => router.push('/cabinet/schedule')}
      />
      <Step
        title={`4. ${t('Фото работ')} (${MIN_PHOTOS}+)`}
        done={hasPhotos}
        disabled={!master}
        onPress={() => router.push('/cabinet/works')}
      />
      {master ? <DocumentsBox master={master} /> : null}
    </Screen>
  );
}

function Step(props: { title: string; done: boolean; disabled?: boolean; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Box>
      <View style={styles.row}>
        <Text variant="strong" style={styles.fill}>
          {props.title}
        </Text>
        {props.done ? <Tag tone="ok" title={t('Готово')} /> : null}
      </View>
      <Button
        title={t(props.done ? 'Изменить' : 'Заполнить')}
        compact
        disabled={props.disabled ?? false}
        kind={props.done ? 'secondary' : 'primary'}
        onPress={props.onPress}
      />
    </Box>
  );
}

/** The day strip starts a week back, so past visits can still be marked. */
const PAST_DAYS = 7;
const DAY_STEP = 70;

type Dialog =
  { kind: 'cancel' | 'mark'; booking: MasterBooking } | { kind: 'close'; gap: MasterDay['free'][number] };

function Calendar({ master }: { master: MyMaster }) {
  const router = useRouter();
  const { t, money, fullDate } = useI18n();
  const unread = useUnread('master');
  const [picked, setPicked] = useState<string>();
  const day = useMasterDay(picked, true);
  const pending = usePendingRequests(master.manualConfirmation);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const stripPlaced = useRef(false);
  function showToday() {
    if (stripPlaced.current) return;
    stripPlaced.current = true;
    strip.current?.scrollTo({ x: (PAST_DAYS - 1) * DAY_STEP, animated: false });
  }
  const data = day.data;
  const requests = pending.data?.items ?? [];

  return (
    <Screen
      title={t('Кабинет мастера')}
      refreshing={day.isRefetching && !day.isPlaceholderData}
      onRefresh={() => void Promise.all([day.refetch(), pending.refetch()])}
    >
      {master.status === 'review' ? (
        <Box tone="pink">
          <Text color="onPink">{t('Профиль на проверке. Клиентки увидят его, когда он будет одобрен.')}</Text>
        </Box>
      ) : null}
      {master.status === 'hidden' ? (
        <Box tone="pink">
          <Text color="onPink">{t('Профиль скрыт из каталога. Напишите в поддержку.')}</Text>
        </Box>
      ) : null}
      <DocumentsBox master={master} />
      <MenuRow
        icon="talk"
        title={t('Сообщения')}
        badge={unread}
        onPress={() => router.push({ pathname: '/chats/[side]', params: { side: 'master' } })}
      />
      {requests.length && data ? (
        <View style={{ gap: 12 }}>
          <Text variant="heading">{t('Ждут ответа')}</Text>
          {requests.map((b) => (
            <Request
              key={b.id}
              booking={b}
              today={data.today}
              onRefuse={() => setDialog({ kind: 'cancel', booking: b })}
            />
          ))}
        </View>
      ) : null}
      {day.error ? <Failure error={day.error} onRetry={() => void day.refetch()} /> : null}
      {data ? (
        <>
          <ScrollView
            ref={strip}
            onContentSizeChange={showToday}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.days}
          >
            {Array.from({ length: 22 }, (_, i) => addDays(data.today, i - PAST_DAYS)).map((date) => (
              <DayButton
                key={date}
                date={date}
                selected={date === (picked ?? data.today)}
                dimmed={date < data.today}
                onPress={() => setPicked(date)}
              />
            ))}
          </ScrollView>
          <Box>
            <Text variant="heading">
              {money(data.earnedMinor, data.currency)} {t('за день')}
            </Text>
            <Text variant="small">
              {t('Записи')}: {data.bookings.length}
            </Text>
          </Box>
          <Text variant="heading">{fullDate(data.date)}</Text>
          {!data.isWorkingDay && data.bookings.length === 0 ? <Text>{t('Выходной')}</Text> : null}
          <DayList day={data} onDialog={setDialog} />
          <Button
            title={t('Записать клиентку')}
            onPress={() => router.push({ pathname: '/cabinet/guest', params: { date: data.date } })}
          />
        </>
      ) : day.error ? null : (
        <Loading />
      )}
      <View>
        <MenuRow title={t('О себе и адрес')} onPress={() => router.push('/cabinet/settings')} />
        <MenuRow title={t('Услуги и цены')} onPress={() => router.push('/cabinet/services')} />
        <MenuRow title={t('Фото работ')} onPress={() => router.push('/cabinet/works')} />
        <MenuRow title={t('График работы')} onPress={() => router.push('/cabinet/schedule')} />
      </View>
      {dialog?.kind === 'cancel' ? <CancelSheet booking={dialog.booking} onClose={close} /> : null}
      {dialog?.kind === 'mark' ? <MarkSheet booking={dialog.booking} onClose={close} /> : null}
      {dialog?.kind === 'close' && data ? (
        <CloseTimeSheet date={data.date} gap={dialog.gap} onClose={close} />
      ) : null}
    </Screen>
  );
}

/** Visits, closed time and free gaps of one day in the order of the clock. */
function DayList({ day, onDialog }: { day: MasterDay; onDialog: (dialog: Dialog) => void }) {
  const { t } = useI18n();
  const open = useCalendarMutation((id: string) => api.delete(`/master/blocks/${id}`));
  const rows = [
    ...day.bookings.map((b) => ({
      start: b.time,
      key: b.id,
      node: <Visit booking={b} onDialog={onDialog} />,
    })),
    ...day.blocks.map((b) => ({
      start: b.start,
      key: b.id,
      node: (
        <View style={styles.row}>
          <Text variant="small" style={styles.fill}>
            {t('Закрыто вами')}, {b.start}–{b.end}
          </Text>
          <LinkButton title={t('Открыть')} onPress={() => open.mutate(b.id)} />
        </View>
      ),
    })),
    ...day.free.map((gap) => ({
      start: gap.start,
      key: `free-${gap.start}`,
      node: (
        <View style={styles.row}>
          <Text variant="small" style={styles.fill}>
            {t('свободно')}, {gap.start}–{gap.end}
          </Text>
          <LinkButton title={t('Закрыть')} onPress={() => onDialog({ kind: 'close', gap })} />
        </View>
      ),
    })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <View>
      <ActionError error={open.error} />
      {rows.map((r) => (
        <DayRow key={r.key} time={r.start}>
          {r.node}
        </DayRow>
      ))}
    </View>
  );
}

function DayRow({ time, children }: { time: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.dayRow, { borderColor: colors.line }]}>
      <Text variant="strong" style={{ minWidth: 50, paddingTop: 11 }}>
        {time}
      </Text>
      <View style={styles.fill}>{children}</View>
    </View>
  );
}

/** Below this score the master is advised to ask for money in advance. */
const TRUSTED_FROM = 4;

function ClientInfo({ booking: b }: { booking: MasterBooking }) {
  const router = useRouter();
  const { t, money } = useI18n();
  const namesOf = useServiceNames();
  const { id, name, reliability, guestPhone } = b.client;
  const doubtful = reliability?.score != null && reliability.score < TRUSTED_FROM;
  return (
    <View style={styles.row}>
      <Avatar id={id ?? b.id} name={name || '–'} size={40} />
      <View style={[styles.fill, { gap: 3 }]}>
        <Text variant="strong">{name || t('Аккаунт удалён')}</Text>
        {reliability?.score != null ? <Rating rating={reliability.score} count={reliability.visits} /> : null}
        <Text variant="small">
          {namesOf(b)}, {b.time}–{b.endTime}, {money(b.priceMinor, b.currency)}
        </Text>
        {guestPhone ? <Text variant="small">{`\u2068${guestPhone}\u2069`}</Text> : null}
        <Chips>
          {id ? <Tag tone="ok" title={t('Запись из приложения')} /> : null}
          {b.discountPercent > 0 ? <Tag tone="pink" title={`−${b.discountPercent}%`} /> : null}
          {doubtful ? <Tag tone="pink" title={t('Нужна предоплата')} /> : null}
          {reliability?.warning ? (
            <Tag tone="pink" title={`${t('Не пришла')}: ${reliability.noShows}`} />
          ) : null}
        </Chips>
      </View>
      {id ? (
        <IconButton
          icon="talk"
          color="accent"
          label={t('Написать')}
          onPress={() => router.push({ pathname: '/chats/[side]/[id]', params: { side: 'master', id } })}
        />
      ) : guestPhone ? (
        <IconButton icon="phone" color="accent" label={t('Позвонить')} onPress={() => call(guestPhone)} />
      ) : null}
    </View>
  );
}

const OUTCOMES: Record<VisitOutcome, Message> = {
  on_time: 'Пришла вовремя',
  late: 'Опоздала',
  cancelled_early: 'Отменила заранее',
  no_show: 'Не пришла',
};

function Visit({ booking: b, onDialog }: { booking: MasterBooking; onDialog: (dialog: Dialog) => void }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <View style={{ paddingVertical: 11, gap: 3 }}>
      <ClientInfo booking={b} />
      {b.status === 'pending' ? <Tag tone="pink" title={t('Ждут ответа')} /> : null}
      {b.outcome ? <Tag title={t(OUTCOMES[b.outcome])} /> : null}
      <View style={styles.actions}>
        {b.can.mark ? (
          <LinkButton title={t('Оценить')} onPress={() => onDialog({ kind: 'mark', booking: b })} />
        ) : null}
        {b.can.reschedule ? (
          <LinkButton
            title={t('Перенести')}
            onPress={() => router.push({ pathname: '/cabinet/move/[id]', params: { id: b.id } })}
          />
        ) : null}
        {b.can.cancel ? (
          <LinkButton title={t('Отменить')} danger onPress={() => onDialog({ kind: 'cancel', booking: b })} />
        ) : null}
      </View>
    </View>
  );
}

function Request({
  booking,
  today,
  onRefuse,
}: {
  booking: MasterBooking;
  today: string;
  onRefuse: () => void;
}) {
  const { t, when } = useI18n();
  const confirm = useCalendarMutation(() =>
    api.post<MasterBooking>(`/master/bookings/${booking.id}/confirm`),
  );
  return (
    <Box>
      <Text variant="strong">{capitalize(when(booking, today))}</Text>
      <ClientInfo booking={booking} />
      <ActionError error={confirm.error} />
      <Button
        title={t('Подтвердить')}
        compact
        loading={confirm.isPending}
        onPress={() => confirm.mutate(undefined)}
      />
      <LinkButton title={t('Отказать')} danger onPress={onRefuse} />
    </Box>
  );
}

function CancelSheet({ booking, onClose }: { booking: MasterBooking; onClose: () => void }) {
  const { t, fullDate } = useI18n();
  const cancel = useCalendarMutation(() => api.post<MasterBooking>(`/master/bookings/${booking.id}/cancel`));
  return (
    <Sheet title={t('Отменить запись?')} onClose={onClose}>
      <Text>
        {booking.client.name}, {fullDate(booking.date)}, {booking.time}.{' '}
        {t('Время сразу станет свободным для других.')}
      </Text>
      <ActionError error={cancel.error} />
      <Button
        title={t('Да, отменить')}
        kind="danger"
        loading={cancel.isPending}
        onPress={() => cancel.mutate(undefined, { onSuccess: onClose })}
      />
      <Button title={t('Оставить запись')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function MarkSheet({ booking, onClose }: { booking: MasterBooking; onClose: () => void }) {
  const { t } = useI18n();
  const mark = useCalendarMutation((outcome: VisitOutcome) =>
    api.post<MasterBooking>(`/master/bookings/${booking.id}/mark`, { outcome }),
  );
  return (
    <Sheet title={t('Как прошёл визит?')} onClose={onClose}>
      <Text variant="strong">{booking.client.name}</Text>
      <Text>
        {t('Оценка клиентки видна только мастерам.')} {t('Изменить её потом не получится.')}
      </Text>
      <ActionError error={mark.error} />
      {(Object.keys(OUTCOMES) as VisitOutcome[]).map((outcome) => (
        <Button
          key={outcome}
          title={t(OUTCOMES[outcome])}
          kind="secondary"
          loading={mark.isPending && mark.variables === outcome}
          disabled={mark.isPending}
          onPress={() => mark.mutate(outcome, { onSuccess: onClose })}
        />
      ))}
    </Sheet>
  );
}

interface CloseTimeProps {
  date: string;
  gap: { start: string; end: string };
  onClose: () => void;
}
function CloseTimeSheet({ date, gap, onClose }: CloseTimeProps) {
  const { t } = useI18n();
  const [start, setStart] = useState(gap.start);
  const [end, setEnd] = useState(gap.end);
  const block = useCalendarMutation(() => api.post('/master/blocks', { date, start, end }));
  const options = timeOptions(gap.start, gap.end);
  return (
    <Sheet title={t('Закрыть время')} onClose={onClose}>
      <Text>{t('Клиентки не смогут записаться на это время.')}</Text>
      <Text variant="strong">{t('От')}</Text>
      <Chips>
        {options.slice(0, -1).map((at) => (
          <Chip
            key={at}
            title={at}
            selected={at === start}
            onPress={() => {
              setStart(at);
              if (minutes(end) <= minutes(at)) setEnd(gap.end);
            }}
          />
        ))}
      </Chips>
      <Text variant="strong">{t('До')}</Text>
      <Chips>
        {options
          .filter((at) => minutes(at) > minutes(start))
          .map((at) => (
            <Chip key={at} title={at} selected={at === end} onPress={() => setEnd(at)} />
          ))}
      </Chips>
      <ActionError error={block.error} />
      <Button
        title={`${t('Закрыть')} ${start}–${end}`}
        loading={block.isPending}
        onPress={() => block.mutate(undefined, { onSuccess: onClose })}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bleed: { marginHorizontal: -16 },
  days: { gap: 10, paddingHorizontal: 16 },
  dayRow: { flexDirection: 'row', gap: 10, borderBottomWidth: 1, minHeight: 56 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 },
});
