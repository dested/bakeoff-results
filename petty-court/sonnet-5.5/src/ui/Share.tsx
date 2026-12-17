import { Asset } from 'expo-asset';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import React, { useRef, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { AvatarShapes } from '@/art/Avatar';
import { FACES } from '@/art/faces';
import { ExhibitShapes } from '@/art/Exhibits';
import { StampShapes } from '@/art/Stamp';
import { CAST } from '@/data/cast';
import { nameOf } from '@/engine/world';
import type { CaseRec } from '@/store/model';
import { getState, useStore } from '@/store/store';
import { C, F } from '@/theme';
import type { PersonId } from '@/types';
import { Btn } from './Btn';
import { Sheet } from './Sheet';
import { SKETCH_H, SKETCH_W } from './Evidence';
import { T } from './T';

const CW = 1080;
const CH = 1350;

export function wrap(text: string, maxChars: number, maxLines = 99): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/[.,;:!?]*$/, '') + '...';
    return cut;
  }
  return lines;
}

function faceFor(id: PersonId) {
  return id === 'you' ? getState().me.face : FACES[id];
}

/** A verdict as a picture. Pure SVG so the same card renders on screen, on a phone, and as a PNG. */
export function ShareCard({ c, svgRef }: { c: CaseRec; svgRef?: React.Ref<any> }) {
  const s = getState();
  const P = nameOf(s, c.plaintiff).toUpperCase();
  const D = nameOf(s, c.defendant).toUpperCase();
  const guilty = !!c.verdict?.guilty;
  const g = c.verdict?.g ?? 0;
  const n = c.verdict?.n ?? 9;
  const margin = `${Math.max(g, n - g)}-${Math.min(g, n - g)}`;
  const sen = c.sentenceId ? s.sentences[c.sentenceId] : c.frivolousSentenceId ? s.sentences[c.frivolousSentenceId] : undefined;
  const charge = wrap(`"${c.chargeText}"`, 24, 4);
  const senLines = wrap(sen ? sen.text : 'Case dismissed. The defendant is free to go. Probably with a snack.', 40, 3);
  const mit = c.mitigation ? wrap(`Otherwise lovely: ${c.mitigation}`, 52, 2) : [];
  const photo = c.evidence.find((e) => e.kind === 'photo');
  const sketch = c.evidence.find((e) => e.kind === 'sketch');
  const votes = c.votes ?? [];
  const winColor = guilty ? C.red : C.green;
  const titleSize = P.length + D.length > 11 ? 54 : 66;

  return (
    <Svg ref={svgRef} width="100%" height="100%" viewBox={`0 0 ${CW} ${CH}`}>
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.plum2} />
          <Stop offset="1" stopColor={C.plum0} />
        </LinearGradient>
        <ClipPath id="picclip">
          <Rect x={0} y={0} width={300} height={260} rx={10} />
        </ClipPath>
      </Defs>
      <Rect x={0} y={0} width={CW} height={CH} fill="url(#bg)" />
      {/* sunburst stripes */}
      {Array.from({ length: 9 }).map((_, i) => (
        <Path key={i} d={`M540 700 L${-300 + i * 240} -100 L${-180 + i * 240} -100 Z`} fill={C.plum3} opacity={0.35} />
      ))}
      {/* masthead */}
      <SvgText x={60} y={104} fontFamily={F.display} fontSize={74} fill={C.gold} letterSpacing={1}>
        PETTIFOG
      </SvgText>
      <SvgText x={1020} y={100} fontFamily={F.marker} fontSize={34} fill={C.mute} textAnchor="end">
        court of petty crimes
      </SvgText>

      {/* the case file */}
      <G transform="rotate(-1.4 540 520)">
        <Rect x={64} y={162} width={960} height={730} rx={26} fill={C.ink} />
        <Rect x={56} y={150} width={960} height={730} rx={26} fill={C.paper} stroke={C.ink} strokeWidth={8} />
        <SvgText x={96} y={228} fontFamily={F.display} fontSize={titleSize} fill={C.ink}>
          {P} v. {D}
        </SvgText>
        <SvgText x={98} y={278} fontFamily={F.type} fontSize={36} fill={C.red2}>
          {c.title}
        </SvgText>
        {/* exhibit */}
        <G transform="translate(96 330)">
          <Rect x={-6} y={-6} width={312} height={272} rx={14} fill={C.paper2} stroke={C.ink} strokeWidth={6} />
          <G clipPath="url(#picclip)">
            {photo?.uri ? (
              <SvgImage href={photo.uri} x={0} y={0} width={300} height={260} preserveAspectRatio="xMidYMid slice" />
            ) : sketch?.strokes ? (
              <G transform={`scale(${300 / SKETCH_W} ${260 / SKETCH_H})`}>
                <Rect x={0} y={0} width={SKETCH_W} height={SKETCH_H} fill="#FFFBF0" />
                {sketch.strokes.map((st, i) => (
                  <Path key={i} d={st.d} stroke={st.color} strokeWidth={st.w} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                ))}
              </G>
            ) : (
              <G transform={`translate(20 5) scale(${260 / 200})`}>
                <ExhibitShapes id={c.exhibit} />
              </G>
            )}
          </G>
          <Rect x={-26} y={-30} width={190} height={50} rx={8} fill={C.red} stroke={C.ink} strokeWidth={5} transform="rotate(-6 70 -5)" />
          <SvgText x={69} y={5} fontFamily={F.display} fontSize={30} fill="#fff" textAnchor="middle" transform="rotate(-6 70 -5)">
            EXHIBIT A
          </SvgText>
        </G>
        {/* charge */}
        <G transform="translate(440 376)">
          {charge.map((ln, i) => (
            <SvgText key={i} x={0} y={i * 50} fontFamily={F.type} fontSize={40} fill={C.ink}>
              {ln}
            </SvgText>
          ))}
        </G>
        {/* jury strip */}
        <G transform="translate(96 700)">
          <SvgText x={0} y={-8} fontFamily={F.uiHeavy} fontSize={26} fill={C.plum3} letterSpacing={2}>
            THE JURY
          </SvgText>
          <G transform="translate(742 -48)">
            <Rect x={0} y={0} width={150} height={52} rx={12} fill={C.ink} stroke={C.gold} strokeWidth={4} />
            <SvgText x={75} y={40} fontFamily={F.display} fontSize={38} fill={C.gold} textAnchor="middle">
              {margin}
            </SvgText>
          </G>
          {votes.map((v, i) => {
            const bx = i * 102;
            const col = v.vote === 'guilty' ? C.red : C.green;
            return (
              <G key={i} transform={`translate(${bx} 6)`}>
                <Circle cx={44} cy={50} r={46} fill={col} stroke={C.ink} strokeWidth={5} />
                <G transform="translate(4 8) scale(0.8)">
                  <AvatarShapes face={faceFor(v.juror)} mood={v.mood} />
                </G>
                <Circle cx={76} cy={88} r={14} fill={C.paper} stroke={C.ink} strokeWidth={4} />
                <Path d={v.vote === 'guilty' ? 'M70 82 L82 94 M82 82 L70 94' : 'M69 88 L74 93 L83 83'} stroke={C.ink} strokeWidth={4} strokeLinecap="round" fill="none" />
              </G>
            );
          })}
        </G>
      </G>

      {/* stamp */}
      <G transform="translate(420 566) rotate(-8)">
        <StampShapes text={guilty ? 'GUILTY' : 'NOT GUILTY'} color={winColor} w={560} h={150} />
      </G>

      {/* sentence */}
      <G transform="rotate(0.8 540 1100)">
        <Rect x={64} y={926} width={960} height={316} rx={26} fill={C.ink} transform="translate(8 10)" />
        <Rect x={56} y={918} width={960} height={316} rx={26} fill={C.gold} stroke={C.ink} strokeWidth={8} />
        <SvgText x={92} y={974} fontFamily={F.uiHeavy} fontSize={28} fill={C.ink} letterSpacing={3}>
          {sen ? (sen.kind === 'frivolous' ? `SOUR GRAPES SENTENCE · ${nameOf(s, sen.owner).toUpperCase()}` : `SENTENCE · ${nameOf(s, sen.owner).toUpperCase()}`) : 'RULING'}
        </SvgText>
        {senLines.map((ln, i) => (
          <SvgText key={i} x={92} y={1034 + i * 46} fontFamily={F.marker} fontSize={38} fill={C.ink}>
            {ln}
          </SvgText>
        ))}
        {mit.map((ln, i) => (
          <SvgText key={i} x={92} y={1180 + i * 32} fontFamily={F.uiBold} fontSize={25} fill={C.plum3}>
            {ln}
          </SvgText>
        ))}
      </G>
      <SvgText x={540} y={1290} fontFamily={F.uiHeavy} fontSize={30} fill={C.mute} textAnchor="middle" letterSpacing={1}>
        PETTIFOG · TAKE YOUR FRIENDS TO COURT OVER NOTHING
      </SvgText>
    </Svg>
  );
}

/* ───────── export (web: serialise the SVG with the fonts inlined; native: svg ref → png) ───────── */

const fontCache: Record<string, string> = {};
async function fontCss(): Promise<string> {
  const fonts: [string, any][] = [
    [F.display, require('../../assets/fonts/AlfaSlabOne.ttf')],
    [F.type, require('../../assets/fonts/SpecialElite.ttf')],
    [F.marker, require('../../assets/fonts/PermanentMarker.ttf')],
    [F.uiBold, require('../../assets/fonts/Bricolage700.ttf')],
    [F.uiHeavy, require('../../assets/fonts/Bricolage800.ttf')],
  ];
  let css = '';
  for (const [name, mod] of fonts) {
    if (!fontCache[name]) {
      const uri = Asset.fromModule(mod).uri;
      const buf = await (await fetch(uri)).arrayBuffer();
      let bin = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      fontCache[name] = btoa(bin);
    }
    css += `@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${fontCache[name]}) format('truetype');}`;
  }
  return css;
}

async function webPng(wrapperId: string): Promise<Blob | null> {
  const wrapper = document.getElementById(wrapperId);
  const svg = wrapper?.querySelector('svg');
  if (!svg) return null;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('width', String(CW));
  clone.setAttribute('height', String(CH));
  clone.removeAttribute('style');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = await fontCss();
  clone.insertBefore(style, clone.firstChild);
  const xml = new XMLSerializer().serializeToString(clone);
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  const img = new window.Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('svg load'));
    img.src = url;
  });
  // let fonts inside the svg image settle
  await new Promise((r) => setTimeout(r, 120));
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, CW, CH);
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}

export async function shareCard(o: { wrapperId: string; svgRef: React.RefObject<any>; mode: 'share' | 'save'; name: string; title: string; text: string }): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      const blob = await webPng(o.wrapperId);
      if (!blob) throw new Error('no image');
      const file = new (window as any).File([blob], `${o.name}.png`, { type: 'image/png' });
      const nav: any = navigator;
      if (o.mode === 'share' && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: o.title, text: o.text });
        return 'Shared.';
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${o.name}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return 'Saved as a picture. Drop it in the group chat.';
    }
    await new Promise<void>((res, rej) => {
      const svg = o.svgRef.current;
      if (!svg?.toDataURL) return rej(new Error('no svg'));
      const timer = setTimeout(() => rej(new Error('timeout')), 12000);
      svg.toDataURL(async (b64: string) => {
        clearTimeout(timer);
        try {
          const f = new File(Paths.cache, `${o.name}.png`);
          if (f.exists) f.delete();
          f.create();
          await f.write(b64, { encoding: 'base64' });
          if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'image/png', dialogTitle: o.title });
          res();
        } catch (e) {
          rej(e);
        }
      });
    });
    return '';
  } catch (e: any) {
    if (e?.name === 'AbortError') return '';
    return 'The court photographer sneezed. Try again.';
  }
}

/** Bottom sheet that previews a 4:5 card and shares / saves it as a PNG. */
export function CardSheet({
  visible, onClose, wrapperId, name, title, text, children,
}: { visible: boolean; onClose: () => void; wrapperId: string; name: string; title: string; text: string; children: (ref: React.RefObject<any>) => React.ReactNode }) {
  const { width: winW, height: H } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const ref = useRef<any>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const cardW = Math.min(W - 48, (H - 260) * 0.8);
  const cardH = cardW * (CH / CW);
  const go = async (mode: 'share' | 'save') => {
    setBusy(true);
    setMsg('');
    setMsg(await shareCard({ wrapperId, svgRef: ref, mode, name, title, text }));
    setBusy(false);
  };
  return (
    <Sheet visible={visible} onClose={onClose} height={Math.min(H - 40, cardH + 190)} tone={C.plum2}>
      <View style={{ alignItems: 'center' }}>
        <View nativeID={wrapperId} style={{ width: cardW, height: cardH, borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: C.ink }}>
          {visible ? children(ref) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, width: cardW }}>
          <Btn label="Share picture" icon="share" tone="gold" grow film="share.go" disabled={busy} onPress={() => go('share')} />
          <Btn label="Save" tone="paper" disabled={busy} onPress={() => go('save')} />
        </View>
        {msg ? (
          <T f="uiBold" size={13} color={C.gold} style={{ marginTop: 6 }}>
            {msg}
          </T>
        ) : null}
      </View>
    </Sheet>
  );
}

export function ShareSheet({ visible, onClose, c }: { visible: boolean; onClose: () => void; c: CaseRec }) {
  return (
    <CardSheet visible={visible} onClose={onClose} wrapperId={`share-card-${c.id}`} name="pettifog-verdict" title="Pettifog verdict" text={`${c.title}: the court has spoken.`}>
      {(ref) => <ShareCard c={c} svgRef={ref} />}
    </CardSheet>
  );
}
