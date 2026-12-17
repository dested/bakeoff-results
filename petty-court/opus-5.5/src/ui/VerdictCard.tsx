import type { HostRef } from '@/film/targets';
import { forwardRef } from 'react';
import { View } from 'react-native';

import { CrimeIcon } from '@/art/CrimeIcon';
import { Judge } from '@/art/Judge';
import { caseNo, nameOf, quoted } from '@/engine/text';
import type { Case } from '@/engine/types';
import { chargeTitle, crimeOf, tally } from '@/engine/world';
import { FaceOf } from './CaseBits';
import { EvidenceView } from './Evidence';
import { Stamp, Txt } from './kit';
import { Mugshot } from './Mugshot';
import { C } from './theme';

/** The picture for the group chat. 4:5. Everything scales from width. */
export const VerdictCard = forwardRef<HostRef, { c: Case; width: number }>(function VerdictCard({ c, width }, ref) {
  const u = width / 100; // 1 unit = 1% of width
  const crime = crimeOf(c);
  const guilty = c.verdict === 'guilty';
  const t = tally(c);
  const s = c.sentence;
  const served = !!s?.servedAt && !s.mercy;
  return (
    <View ref={ref} collapsable={false} style={{ width, height: width * 1.25, backgroundColor: C.paper, borderRadius: 4 * u, overflow: 'hidden', borderWidth: 0.8 * u, borderColor: C.ink }}>
      {/* masthead */}
      <View style={{ backgroundColor: C.mustard, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 * u, paddingVertical: 2 * u, borderBottomWidth: 0.8 * u, borderColor: C.ink, gap: 2.5 * u }}>
        <Judge size={13 * u} pose={guilty ? 'stern' : 'pleased'} />
        <View style={{ flex: 1 }}>
          <Txt v="display" size={7.2 * u} lh={8 * u}>
            ROO COURT
          </Txt>
          <Txt v="black" size={2.9 * u} upper spacing={0.3 * u} lh={3.6 * u}>
            The lowest court in the land
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt v="type" size={3.4 * u} lh={4 * u}>
            {caseNo(c.no)}
          </Txt>
          <Txt v="type" size={2.8 * u} color={C.ink2} lh={3.4 * u}>
            {new Date(c.verdictAt ?? c.filedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </Txt>
        </View>
      </View>

      <View style={{ paddingHorizontal: 5 * u, paddingTop: 3.5 * u }}>
        <Txt v="display" size={6 * u} lh={7 * u} numberOfLines={1}>
          {nameOf(c.plaintiff)} v. {nameOf(c.defendant)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5 * u, marginTop: 0.5 * u }}>
          <CrimeIcon name={crime.icon} size={7 * u} />
          <Txt v="black" size={4 * u} lh={4.8 * u} style={{ flex: 1 }} numberOfLines={2}>
            {chargeTitle(c)}
          </Txt>
        </View>
      </View>

      <View style={{ flexDirection: 'row', paddingHorizontal: 5 * u, marginTop: 3 * u, gap: 4 * u }}>
        <Mugshot id={c.defendant} size={44 * u} mood={guilty ? 'shocked' : 'smug'} no={caseNo(c.no).replace('No. ', '#')} name={nameOf(c.defendant)} />
        <View style={{ flex: 1 }}>
          <Txt v="type" size={2.8 * u} color={C.ink2} lh={3.4 * u}>
            EXHIBIT A
          </Txt>
          <View style={{ marginTop: 1 * u }}>
            {c.evidence.kind === 'line' ? (
              <Txt v="type" size={3.9 * u} lh={5 * u} numberOfLines={6}>
                {quoted(c.evidence.text)}
              </Txt>
            ) : (
              <EvidenceView e={c.evidence} width={41 * u} showText={false} />
            )}
          </View>
          <Txt v="type" size={2.8 * u} color={C.ink2} style={{ marginTop: 2.5 * u }} lh={3.4 * u}>
            THE JURY · {t.guilty}–{t.notGuilty}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 0.6 * u, marginTop: 1 * u }}>
            {c.jurors.map((j) => (
              <View key={j} style={{ borderRadius: 99, borderWidth: 0.5 * u, borderColor: c.votes[j] === 'guilty' ? C.red : C.green }}>
                <FaceOf id={j} size={7 * u} mood={c.votes[j] === 'guilty' ? 'smug' : 'happy'} />
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* stamped across the mugshot, clear of the exhibit and the tally */}
      <View style={{ position: 'absolute', left: 2.5 * u, top: 57 * u, width: 47 * u, alignItems: 'center' }}>
        <Stamp text={guilty ? 'Guilty' : 'Not guilty'} color={guilty ? C.red : C.green} size={guilty ? 9.5 * u : 6.6 * u} rotate={-11} />
      </View>

      {/* sentence */}
      <View style={{ position: 'absolute', left: 5 * u, right: 5 * u, bottom: 9 * u }}>
        {guilty && s ? (
          <View style={{ backgroundColor: C.card, borderWidth: 0.7 * u, borderColor: C.ink, borderRadius: 3 * u, padding: 3 * u }}>
            <Txt v="black" size={2.8 * u} color={C.red} upper spacing={0.4 * u} lh={3.4 * u}>
              Sentence{s.doubled ? ' (doubled on appeal)' : ''}
            </Txt>
            <Txt v="black" size={4.4 * u} lh={5.4 * u} numberOfLines={4}>
              {s.text}
              {s.extra ? ' ' + s.extra : ''}
            </Txt>
          </View>
        ) : (
          <View style={{ backgroundColor: C.card, borderWidth: 0.7 * u, borderColor: C.ink, borderRadius: 3 * u, padding: 3 * u }}>
            <Txt v="black" size={2.8 * u} color={C.green} upper spacing={0.4 * u} lh={3.4 * u}>
              Free to go
            </Txt>
            <Txt v="black" size={4.4 * u} lh={5.4 * u}>
              {nameOf(c.defendant)} walks. {nameOf(c.plaintiff)} will be thinking about this for a while.
            </Txt>
          </View>
        )}
        {served ? (
          // stamped on the sentence itself, like a clerk would, clear of the jury
          <View style={{ position: 'absolute', right: 2 * u, bottom: -2.5 * u }}>
            <Stamp text="Served" color={C.green} size={7 * u} rotate={-7} />
          </View>
        ) : null}
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6.5 * u, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="black" size={2.8 * u} color={C.mustard} upper spacing={0.3 * u} lh={3.4 * u}>
          roo court · justice for things that don’t matter
        </Txt>
      </View>
    </View>
  );
});
