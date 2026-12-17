// The picture for the group chat. A plain view, so the same thing is captured on a phone and in a browser.
import React, { forwardRef } from 'react';
import { Image, View } from 'react-native';
import { C, F } from '@/theme';
import { Avatar, CrimeSticker, Judge, LogoMark } from '@/art';
import { Face } from './Face';
import { Stamp, T } from './kit';
import type { ViewRef } from './layout';
import { Strokes } from './Evidence';
import { caseTitle, docketNo, isYouWord, label, quoted } from '@/engine/sim';
import { S } from '@/engine/store';
import type { Case } from '@/engine/types';

export const CARD_W = 340;
export const CARD_H = 440;

function date(at: number) {
  const d = new Date(at);
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${d.getDate()} ${m} ${d.getFullYear()}`;
}

export const ShareCard = forwardRef<ViewRef, { c: Case }>(function ShareCard({ c }, ref) {
  const guilty = c.outcome === 'guilty';
  const overturned = c.sentence?.status === 'overturned';
  const col = guilty && !overturned ? C.red : C.green;
  const status = c.sentence?.status;
  const statusStamp = status === 'served' ? 'SERVED' : status === 'pardoned' ? 'PARDONED' : status === 'overturned' ? 'OVERTURNED' : status ? 'OUTSTANDING' : null;
  const ev = c.evidence;
  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: CARD_H, backgroundColor: C.yellow, padding: 10 }}>
      <View style={{ flex: 1, backgroundColor: C.paper, borderRadius: 18, borderWidth: 3, borderColor: C.ink, overflow: 'hidden' }}>
        {/* masthead */}
        <View style={{ backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, gap: 8 }}>
          <LogoMark size={26} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: F.display, fontSize: 14, color: C.yellow, letterSpacing: 0.6, lineHeight: 17 }}>TINY CLAIMS COURT</T>
            <T style={{ fontFamily: F.type, fontSize: 8.5, color: C.white, lineHeight: 11 }}>The lowest court in the land</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T style={{ fontFamily: F.type, fontSize: 9, color: C.white, lineHeight: 12 }}>{docketNo(c)}</T>
            <T style={{ fontFamily: F.type, fontSize: 9, color: C.white, lineHeight: 12 }}>{date(c.verdict?.at ?? c.createdAt)}</T>
          </View>
        </View>

        <View style={{ paddingHorizontal: 12, paddingTop: 8, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Face id={c.plaintiff} look={S.you.look} size={44} mood={guilty ? 'smug' : 'shocked'} />
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: F.display, fontSize: 19, lineHeight: 23, color: C.ink }} numberOfLines={1}>
                {caseTitle(c)}
              </T>
              <T style={{ fontFamily: F.black, fontSize: 10, letterSpacing: 1, color: C.muted, lineHeight: 13 }}>ON THE CHARGE OF</T>
            </View>
            <Face id={c.defendant} look={S.you.look} size={44} mood={guilty ? 'guilty' : 'happy'} />
          </View>
          <T style={{ fontFamily: F.display, fontSize: c.charge.length > 26 ? 17 : 21, lineHeight: c.charge.length > 26 ? 21 : 25, color: C.ink, marginTop: 4 }} numberOfLines={2}>
            {c.charge}
          </T>

          {/* exhibit + verdict */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, padding: 7, minHeight: 78, justifyContent: 'center', transform: [{ rotate: '-1.5deg' }] }}>
              <T style={{ fontFamily: F.black, fontSize: 8, letterSpacing: 1, color: C.red, lineHeight: 11 }}>EXHIBIT A</T>
              {ev.kind === 'sentence' ? (
                <T style={{ fontFamily: F.type, fontSize: 10.5, lineHeight: 14, color: C.ink }} numberOfLines={5}>
                  {/["“”]/.test(ev.text) ? ev.text : `“${ev.text}”`}
                </T>
              ) : ev.kind === 'drawing' ? (
                <Strokes strokes={ev.strokes} width={130} weight={2.6} />
              ) : ev.kind === 'photo' ? (
                <Image source={{ uri: ev.uri }} style={{ width: 130, height: 86, borderRadius: 4 }} resizeMode="cover" />
              ) : ev.kind === 'sketch' ? (
                <View style={{ alignItems: 'center' }}>
                  <CrimeSticker cat={ev.cat} size={72} />
                </View>
              ) : (
                <T style={{ fontFamily: F.type, fontSize: 10.5, lineHeight: 14, color: C.muted }}>{quoted(c.chip)} No further evidence. Bold.</T>
              )}
            </View>
            <View style={{ width: 132, alignItems: 'center' }}>
              <View style={{ transform: [{ rotate: '-7deg' }], alignItems: 'center' }}>
                <View style={{ borderWidth: 4, borderColor: col, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 }}>
                  <T style={{ fontFamily: F.display, fontSize: guilty ? 27 : 19, lineHeight: guilty ? 34 : 25, color: col, letterSpacing: 1 }}>{guilty ? 'GUILTY' : 'NOT GUILTY'}</T>
                </View>
                <T style={{ fontFamily: F.black, fontSize: 12, color: C.ink, marginTop: 3 }}>
                  {c.verdict?.g}–{c.verdict?.n} · jury of {c.votes.length}
                </T>
              </View>
            </View>
          </View>

          {/* the jury */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 9 }}>
            {c.votes.map((v) => (
              <View key={v.by} style={{ borderRadius: 30, borderWidth: 3, borderColor: v.guilty ? C.red : C.green }}>
                <Face id={v.by} look={S.you.look} size={28} mood={v.guilty ? 'angry' : 'happy'} />
              </View>
            ))}
          </View>

          {/* sentence */}
          {c.sentence ? (
            <View style={{ marginTop: 9, backgroundColor: C.ink, borderRadius: 12, padding: 9 }}>
              <T style={{ fontFamily: F.black, fontSize: 8, letterSpacing: 1.2, color: C.muted, lineHeight: 10 }}>THE SENTENCE</T>
              <T style={{ fontFamily: F.display, fontSize: 12.5, color: C.yellow, lineHeight: 16, paddingRight: statusStamp ? 88 : 0 }} numberOfLines={1}>
                {c.sentence.title}
              </T>
              <T style={{ fontFamily: F.bold, fontSize: 11.5, lineHeight: 15, color: C.white, marginTop: 2 }} numberOfLines={4}>
                {c.sentence.text}
                {c.sentence.addOn ? ` PLUS: ${c.sentence.addOn}` : ''}
              </T>
              {statusStamp ? (
                <View style={{ position: 'absolute', right: 5, top: 4, backgroundColor: C.paper, borderRadius: 6 }}>
                  <Stamp text={statusStamp} size={9} rotate={3} color={status === 'served' || status === 'pardoned' || status === 'overturned' ? C.green : C.red} />
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ marginTop: 9, backgroundColor: C.ink, borderRadius: 12, padding: 9 }}>
              <T style={{ fontFamily: F.black, fontSize: 8.5, letterSpacing: 1.2, color: C.yellow, lineHeight: 11 }}>THE COURT FINDS</T>
              <T style={{ fontFamily: F.bold, fontSize: 11.5, lineHeight: 15, color: C.white, marginTop: 2 }}>
                {label(c.defendant)} {isYouWord(c.defendant) ? 'walk' : 'walks'} free. {label(c.plaintiff)} {isYouWord(c.plaintiff) ? 'are' : 'is'} advised to let it go. {label(c.plaintiff)} will not.
              </T>
            </View>
          )}
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
            <View style={{ marginBottom: -6 }}>
              <Judge size={44} pose="pleased" />
            </View>
            <T style={{ flex: 1, fontFamily: F.type, fontSize: 8.5, lineHeight: 11.5, color: C.muted, marginBottom: 7 }}>So ordered, Judge Crumb presiding. No friendships were harmed in the making of this verdict.</T>
          </View>
        </View>
      </View>
    </View>
  );
});
