/** Photos on a phone: the real camera and the real photo library. */
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

export interface Shot {
  dataUrl: string;
  alt?: string;
}
export type SceneHint = 'car' | 'home' | 'boat' | 'paper' | 'other';

async function shrink(uri: string, fallbackBase64?: string | null): Promise<string | null> {
  try {
    const out = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1400 } }], {
      compress: 0.6,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (out.base64) return 'data:image/jpeg;base64,' + out.base64;
  } catch {}
  return fallbackBase64 ? 'data:image/jpeg;base64,' + fallbackBase64 : null;
}

/** Opens the camera. Returns [] if the person backs out, or null if there is no camera to use. */
export async function takePhotos(_hint: SceneHint): Promise<Shot[] | null> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
    if (res.canceled) return [];
    const shots: Shot[] = [];
    for (const a of res.assets) {
      const dataUrl = await shrink(a.uri, a.base64);
      if (dataUrl) shots.push({ dataUrl });
    }
    return shots;
  } catch {
    return null;
  }
}

export async function pickPhotos(_opts: { capture?: boolean } = {}): Promise<Shot[]> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: true, selectionLimit: 6 });
    if (res.canceled) return [];
    const shots: Shot[] = [];
    for (const a of res.assets) {
      const dataUrl = await shrink(a.uri, a.base64);
      if (dataUrl) shots.push({ dataUrl });
    }
    return shots;
  } catch {
    return [];
  }
}

/** One camera shot at a time on a phone; the web stand-in can take several in a row. */
export const cameraTakesSeveral = false;
