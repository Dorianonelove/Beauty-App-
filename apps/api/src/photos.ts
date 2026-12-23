import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { AppError } from './errors';

export type PhotoSize = 'large' | 'small';
const SIDE: Record<PhotoSize, number> = { large: 1280, small: 480 };

/**
 * Where photo files live. The disk version suits one server; object storage in the launch country
 * can replace it by implementing the same three methods.
 */
export interface PhotoStorage {
  save(key: string, size: PhotoSize, jpeg: Buffer): Promise<void>;
  /** Null when there is no such file. */
  read(key: string, size: PhotoSize): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

export function diskStorage(root: string): PhotoStorage {
  // Two-letter subfolders keep any single folder small. Keys are always UUIDs made by the server.
  const folder = (key: string) => path.join(root, key.slice(0, 2), key);
  return {
    async save(key, size, jpeg) {
      await mkdir(folder(key), { recursive: true });
      await writeFile(path.join(folder(key), `${size}.jpg`), jpeg);
    },
    async read(key, size) {
      try {
        return await readFile(path.join(folder(key), `${size}.jpg`));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async remove(key) {
      await rm(folder(key), { recursive: true, force: true });
    },
  };
}

export interface ProcessedPhoto {
  large: Buffer;
  small: Buffer;
  width: number;
  height: number;
}

/**
 * Decodes and re-encodes the picture. This proves it really is an image, and drops the metadata:
 * phones write the exact place of the shot there, which for many masters is their home.
 */
export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  try {
    const source = sharp(input, { limitInputPixels: 50_000_000, failOn: 'error' });
    const { format } = await source.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error(`Unsupported format: ${format}`);
    const render = (size: PhotoSize) =>
      source
        .clone()
        .rotate()
        .resize({ width: SIDE[size], height: SIDE[size], fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
    const [large, small] = await Promise.all([render('large'), render('small')]);
    return { large: large.data, small: small.data, width: large.info.width, height: large.info.height };
  } catch (error) {
    throw new AppError('photo_invalid', error instanceof Error ? error.message : undefined);
  }
}
