import { z } from 'zod';

export const CHAT_PHRASES = {
	client: {
		question: 'Здравствуйте! У меня вопрос по записи.',
		late: 'Опаздываю на 10 минут',
		here: 'Я уже на месте',
		where: 'Как вас найти?',
		thanks: 'Спасибо!',
	},
	master: {
		hello: 'Здравствуйте! Чем могу помочь?',
		waiting: 'Хорошо, жду вас',
		earlier: 'Можете прийти на 10 минут раньше?',
		delayed: 'Задержусь на 10 минут',
		thank_you: 'Спасибо!',
	},
} as const;
export const chatSide = z.enum(['client', 'master']);
export type ChatSide = z.infer<typeof chatSide>;
export type PhraseCode = keyof (typeof CHAT_PHRASES)['client'] | keyof (typeof CHAT_PHRASES)['master'];
const PHRASE_TEXTS: Record<string, string> = { ...CHAT_PHRASES.client, ...CHAT_PHRASES.master };
export const phraseText = (code: string): string => PHRASE_TEXTS[code] ?? code;

export const chatMessage = z.object({
	id: z.int(),
	from: chatSide,
	phrase: z.string().nullable(),
	text: z.string().nullable(),
	sentAt: z.iso.datetime(),
});
export type ChatMessage = z.infer<typeof chatMessage>;

export const chatPeer = z.object({ id: z.uuid(), name: z.string(), rating: z.number().nullable() });

export const chatsResponse = z.object({
	items: z.array(z.object({ peer: chatPeer, last: chatMessage, unread: z.int() })),
});
export type ChatsResponse = z.infer<typeof chatsResponse>;

export const chatQuery = z.object({
	before: z.coerce.number<number>().int().positive().optional(),
});
export const chatResponse = z.object({
	peer: chatPeer,
	messages: z.array(chatMessage),
	hasOlder: z.boolean(),
	canWrite: z.boolean(),
	blockedByMe: z.boolean(),
});
export type ChatResponse = z.infer<typeof chatResponse>;

const base = { idempotencyKey: z.uuid() };
export const newMessageBody = z.union([
	z.object({ ...base, text: z.string().trim().min(1).max(500) }),
	z.object({ ...base, phrase: z.string().max(20) }),
]);
export type NewMessageBody = z.infer<typeof newMessageBody>;
export const blockChatBody = z.object({ blocked: z.boolean() });
export const readBody = z.object({ upTo: z.int().positive() });

export const COMPLAINT_TARGETS = ['master', 'work', 'review', 'client'] as const;
export const complaintBody = z.object({
	target: z.enum(COMPLAINT_TARGETS),
	targetId: z.uuid(),
	text: z.string().trim().min(5).max(1000),
});
export type ComplaintBody = z.infer<typeof complaintBody>;
