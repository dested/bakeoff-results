// Web: rasterize the verdict card DOM node with html-to-image (bundled at
// build time — no CDN) and download the PNG.
import { toPng } from "html-to-image";

export async function saveCardToDevice(node: HTMLElement | null, fileName: string): Promise<{ ok: boolean; dataUrl?: string }> {
  if (!node) return { ok: false };
  try {
    const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { ok: true, dataUrl };
  } catch (e) {
    console.warn("capture failed", e);
    return { ok: false };
  }
}
