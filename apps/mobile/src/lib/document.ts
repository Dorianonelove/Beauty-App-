import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

/** The server takes files up to about 6 MB. */
const MAX_BYTES = 6_000_000;

export type PickedDocument = { base64: string } | 'too-big' | null;

/** Opens the files of the phone. Null when the person changed their mind. */
export async function pickDocument(): Promise<PickedDocument> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    copyToCacheDirectory: true,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  if ((asset.size ?? 0) > MAX_BYTES) return 'too-big';
  if (Platform.OS === 'web') return { base64: await readInBrowser(asset.file!) };
  return { base64: await new File(asset.uri).base64() };
}

const readInBrowser = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(reader.error ?? new Error('The file could not be read'));
    reader.readAsDataURL(file);
  });
