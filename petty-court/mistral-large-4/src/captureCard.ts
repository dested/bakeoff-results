// Native (Expo Go): capture the verdict card with react-native-view-shot, save
// to the cache and open the share sheet.
import { captureRef } from "react-native-view-shot";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

export async function saveCardToDevice(node: number | null, fileName: string): Promise<{ ok: boolean; uri?: string }> {
  if (!node) return { ok: false };
  try {
    const uri = await captureRef(node, { format: "png", quality: 1, result: "tmpfile" });
    const dest = `${(FileSystem.cacheDirectory ?? "")}${fileName}`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(dest, { mimeType: "image/png", dialogTitle: "Verdict — Petty Court" });
    }
    return { ok: true, uri: dest };
  } catch (e) {
    console.warn("capture failed", e);
    return { ok: false };
  }
}
