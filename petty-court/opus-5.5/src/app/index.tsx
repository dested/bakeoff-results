import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CrimeIcon } from '@/art/CrimeIcon';
import { Icon } from '@/art/Icons';
import { isMuted, setMuted } from '@/audio/sfx';
import { JUDGE } from '@/data/lines';
import { caseNo, nameOf } from '@/engine/text';
import type { Case } from '@/engine/types';
import { chargeTitle, crimeOf, tally } from '@/engine/world';
import { getAwayNote, mutate, useNow, useWorld } from '@/store/store';
import { FaceOf, StatusPill } from '@/ui/CaseBits';
import { IconBtn } from '@/ui/IconBtn';
import { JudgeSays } from '@/ui/JudgeSays';
import { Press, Rise, SectionLabel, Stamp, Txt } from '@/ui/kit';
import { TabBar } from '@/ui/TabBar';
import { C } from '@/ui/theme';

export default function Docket() {
  const w = useWorld();
  const insets = useSafeAreaInsets();
  const now = useNow(1000);
  const [muted, setM] = useState(isMuted());
  const away = useMemo(() => getAwayNote(), []);
  const idle = useMemo(() => JUDGE.idle[Math.floor(Math.random() * Math.max(1, JUDGE.idle.length))] ?? 'Court is in session.', []);
  if (!w.filedFirst) return <Redirect href="/file" />;

  const live = w.cases.filter((c) => !c.historic);
  const summons = live.filter((c) => c.defendant === 'you' && c.status === 'awaiting_plea');
  const duty = live.filter((c) => c.jurors.includes('you') && (c.status === 'in_session' || (c.status === 'verdict_ready' && !c.verdictSeen)));
  const mine = live.filter(
    (c) => (c.plaintiff === 'you' || c.defendant === 'you') && c.status !== 'awaiting_plea' && !(c.status === 'served' && now - (c.sentence?.servedAt ?? 0) > 6 * 3600_000) && c.status !== 'dismissed',
  );
  const others = w.cases.filter((c) => c.plaintiff !== 'you' && c.defendant !== 'you' && c.status !== 'dismissed' && !duty.includes(c)).slice(0, 14);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt v="display" size={28} lh={30}>
            ROO COURT
          </Txt>
          <Txt v="black" size={11} color={C.ink2} upper spacing={1.6}>
            The lowest court in the land
          </Txt>
        </View>
        <IconBtn
          name={muted ? 'mute' : 'sound'}
          onPress={() => {
            setMuted(!muted);
            setM(!muted);
            mutate((wd) => {
              wd.muted = !muted;
            });
          }}
        />
        <IconBtn name="shield" filmId="rules" onPress={() => router.push('/rules')} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 140 }}>
        <View style={{ marginTop: 10 }}>
          <JudgeSays text={away ?? (summons.length ? `You have been summoned. ${summons.length === 1 ? 'Somebody' : summons.length + ' people'} would like a word.` : idle)} pose={away ? 'smug' : summons.length ? 'stern' : 'sleepy'} size={58} />
        </View>

        {summons.length > 0 && <SectionLabel color={C.red}>You've been summoned</SectionLabel>}
        {summons.map((c, i) => (
          <Rise key={c.id} delay={i * 60} style={{ marginBottom: 10 }}>
            <Press onPress={() => router.push(`/case/${c.id}`)} filmId={`summons-${i}`} color={C.red} faceStyle={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <FaceOf id={c.plaintiff} size={58} mood="angry" bg={C.card} />
                <View style={{ flex: 1 }}>
                  <Txt v="black" size={17} color={C.white}>
                    {nameOf(c.plaintiff)} is taking you to court
                  </Txt>
                  <Txt v="bold" size={14} color={C.white} style={{ opacity: 0.9 }}>
                    {chargeTitle(c)}
                  </Txt>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                <Txt v="type" size={13} color={C.white} numberOfLines={1} style={{ flex: 1 }}>
                  {c.evidence.kind === 'line' ? `“${c.evidence.text}”` : 'Evidence attached'}
                </Txt>
                <View style={{ backgroundColor: C.card, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 4, marginLeft: 8 }}>
                  <Txt v="black" size={13}>
                    Plead →
                  </Txt>
                </View>
              </View>
            </Press>
          </Rise>
        ))}

        {duty.length > 0 && <SectionLabel color={C.blue}>Jury duty</SectionLabel>}
        {duty.map((c, i) => (
          <Rise key={c.id} delay={i * 50} style={{ marginBottom: 10 }}>
            <CaseRow c={c} now={now} filmId={`duty-${i}`} />
          </Rise>
        ))}

        {mine.length > 0 && <SectionLabel>Your cases</SectionLabel>}
        {mine.map((c, i) => (
          <Rise key={c.id} delay={i * 50} style={{ marginBottom: 10 }}>
            <CaseRow c={c} now={now} filmId={`mine-${i}`} />
          </Rise>
        ))}

        <SectionLabel>Around the group</SectionLabel>
        {others.map((c, i) => (
          <Rise key={c.id} delay={Math.min(i, 6) * 40} style={{ marginBottom: 10 }}>
            <CaseRow c={c} now={now} compact />
          </Rise>
        ))}
      </ScrollView>
      <TabBar active="docket" />
    </View>
  );
}

function subline(c: Case, now: number): string {
  const s = c.sentence;
  const t = tally(c);
  const voted = c.messages.filter((m) => m.kind === 'vote' && m.at <= now - c.filedAt).length;
  switch (c.status) {
    case 'in_session':
      if (c.jurors.includes('you') && !c.votes.you) return 'You’re on the jury. Your vote is needed.';
      return `Jury deliberating · ${voted} of ${c.jurors.length} voted`;
    case 'verdict_ready':
      return 'The jury is back. Hear the verdict.';
    case 'appealing':
      return 'On appeal. Double or nothing.';
    case 'sentenced':
      if (s?.proofEvidence && !s.servedAt) return c.plaintiff === 'you' ? 'Proof submitted. Inspect it.' : 'Proof submitted. Awaiting judgement.';
      return `${c.defendant === 'you' ? 'You owe' : nameOf(c.defendant) + ' owes'}: ${s?.short ?? 'a sentence'}`;
    case 'served':
      return s?.mercy ? 'Mercy was shown.' : `Served: ${s?.short ?? ''}`;
    case 'acquitted':
      return c.overturned ? 'Overturned on appeal.' : `Not guilty, ${t.notGuilty}–${t.guilty}.`;
    default:
      return '';
  }
}

function CaseRow({ c, now, compact, filmId }: { c: Case; now: number; compact?: boolean; filmId?: string }) {
  const crime = crimeOf(c);
  const hot = c.status === 'verdict_ready' || (c.status === 'sentenced' && c.plaintiff === 'you' && c.sentence?.proofEvidence && !c.sentence.servedAt);
  return (
    <Press onPress={() => router.push(`/case/${c.id}`)} filmId={filmId} color={hot ? C.mustard : compact ? C.card : C.card} shadow={compact ? 3 : 4} faceStyle={{ padding: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: compact ? 64 : 76, height: compact ? 44 : 52 }}>
          <View style={{ position: 'absolute', left: 0, top: 0 }}>
            <FaceOf id={c.plaintiff} size={compact ? 40 : 48} mood={c.verdict === 'guilty' && c.verdictSeen ? 'smug' : 'angry'} bg={C.paper2} />
          </View>
          <View style={{ position: 'absolute', right: 0, top: 4 }}>
            <FaceOf id={c.defendant} size={compact ? 40 : 48} mood={c.verdict === 'guilty' && c.verdictSeen ? 'sad' : 'smug'} bg={C.paper2} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt v="black" size={compact ? 14.5 : 16} numberOfLines={1} style={{ flexShrink: 1 }}>
              {nameOf(c.plaintiff)} v. {nameOf(c.defendant)}
            </Txt>
            <View style={{ flex: 1 }} />
            {c.verdictSeen && c.verdict ? (
              <Stamp text={c.status === 'served' ? 'Served' : c.verdict === 'guilty' ? 'Guilty' : 'Free'} color={c.verdict === 'guilty' && c.status !== 'served' ? C.red : C.green} size={12} rotate={-6} />
            ) : (
              <StatusPill c={c} />
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
            <CrimeIcon name={crime.icon} size={18} />
            <Txt v="bold" size={13} color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
              {c.nickname ? `${c.nickname} · ` : ''}
              {chargeTitle(c)}
            </Txt>
          </View>
          {!compact || !c.historic ? (
            <Txt v="ui" size={13} color={C.ink} numberOfLines={1} style={{ marginTop: 2 }}>
              {subline(c, now)}
            </Txt>
          ) : (
            <Txt v="type" size={11} color={C.ink3} style={{ marginTop: 2 }}>
              {caseNo(c.no)}
            </Txt>
          )}
        </View>
      </View>
    </Press>
  );
}

void Icon;
