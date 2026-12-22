export interface SmsSender {
  sendLoginCode(phone: string, code: string): Promise<void>;
}

/** Development only: prints the code instead of sending it. */
export const consoleSms: SmsSender = {
  async sendLoginCode(phone, code) {
    console.log(`[sms] ${phone}: ${code}`);
  },
};

/** The SMS provider depends on the launch country, so production refuses to start without one. */
export function createSmsSender(nodeEnv: string): SmsSender {
  if (nodeEnv === 'production')
    throw new Error('No SMS provider configured: implement SmsSender in src/sms.ts');
  return consoleSms;
}
