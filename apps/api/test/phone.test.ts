import { phone } from '@beauty/contract';
import { describe, expect, it } from 'vitest';

describe('phone', () => {
  it('accepts numbers of different lengths in E.164', () => {
    for (const value of ['+38267123456', '+298201234', '+79991234567', '+12015550123'])
      expect([value, phone.safeParse(value).success]).toEqual([value, true]);
  });

  it('rejects a wrong length, an unknown code and a domestic zero', () => {
    for (const value of ['+3826712', '+99912345678', '+382067123456', '067123456', '+7999123456789'])
      expect([value, phone.safeParse(value).success]).toEqual([value, false]);
  });
});
