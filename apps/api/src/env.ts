import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(3000),
  /** Secret mixed into login code hashes. */
  CODE_SECRET: z.string().min(32),
  /** Comma-separated web origins allowed to call the API. */
  WEB_ORIGINS: z.string().default('http://localhost:8081'),
  /** Use `database` on a host that wipes the disk on restart. */
  FILE_STORAGE: z.enum(['disk', 'database']).default('disk'),
  /** Folder for uploaded photos. It must survive restarts and be part of backups. */
  PHOTO_DIR: z.string().default('./data/photos'),
  /** Folder for masters' diplomas and permits. Never served over HTTP; back it up encrypted. */
  DOCUMENT_DIR: z.string().default('./data/documents'),
  /** Folder with the web build of the app. When set, the server also serves the screens. */
  WEB_DIR: z.string().optional(),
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
