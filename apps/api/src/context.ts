import type { Db } from './db';
import type { DocumentStorage } from './documents';
import type { PhotoStorage } from './photos';
import type { PushSender } from './push';
import type { SmsSender } from './sms';

export interface Context {
	db: Db;
	sms: SmsSender;
	push: PushSender;
	photos: PhotoStorage;
	documents: DocumentStorage;
	now: () => Date;
	codeSecret: string;
	adminToken?: string | undefined;
	demoCode?: string | undefined;
}
