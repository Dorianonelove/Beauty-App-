export interface PushMessage {
	to: string;
	title: string;
	body: string;
	data: { url: string };
}

export interface PushSender {
	/** Returns the tokens that no longer lead to a device. */
	send(messages: PushMessage[]): Promise<string[]>;
}

const ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;

interface Ticket {
	status: 'ok' | 'error';
	details?: { error?: string };
}

/** Expo passes the messages on to Apple and Google. */
export const expoPush: PushSender = {
	async send(messages) {
		const dead: string[] = [];
		for (let start = 0; start < messages.length; start += BATCH) {
			const batch = messages.slice(start, start + BATCH);
			const res = await fetch(ENDPOINT, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(batch.map((m) => ({ ...m, sound: 'default', channelId: 'default' }))),
				signal: AbortSignal.timeout(15_000),
			});
			if (!res.ok) throw new Error(`Push service answered ${res.status}`);
			const { data } = (await res.json()) as { data: Ticket[] };
			data.forEach((ticket, i) => {
				if (ticket.details?.error === 'DeviceNotRegistered') dead.push(batch[i]!.to);
			});
		}
		return dead;
	},
};
