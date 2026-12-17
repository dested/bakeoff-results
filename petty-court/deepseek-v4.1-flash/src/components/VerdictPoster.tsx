import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { C, F } from '@/theme';
import type { CourtCase } from '@/lib/types';
import {
  activeTasks,
  caseCaption,
  formatShortDate,
  hash,
  sortCases,
  userVote,
} from '@/lib/engine';
import { CRIME_BY_ID, FRIENDS, personFirst } from '@/lib/cast';
import { BrandMark, JudgePigeon, SealMark, Wordmark } from './Brand';
import { Avatar } from './Avatar';
import { Button, Card, IconButton, Pill, Press, Stamp, T } from './ui';
import { Icon } from './Icon';
import { playSfx } from '@/lib/sfx';
import { haptic } from '@/lib/haptics';

function posterQuote(c: CourtCase, guilty: boolean): string {
  const first = c.accusedId === 'you' ? 'You' : personFirst(c.accusedId);
  const options = guilty
    ? [
        `The jury has spoken. ${first} should know better.`,
        'Guilty. The evidence was evidence-ing.',
        `Order in the group chat. ${first}, we need to talk.`,
        `The court has reviewed the ${c.charge.toLowerCase()} file. The court is not surprised.`,
      ]
    : [
        'Not guilty. The jury has spoken. The group chat has not.',
        `Cleared. ${first} is free to be like this. Again.`,
        'Innocent. This time.',
        'The people are free to go. Somebody still owes somebody a brunch.',
      ];
  return options[Math.floor(hash(`${c.id}:poster:${guilty}`) * options.length) % options.length];
}

export function posterCaption(c: CourtCase): string {
  const v = c.verdict;
  const guilty = !!v?.guilty;
  const tally = v ? ` (${v.yes}–${v.no})` : '';
  const base = `${guilty ? 'GUILTY' : 'NOT GUILTY'}: ${caseCaption(c)} — ${c.charge}${tally}.`;
  if (guilty && c.sentence) {
    return `${base} Sentenced to "${c.sentence.title}". Court of Petty Crimes, presided over by Judge Pigeon. #NoFryUnavenged`;
  }
  return `${base} Court of Petty Crimes, presided over by Judge Pigeon. #NoFryUnavenged`;
}

export const VerdictPoster = forwardRef<any, { c: CourtCase }>(function VerdictPoster({ c }, ref) {
  const guilty = !!c.verdict?.guilty;
  const v = c.verdict;
  const crime = CRIME_BY_ID[c.crimeId];
  const sentence = c.sentence;
  const firstTask = activeTasks(sentence)[0];
  const quote = posterQuote(c, guilty);
  const accent = guilty ? C.guilty : C.innocent;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: 316,
        backgroundColor: C.paper,
        borderWidth: 2.5,
        borderColor: C.ink,
        borderRadius: 22,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          backgroundColor: C.ink,
          paddingHorizontal: 14,
          paddingVertical: 11,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <BrandMark size={28} />
          <Wordmark size={19} color={C.paperLight} />
        </View>
        <Text style={[T.monoSmall, { color: C.butter, fontSize: 8 }]}>VERDICT POSTER</Text>
      </View>

      <View style={{ paddingHorizontal: 15, paddingTop: 13, paddingBottom: 13 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[T.monoSmall, { color: C.tomatoDark, fontSize: 8 }]}>NO. {c.caseNo} · COURT OF PETTY CRIMES</Text>
          <Text style={[T.monoSmall, { color: C.inkSoft, fontSize: 8 }]}>{formatShortDate(v?.at ?? c.closedAt ?? c.createdAt)}</Text>
        </View>

        <Text style={[T.serif, { fontSize: 23, lineHeight: 27, marginTop: 7 }]}>{caseCaption(c)}</Text>
        <Text style={[T.small, { fontFamily: F.bodyMedium, color: C.inkSoft, marginTop: 2 }]}>{c.charge}</Text>

        <View style={{ alignItems: 'center', marginVertical: 13 }}>
          <Stamp
            label={guilty ? 'GUILTY' : 'NOT GUILTY'}
            color={accent}
            fontSize={guilty ? 50 : 31}
            borderWidth={3.8}
            rotate="-5deg"
            style={{ alignSelf: 'center' }}
          />
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: C.card,
            borderWidth: 1.8,
            borderColor: C.ink,
            borderRadius: 14,
            paddingHorizontal: 10,
            paddingVertical: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            {c.juryIds.map((jid) => {
              const vote = jid === 'you' ? userVote(c) : c.votes.find((x) => x.jurorId === jid);
              const color = !vote ? C.inkFaint : vote.vote === 'guilty' ? C.guilty : C.innocent;
              return (
                <View
                  key={jid}
                  style={{
                    borderWidth: 2,
                    borderColor: color,
                    borderRadius: 99,
                    padding: 1.5,
                    backgroundColor: color,
                  }}
                >
                  <Avatar id={jid} size={23} />
                </View>
              );
            })}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[T.monoSmall, { fontSize: 7.5 }]}>JURY TALLY</Text>
            <Text style={{ fontFamily: F.display, fontSize: 20, lineHeight: 23, color: C.ink }}>
              {v ? `${v.yes}–${v.no}` : '—'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 11, gap: 4 }}>
          <View style={{ marginBottom: -2, marginLeft: -8 }}>
            <JudgePigeon size={68} />
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: C.butterTint,
              borderWidth: 1.8,
              borderColor: C.ink,
              borderRadius: 13,
              paddingHorizontal: 9,
              paddingVertical: 7,
              marginBottom: 3,
            }}
          >
            <Text style={[T.quote, { fontSize: 12.5, lineHeight: 16.5, color: C.ink }]}>“{quote}”</Text>
            <Text style={[T.monoSmall, { fontSize: 7.2, color: C.tomatoDark, marginTop: 3 }]}>
              — THE RIGHT HONOURABLE JUDGE PIGEON
            </Text>
          </View>
        </View>

        {guilty && sentence ? (
          <View style={{ marginTop: 10, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: C.ink, paddingTop: 8 }}>
            <Text style={[T.monoSmall, { color: C.tomatoDark, fontSize: 8 }]}>SENTENCED TO</Text>
            <Text style={[T.serif, { fontSize: 16, lineHeight: 20, marginTop: 2 }]}>{sentence.title}</Text>
            {firstTask ? (
              <Text style={[T.small, { fontSize: 11.5, lineHeight: 15.5, marginTop: 2, color: C.inkSoft }]} numberOfLines={2}>
                Includes: {firstTask.text}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={{ marginTop: 10, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: C.ink, paddingTop: 8 }}>
            <Text style={[T.quote, { fontSize: 14, lineHeight: 19, color: C.ink }]}>
              Cleared of all charges. Somebody still owes somebody a brunch.
            </Text>
          </View>
        )}
      </View>

      <View
        style={{
          backgroundColor: C.butter,
          borderTopWidth: 2,
          borderColor: C.ink,
          paddingHorizontal: 13,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontFamily: F.monoBold, fontSize: 8, letterSpacing: 0.9, color: C.ink }}>
          NO CRIME TOO SMALL. NO FRY UNAVENGED.
        </Text>
        <SealMark size={22} color={C.ink} accent={C.tomato} />
      </View>
    </View>
  );
});

export function ShareModal({
  visible,
  c,
  onClose,
}: {
  visible: boolean;
  c: CourtCase;
  onClose: () => void;
}) {
  const posterRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toastTimer = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      setBusy(false);
      setToast(null);
      setError(null);
    }
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [visible]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  };

  const makePoster = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const resultType = Platform.OS === 'web' ? 'data-uri' : 'tmpfile';
      const uri = await captureRef(posterRef as any, {
        format: 'png',
        quality: 1,
        result: resultType,
      } as any);
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = `misdemeanor-verdict-${c.caseNo}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        playSfx('page');
        haptic('success');
        showToast('Poster saved to your downloads.');
      } else {
        const available = await Sharing.isAvailableAsync();
        if (!available) throw new Error('sharing unavailable');
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Share your verdict',
          UTI: 'public.png',
        });
        playSfx('page');
        haptic('success');
        showToast('Poster ready to share.');
      }
    } catch {
      setError('The poster machine jammed. Give it another go.');
    } finally {
      setBusy(false);
    }
  };

  const copyCaption = async () => {
    try {
      await Clipboard.setStringAsync(posterCaption(c));
      playSfx('tap');
      haptic('success');
      showToast('Caption copied. Go start something.');
    } catch {
      setError('Clipboard said no. Rude.');
    }
  };

  if (!visible) return null;

  return (
    <View style={styles.overlay} testID="share-modal">
      <View style={styles.scrim} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, { padding: 0, maxHeight: '98%' }]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[T.mono, { color: C.tomatoDark }]}>VERDICT POSTER</Text>
                <Text style={[T.serif, { fontSize: 22, lineHeight: 26 }]}>The verdict is in. Post it.</Text>
              </View>
              <IconButton icon="close" onPress={onClose} testID="share-close" accessibilityLabel="Close poster" size={36} />
            </View>

            <View style={{ alignSelf: 'center', paddingRight: 4, paddingBottom: 4, marginBottom: 12 }}>
              <View
                style={{
                  position: 'absolute',
                  top: 4,
                  left: 4,
                  right: 0,
                  bottom: 0,
                  backgroundColor: C.ink,
                  borderRadius: 22,
                }}
              />
              <View style={{ borderRadius: 22, overflow: 'hidden' }}>
                <VerdictPoster ref={posterRef} c={c} />
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, paddingHorizontal: 2 }}>
              <Icon name="quote" size={14} color={C.inkSoft} />
              <Text style={[T.small, { flex: 1, fontSize: 12 }]} numberOfLines={2}>
                {posterCaption(c)}
              </Text>
            </View>

            <Button
              label={busy ? 'Making poster…' : Platform.OS === 'web' ? 'Download poster' : 'Share poster'}
              variant="primary"
              size="lg"
              icon={Platform.OS === 'web' ? 'download' : 'share'}
              onPress={makePoster}
              disabled={busy}
              sfx={null}
              testID="share-download"
            />
            <View style={{ height: 9 }} />
            <Button
              label="Copy caption"
              variant="paper"
              size="md"
              icon="copy"
              onPress={copyCaption}
              sfx={null}
              testID="share-copy"
            />

            {toast ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, justifyContent: 'center' }}>
                <Icon name="check" size={14} color={C.sageDeep} strokeWidth={2.6} />
                <Text testID="share-toast" style={[T.bodySemi, { color: C.sageDeep, fontSize: 13 }]}>
                  {toast}
                </Text>
              </View>
            ) : null}
            {error ? (
              <Text style={[T.bodySemi, { color: C.tomatoDark, fontSize: 13, marginTop: 10, textAlign: 'center' }]}>
                {error}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 90,
    elevation: 50,
    justifyContent: 'center',
  },
  scrim: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(28,23,18,0.6)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 18,
  },
  sheet: {
    backgroundColor: C.paperLight,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: C.ink,
    shadowColor: C.ink,
    shadowOffset: { width: 5, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 18,
    width: '100%',
    maxWidth: 410,
    alignSelf: 'center',
    overflow: 'hidden',
  },
});
