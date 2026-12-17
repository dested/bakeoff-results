// The docket: what the court is doing right now, and the big button.
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Redirect, router } from 'expo-router';
import { C, OUTLINE } from '@/theme';
import { JUDGE } from '@/content/court';
import { Avatar, Bailiff, Icon, Judge, LogoMark, type JudgePose } from '@/art';
import { Face } from '@/ui/Face';
import { Bob, Btn, Card, IconBtn, Pill, Press, Screen, Stamp, T } from '@/ui/kit';
import { TabBar } from '@/ui/TabBar';
import { ALL_FRIENDS, nextHumanJuror, ago, caseTitle, docketNo, grudge, grudgeReason, isClosed, isFriend, label, needsYou, quoted, type Need } from '@/engine/sim';
import type { PersonId } from '@/content/types';
import { S, changed, useCourt } from '@/engine/store';
import type { Case } from '@/engine/types';
import { isMuted, loop, play, setMuted, stop } from '@/sound';
import { haptic } from '@/haptics';
import { FILM } from '@/film/targets';

const NEED_COPY: Record<Exclude<Need, null>, { text: string; color: string }> = {
  plea: { text: 'Enter your plea', color: C.red },
  vote: { text: 'Jury duty: vote', color: C.violet },
  verdict: { text: 'Verdict is in', color: C.yellow },
  sentence: { text: 'Hear the sentence', color: C.yellow },
  proof: { text: 'Proof to inspect', color: C.green },
  owe: { text: 'You owe a sentence', color: C.orange },
};

/** "Enter your plea" is only right when it is the phone's owner in the dock. */
function needText(c: Case, need: Exclude<Need, null>): string {
  if (need === 'plea' && c.defendant !== 'you') return `${label(c.defendant)} to plead`;
  if (need === 'owe' && c.defendant !== 'you') return `${label(c.defendant)} owes a sentence`;
  if (need === 'vote') {
    const j = nextHumanJuror(c);
    if (j && j !== 'you') return `${label(j)}'s ballot`;
  }
  return NEED_COPY[need].text;
}

export function CaseCard({ c, index = 0 }: { c: Case; index?: number }) {
  const need = needsYou(c);
  const closed = isClosed(c);
  const sealed = c.outcome === 'sealed';
  let stamp: { text: string; color: string } | null = null;
  if (sealed) stamp = { text: 'SEALED', color: C.muted };
  else if (c.outcome === 'settled') stamp = { text: 'SETTLED', color: C.blue };
  else if (c.sentence?.status === 'overturned') stamp = { text: 'OVERTURNED', color: C.green };
  else if (c.outcome === 'notGuilty') stamp = { text: 'NOT GUILTY', color: C.green };
  else if (c.outcome === 'guilty') stamp = { text: 'GUILTY', color: C.red };
  const sub = sealed
    ? 'Struck from the record. The court asks no questions.'
    : c.sentence
      ? `${c.sentence.title} · ${c.sentence.status === 'owed' ? 'outstanding' : c.sentence.status === 'proof' ? 'proof submitted' : c.sentence.status}`
      : c.stage === 'done'
        ? quoted(c.chip)
        : c.stage === 'jury'
          ? `Jury voting · ${c.votes.length}/${c.jurors.length}`
          : c.stage === 'ready'
            ? 'The jury is back'
            : 'Awaiting a plea';
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 45).duration(260)}>
      <Press onPress={() => router.push(`/case/${c.id}`)} filmId={`case-${c.id}`} sound="pop" scaleTo={0.97}>
        <Card style={{ padding: 11, flexDirection: 'row', alignItems: 'center', gap: 10 }} color={need ? '#FFFBEF' : C.card} radius={18}>
          {stamp && !need ? (
            <View style={{ position: 'absolute', right: 8, top: 7 }}>
              <Stamp text={stamp.text} color={stamp.color} size={stamp.text.length > 7 ? 8.5 : 10.5} rotate={4} />
            </View>
          ) : null}
          {sealed ? (
            <View style={{ width: 66, height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.paper2, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="lock" size={22} color={C.ink} />
              </View>
            </View>
          ) : (
            <View style={{ width: 66, height: 46 }}>
              <View style={{ position: 'absolute', left: 0, top: 0 }}>
                <Face id={c.plaintiff} look={S.you.look} size={42} mood={closed ? 'neutral' : 'angry'} />
              </View>
              <View style={{ position: 'absolute', left: 26, top: 6 }}>
                <Face id={c.defendant} look={S.you.look} size={42} mood={c.outcome === 'guilty' ? 'guilty' : closed ? 'happy' : 'sus'} />
              </View>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <T v="label" size={9.5} color={C.muted} numberOfLines={1} style={{ paddingRight: stamp && !need ? 84 : 0 }}>
              {sealed ? 'Names withheld' : caseTitle(c)} · {ago(c.closedAt ?? c.createdAt)}
            </T>
            <T v="title" size={c.charge.length > 30 ? 14.5 : 16} numberOfLines={2} style={{ marginTop: 1 }}>
              {c.charge}
            </T>
            <T v="small" size={12} color={C.muted} numberOfLines={1}>
              {sub}
            </T>
            {need ? <Pill text={needText(c, need)} color={NEED_COPY[need].color} textColor={need === 'verdict' || need === 'sentence' || need === 'proof' ? C.ink : C.white} icon="bolt" style={{ marginTop: 4 }} /> : null}
          </View>
          {stamp && !need ? null : <Icon name="chevron" size={18} color={C.ink} />}
        </Card>
      </Press>
    </Animated.View>
  );
}

/** What the friends are up to when you are not looking. All of it is true: it is read off the court's own records. */
function corridor(): { who: PersonId | 'mo'; text: string }[] {
  const out: { who: PersonId | 'mo'; text: string }[] = [];
  const now = Date.now();
  const stewing = ALL_FRIENDS.map((f) => ({ f, g: grudge(f, 'you') })).sort((a, b) => b.g - a.g)[0];
  const next = S.world.find((w) => w.type === 'sueYou');
  if (stewing && stewing.g >= 2) {
    const why = grudgeReason(stewing.f, 'you');
    out.push({ who: stewing.f, text: `${label(stewing.f)} has not let it go${why ? `: you ${why.replace(/\bthem\b/g, label(stewing.f))}` : ''}. Expect paperwork.` });
  } else if (next && next.at - now < 25000) {
    out.push({ who: 'mo', text: 'Somebody has been asking the clerk for a complaint form. The court cannot say who.' });
  }
  const owing = S.order.map((id) => S.cases[id]).find((c) => c && c.sentence?.status === 'owed' && isFriend(c.defendant) && isFriend(c.plaintiff));
  if (owing) out.push({ who: owing.defendant, text: `${label(owing.defendant)} still owes ${label(owing.plaintiff)} "${owing.sentence!.title}". Mo is on the stairs.` });
  let best: { a: PersonId; b: PersonId; g: number } | null = null;
  const day = Math.floor(now / 3600000);
  ALL_FRIENDS.forEach((a, i) =>
    ALL_FRIENDS.forEach((b, j) => {
      const g = a === b ? 0 : grudge(a, b) + ((i * 7 + j * 3 + day) % 5) * 0.3;
      if (g >= 2 && (!best || g > best.g)) best = { a, b, g };
    }),
  );
  if (best) {
    const { a, b } = best as { a: PersonId; b: PersonId; g: number };
    const why = grudgeReason(a, b);
    out.push({ who: a, text: why ? `${label(a)} is not speaking to ${label(b)}, who ${why.replace(/\bthem\b/g, label(a))}.` : `${label(a)} and ${label(b)} are being very polite to each other. It is tense.` });
  }
  return out.slice(0, 2);
}

function SectionTitle({ text, count, icon }: { text: string; count?: number; icon?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8 }}>
      {icon}
      <T v="title" size={17}>
        {text}
      </T>
      {count ? (
        <View style={{ backgroundColor: C.ink, borderRadius: 999, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
          <T v="black" size={12} color={C.yellow}>
            {count}
          </T>
        </View>
      ) : null}
    </View>
  );
}

export default function Docket() {
  useCourt();
  const [quip, setQuip] = useState(() => Math.floor(Math.random() * JUDGE.idle.length));
  const [pose, setPose] = useState<JudgePose>('idle');
  const [muted, setM] = useState(isMuted());


  const cases = S.order.map((id) => S.cases[id]).filter(Boolean);
  const needs = useMemo(() => cases.filter((c) => needsYou(c)), [cases]);
  const session = cases.filter((c) => c.stage !== 'done' && !needsYou(c));
  const owed = cases.filter((c) => c.stage === 'done' && !needsYou(c) && c.sentence && (c.sentence.status === 'owed' || c.sentence.status === 'proof'));
  const closed = cases.filter((c) => isClosed(c)).sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));
  const away = (S.away?.cases ?? []).map((id) => S.cases[id]).filter(Boolean);
  const gossip = corridor();

  if (!S.firstFiled) return <Redirect href="/file" />;

  const poke = () => {
    setQuip((q) => (q + 1 + Math.floor(Math.random() * (JUDGE.idle.length - 1))) % JUDGE.idle.length);
    setPose('bang');
    play('gavel', { volume: 0.8 });
    haptic('thud');
    setTimeout(() => setPose('idle'), 420);
  };

  return (
    <Screen edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, paddingBottom: 6 }}>
        <LogoMark size={40} />
        <View style={{ flex: 1 }}>
          <T v="display" size={24} style={{ lineHeight: 27 }}>
            TINY CLAIMS
          </T>
          <T v="type" size={11.5} color={C.muted} style={{ marginTop: -2 }}>
            The lowest court in the land
          </T>
        </View>
        <IconBtn
          icon={muted ? 'mute' : 'sound'}
          size={38}
          sound={null}
          onPress={() => {
            const m = !muted;
            setMuted(m);
            setM(m);
            S.muted = m;
            changed();
            if (!m) play('pop');
          }}
        />
        <IconBtn icon="shield" size={38} color={C.green} sound="pop" filmId="rules-open" onPress={() => router.push('/rules')} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 6 }}>
          <Press onPress={poke} sound={null} hap={null} filmId="judge-poke" scaleTo={0.92}>
            <Bob amount={3}>
              <Judge size={108} pose={pose} />
            </Bob>
          </Press>
          <View style={{ flex: 1, marginBottom: 16 }}>
            <Animated.View key={quip} entering={ZoomIn.springify().mass(1).stiffness(100).damping(13)}>
              <Card style={{ padding: 11 }} radius={18}>
                <T v="label" size={9.5} color={C.muted}>
                  Judge Crumb, presiding
                </T>
                <T v="bold" size={14.5}>
                  {needs.length ? `Order! ${needs.length === 1 ? 'One matter needs' : `${needs.length} matters need`} your attention.` : JUDGE.idle[quip]}
                </T>
              </Card>
            </Animated.View>
          </View>
        </View>

        <Btn label="FILE A CASE" sub="Somebody did something. Make it official." icon="gavel" size="xl" color={C.red} textColor={C.white} wide style={{ marginTop: 6 }} filmId="file-open" onPress={() => router.push('/file')} />

        {gossip.length ? (
          <View style={{ marginTop: 14, backgroundColor: C.paper2, borderRadius: 18, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 12, paddingVertical: 9, gap: 7 }}>
            <T v="label" size={9.5} color={C.muted}>
              Heard in the corridor
            </T>
            {gossip.map((g) => (
              <View key={g.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {g.who === 'mo' ? <Bailiff size={30} /> : <Face id={g.who} size={30} mood="sus" />}
                <T v="type" size={12.5} style={{ flex: 1 }}>
                  {g.text}
                </T>
              </View>
            ))}
          </View>
        ) : null}

        {needs.length ? (
          <>
            <SectionTitle text="The court needs you" count={needs.length} />
            <View style={{ gap: 8 }}>
              {needs.map((c, i) => (
                <CaseCard key={c.id} c={c} index={i} />
              ))}
            </View>
          </>
        ) : null}

        {session.length ? (
          <>
            <SectionTitle text="In session" />
            <View style={{ gap: 8 }}>
              {session.map((c, i) => (
                <CaseCard key={c.id} c={c} index={i} />
              ))}
            </View>
          </>
        ) : null}

        {owed.length ? (
          <>
            <SectionTitle text="Bailiff Mo's rounds" icon={<Bailiff size={34} />} />
            <T v="small" color={C.muted} style={{ marginTop: -6, marginBottom: 8 }}>
              Sentences not yet served. He is slow. He is also inevitable.
            </T>
            <View style={{ gap: 8 }}>
              {owed.map((c, i) => (
                <CaseCard key={c.id} c={c} index={i} />
              ))}
            </View>
          </>
        ) : null}

        {away.length ? (
          <>
            <SectionTitle text="While you were out" />
            <View style={{ gap: 8 }}>
              {away.map((c, i) => (
                <CaseCard key={c.id} c={c} index={i} />
              ))}
            </View>
          </>
        ) : null}

        <SectionTitle text="Recently decided" />
        <View style={{ gap: 8 }}>
          {closed
            .filter((c) => !away.includes(c))
            .slice(0, 7)
            .map((c, i) => (
              <CaseCard key={c.id} c={c} index={i} />
            ))}
        </View>
        <Btn label="Everyone's records" icon="folder" color={C.card} wide style={{ marginTop: 14 }} sound="pop" onPress={() => router.replace('/records')} />
      </ScrollView>
      <TabBar active="docket" />
    </Screen>
  );
}
