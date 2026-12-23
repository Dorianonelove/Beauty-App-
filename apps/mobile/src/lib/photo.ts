import { UPLOAD_MAX_SIDE } from '@beauty/contract';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export interface PickedPhoto {
  /** For the preview on this phone. */
  uri: string;
  base64: string;
}

/** Opens the gallery and shrinks the photo before upload. Null when the person changed their mind. */
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > UPLOAD_MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: UPLOAD_MAX_SIDE } : { height: UPLOAD_MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error('The photo could not be encoded');
  // The web version returns a data URL, phones return bare base64.
  return { uri: saved.uri, base64: saved.base64.replace(/^data:[^,]*,/, '') };
}
