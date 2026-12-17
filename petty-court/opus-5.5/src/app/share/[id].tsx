import type { HostRef, ScrollRef } from '@/film/targets';
import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, PixelRatio, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { Icon } from '@/art/Icons';
import { sfx } from '@/audio/sfx';
import { caseNo, nameOf } from '@/engine/text';
import { useWorld } from '@/store/store';
import { flashScreen, haptic } from '@/ui/feedback';
import { IconBtn } from '@/ui/IconBtn';
import { Btn, PopIn, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';
import { VerdictCard } from '@/ui/VerdictCard';
import { RecordCard } from '@/ui/RecordCard';
import { PEOPLE } from '@/data/people';
import { summarize } from '@/engine/record';
import type { PersonId } from '@/engine/types';

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useWorld();
  // `rec-<person>` shares a rap sheet instead of a verdict
  const recPid = id?.startsWith('rec-') ? (id.slice(4) as PersonId) : null;
  const rec = recPid && PEOPLE[recPid] ? summarize(w, recPid) : null;
  const c = rec ? null : w.cases.find((x) => x.id === id);
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const cardRef = useRef<HostRef>(null);
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // develop the picture as soon as the card is on screen
  useEffect(() => {
    const t = setTimeout(() => {
      if (!c && !rec) return;
      if (!img && !busy) make();
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!c && !rec) return null;
  const cardW = W - 40;

  const make = async (): Promise<string | null> => {
    if (!cardRef.current || (!c && !rec)) return null;
    setBusy(true);
    try {
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
        // native measures in points and renders at device scale; aim for 1080 px either way
        width: Platform.OS === 'web' ? 1080 : 1080 / PixelRatio.get(),
        height: Platform.OS === 'web' ? 1350 : 1350 / PixelRatio.get(),
      });
      sfx('stamp');
      flashScreen(200);
      haptic('success');
      setImg(uri);
      return uri;
    } catch {
      setNote('The court photographer fainted. Try again.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const uri = img ?? (await make());
    if (!uri) return;
    const fname = rec ? `roo-court-record-${nameOf(rec.pid).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png` : `roo-court-${caseNo(c!.no).replace('No. ', '')}.png`;
    if (Platform.OS === 'web') {
      try {
        const blob = await (await fetch(uri)).blob();
        const file = new File([blob], fname, { type: 'image/png' });
        const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
        if (nav.share && nav.canShare?.({ files: [file] })) {
          await nav.share({ files: [file], title: rec ? 'Roo Court rap sheet' : 'Roo Court verdict' });
          return;
        }
      } catch {}
      download(uri, fname);
      setNote('Saved. Drop it in the group chat.');
      return;
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: rec ? 'Send the rap sheet' : 'Send the verdict' });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.paper2, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 12 }}>
        <IconBtn name="close" filmId="share-close" onPress={() => (router.canGoBack() ? router.back() : router.replace(c ? `/case/${c.id}` : '/record'))} />
        <View style={{ flex: 1 }}>
          <Txt v="display" size={20}>
            For the group chat
          </Txt>
          <Txt v="ui" size={13} color={C.ink2}>
            {c ? `${nameOf(c.plaintiff)} v. ${nameOf(c.defendant)} · ${caseNo(c.no)}` : rec!.pid === 'you' ? 'Your rap sheet' : `${nameOf(rec!.pid)}'s rap sheet`}
          </Txt>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        <View style={{ transform: [{ rotate: img ? '-1.5deg' : '0deg' }] }}>
          {img ? (
            <PopIn>
              <View style={{ borderWidth: 3, borderColor: C.ink, borderRadius: 14, overflow: 'hidden', backgroundColor: C.white }}>
                <Image source={{ uri: img }} style={{ width: cardW - 6, height: (cardW - 6) * 1.25 }} />
              </View>
            </PopIn>
          ) : (
            c ? <VerdictCard ref={cardRef} c={c} width={cardW} /> : <RecordCard ref={cardRef} s={rec!} width={cardW} />
          )}
        </View>
        {img ? (
          <Txt v="bold" size={13} color={C.ink2} center style={{ marginTop: 12 }}>
            1080 × 1350 · made in court, just now
          </Txt>
        ) : null}
        {note ? (
          <Txt v="bold" size={14} color={C.greenDeep} center style={{ marginTop: 8 }}>
            {note}
          </Txt>
        ) : null}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: insets.bottom + 16, flexDirection: 'row', gap: 10, backgroundColor: C.paper2 }}>
        {busy ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, flexDirection: 'row', gap: 10 }}>
            <ActivityIndicator color={C.ink} />
            <Txt v="black" size={15} color={C.ink2}>
              Developing the picture…
            </Txt>
          </View>
        ) : !img ? (
          <Btn label="Make the picture" icon={<Icon name="sparkle" size={20} color={C.ink} />} size="lg" color={C.mustard} full style={{ flex: 1 }} filmId="make-picture" onPress={make} />
        ) : (
          <>
            <Btn
              label="Send it"
              icon={<Icon name={Platform.OS === 'web' ? 'download' : 'share'} size={20} color={C.ink} />}
              size="lg"
              color={C.mustard}
              full
              style={{ flex: 1 }}
              filmId="share-now"
              onPress={share}
            />
            <Btn label="Done" size="lg" color={C.card} full style={{ flex: 0.6 }} filmId="share-done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </>
        )}
      </View>
    </View>
  );
}

function download(uri: string, name: string) {
  try {
    const a = document.createElement('a');
    a.href = uri;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {}
}
