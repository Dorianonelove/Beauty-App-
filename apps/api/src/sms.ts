import type { Env } from './env';

export interface SmsSender {
  sendLoginCode(phone: string, code: string): Promise<void>;
}

/** Development only: prints the code instead of sending it. */
export const consoleSms: SmsSender = {
  async sendLoginCode(phone, code) {
    console.log(`[sms] ${phone}: ${code}`);
  },
};

const silentSms: SmsSender = { sendLoginCode: async () => {} };

/** The SMS provider depends on the launch country, so production refuses to start without one. */
export function createSmsSender(env: Pick<Env, 'NODE_ENV' | 'DEMO_CODE'>): SmsSender {
  if (env.DEMO_CODE) return silentSms;
  if (env.NODE_ENV === 'production')
    throw new Error('No SMS provider configured: implement SmsSender in src/sms.ts');
  return consoleSms;
}
