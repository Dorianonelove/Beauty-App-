import type { AvailabilityResponse, OfferedSlot } from '@beauty/contract';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dayOfMonth, useI18n } from '@/i18n';
import { Strip, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { fonts, useColors } from '@/ui/theme';

interface DayProps {
  date: string;
  selected: boolean;
  dimmed: boolean;
  onPress: () => void;
}
export function DayButton({ date, selected, dimmed, onPress }: DayProps) {
  const colors = useColors();
  const { fullDate, weekday } = useI18n();
  return (
    <Pressable
      role="button"
      aria-pressed={selected}
      accessibilityState={{ selected }}
      aria-label={fullDate(date)}
      onPress={onPress}
      style={[
        styles.day,
        { backgroundColor: selected ? colors.button : colors.soft, opacity: dimmed && !selected ? 0.55 : 1 },
      ]}
    >
      <Text variant="label" color={selected ? 'onButton' : 'muted'}>
        {weekday(date)}
      </Text>
      <Text color={selected ? 'onButton' : 'ink'} style={{ fontFamily: fonts.heavy, fontSize: 20 }}>
        {dayOfMonth(date)}
      </Text>
    </Pressable>
  );
}

interface Props {
  availability: AvailabilityResponse;
  selected: OfferedSlot | null;
  onSelect: (slot: OfferedSlot | null) => void;
  /** What to offer on a working day without free time. */
  whenFull?: (date: string) => ReactNode;
}

export function SlotPicker({ availability, selected, onSelect, whenFull }: Props) {
  const colors = useColors();
  const { t, fullDate } = useI18n();
  const { days } = availability;
  const [picked, setPicked] = useState<string | null>(null);
  const firstFree = days.find((d) => d.slots.length > 0);
  const day = days.find((d) => d.date === (picked ?? selected?.date)) ?? firstFree ?? days[0];
  if (!day) return null;
  const discount = Math.max(0, ...day.slots.map((s) => s.discountPercent));
  return (
    <View style={{ gap: 14 }}>
      <Text variant="heading">{t('День')}</Text>
      <Strip>
        {days.map((d) => (
          <DayButton
            key={d.date}
            date={d.date}
            selected={d.date === day.date}
            dimmed={d.slots.length === 0}
            onPress={() => {
              setPicked(d.date);
              onSelect(null);
            }}
          />
        ))}
      </Strip>
      <Text variant="heading">{t('Время')}</Text>
      <Text variant="small">{fullDate(day.date)}</Text>
      {day.slots.length === 0 ? (
        <>
          <Text>{t(day.isWorkingDay ? 'Нет мест' : 'В этот день мастер не работает.')}</Text>
          {day.isWorkingDay ? whenFull?.(day.date) : null}
        </>
      ) : (
        <View style={styles.times}>
          {day.slots.map((slot) => {
            const on = slot.startsAt === selected?.startsAt;
            const cheaper = slot.discountPercent > 0;
            return (
              <Pressable
                key={slot.startsAt}
                role="button"
                aria-pressed={on}
                accessibilityState={{ selected: on }}
                aria-label={cheaper ? `${slot.time}, −${slot.discountPercent}%` : slot.time}
                onPress={() => onSelect(slot)}
                style={[styles.time, { backgroundColor: on ? colors.button : colors.soft }]}
              >
                <Text variant="strong" color={on ? 'onButton' : 'ink'}>
                  {slot.time}
                </Text>
                {cheaper ? (
                  <Text variant="label" color={on ? 'onButton' : 'star'}>
                    −{slot.discountPercent}%
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
      {discount > 0 ? <Tag tone="pink" title={t('Горящие окошки')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  day: {
    minWidth: 60,
    minHeight: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  time: {
    flexBasis: '22%',
    flexGrow: 1,
    maxWidth: '24%',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
