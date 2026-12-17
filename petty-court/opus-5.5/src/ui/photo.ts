import { File, Paths } from 'expo-file-system';

/**
 * Native: the picker hands back a file in the Caches folder, which iOS may clear. Copy it into the
 * app's documents so the evidence survives. Falls back to the original uri if anything goes wrong.
 */
export async function shrinkPhoto(uri: string): Promise<string> {
  try {
    if (!uri.startsWith('file:')) return uri;
    const src = new File(uri);
    const dest = new File(Paths.document, `evidence-${Date.now().toString(36)}${src.extension || '.jpg'}`);
    await src.copy(dest);
    return dest.exists ? dest.uri : uri;
  } catch {
    return uri;
  }
}
