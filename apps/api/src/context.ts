import type { Db } from './db';
import type { SmsSender } from './sms';

/** Everything the business logic needs from the outside world. Tests replace the clock and SMS. */
export interface Context {
  db: Db;
  sms: SmsSender;
  now: () => Date;
  codeSecret: string;
}
