/**
 * Web: the picker hands back the original file as a data/blob URL (often several MB), which would
 * blow the localStorage budget. Redraw it at most 720px on the long side as a JPEG (~60–120 KB).
 */
export async function shrinkPhoto(uri: string, max = 720): Promise<string> {
  try {
    const img = new Image();
    img.decoding = 'async';
    const loaded = new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('load'));
    });
    img.src = uri;
    await loaded;
    const k = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return uri;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return uri;
  }
}
