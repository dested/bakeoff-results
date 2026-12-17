import type { HostRef } from '@/film/targets';
import { forwardRef } from 'react';
import { View } from 'react-native';

import { Judge } from '@/art/Judge';
import { PEOPLE } from '@/data/people';
import { nameMid, nameVerb, tidyReason, type RecordSummary } from '@/engine/record';
import { bookingNo, nameOf } from '@/engine/text';
import { FaceOf } from './CaseBits';
import { Stamp, Txt } from './kit';
import { Mugshot } from './Mugshot';
import { C } from './theme';

/**
 * Text that has to fit a fixed number of lines on the card. Over `max` characters, it is cut at the last
 * sentence or clause end that fits, with an ellipsis, never mid-clause ("No. 0021" is not a sentence end).
 */
function fitText(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  let cut = -1;
  const re = /[.!?,;:](?=\s)|\s[—–-](?=\s)/g;
  for (let m = re.exec(t); m && m.index < max; m = re.exec(t)) if (!/\bNo$/.test(t.slice(0, m.index))) cut = m.index;
  if (cut < max * 0.4) cut = t.lastIndexOf(' ', max - 1); // no clause end worth keeping: last whole word
  return t.slice(0, Math.max(1, cut)).replace(/[\s,;:.!?—–-]+$/, '') + '…';
}

/** "Grudge against Bea. <reason>", or just the reason when both won't fit (the faces already say who). */
function beefLine(lead: string, reason: string, max: number): string {
  const r = tidyReason(reason);
  const both = r ? `${lead} ${r}` : lead;
  if (both.length <= max || !r) return fitText(both, max);
  return fitText(r, max);
}

/** A rap sheet for the group chat. 4:5, like the verdict card. Everything scales from width. */
export const RecordCard = forwardRef<HostRef, { s: RecordSummary; width: number }>(function RecordCard({ s, width }, ref) {
  const u = width / 100;
  const p = PEOPLE[s.pid];
  const beef = s.beefOut[0] ?? null;
  const enemy = s.beefIn[0] ?? null;
  const clean = s.convicted === 0;
  // the style line is one line: the jury figure goes along only if it fits (style ~2.6u a letter, jury ~1.5u)
  const juryFull = `  · on a jury, guilty ${s.guiltRate}%`;
  const juryShort = `  · jury: ${s.guiltRate}% guilty`;
  const jury = !s.juryDuty ? '' : [juryFull, juryShort].find((j) => s.style.length * 2.6 + j.length * 1.5 <= 80) ?? '';
  // two lines beside the faces (~38 characters each)
  const beefText = beef
    ? beefLine(`Grudge against ${nameMid(beef.to)}.`, beef.reason, 74)
    : enemy
      ? beefLine(`${nameVerb(enemy.from, 'holds', 'hold')} a grudge.`, enemy.reason, 74)
      : '';
  return (
    <View ref={ref} collapsable={false} style={{ width, height: width * 1.25, backgroundColor: C.paper, borderRadius: 4 * u, overflow: 'hidden', borderWidth: 0.8 * u, borderColor: C.ink }}>
      {/* masthead */}
      <View style={{ backgroundColor: C.mustard, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 * u, paddingVertical: 2 * u, borderBottomWidth: 0.8 * u, borderColor: C.ink, gap: 2.5 * u }}>
        <Judge size={13 * u} pose={clean ? 'sleepy' : 'smug'} />
        <View style={{ flex: 1 }}>
          <Txt v="display" size={7.2 * u} lh={8 * u}>
            ROO COURT
          </Txt>
          <Txt v="black" size={2.9 * u} upper spacing={0.3 * u} lh={3.6 * u}>
            Certified petty
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt v="type" size={3.4 * u} lh={4 * u}>
            RAP SHEET
          </Txt>
          <Txt v="type" size={2.8 * u} color={C.ink2} lh={3.4 * u}>
            {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </Txt>
        </View>
      </View>

      {/* vertical budget (in u): masthead 17.8, then this column's 97.6. A two-line title, two-line notes and a
          two-line beef just fit; the 8u bottom padding leaves 1.5u above the footer as slack. */}
      <View style={{ flex: 1, paddingBottom: 8 * u }}>
        <View style={{ flexDirection: 'row', paddingHorizontal: 5 * u, marginTop: 3 * u, gap: 4 * u }}>
          <View>
            <Mugshot
              id={s.pid}
              size={33 * u}
              name={nameOf(s.pid)}
              mood={s.convicted > s.acquitted ? 'smug' : 'neutral'}
              no={bookingNo(s.pid)}
              tint={(p?.color ?? C.mustard) + '30'}
            />
            {/* on the photo, across the top: inside the frame and well clear of the booking plate (from ~25u down) */}
              <View style={{ position: 'absolute', left: 0, right: 0, top: 3 * u, alignItems: 'center' }}>
                <Stamp
                  text={clean ? 'Clean' : s.outstanding > 0 ? 'Wanted' : s.convicted >= 3 ? 'Habitual' : 'Convicted'}
                  color={clean ? C.green : C.red}
                  size={(clean || s.outstanding > 0 ? 4.4 : 3.9) * u}
                  rotate={-8}
                />
              </View>
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="display" size={7.5 * u} lh={8.5 * u} numberOfLines={1}>
              {nameOf(s.pid)}
            </Txt>
            <Txt v="bold" size={3.3 * u} color={C.ink2} lh={4 * u} numberOfLines={1}>
              {s.pid === 'you' ? 'the court’s newest regular' : p?.tag}
            </Txt>
            <View style={{ marginTop: 2 * u, backgroundColor: C.ink, paddingHorizontal: 2.5 * u, paddingVertical: 1.6 * u, borderRadius: 2.5 * u, transform: [{ rotate: '-1.5deg' }] }}>
              <Txt v="type" size={2.7 * u} color={C.mustard} lh={3.3 * u}>
                KNOWN AS
              </Txt>
              <Txt v="display" size={5 * u} color={C.paper} lh={5.6 * u} numberOfLines={2}>
                {s.title}
              </Txt>
            </View>
            <Txt v="ui" size={3 * u} color={C.ink2} lh={3.8 * u} style={{ marginTop: 1.4 * u }} numberOfLines={3}>
              {fitText(s.titleNote, 100)}
            </Txt>
          </View>
        </View>

        {/* numbers */}
        <View style={{ flexDirection: 'row', paddingHorizontal: 5 * u, marginTop: 2.5 * u, gap: 2 * u }}>
          <Num label="Convicted" value={s.convicted} color={C.red} u={u} />
          <Num label="Acquitted" value={s.acquitted} color={C.green} u={u} />
          <Num label="Filed" value={s.filed} color={C.mustard} u={u} />
          <Num label="Served" value={s.served} color={C.card} u={u} />
        </View>

        {/* style + beef */}
        <View style={{ marginHorizontal: 5 * u, marginTop: 2.2 * u, backgroundColor: C.card, borderWidth: 0.7 * u, borderColor: C.ink, borderRadius: 3 * u, paddingHorizontal: 3 * u, paddingVertical: 2 * u }}>
          <Txt v="black" size={4.2 * u} lh={5 * u} numberOfLines={1}>
            {s.style}
            {jury ? <Txt v="ui" size={3.2 * u} color={C.ink2}>{jury}</Txt> : null}
          </Txt>
          {beef || enemy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5 * u, marginTop: 1.6 * u }}>
              <FaceOf id={beef ? s.pid : enemy!.from} size={7 * u} mood="angry" />
              <Txt v="black" size={4 * u} color={C.red} lh={5 * u}>
                →
              </Txt>
              <FaceOf id={beef ? beef.to : s.pid} size={7 * u} mood="shocked" />
              <Txt v="ui" size={3.1 * u} lh={3.9 * u} style={{ flex: 1, marginLeft: 1 * u }} numberOfLines={2}>
                {beefText}
              </Txt>
            </View>
          ) : null}
        </View>

        {/* the judge's note */}
        <View style={{ marginTop: 'auto', marginHorizontal: 5 * u, flexDirection: 'row', alignItems: 'flex-start', gap: 2 * u }}>
          <Txt v="display" size={9 * u} lh={9 * u} color={C.ink3}>
            “
          </Txt>
          <View style={{ flex: 1 }}>
            <Txt v="type" size={3.4 * u} lh={4.4 * u} numberOfLines={2}>
              {fitText(s.judgeNote, 96)}
            </Txt>
            <Txt v="black" size={2.6 * u} color={C.ink2} lh={3.4 * u} style={{ marginTop: 0.6 * u }}>
              — JUDGE ROO, FOR THE RECORD
            </Txt>
          </View>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6.5 * u, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="black" size={2.8 * u} color={C.mustard} upper spacing={0.5 * u} lh={3.4 * u}>
          on file at roo court
        </Txt>
      </View>
    </View>
  );
});

function Num({ label, value, color, u }: { label: string; value: number; color: string; u: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: color, borderWidth: 0.7 * u, borderColor: C.ink, borderRadius: 2.5 * u, paddingVertical: 1.6 * u, paddingHorizontal: 2 * u }}>
      <Txt v="display" size={7 * u} lh={8 * u} color={color === C.red || color === C.green ? C.white : C.ink}>
        {value}
      </Txt>
      <Txt v="black" size={2.3 * u} upper spacing={0.2 * u} lh={3 * u} color={color === C.red || color === C.green ? C.white : C.ink}>
        {label}
      </Txt>
    </View>
  );
}
