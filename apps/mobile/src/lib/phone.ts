/** Where numbers without a country code belong: the first city is in Montenegro. */
const HOME_CODE = '382';

/**
 * Accepts a phone the way people type it: with "+", with "00", or in the domestic form with a
 * leading zero. Returns E.164, or null while the number is incomplete.
 */
export function normalizePhone(input: string): string | null {
  const text = input.trim();
  let digits = text.replace(/\D/g, '');
  if (!text.startsWith('+')) {
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.startsWith('0')) digits = HOME_CODE + digits.slice(1);
  }
  const phone = `+${digits}`;
  return /^\+[1-9]\d{9,14}$/.test(phone) ? phone : null;
}
