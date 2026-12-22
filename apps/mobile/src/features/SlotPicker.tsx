import type { AvailabilityResponse, Slot } from '@beauty/contract';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { capitalize, dayOfMonth, fullDate, weekdayShort } from '@/lib/format';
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
  return (
    <Pressable
      role="button"
      aria-selected={selected}
      aria-label={fullDate(date)}
      onPress={onPress}
      style={[
        styles.day,
        { backgroundColor: selected ? colors.button : colors.soft, opacity: dimmed && !selected ? 0.55 : 1 },
      ]}
    >
      <Text variant="label" color={selected ? 'onButton' : 'muted'}>
        {weekdayShort(date)}
      </Text>
      <Text color={selected ? 'onButton' : 'ink'} style={{ fontFamily: fonts.heavy, fontSize: 20 }}>
        {dayOfMonth(date)}
      </Text>
    </Pressable>
  );
}

interface Props {
  availability: AvailabilityResponse;
  selected: Slot | null;
  onSelect: (slot: Slot | null) => void;
}

export function SlotPicker({ availability, selected, onSelect }: Props) {
  const colors = useColors();
  const { days } = availability;
  const [picked, setPicked] = useState<string | null>(null);
  const firstFree = days.find((d) => d.slots.length > 0);
  const day = days.find((d) => d.date === (picked ?? selected?.date)) ?? firstFree ?? days[0];
  if (!day) return null;
  return (
    <View style={{ gap: 14 }}>
      <Text variant="heading">День</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.days}
      >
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
      </ScrollView>
      <Text variant="heading">Время</Text>
      <Text variant="small">{capitalize(fullDate(day.date))}</Text>
      {day.slots.length === 0 ? (
        <Text>
          {!firstFree
            ? 'Свободных мест пока нет, загляните позже.'
            : day.isWorkingDay
              ? 'На этот день всё занято, выберите другой.'
              : 'В этот день мастер не работает.'}
        </Text>
      ) : (
        <View style={styles.times}>
          {day.slots.map((slot) => {
            const on = slot.startsAt === selected?.startsAt;
            return (
              <Pressable
                key={slot.startsAt}
                role="button"
                aria-selected={on}
                aria-label={slot.time}
                onPress={() => onSelect(slot)}
                style={[styles.time, { backgroundColor: on ? colors.button : colors.soft }]}
              >
                <Text variant="strong" color={on ? 'onButton' : 'ink'}>
                  {slot.time}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  days: { gap: 10, paddingHorizontal: 16 },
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
