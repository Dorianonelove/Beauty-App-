const two = (n: number) => String(n).padStart(2, '0');

/** Messages are read by the phone's own clock, unlike visits, which live by the master's city. */
export const localDateOf = (at: Date): string =>
  `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
export const localTimeOf = (at: Date): string => `${two(at.getHours())}:${two(at.getMinutes())}`;
