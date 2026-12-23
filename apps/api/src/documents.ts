import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Diplomas and permits hold personal data. No route ever reads them: the administrator opens the
 * file on the server, or in private object storage once that replaces the disk.
 */
export interface DocumentStorage {
  save(name: string, content: Buffer): Promise<void>;
  read(name: string): Promise<Buffer>;
  remove(name: string): Promise<void>;
}

export function privateStorage(root: string): DocumentStorage {
  // Names are always a server-made UUID with a known extension.
  const file = (name: string) => path.join(root, name);
  return {
    async save(name, content) {
      await mkdir(root, { recursive: true, mode: 0o700 });
      await writeFile(file(name), content, { mode: 0o600 });
    },
    read: (name) => readFile(file(name)),
    remove: (name) => rm(file(name), { force: true }),
  };
}

const startsWith = (file: Buffer, bytes: string, at = 0) =>
  file.subarray(at, at + bytes.length).equals(Buffer.from(bytes, 'latin1'));

/** The type is read from the content itself, whatever the file was called. */
export function documentType(file: Buffer): 'pdf' | 'jpg' | 'png' | 'webp' | null {
  if (startsWith(file, '%PDF-')) return 'pdf';
  if (startsWith(file, '\xff\xd8\xff')) return 'jpg';
  if (startsWith(file, '\x89PNG\r\n\x1a\n')) return 'png';
  if (startsWith(file, 'RIFF') && startsWith(file, 'WEBP', 8)) return 'webp';
  return null;
}
