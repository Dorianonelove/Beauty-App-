import type { MyMaster } from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useMyMaster, useSaveMaster } from '@/api/queries';
import { type DayHours, dayProblem, timeOptions, toDays, toIntervals } from '@/lib/schedule';
import { Button, Checkbox, Chip, LinkButton } from '@/ui/controls';
import { ActionError, Box, Failure, Loading, Screen, Sheet, useGoBack } from '@/ui/layout';
import { Text } from '@/ui/Text';

const NAMES = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const TIMES = timeOptions('06:00', '23:30');

export default function ScheduleScreen() {
  const master = useMyMaster();
  if (master.data) return <ScheduleForm master={master.data} />;
  return (
    <Screen title="График работы">
      {master.error ? <Failure error={master.error} onRetry={() => void master.refetch()} /> : <Loading />}
    </Screen>
  );
}

type Part = 'start' | 'end' | 'pauseStart' | 'pauseEnd';
const PART_NAMES: Record<Part, string> = {
  start: 'Начало дня',
  end: 'Конец дня',
  pauseStart: 'Начало перерыва',
  pauseEnd: 'Конец перерыва',
};
const read = (d: DayHours, part: Part) =>
  ({ start: d.start, end: d.end, pauseStart: d.pause?.start, pauseEnd: d.pause?.end })[part];

function write(d: DayHours, part: Part, time: string): DayHours {
  if (part === 'start' || part === 'end') return { ...d, [part]: time };
  if (!d.pause) return d;
  return { ...d, pause: { ...d.pause, [part === 'pauseStart' ? 'start' : 'end']: time } };
}

function ScheduleForm({ master }: { master: MyMaster }) {
  const goBack = useGoBack();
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
      title="График работы"
      footer={
        <>
          <ActionError error={save.error} />
          <Button
            title="Сохранить"
            disabled={days.length === 0 || days.some((d) => dayProblem(d) !== null)}
            loading={save.isPending}
            onPress={() => save.mutate(undefined, { onSuccess: goBack })}
          />
        </>
      }
    >
      <Text>Отметьте рабочие дни. Уже сделанные записи не изменятся.</Text>
      {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
        const day = days.find((d) => d.weekday === weekday);
        const name = NAMES[weekday]!;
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
                  <Text>с</Text>
                  {chip('start')}
                  <Text>до</Text>
                  {chip('end')}
                </View>
                {day.pause ? (
                  <View style={styles.row}>
                    <Text>Перерыв с</Text>
                    {chip('pauseStart')}
                    <Text>до</Text>
                    {chip('pauseEnd')}
                    <LinkButton
                      title="Убрать"
                      onPress={() => update(weekday, (d) => ({ ...d, pause: null }))}
                    />
                  </View>
                ) : (
                  <LinkButton
                    title="Добавить перерыв"
                    onPress={() =>
                      update(weekday, (d) => ({ ...d, pause: { start: '14:00', end: '15:00' } }))
                    }
                  />
                )}
                {problem ? (
                  <Text role="alert" color="danger">
                    {problem}
                  </Text>
                ) : null}
              </>
            ) : null}
          </Box>
        );
      })}
      {editing && edited ? (
        <Sheet
          title={`${PART_NAMES[editing.part]}, ${NAMES[editing.weekday]!.toLowerCase()}`}
          visible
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
