import {
  type MasterBooking,
  type MasterDay,
  MIN_PHOTOS,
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
} from '@/api/queries';
import { DayButton } from '@/features/SlotPicker';
import { addDays, capitalize, dayLabel, decimal, fullDate, money, plural } from '@/lib/format';
import { minutes, timeOptions } from '@/lib/schedule';
import { useSession } from '@/lib/session';
import { Button, Chip, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export default function CabinetScreen() {
  const router = useRouter();
  const { me } = useSession();
  const master = useMyMaster();
  if (!me) {
    return (
      <Screen title="Кабинет мастера">
        <Button title="Войти" onPress={() => router.push('/login')} />
      </Screen>
    );
  }
  if (me.isMaster && !master.data) {
    return (
      <Screen title="Кабинет мастера">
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
  const submit = useSaveMaster(() => api.post<MyMaster>('/master/submit'));
  const hasServices = (master?.services.length ?? 0) > 0;
  const hasPhotos = (master?.photoCount ?? 0) >= MIN_PHOTOS;
  const hasSchedule = (master?.schedule.length ?? 0) > 0;
  return (
    <Screen
      title="Кабинет мастера"
      footer={
        <>
          <ActionError error={submit.error} />
          <Button
            title="Отправить на проверку"
            disabled={!hasServices || !hasSchedule || !hasPhotos}
            loading={submit.isPending}
            onPress={() => submit.mutate()}
          />
        </>
      }
    >
      {master?.status === 'rejected' ? (
        <Box tone="pink">
          <Text color="onPink">Профиль не прошёл проверку. Поправьте его и отправьте ещё раз.</Text>
        </Box>
      ) : (
        <Text>
          Заполните четыре раздела. После проверки клиентки увидят вас в каталоге и смогут записываться.
        </Text>
      )}
      <Step title="1. О себе и адрес" done={!!master} onPress={() => router.push('/cabinet/settings')} />
      <Step
        title="2. Услуги и цены"
        done={hasServices}
        disabled={!master}
        onPress={() => router.push('/cabinet/services')}
      />
      <Step
        title="3. График работы"
        done={hasSchedule}
        disabled={!master}
        onPress={() => router.push('/cabinet/schedule')}
      />
      <Step
        title={`4. Фото работ, хотя бы ${MIN_PHOTOS}`}
        done={hasPhotos}
        disabled={!master}
        onPress={() => router.push('/cabinet/works')}
      />
    </Screen>
  );
}

function Step(props: { title: string; done: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Box>
      <View style={styles.row}>
        <Text variant="strong" style={styles.fill}>
          {props.title}
        </Text>
        {props.done ? <Tag tone="ok" title="Готово" /> : null}
      </View>
      <Button
        title={props.done ? 'Изменить' : 'Заполнить'}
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
  const confirmed = data?.bookings.filter((b) => b.status !== 'pending') ?? [];

  return (
    <Screen
      title="Кабинет мастера"
      refreshing={day.isRefetching && !day.isPlaceholderData}
      onRefresh={() => void Promise.all([day.refetch(), pending.refetch()])}
    >
      {master.status === 'review' ? (
        <Box tone="pink">
          <Text color="onPink">Профиль на проверке. Клиентки увидят его, когда он будет одобрен.</Text>
        </Box>
      ) : null}
      {master.status === 'hidden' ? (
        <Box tone="pink">
          <Text color="onPink">Профиль скрыт из каталога. Напишите в поддержку.</Text>
        </Box>
      ) : null}
      {requests.length && data ? (
        <View style={{ gap: 12 }}>
          <Text variant="heading">Ждут ответа</Text>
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
            <Text variant="heading">{money(data.earnedMinor, data.currency)}</Text>
            <Text variant="small">
              {plural(data.bookings.length, 'запись', 'записи', 'записей')} за день
              {confirmed.length < data.bookings.length ? ', часть ждёт ответа' : ''}
            </Text>
          </Box>
          <Text variant="heading">{capitalize(fullDate(data.date))}</Text>
          {!data.isWorkingDay && data.bookings.length === 0 ? <Text>Выходной</Text> : null}
          <DayList day={data} onDialog={setDialog} />
          <Button
            title="Записать клиентку"
            onPress={() => router.push({ pathname: '/cabinet/guest', params: { date: data.date } })}
          />
        </>
      ) : day.error ? null : (
        <Loading />
      )}
      <View>
        <LinkButton title="О себе и адрес" onPress={() => router.push('/cabinet/settings')} />
        <LinkButton title="Услуги и цены" onPress={() => router.push('/cabinet/services')} />
        <LinkButton title="Фото работ" onPress={() => router.push('/cabinet/works')} />
        <LinkButton title="График работы" onPress={() => router.push('/cabinet/schedule')} />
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
            Закрыто вами до {b.end}
          </Text>
          <LinkButton title="Открыть" onPress={() => open.mutate(b.id)} />
        </View>
      ),
    })),
    ...day.free.map((gap) => ({
      start: gap.start,
      key: `free-${gap.start}`,
      node: (
        <View style={styles.row}>
          <Text variant="small" style={styles.fill}>
            Свободно до {gap.end}
          </Text>
          <LinkButton title="Закрыть" onPress={() => onDialog({ kind: 'close', gap })} />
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

function ClientInfo({ booking: b }: { booking: MasterBooking }) {
  const { reliability, guestPhone } = b.client;
  return (
    <>
      <Text variant="strong">{b.client.name}</Text>
      <Text variant="small">
        {b.serviceTitle}, {money(b.priceMinor, b.currency)}, до {b.endTime}
      </Text>
      {guestPhone ? <Text variant="small">{guestPhone}</Text> : null}
      {reliability ? (
        <Text variant="small">
          {reliability.score === null
            ? 'Первый визит через приложение'
            : `Надёжность ${decimal(reliability.score)}, ${plural(reliability.visits, 'визит', 'визита', 'визитов')}`}
        </Text>
      ) : null}
      {reliability?.warning ? (
        <Tag
          tone="pink"
          title={`Не пришла ${plural(reliability.noShows, 'раз', 'раза', 'раз')}, можно отказать`}
        />
      ) : null}
    </>
  );
}

const OUTCOMES: Record<VisitOutcome, string> = {
  on_time: 'Пришла вовремя',
  late: 'Опоздала',
  cancelled_early: 'Отменила заранее',
  no_show: 'Не пришла',
};

function Visit({ booking: b, onDialog }: { booking: MasterBooking; onDialog: (dialog: Dialog) => void }) {
  const router = useRouter();
  return (
    <View style={{ paddingVertical: 11, gap: 3 }}>
      <ClientInfo booking={b} />
      {b.status === 'pending' ? <Tag tone="pink" title="Ждёт вашего ответа" /> : null}
      {b.outcome ? (
        <Tag title={b.disputed ? `${OUTCOMES[b.outcome]}, клиентка не согласна` : OUTCOMES[b.outcome]} />
      ) : null}
      <View style={styles.actions}>
        {b.can.mark ? (
          <LinkButton title="Отметить визит" onPress={() => onDialog({ kind: 'mark', booking: b })} />
        ) : null}
        {b.can.reschedule ? (
          <LinkButton
            title="Перенести"
            onPress={() => router.push({ pathname: '/cabinet/move/[id]', params: { id: b.id } })}
          />
        ) : null}
        {b.can.cancel ? (
          <LinkButton title="Отменить" danger onPress={() => onDialog({ kind: 'cancel', booking: b })} />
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
  const confirm = useCalendarMutation(() =>
    api.post<MasterBooking>(`/master/bookings/${booking.id}/confirm`),
  );
  return (
    <Box>
      <Text variant="strong">
        {capitalize(dayLabel(booking.date, today))} в {booking.time}
      </Text>
      <ClientInfo booking={booking} />
      <ActionError error={confirm.error} />
      <Button
        title="Подтвердить"
        compact
        loading={confirm.isPending}
        onPress={() => confirm.mutate(undefined)}
      />
      <LinkButton title="Отказать" danger onPress={onRefuse} />
    </Box>
  );
}

function CancelSheet({ booking, onClose }: { booking: MasterBooking; onClose: () => void }) {
  const cancel = useCalendarMutation(() => api.post<MasterBooking>(`/master/bookings/${booking.id}/cancel`));
  return (
    <Sheet title="Отменить запись?" visible onClose={onClose}>
      <Text>
        {booking.client.name}, {fullDate(booking.date)} в {booking.time}. Время снова станет свободным.
      </Text>
      <ActionError error={cancel.error} />
      <Button
        title="Да, отменить"
        kind="danger"
        loading={cancel.isPending}
        onPress={() => cancel.mutate(undefined, { onSuccess: onClose })}
      />
      <Button title="Оставить запись" kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function MarkSheet({ booking, onClose }: { booking: MasterBooking; onClose: () => void }) {
  const mark = useCalendarMutation((outcome: VisitOutcome) =>
    api.post<MasterBooking>(`/master/bookings/${booking.id}/mark`, { outcome }),
  );
  return (
    <Sheet title="Как прошёл визит?" visible onClose={onClose}>
      <Text>{booking.client.name}. Изменить отметку потом не получится.</Text>
      <ActionError error={mark.error} />
      {(Object.keys(OUTCOMES) as VisitOutcome[]).map((outcome) => (
        <Button
          key={outcome}
          title={OUTCOMES[outcome]}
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
  const [start, setStart] = useState(gap.start);
  const [end, setEnd] = useState(gap.end);
  const block = useCalendarMutation(() => api.post('/master/blocks', { date, start, end }));
  const options = timeOptions(gap.start, gap.end);
  return (
    <Sheet title="Закрыть время" visible onClose={onClose}>
      <Text>Клиентки не смогут записаться на это время.</Text>
      <Text variant="strong">С</Text>
      <View style={styles.chips}>
        {options.slice(0, -1).map((t) => (
          <Chip
            key={t}
            title={t}
            selected={t === start}
            onPress={() => {
              setStart(t);
              if (minutes(end) <= minutes(t)) setEnd(gap.end);
            }}
          />
        ))}
      </View>
      <Text variant="strong">До</Text>
      <View style={styles.chips}>
        {options
          .filter((t) => minutes(t) > minutes(start))
          .map((t) => (
            <Chip key={t} title={t} selected={t === end} onPress={() => setEnd(t)} />
          ))}
      </View>
      <ActionError error={block.error} />
      <Button
        title={`Закрыть с ${start} до ${end}`}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
