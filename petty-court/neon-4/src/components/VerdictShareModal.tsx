import React, { useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { getFriend } from '../data/friends';
import { CourtCase } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { CourtSeal } from './CourtSeal';
import { FriendAvatar } from './FriendAvatar';
import { Stamp } from './Stamp';
import { TactileButton } from './TactileButton';

export type CardTheme = 'summons' | 'gazette' | 'broadcast';

interface VerdictShareModalProps {
  visible: boolean;
  courtCase: CourtCase;
  onClose: () => void;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function buildWebShareCanvas(
  courtCase: CourtCase,
  theme: CardTheme,
  topQuote: string,
  topJurorName: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1125;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const defendant = getFriend(courtCase.defendantId);
  const plaintiff = getFriend(courtCase.plaintiffId);
  const guiltyCount = courtCase.juryVotes.filter((v) => v.vote === 'GUILTY').length;
  const notGuiltyCount = courtCase.juryVotes.length - guiltyCount;
  const isGuilty = courtCase.verdict === 'GUILTY';

  const bg =
    theme === 'broadcast' ? '#16110E' : theme === 'gazette' ? '#F5F2E8' : '#F6F0E1';
  const cardBg =
    theme === 'broadcast' ? '#241B16' : '#FCF9F2';
  const ink = theme === 'broadcast' ? '#FBF5E6' : '#1C1613';
  const accent = isGuilty ? '#C8322B' : '#1F7A6E';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1125);

  // Outer frame
  ctx.strokeStyle = theme === 'broadcast' ? '#D4A037' : '#1C1613';
  ctx.lineWidth = 10;
  ctx.strokeRect(32, 32, 836, 1061);
  ctx.strokeStyle = '#D4A037';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 804, 1029);

  // Masthead
  ctx.fillStyle = accent;
  ctx.fillRect(48, 48, 804, 116);
  ctx.fillStyle = '#FCF9F2';
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center';
  const masthead =
    theme === 'gazette'
      ? 'THE PETTY GAZETTE'
      : theme === 'broadcast'
        ? 'SO SUE ME • LIVE VERDICT'
        : 'SO SUE ME • COURT OF PETTY CLAIMS';
  ctx.fillText(masthead, 450, 112);
  ctx.font = '700 20px monospace';
  ctx.fillText(`${courtCase.caseNumber}  •  ${courtCase.codeSection}`, 450, 146);

  // Headline
  ctx.fillStyle = ink;
  ctx.font = '900 40px Georgia, serif';
  const headline = `${plaintiff.name.toUpperCase()} v. ${defendant.name.toUpperCase()}`;
  ctx.fillText(headline, 450, 232);

  // Charge title
  ctx.font = '700 30px Georgia, serif';
  const titleLines = wrapLines(ctx, `“${courtCase.title}”`, 740).slice(0, 3);
  titleLines.forEach((l, i) => ctx.fillText(l, 450, 290 + i * 40));

  // Big rotated verdict stamp
  ctx.save();
  ctx.translate(450, 485);
  ctx.rotate(isGuilty ? -0.09 : 0.08);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 9;
  ctx.fillStyle = isGuilty ? 'rgba(200,50,43,0.12)' : 'rgba(31,122,110,0.12)';
  ctx.fillRect(-230, -56, 460, 112);
  ctx.strokeRect(-230, -56, 460, 112);
  ctx.fillStyle = accent;
  ctx.font = '900 62px monospace';
  const stampText =
    courtCase.status === 'SERVED'
      ? 'SERVED ✓'
      : courtCase.appeal?.outcome === 'BACKFIRED'
        ? 'BACKFIRED!'
        : isGuilty
          ? 'GUILTY!'
          : 'NOT GUILTY!';
  ctx.fillText(stampText, 0, 22);
  ctx.restore();

  // Vote tally pill
  ctx.fillStyle = cardBg;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.fillRect(96, 595, 708, 66);
  ctx.strokeRect(96, 595, 708, 66);
  ctx.fillStyle = ink;
  ctx.font = '700 26px monospace';
  ctx.fillText(`JURY SPLIT:  ${guiltyCount} GUILTY  —  ${notGuiltyCount} NOT GUILTY`, 450, 637);

  // Top Jury Quote
  ctx.fillStyle = theme === 'broadcast' ? '#F4C95D' : '#C8322B';
  ctx.font = '700 20px monospace';
  ctx.fillText(`BEST JURY QUOTE • ${topJurorName.toUpperCase()}`, 450, 718);
  ctx.fillStyle = ink;
  ctx.font = 'italic 700 28px Georgia, serif';
  wrapLines(ctx, `“${topQuote}”`, 720)
    .slice(0, 3)
    .forEach((l, i) => ctx.fillText(l, 450, 760 + i * 36));

  // Sentence Box
  ctx.fillStyle = theme === 'broadcast' ? '#2E221B' : '#FCF2B8';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.fillRect(88, 872, 724, 152);
  ctx.strokeRect(88, 872, 724, 152);
  ctx.fillStyle = accent;
  ctx.font = '700 20px monospace';
  ctx.fillText(isGuilty ? 'OFFICIAL COURT-ORDERED SENTENCE' : 'COURT RULING', 450, 910);
  ctx.fillStyle = ink;
  ctx.font = '700 26px Georgia, serif';
  const sentenceStr =
    courtCase.sentence ||
    (isGuilty ? courtCase.requestedSentence : `${defendant.name} walks free with snacks intact.`);
  wrapLines(ctx, sentenceStr, 670)
    .slice(0, 2)
    .forEach((l, i) => ctx.fillText(l, 450, 954 + i * 36));

  ctx.fillStyle = theme === 'broadcast' ? '#B9A999' : '#7E7065';
  ctx.font = '700 18px monospace';
  ctx.fillText('MADE IN SO SUE ME • PETTY CLAIMS COURT', 450, 1062);

  return canvas;
}

export const VerdictShareModal: React.FC<VerdictShareModalProps> = ({
  visible,
  courtCase,
  onClose,
}) => {
  const [theme, setTheme] = useState<CardTheme>('summons');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const cardRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const defendant = getFriend(courtCase.defendantId);
  const plaintiff = getFriend(courtCase.plaintiffId);
  const guiltyCount = courtCase.juryVotes.filter((v) => v.vote === 'GUILTY').length;
  const notGuiltyCount = courtCase.juryVotes.length - guiltyCount;
  const isGuilty = courtCase.verdict === 'GUILTY';

  const bestVote =
    courtCase.juryVotes.find((v) => v.revealed && v.comment.length > 10) ??
    courtCase.juryVotes[0];
  const topJurorName = bestVote ? getFriend(bestVote.jurorId).name : 'The Jury';
  const topQuote = bestVote?.comment || 'Exhibit A spoke for itself.';

  const handleSaveOrShare = async () => {
    playSound('shutter', 0.85);
    triggerHaptic('success');

    if (Platform.OS === 'web') {
      const canvas = buildWebShareCanvas(courtCase, theme, topQuote, topJurorName);
      if (canvas) {
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `so-sue-me-${courtCase.id}.png`;
          link.href = dataUrl;
          link.click();
          setStatusMsg('Saved PNG verdict card — ready for the group chat!');
        } catch {
          setStatusMsg('Verdict card rendered & ready!');
        }
      }
      return;
    }

    // Native iOS Expo Go sharing via view-shot + expo-sharing
    try {
      if (cardRef.current) {
        const uri = await captureRef(cardRef as never, {
          format: 'png',
          quality: 1,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Drop this verdict in the group chat',
          });
        }
        setStatusMsg('Shared to your apps!');
      }
    } catch {
      setStatusMsg('Take a quick screenshot to drop in the group chat!');
    }
  };

  const handleCopyWeb = async () => {
    playSound('tap');
    triggerHaptic('light');
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      const canvas = buildWebShareCanvas(courtCase, theme, topQuote, topJurorName);
      if (canvas && typeof ClipboardItem !== 'undefined') {
        canvas.toBlob(async (blob) => {
          if (!blob) return;
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            setStatusMsg('Copied PNG image to clipboard!');
          } catch {
            setStatusMsg('Copied summary — tap Save PNG to download image!');
          }
        });
        return;
      }
    }
    setStatusMsg('Ready to share!');
  };

  const isDark = theme === 'broadcast';
  const isGazette = theme === 'gazette';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topBar}>
            <View>
              <Text style={styles.kicker}>GROUP-CHAT PRESS STUDIO</Text>
              <Text style={styles.heading}>Verdict Card</Text>
            </View>
            <Pressable
              testID="share-close-btn"
              onPress={() => {
                playSound('tap');
                setStatusMsg(null);
                onClose();
              }}
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>DONE</Text>
            </Pressable>
          </View>

          {/* 3 Switchable Card Themes */}
          <View style={styles.themeRow}>
            {(
              [
                { id: 'summons', label: 'Summons' },
                { id: 'gazette', label: 'The Gazette' },
                { id: 'broadcast', label: 'Court TV' },
              ] as { id: CardTheme; label: string }[]
            ).map((t) => {
              const active = theme === t.id;
              return (
                <Pressable
                  key={t.id}
                  testID={`share-theme-${t.id}`}
                  onPress={() => {
                    playSound('paper');
                    triggerHaptic('selection');
                    setTheme(t.id);
                    setStatusMsg(null);
                  }}
                  style={[styles.themePill, active && styles.themePillActive]}
                >
                  <Text style={[styles.themeText, active && styles.themeTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Live Group-Chat Share Card Preview */}
          <ScrollView showsVerticalScrollIndicator={false}>
            <View
              ref={cardRef}
              collapsable={false}
              style={[
                styles.poster,
                isDark && styles.posterDark,
                isGazette && styles.posterGazette,
              ]}
            >
              {/* Masthead */}
              <View
                style={[
                  styles.masthead,
                  isGazette && styles.mastheadGazette,
                  isDark && styles.mastheadDark,
                ]}
              >
                <CourtSeal size={34} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.mastTitle,
                      isGazette && { color: Colors.ink, fontSize: 16 },
                    ]}
                  >
                    {isGazette
                      ? 'THE PETTY GAZETTE'
                      : isDark
                        ? 'SO SUE ME • PRIME-TIME'
                        : 'SO SUE ME • OFFICIAL VERDICT'}
                  </Text>
                  <Text
                    style={[
                      styles.mastSub,
                      isGazette && { color: Colors.crimson },
                    ]}
                  >
                    {courtCase.caseNumber} • {courtCase.codeSection}
                    {isGazette ? ' • EXTRA! EXTRA!' : ''}
                  </Text>
                </View>
              </View>

              {/* Defendant + Stamp Hero */}
              <View style={styles.posterHero}>
                <FriendAvatar
                  friendId={defendant.id}
                  size={74}
                  expression={isGuilty ? 'shocked' : 'laughing'}
                  mugshot
                  borderColor={isDark ? Colors.studioGold : Colors.ink}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.vsLine, isDark && { color: Colors.studioGold }]}>
                    {plaintiff.name.toUpperCase()} v. {defendant.name.toUpperCase()}
                  </Text>
                  <Text style={[styles.posterCharge, isDark && { color: Colors.studioCream }]}>
                    {courtCase.title}
                  </Text>
                </View>
              </View>

              <View style={styles.stampCenter}>
                <Stamp
                  label={
                    courtCase.status === 'SERVED'
                      ? 'SENTENCE SERVED ✓'
                      : courtCase.appeal?.outcome === 'BACKFIRED'
                        ? 'APPEAL BACKFIRED!'
                        : isGuilty
                          ? 'GUILTY!'
                          : 'NOT GUILTY!'
                  }
                  variant={
                    courtCase.status === 'SERVED'
                      ? 'teal'
                      : isGuilty
                        ? 'crimson'
                        : 'teal'
                  }
                  size="lg"
                  rotate={-5}
                />
              </View>

              {/* Jury split & best quote */}
              <View style={[styles.quotePanel, isDark && styles.quotePanelDark]}>
                <Text style={[styles.splitMini, isDark && { color: Colors.studioGold }]}>
                  JURY VOTE: {guiltyCount} GUILTY — {notGuiltyCount} NOT GUILTY
                </Text>
                <Text style={[styles.quoteBody, isDark && { color: Colors.studioCream }]}>
                  “{topQuote}”
                </Text>
                <Text style={[styles.quoteBy, isDark && { color: '#BFA995' }]}>
                  — {topJurorName}, Juror
                </Text>
              </View>

              {/* Sentence Banner */}
              <View style={[styles.sentenceBanner, isDark && styles.sentenceBannerDark]}>
                <Text style={styles.sentenceBannerLabel}>
                  {isGuilty ? 'COURT-ORDERED SENTENCE' : 'VERDICT RULING'}
                </Text>
                <Text style={[styles.sentenceBannerText, isDark && { color: Colors.studioCream }]}>
                  {courtCase.sentence ||
                    (isGuilty
                      ? courtCase.requestedSentence
                      : `${defendant.name} walks free with snacks intact.`)}
                </Text>
              </View>

              <Text style={[styles.footerCredit, isDark && { color: '#9E8C7B' }]}>
                SO SUE ME • COURT OF PETTY CLAIMS
              </Text>
            </View>
          </ScrollView>

          {statusMsg && (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{statusMsg}</Text>
            </View>
          )}

          <View style={styles.ctaRow}>
            <TactileButton
              testID="share-save-btn"
              label={Platform.OS === 'web' ? 'SAVE PNG IMAGE' : 'SHARE TO GROUP CHAT'}
              variant="crimson"
              sound="shutter"
              haptic="success"
              onPress={() => void handleSaveOrShare()}
              style={{ flex: 1 }}
            />
            {Platform.OS === 'web' && (
              <TactileButton
                label="COPY"
                variant="parchment"
                onPress={() => void handleCopyWeb()}
                style={{ width: 92 }}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 13, 10, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.parchment,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 3,
    borderColor: Colors.ink,
    padding: 16,
    paddingBottom: 26,
    gap: 11,
    maxHeight: '92%',
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1.2,
  },
  heading: {
    fontFamily: Fonts.displayBlack,
    fontSize: 22,
    color: Colors.ink,
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  closeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
    alignItems: 'center',
  },
  themePillActive: {
    backgroundColor: Colors.ink,
  },
  themeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  themeTextActive: {
    color: Colors.highlighter,
  },
  poster: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 3,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 14,
    gap: 11,
  },
  posterDark: {
    backgroundColor: Colors.studioBg,
    borderColor: Colors.brass,
  },
  posterGazette: {
    backgroundColor: '#F4EFE1',
    borderColor: Colors.ink,
  },
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.crimson,
    padding: 10,
    borderRadius: 8,
  },
  mastheadGazette: {
    backgroundColor: 'transparent',
    borderBottomWidth: 3,
    borderTopWidth: 2,
    borderColor: Colors.ink,
    borderRadius: 0,
    paddingHorizontal: 2,
  },
  mastheadDark: {
    backgroundColor: Colors.studioSurface,
    borderWidth: 1.5,
    borderColor: Colors.studioGold,
  },
  mastTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 14,
    color: Colors.paperWhite,
    letterSpacing: 0.5,
  },
  mastSub: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.highlighterSoft,
    marginTop: 1,
  },
  posterHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vsLine: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.crimson,
    letterSpacing: 0.9,
  },
  posterCharge: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    lineHeight: 20,
    color: Colors.ink,
  },
  stampCenter: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  quotePanel: {
    backgroundColor: Colors.parchment,
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    borderRadius: 10,
    padding: 11,
    gap: 4,
  },
  quotePanelDark: {
    backgroundColor: Colors.studioSurface,
    borderColor: Colors.studioBorder,
  },
  splitMini: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
  },
  quoteBody: {
    fontFamily: Fonts.displayItalic,
    fontSize: 14.5,
    lineHeight: 19,
    color: Colors.ink,
  },
  quoteBy: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    color: Colors.inkMuted,
    textAlign: 'right',
  },
  sentenceBanner: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: 10,
    padding: 11,
    gap: 3,
  },
  sentenceBannerDark: {
    backgroundColor: '#2B2019',
    borderColor: Colors.brass,
  },
  sentenceBannerLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  sentenceBannerText: {
    fontFamily: Fonts.sansBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: Colors.ink,
  },
  footerCredit: {
    fontFamily: Fonts.mono,
    fontSize: 9,
    color: Colors.inkMuted,
    textAlign: 'center',
    letterSpacing: 1.2,
  },
  toast: {
    backgroundColor: Colors.tealTint,
    borderWidth: 1.5,
    borderColor: Colors.teal,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  toastText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.tealDark,
    textAlign: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
