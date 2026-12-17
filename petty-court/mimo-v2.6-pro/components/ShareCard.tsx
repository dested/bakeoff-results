import React, { useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Face } from './Face';
import { colors, fonts } from '../lib/theme';
import type { Case } from '../lib/types';
import { friendById } from '../lib/world';
import { verdictCopy } from '../lib/content';

const W = 630;
const H = 900;

export type ShareData = {
  title: string;
  charge: string;
  verdict: string;
  verdictSub: string;
  sentence: string;
  plaintiffName: string;
  accusedName: string;
  plaintiffFace: string;
  accusedFace: string;
  date: string;
  accent: string;
};

export function shareDataFromCase(c: Case, playerName = 'You'): ShareData {
  const accused = friendById(c.accusedId);
  const verdict = c.verdict ? verdictCopy[c.verdict] : verdictCopy.mistrial;
  return {
    title: c.title,
    charge: c.charge,
    verdict: verdict.label,
    verdictSub: verdict.sub,
    sentence: c.sentenceText ?? 'Sentence pending. The court is thinking.',
    plaintiffName: c.plaintiffId === 'you' ? playerName : friendById(c.plaintiffId).name,
    accusedName: accused.name,
    plaintiffFace: c.plaintiffId === 'you' ? 'you' : friendById(c.plaintiffId).face,
    accusedFace: accused.face,
    date: new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    accent: verdict.label.includes('NOT') ? colors.mint : verdict.label.includes('MISTRIAL') ? colors.violet : colors.crimson,
  };
}

function wrapText(text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function ShareCardSvg({ data }: { data: ShareData }) {
  const titleLines = wrapText(data.title.toUpperCase(), 22).slice(0, 2);
  const sentenceLines = wrapText(data.sentence, 38).slice(0, 5);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} id="petty-share-card">
      <Rect x="0" y="0" width={W} height={H} rx="28" fill={colors.wood} />
      <Rect x="18" y="18" width={W - 36} height={H - 36} rx="22" fill={colors.parchment} />
      <Rect x="36" y="36" width={W - 72} height={H - 72} rx="14" fill="none" stroke={colors.gold} strokeWidth="3" />
      <SvgText x={W / 2} y="86" textAnchor="middle" fill={colors.goldDark} fontSize="18" fontWeight="700" letterSpacing="4">
        COURT OF PETTY OFFENSES
      </SvgText>
      <SvgText x={W / 2} y="118" textAnchor="middle" fill={colors.inkSoft} fontSize="16" fontFamily={fonts.bodyMed}>
        Room 4B · Judge Biscuit presiding
      </SvgText>
      <Path d={`M 70 140 L ${W - 70} 140`} stroke={colors.parchmentDeep} strokeWidth="2" />

      <G x={110} y={175}>
        <Circle cx="70" cy="70" r="70" fill={colors.parchmentDark} />
      </G>
      <G x={W - 250} y={175}>
        <Circle cx="70" cy="70" r="70" fill={colors.parchmentDark} />
      </G>
      <SvgText x="180" y="335" textAnchor="middle" fill={colors.inkSoft} fontSize="15" fontWeight="700">
        {data.plaintiffName}
      </SvgText>
      <SvgText x={W / 2} y="255" textAnchor="middle" fill={colors.goldDark} fontSize="22" fontWeight="700">
        vs
      </SvgText>
      <SvgText x={W - 180} y="335" textAnchor="middle" fill={colors.inkSoft} fontSize="15" fontWeight="700">
        {data.accusedName}
      </SvgText>

      {titleLines.map((l, i) => (
        <SvgText
          key={`t-${i}`}
          x={W / 2}
          y={390 + i * 40}
          textAnchor="middle"
          fill={colors.ink}
          fontSize="34"
          fontWeight="900"
        >
          {l}
        </SvgText>
      ))}

      <Rect x="70" y={470} width={W - 140} height="2" fill={colors.parchmentDeep} />

      <G>
        <Rect x={110} y="510" width={W - 220} height="120" rx="16" fill={data.accent} opacity="0.12" />
        <SvgText x={W / 2} y="565" textAnchor="middle" fill={data.accent} fontSize="52" fontWeight="900" letterSpacing="2">
          {data.verdict}
        </SvgText>
        <SvgText x={W / 2} y="605" textAnchor="middle" fill={colors.inkSoft} fontSize="17">
          {data.verdictSub}
        </SvgText>
      </G>

      <SvgText x="80" y="680" fill={colors.goldDark} fontSize="14" fontWeight="700" letterSpacing="3">
        THE SENTENCE
      </SvgText>
      {sentenceLines.map((l, i) => (
        <SvgText key={`s-${i}`} x="80" y={712 + i * 26} fill={colors.ink} fontSize="19">
          {l}
        </SvgText>
      ))}

      <SvgText x={W / 2} y={H - 60} textAnchor="middle" fill={colors.goldDark} fontSize="16" fontWeight="700" letterSpacing="2">
        PETTY · JUSTICE FOR FRIES
      </SvgText>
      <SvgText x={W / 2} y={H - 36} textAnchor="middle" fill={colors.inkSoft} fontSize="14">
        {data.date} · filed in good fun
      </SvgText>
    </Svg>
  );
}

export function ShareCard({ data, size = 320 }: { data: ShareData; size?: number }) {
  const faces: Record<string, string> = {
    you: 'you',
    priya: 'priya',
    marcus: 'marcus',
    tessa: 'tessa',
    ollie: 'ollie',
    nadia: 'nadia',
    jake: 'jake',
    amara: 'amara',
    felix: 'felix',
    rosa: 'rosa',
    dev: 'dev',
    judge: 'judge',
  };
  const pFace = (faces[data.plaintiffFace] ?? 'you') as never;
  const aFace = (faces[data.accusedFace] ?? 'priya') as never;
  return (
    <View style={[styles.card, { width: size, height: size * (H / W) }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Rect x="0" y="0" width={W} height={H} rx="28" fill={colors.wood} />
        <Rect x="18" y="18" width={W - 36} height={H - 36} rx="22" fill={colors.parchment} />
        <Rect x="36" y="36" width={W - 72} height={H - 72} rx="14" fill="none" stroke={colors.gold} strokeWidth="3" />
      </Svg>
      <View style={styles.inner} pointerEvents="none">
        <Text style={styles.kicker}>COURT OF PETTY OFFENSES</Text>
        <Text style={styles.court}>Room 4B · Judge Biscuit presiding</Text>
        <View style={styles.facesRow}>
          <View style={styles.faceCol}>
            <Face id={pFace} size={86} mood="neutral" />
            <Text style={styles.faceName} numberOfLines={1}>{data.plaintiffName}</Text>
          </View>
          <Text style={styles.vs}>vs</Text>
          <View style={styles.faceCol}>
            <Face id={aFace} size={86} mood="smug" />
            <Text style={styles.faceName} numberOfLines={1}>{data.accusedName}</Text>
          </View>
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {data.title.toUpperCase()}
        </Text>
        <View style={[styles.verdictBox, { borderColor: data.accent }]}>
          <Text style={[styles.verdict, { color: data.accent }]} numberOfLines={1} adjustsFontSizeToFit>
            {data.verdict}
          </Text>
          <Text style={styles.verdictSub} numberOfLines={2}>
            {data.verdictSub}
          </Text>
        </View>
        <Text style={styles.sentLabel}>THE SENTENCE</Text>
        <Text style={styles.sentence} numberOfLines={5}>
          {data.sentence}
        </Text>
        <View style={styles.footer}>
          <Text style={styles.footerBrand}>PETTY · JUSTICE FOR FRIES</Text>
          <Text style={styles.footerDate}>{data.date} · filed in good fun</Text>
        </View>
      </View>
    </View>
  );
}

async function exportCanvasPng(data: ShareData): Promise<string | null> {
  if (Platform.OS !== 'web') return null;
  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(2, 2);

  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  ctx.fillStyle = colors.wood;
  rr(0, 0, W, H, 28);
  ctx.fill();
  ctx.fillStyle = colors.parchment;
  rr(18, 18, W - 36, H - 36, 22);
  ctx.fill();
  ctx.strokeStyle = colors.gold;
  ctx.lineWidth = 3;
  rr(36, 36, W - 72, H - 72, 14);
  ctx.stroke();

  ctx.fillStyle = colors.goldDark;
  ctx.font = `700 18px ${fonts.bodyBold}`;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '4px';
  ctx.fillText('COURT OF PETTY OFFENSES', W / 2, 86);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = colors.inkSoft;
  ctx.font = `500 16px ${fonts.bodyMed}`;
  ctx.fillText('Room 4B · Judge Biscuit presiding', W / 2, 118);

  const drawFaceBadge = (cx: number, label: string) => {
    ctx.fillStyle = colors.parchmentDark;
    ctx.beginPath();
    ctx.arc(cx, 245, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.gold;
    ctx.beginPath();
    ctx.arc(cx, 245, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.inkSoft;
    ctx.font = `700 15px ${fonts.bodyBold}`;
    ctx.fillText(label, cx, 335);
  };
  drawFaceBadge(180, data.plaintiffName);
  drawFaceBadge(W - 180, data.accusedName);
  ctx.fillStyle = colors.goldDark;
  ctx.font = `700 22px ${fonts.bodyBold}`;
  ctx.fillText('vs', W / 2, 255);

  ctx.fillStyle = colors.ink;
  ctx.font = `900 34px ${fonts.display}`;
  wrapText(data.title.toUpperCase(), 22)
    .slice(0, 2)
    .forEach((l, i) => ctx.fillText(l, W / 2, 390 + i * 40));

  ctx.fillStyle = colors.parchmentDeep;
  ctx.fillRect(70, 470, W - 140, 2);

  ctx.fillStyle = data.accent;
  ctx.globalAlpha = 0.12;
  rr(110, 510, W - 220, 120, 16);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = data.accent;
  ctx.font = `900 52px ${fonts.display}`;
  ctx.fillText(data.verdict, W / 2, 565);
  ctx.fillStyle = colors.inkSoft;
  ctx.font = `400 17px ${fonts.body}`;
  ctx.fillText(data.verdictSub, W / 2, 605);

  ctx.fillStyle = colors.goldDark;
  ctx.font = `700 14px ${fonts.bodyBold}`;
  ctx.textAlign = 'left';
  ctx.letterSpacing = '3px';
  ctx.fillText('THE SENTENCE', 80, 680);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = colors.ink;
  ctx.font = `400 19px ${fonts.body}`;
  wrapText(data.sentence, 38)
    .slice(0, 5)
    .forEach((l, i) => ctx.fillText(l, 80, 712 + i * 26));

  ctx.textAlign = 'center';
  ctx.fillStyle = colors.goldDark;
  ctx.font = `700 16px ${fonts.bodyBold}`;
  ctx.letterSpacing = '2px';
  ctx.fillText('PETTY · JUSTICE FOR FRIES', W / 2, H - 60);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = colors.inkSoft;
  ctx.font = `400 14px ${fonts.body}`;
  ctx.fillText(`${data.date} · filed in good fun`, W / 2, H - 36);

  return canvas.toDataURL('image/png');
}

export async function exportSharePng(data: ShareData): Promise<string | null> {
  return exportCanvasPng(data);
}

export function ShareActions({
  data,
  onNote,
}: {
  data: ShareData;
  onNote?: (msg: string) => void;
}) {
  const lastNote = useRef<string>('');
  const note = (m: string) => {
    lastNote.current = m;
    onNote?.(m);
  };
  const doDownload = async () => {
    const png = await exportSharePng(data);
    if (!png) {
      note('Export is a web feature here. Screenshot the card instead — it is a good card.');
      return;
    }
    const a = document.createElement('a');
    a.href = png;
    a.download = `petty-${data.verdict.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    note('Saved the verdict. Send it to the group chat immediately.');
  };
  const doShare = async () => {
    const text = `${data.verdict}: ${data.title}\n${data.sentence}\n— PETTY, Court of Petty Offenses`;
    const nav = (globalThis as unknown as { navigator?: Navigator & { share?: (d: ShareData) => Promise<void> } }).navigator;
    if (nav?.share) {
      try {
        const png = await exportSharePng(data);
        if (png) {
          const blob = await (await fetch(png)).blob();
          const file = new File([blob], 'petty.png', { type: 'image/png' });
          await nav.share({ files: [file], text, title: 'PETTY verdict' } as unknown as globalThis.ShareData);
          note('Shared. The group chat is about to get loud.');
          return;
        }
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      note('Copied the verdict text. Paste it anywhere. It is a good bit.');
    } catch {
      note('Your browser is being precious. Screenshot the card instead.');
    }
  };
  return { doDownload, doShare, note };
}

export function ShareButtons({ data }: { data: ShareData }) {
  const [msg, setMsg] = React.useState('');
  const actions = ShareActions({ data, onNote: setMsg });
  return (
    <View>
      <View style={styles.shareRow}>
        <Pressable style={[styles.shareBtn, { backgroundColor: colors.ink }]} onPress={() => void actions.doDownload()}>
          <Text style={[styles.shareBtnText, { color: colors.cream }]}>Save the card</Text>
        </Pressable>
        <Pressable style={[styles.shareBtn, { backgroundColor: colors.gold, borderColor: colors.goldDark }]} onPress={() => void actions.doShare()}>
          <Text style={[styles.shareBtnText, { color: colors.ink }]}>Send to the group</Text>
        </Pressable>
      </View>
      {msg ? <Text style={styles.shareMsg}>{msg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.wood,
    shadowColor: colors.ink,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  inner: {
    ...StyleSheet.absoluteFill,
    padding: 34,
    paddingTop: 42,
  },
  kicker: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 3.2,
    color: colors.goldDark,
    textAlign: 'center',
  },
  court: {
    fontFamily: fonts.bodyMed,
    fontSize: 11,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 4,
  },
  facesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingHorizontal: 18,
  },
  faceCol: { alignItems: 'center', width: 110 },
  faceName: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 6,
  },
  vs: {
    fontFamily: fonts.title,
    fontSize: 18,
    color: colors.goldDark,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 25,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 16,
    letterSpacing: -0.3,
  },
  verdictBox: {
    marginTop: 14,
    marginHorizontal: 18,
    borderWidth: 2.5,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.cream,
  },
  verdict: {
    fontFamily: fonts.display,
    fontSize: 30,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  verdictSub: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 4,
  },
  sentLabel: {
    marginTop: 16,
    marginHorizontal: 22,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 2.4,
    color: colors.goldDark,
  },
  sentence: {
    marginTop: 6,
    marginHorizontal: 22,
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.ink,
  },
  footer: {
    marginTop: 'auto',
    alignItems: 'center',
  },
  footerBrand: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.8,
    color: colors.goldDark,
  },
  footerDate: {
    marginTop: 3,
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.inkSoft,
  },
  shareRow: {
    flexDirection: 'row',
    gap: 10,
  },
  shareBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.ink,
  },
  shareBtnText: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  shareMsg: {
    marginTop: 10,
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
  },
});
