import type { ErrorCode } from '@beauty/contract';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
const TIMEOUT_MS = 15_000;

export const photoUrl = (path: string): string => API_URL + path;

/** The number goes after "#", so it stays on the device and only fills in the form. */
export const accountDeletionUrl = (phone: string): string =>
	`${API_URL}/delete-account#phone=${encodeURIComponent(phone)}`;

/** `network` means the server's answer is unknown: the request may or may not have been applied. */
export type ApiErrorCode = ErrorCode | 'network';

export class ApiError extends Error {
	readonly code: ApiErrorCode;
	constructor(code: ApiErrorCode) {
		super(code);
		this.name = 'ApiError';
		this.code = code;
	}
}

let token: string | null = null;
let onSessionLost: () => void = () => {};

export function setApiToken(value: string | null): void {
	token = value;
}
export function setSessionLostHandler(handler: () => void): void {
	onSessionLost = handler;
}

type Query = Record<string, string | number | boolean | readonly string[] | undefined>;

function queryString(query: Query): string {
	const pairs = Object.entries(query).flatMap(([key, value]) =>
		value === undefined || value === ''
			? []
			: [value].flat().map((v) => `${key}=${encodeURIComponent(String(v))}`),
	);
	return pairs.length ? `?${pairs.join('&')}` : '';
}

async function request<T>(method: string, path: string, body?: object): Promise<T> {
	const sentToken = token;
	const abort = new AbortController();
	const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
	let status: number;
	let json: unknown;
	try {
		const res = await fetch(`${API_URL}/v1${path}`, {
			method,
			signal: abort.signal,
			headers: {
				...(body ? { 'content-type': 'application/json' } : {}),
				...(sentToken ? { authorization: `Bearer ${sentToken}` } : {}),
			},
			...(body ? { body: JSON.stringify(body) } : {}),
		});
		status = res.status;
		json = await res.json();
	} catch {
		throw new ApiError('network');
	} finally {
		clearTimeout(timer);
	}
	if (status >= 200 && status < 300) return json as T;
	const code = (json as { error?: { code?: ErrorCode } } | null)?.error?.code ?? 'internal';
	if (code === 'unauthorized' && sentToken && sentToken === token) onSessionLost();
	throw new ApiError(code);
}

export const api = {
	get: <T>(path: string, query: Query = {}) => request<T>('GET', path + queryString(query)),
	post: <T>(path: string, body?: object) => request<T>('POST', path, body),
	put: <T>(path: string, body?: object) => request<T>('PUT', path, body),
	patch: <T>(path: string, body: object) => request<T>('PATCH', path, body),
	delete: <T>(path: string) => request<T>('DELETE', path),
};
