import type { MyMaster } from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useMyMaster, useSaveMaster } from '@/api/queries';
import { addDays, capitalize, useI18n } from '@/i18n';
import { type DayHours, dayProblem, timeOptions, toDays, toIntervals } from '@/lib/schedule';
import { Button, Checkbox, Chip, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

/** Any Sunday: the names of weekdays are taken from real dates. */
const SUNDAY = '2026-01-04';
const TIMES = timeOptions('06:00', '23:30');

export default function ScheduleScreen() {
  const master = useMyMaster();
  const { t } = useI18n();
  if (master.data) return <ScheduleForm master={master.data} />;
  return (
    <Screen title={t('График работы')}>
      {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : <Loading />}
    </Screen>
  );
}

type Part = 'start' | 'end' | 'pauseStart' | 'pauseEnd';
const read = (d: DayHours, part: Part) =>
  ({ start: d.start, end: d.end, pauseStart: d.pause?.start, pauseEnd: d.pause?.end })[part];

function write(d: DayHours, part: Part, time: string): DayHours {
  if (part === 'start' || part === 'end') return { ...d, [part]: time };
  if (!d.pause) return d;
  return { ...d, pause: { ...d.pause, [part === 'pauseStart' ? 'start' : 'end']: time } };
}

function ScheduleForm({ master }: { master: MyMaster }) {
  const goBack = useGoBack();
  const { t, date } = useI18n();
  const nameOf = (weekday: number) => capitalize(date(addDays(SUNDAY, weekday), { weekday: 'long' }));
  const [days, setDays] = useState(() => toDays(master.schedule));
  const [editing, setEditing] = useState<{ weekday: number; part: Part } | null>(null);
  const save = useSaveMaster(() => api.put<MyMaster>('/master/schedule', { intervals: toIntervals(days) }));

  const update = (weekday: number, change: (d: DayHours) => DayHours) =>
    setDays((old) => old.map((d) => (d.weekday === weekday ? change(d) : d)));
  function toggle(weekday: number, on: boolean) {
    // A new day copies the previous one: most masters work the same hours all week.
    const sample = days.at(-1) ?? { start: '10:00', end: '19:00', pause: null };
    setDays((old) =>
      on
        ? [...old, { ...sample, weekday }].sort((a, b) => a.weekday - b.weekday)
        : old.filter((d) => d.weekday !== weekday),
    );
  }
  const edited = days.find((d) => d.weekday === editing?.weekday);

  return (
    <Screen
      title={t('График работы')}
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title={t('Сохранить')}
            disabled={days.length === 0 || days.some((d) => dayProblem(d) !== null)}
            loading={save.isPending}
            onPress={() => save.mutate(undefined, { onSuccess: goBack })}
          />
        </>
      }
    >
      <Text>{t('Отметьте рабочие дни. Уже сделанные записи не изменятся.')}</Text>
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = days.find((d) => d.weekday === weekday);
        const name = nameOf(weekday);
        const problem = day ? dayProblem(day) : null;
        const chip = (part: Part) => (
          <Chip title={read(day!, part)!} selected={false} onPress={() => setEditing({ weekday, part })} />
        );
        return (
          <Box key={weekday}>
            <Checkbox
              label={name}
              accessibilityLabel={name}
              value={!!day}
              onChange={(on) => toggle(weekday, on)}
            />
            {day ? (
              <>
                <View style={styles.row}>
                  <Text>{t('От')}</Text>
                  {chip('start')}
                  <Text>{t('До')}</Text>
                  {chip('end')}
                </View>
                {day.pause ? (
                  <View style={styles.row}>
                    <Text>{t('Перерыв')}</Text>
                    {chip('pauseStart')}
                    <Text>{t('До')}</Text>
                    {chip('pauseEnd')}
                    <LinkButton
                      title={t('Удалить')}
                      onPress={() => update(weekday, (d) => ({ ...d, pause: null }))}
                    />
                  </View>
                ) : (
                  <LinkButton
                    title={t('Добавить перерыв')}
                    onPress={() =>
                      update(weekday, (d) => ({ ...d, pause: { start: '14:00', end: '15:00' } }))
                    }
                  />
                )}
                {problem ? (
                  <Text role="alert" color="danger">
                    {t(problem)}
                  </Text>
                ) : null}
              </>
            ) : null}
          </Box>
        );
      })}
      {editing && edited ? (
        <Sheet
          title={`${nameOf(editing.weekday)}${editing.part.startsWith('pause') ? `, ${t('Перерыв')}` : ''}: ${t(editing.part.toLowerCase().endsWith('start') ? 'От' : 'До')}`}
          onClose={() => setEditing(null)}
        >
          <View style={styles.row}>
            {TIMES.map((time) => (
              <Chip
                key={time}
                title={time}
                selected={read(edited, editing.part) === time}
                onPress={() => {
                  update(editing.weekday, (d) => write(d, editing.part, time));
                  setEditing(null);
                }}
              />
            ))}
          </View>
        </Sheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
});
