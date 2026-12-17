// Turning a view into a picture and handing it to the share sheet (iPhone / Android).
import type { RefObject } from 'react';
import type { ViewRef } from '@/ui/layout';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

export type ShareResult = { ok: boolean; how: 'shared' | 'saved' | 'failed'; preview?: string };

export async function shareView(ref: RefObject<ViewRef | null>, _name: string): Promise<ShareResult> {
  try {
    if (!ref.current) return { ok: false, how: 'failed' };
    const uri = await captureRef(ref as any, { format: 'png', quality: 1, result: 'tmpfile' });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share the verdict' });
      return { ok: true, how: 'shared', preview: uri };
    }
    return { ok: false, how: 'failed', preview: uri };
  } catch {
    return { ok: false, how: 'failed' };
  }
}
