// The browser version: draw the same view to a PNG, then use the share sheet if the browser
// has one, or save the file if it does not. Never a dead end.
import type { RefObject } from 'react';
import type { ViewRef } from '@/ui/layout';
import { toBlob } from 'html-to-image';

export type ShareResult = { ok: boolean; how: 'shared' | 'saved' | 'failed'; preview?: string };

export async function shareView(ref: RefObject<ViewRef | null>, name: string): Promise<ShareResult> {
  try {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return { ok: false, how: 'failed' };
    const blob = await toBlob(node, { pixelRatio: 3, cacheBust: false });
    if (!blob) return { ok: false, how: 'failed' };
    const file = new File([blob], `${name}.png`, { type: 'image/png' });
    const nav: any = navigator;
    if (nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'Tiny Claims verdict' });
        return { ok: true, how: 'shared' };
      } catch (e: any) {
        if (e && e.name === 'AbortError') return { ok: true, how: 'shared' };
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return { ok: true, how: 'saved', preview: url };
  } catch {
    return { ok: false, how: 'failed' };
  }
}
