import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import CasePoster from '@/components/CasePoster';
import Icon from '@/components/icons';
import { Button, CourtBackdrop, Label, Paper } from '@/components/ui';
import { useCourt } from '@/core/store';
import { palette, fonts, radius, space } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';
import { useFilmBus } from '@/core/film';

export default function CardScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useCourt();
  const c = state.cases.find((x) => x.id === String(id));
  const posterRef = useRef<any>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const bus = useFilmBus();

  useEffect(() => {
    if (!bus?.active) return;
    bus.register('card', { back: () => router.back() });
    return () => bus.unregister('card');
  }, [bus, router]);

  if (!c) {
    return (
      <View style={styles.screen}>
        <CourtBackdrop />
        <View style={styles.center}>
          <Text style={styles.missing}>No verdict to print.</Text>
          <Button label="Back" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  const capture = async () => {
    setBusy(true);
    setStatus('Printing…');
    try {
      const uri = await captureRef(posterRef, {
        result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
        quality: 1,
      });
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = `${c.number}-${c.chargeTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setStatus('Saved to your downloads. Send it to the group chat.');
      } else {
        const Sharing = await import('expo-sharing');
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'The Docket',
            UTI: 'public.png',
          });
          setStatus('Sent into the world. Responsibly.');
        } else {
          setStatus('Sharing is not available on this device.');
        }
      }
      playSound('stamp', { volume: 0.9 });
      void haptic('success');
    } catch {
      setStatus('The printer jammed. Try again, or just screenshot the card.');
    }
    setBusy(false);
  };

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space(2), paddingBottom: space(10) },
        ]}
      >
        <View style={styles.head}>
          <Pressable onPress={() => router.back()} style={styles.back}>
            <Icon name="back" size={20} color={palette.paper} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Label color={palette.gold}>EXHIBIT · THE VERDICT CARD</Label>
            <Text style={styles.title}>WORTH SENDING</Text>
          </View>
        </View>

        <View style={styles.posterWrap}>
          <View ref={posterRef} collapsable={false}>
            <CasePoster c={c} meLook={state.me.look} meName={state.me.name} />
          </View>
        </View>

        <Paper style={styles.note} tone="dark">
          <Text style={styles.noteText}>
            The court has printed one (1) verdict card. It contains no names beyond this room, no
            addresses, and no photographs of the guilty. Send it to whoever is laughing.
          </Text>
        </Paper>

        {status ? <Text style={styles.status}>{status}</Text> : null}

        <View style={{ gap: space(2), marginTop: space(4) }}>
          <Button
            label={busy ? 'Printing…' : Platform.OS === 'web' ? 'Download the card' : 'Share the card'}
            icon="share"
            size="lg"
            full
            variant="gold"
            disabled={busy}
            onPress={capture}
          />
          <Button label="Back to the case" variant="ghost" full onPress={() => router.back()} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4) },
  missing: { fontFamily: fonts.body, color: palette.mute, fontSize: 15 },
  content: { paddingHorizontal: space(4), alignItems: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space(3), alignSelf: 'stretch' },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: palette.paper,
    lineHeight: 31,
  },
  posterWrap: { marginTop: space(5), transform: [{ rotate: '-1.4deg' }] },
  note: {
    marginTop: space(5),
    backgroundColor: palette.ink2,
    borderColor: palette.ink3,
    alignSelf: 'stretch',
  },
  noteText: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: palette.mute,
    lineHeight: 18,
  },
  status: {
    marginTop: space(3),
    fontFamily: fonts.bodySemi,
    fontSize: 12.5,
    color: palette.gold,
    textAlign: 'center',
  },
});
