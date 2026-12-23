import type { Db } from './db';
import type { DocumentStorage } from './documents';
import type { PhotoStorage } from './photos';
import type { SmsSender } from './sms';

/** Everything the business logic needs from the outside world. Tests replace the clock and SMS. */
export interface Context {
  db: Db;
  sms: SmsSender;
  photos: PhotoStorage;
  documents: DocumentStorage;
  now: () => Date;
  codeSecret: string;
  /** Demonstration only: the code that signs in to any number. */
  demoCode?: string | undefined;
}
