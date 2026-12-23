import type { WorkingInterval } from '@beauty/contract';
import type { Message } from '@/i18n/languages';

export const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Both ends and every half hour between them. */
export function timeOptions(start: string, end: string): string[] {
  const from = minutes(start);
  const to = minutes(end);
  const inner: string[] = [];
  for (let m = Math.floor(from / 30) * 30 + 30; m < to; m += 30) inner.push(toTime(m));
  return [start, ...inner, end];
}

/** How the schedule form sees a day: working hours with at most one break. */
export interface DayHours {
  weekday: number;
  start: string;
  end: string;
  pause: { start: string; end: string } | null;
}

export function toDays(schedule: WorkingInterval[]): DayHours[] {
  return [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => {
    const own = schedule.filter((i) => i.weekday === weekday).sort((a, b) => a.start.localeCompare(b.start));
    const first = own[0];
    const second = own[1];
    if (!first) return [];
    return {
      weekday,
      start: first.start,
      end: own.at(-1)!.end,
      pause: second ? { start: first.end, end: second.start } : null,
    };
  });
}

export function toIntervals(days: DayHours[]): WorkingInterval[] {
  return days.flatMap(({ weekday, start, end, pause }) =>
    pause
      ? [
          { weekday, start, end: pause.start },
          { weekday, start: pause.end, end },
        ]
      : [{ weekday, start, end }],
  );
}

/** Null when the day makes sense, otherwise what is wrong with it. */
export function dayProblem({ start, end, pause }: DayHours): Message | null {
  if (start >= end) return 'Проверьте время: конец позже начала, перерыв внутри рабочего дня.';
  if (pause && !(start < pause.start && pause.start < pause.end && pause.end < end)) {
    return 'Проверьте время: конец позже начала, перерыв внутри рабочего дня.';
  }
  return null;
}
