import { z } from 'zod';

const schema = z.object({
	NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
	DATABASE_URL: z.string().min(1),
	PORT: z.coerce.number().default(3000),
	CODE_SECRET: z.string().min(32),
	WEB_ORIGINS: z.string().default('http://localhost:8081'),
	FILE_STORAGE: z.enum(['disk', 'database']).default('disk'),
	PHOTO_DIR: z.string().default('./data/photos'),
	DOCUMENT_DIR: z.string().default('./data/documents'),
	WEB_DIR: z.string().optional(),
	/** Opens the administrator page at /admin. Without it the page does not exist. */
	ADMIN_TOKEN: z.string().min(32).optional(),
	/**
	 * Turns the server into a demonstration: no SMS is sent, and this code signs in to any number.
	 * Never set it next to real people's data.
	 */
	DEMO_CODE: z
		.string()
		.trim()
		.regex(/^\d{6}$/, 'Must be exactly 6 digits')
		.optional(),
	/** Set to true only behind a reverse proxy, otherwise clients can fake their IP. */
	TRUST_PROXY: z.stringbool().default(false),
});
export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
	const parsed = schema.safeParse(source);
	if (!parsed.success) throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
	return parsed.data;
}
