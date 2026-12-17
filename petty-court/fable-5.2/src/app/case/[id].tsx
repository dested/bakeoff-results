// A case, from the first accusation to the sentence being served.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C, OUTLINE } from '@/theme';
import { YOU_LINES } from '@/content/court';
import type { PersonId } from '@/content/types';
import { Avatar, Bailiff, Icon, Judge, type JudgePose, type Mood } from '@/art';
import { Face } from '@/ui/Face';
import { Bob, Btn, Card, Confetti, Header, IconBtn, Pill, Press, Screen, Stamp, T, TypingDots, useThump } from '@/ui/kit';
import { EvidenceView } from '@/ui/Evidence';
import { useH, useW, type ScrollRef, type ViewRef } from '@/ui/layout';
import { VerdictShow } from '@/ui/VerdictShow';
import { AppealSheet, MenuSheet, ProofSheet, Sheet, type MenuItem } from '@/ui/Sheets';
import { CARD_H, CARD_W, ShareCard } from '@/ui/ShareCard';
import { shareView } from '@/share';
import { abstain, acceptProof, canObject, caseTitle, castVote, isYouWord, nextHumanJuror, objection, sealedCount, closingStatement, docketNo, fill, isClosed, isFriend, isHuman, label, needsYou, pardon, quoted, rejectProof, revealSentence, sealCase, settleCase, speakerName, submitPlea, tally } from '@/engine/sim';
import { S, useCourt } from '@/engine/store';
import type { Case, FeedItem, PleaKind } from '@/engine/types';
import { loop, play, stop } from '@/sound';
import { haptic } from '@/haptics';

const STAMPS: Record<NonNullable<FeedItem['stamp']>, { text: string; color: string }> = {
  guilty: { text: 'GUILTY', color: C.red },
  notGuilty: { text: 'NOT GUILTY', color: C.green },
  served: { text: 'SERVED', color: C.green },
  overturned: { text: 'OVERTURNED', color: C.green },
  upheld: { text: 'APPEAL DENIED', color: C.violet },
  backfire: { text: 'BACKFIRED', color: C.red },
  settled: { text: 'SETTLED', color: C.blue },
  sealed: { text: 'SEALED', color: C.muted },
  pardoned: { text: 'PARDONED', color: C.pink },
};

function pickSome<T>(arr: T[], n: number, seed: number): T[] {
  const a = arr.slice();
  const out: T[] = [];
  let s = seed * 7 + 11;
  while (out.length < n && a.length) {
    s = (s * 9301 + 49297) % 233280;
    out.push(a.splice(s % a.length, 1)[0]);
  }
  return out;
}

// ---------- the courtroom at the top ----------
function CourtStage({ c }: { c: Case }) {
  const W = useW();
  const H = useH();
  const small = H < 740;
  const av = small ? 44 : 58;
  const done = c.stage === 'done';
  const guilty = c.outcome === 'guilty';
  const judgePose: JudgePose = c.stage === 'ready' ? 'stern' : done ? 'pleased' : c.typing ? 'idle' : 'idle';
  const dMood: Mood = done ? (c.outcome === 'guilty' ? (c.sentence?.status === 'served' ? 'neutral' : 'sad') : 'happy') : c.plea?.kind === 'guilty' ? 'guilty' : c.stage === 'ready' ? 'guilty' : 'sus';
  const pMood: Mood = done ? (guilty ? 'smug' : c.outcome === 'settled' ? 'happy' : 'sad') : 'angry';
  const jurorSize = Math.min(small ? 28 : 34, Math.floor((W - 24 - 2 * OUTLINE - 50 - c.jurors.length * 5) / Math.max(1, c.jurors.length)) - 6);
  return (
    <View style={{ marginHorizontal: 12, borderRadius: 24, backgroundColor: C.ink2, borderWidth: OUTLINE, borderColor: '#120E22', paddingTop: small ? 4 : 8, paddingBottom: small ? 7 : 10, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        <View style={{ alignItems: 'center', width: 84 }}>
          <Face id={c.plaintiff} look={S.you.look} size={av} mood={pMood} />
          <T v="black" size={12.5} color={C.white} style={{ marginTop: 3 }} numberOfLines={1}>
            {label(c.plaintiff)}
          </T>
          {small ? null : (
            <T v="label" size={9} color={C.muted}>
              Plaintiff
            </T>
          )}
        </View>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Bob amount={done ? 0 : 2} period={1800}>
            <Judge size={small ? 66 : 84} pose={judgePose} />
          </Bob>
          <View style={{ height: 16, alignSelf: 'stretch', marginHorizontal: 2, marginTop: -12, backgroundColor: '#B5652F', borderRadius: 8, borderWidth: OUTLINE, borderColor: '#120E22' }} />
        </View>
        <View style={{ alignItems: 'center', width: 84 }}>
          <Face id={c.defendant} look={S.you.look} size={av} mood={dMood} />
          <T v="black" size={12.5} color={C.white} style={{ marginTop: 3 }} numberOfLines={1}>
            {label(c.defendant)}
          </T>
          {small ? null : (
            <T v="label" size={9} color={C.muted}>
              Accused
            </T>
          )}
        </View>
      </View>
      <View style={{ alignItems: 'center', marginTop: small ? 5 : 8 }}>
        <View style={{ backgroundColor: C.yellow, borderRadius: 999, paddingHorizontal: 12, paddingVertical: small ? 1 : 3, borderWidth: 2.5, borderColor: '#120E22', maxWidth: W - 60 }}>
          <T v="black" size={13} numberOfLines={1}>
            {c.charge}
          </T>
        </View>
      </View>
      {c.jurors.length > 0 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: small ? 6 : 9 }}>
          <T v="label" size={9} color={C.muted} style={{ marginRight: 2 }}>
            Jury
          </T>
          {c.jurors.map((j) => {
            const v = c.votes.find((x) => x.by === j);
            const hidden = v?.sealed && !c.verdict;
            const ring = !v ? C.ink3 : hidden ? C.yellow : v.guilty ? C.red : C.green;
            return (
              <View key={j} style={{ borderRadius: 40, borderWidth: 3, borderColor: ring, opacity: v || c.typing === j ? 1 : 0.5 }}>
                <Face id={j} look={S.you.look} size={jurorSize} mood={!v || hidden ? 'neutral' : v.guilty ? 'angry' : 'happy'} />
                {hidden ? (
                  <View style={{ position: 'absolute', right: -5, bottom: -5, width: 16, height: 16, borderRadius: 8, backgroundColor: C.yellow, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="lock" size={9} color={C.ink} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

// ---------- the feed ----------
function SpeakerFace({ who, size = 36 }: { who: FeedItem['who']; size?: number }) {
  if (who === 'judge') return <Judge size={size + 6} pose="idle" />;
  if (who === 'bailiff') return <Bailiff size={size + 4} />;
  return <Face id={who} size={size} />;
}

function Bubble({ it, c, fresh, W }: { it: FeedItem; c: Case; fresh: boolean; W: number }) {
  const mine = it.who !== 'judge' && it.who !== 'bailiff' && isHuman(it.who);
  const entering = fresh ? FadeInDown.springify().mass(1).stiffness(100).damping(14).stiffness(180) : undefined;
  if (it.kind === 'stamp' && it.stamp) {
    const st = STAMPS[it.stamp];
    return (
      <Animated.View entering={fresh ? ZoomIn.springify().mass(1).stiffness(100).damping(11) : undefined} style={{ alignItems: 'center', marginVertical: 10, gap: 8 }}>
        <View style={{ backgroundColor: C.paper, borderRadius: 12, padding: 4 }}>
          <Stamp text={st.text} color={st.color} size={26} rotate={-5} style={{ alignSelf: 'center' }} />
        </View>
        <T v="type" size={13} color="#D9CFF2" center style={{ paddingHorizontal: 24 }}>
          {it.text}
        </T>
      </Animated.View>
    );
  }
  if (it.kind === 'note') {
    return (
      <Animated.View entering={entering} style={{ alignItems: 'center', marginVertical: 4 }}>
        <T v="type" size={12.5} color="#A99FC4" center style={{ paddingHorizontal: 30 }}>
          {it.text}
        </T>
      </Animated.View>
    );
  }
  const hidden = it.kind === 'vote' && it.sealed && !c.verdict;
  let tag: { text: string; color: string } | null = null;
  if (it.kind === 'plea') tag = it.pleaKind === 'guilty' ? { text: 'Pleads guilty', color: C.red } : it.pleaKind === 'notGuilty' ? { text: 'Pleads not guilty', color: C.green } : { text: 'Guilty, with an explanation', color: C.orange };
  else if (it.kind === 'vote' && !hidden) tag = it.guilty ? { text: 'Votes guilty', color: C.red } : { text: 'Votes not guilty', color: C.green };
  else if (it.kind === 'rebuttal') tag = { text: 'Objection', color: C.violet };
  else if (it.kind === 'proof') tag = { text: 'Proof of service', color: C.green };
  else if (it.kind === 'evidence') tag = { text: 'The accusation', color: C.ink };
  const isCourt = it.who === 'judge' || it.who === 'bailiff';
  const bg = mine ? C.yellow : it.who === 'judge' ? C.paper : it.who === 'bailiff' ? '#D8F7EA' : C.card;
  const maxW = W - 24 - 44 - 30;
  return (
    <Animated.View entering={entering} style={{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8, marginVertical: 5 }}>
      <SpeakerFace who={it.who} />
      <View style={{ maxWidth: maxW, alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <T v="label" size={9.5} color="#A99FC4" style={{ marginBottom: 2, marginHorizontal: 4 }}>
          {speakerName(it.who)}
          {it.to === 'you' ? ', to you' : ''}
        </T>
        {hidden ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.ink2, borderRadius: 16, borderWidth: 2.5, borderColor: C.yellow, borderStyle: 'dashed', paddingHorizontal: 12, paddingVertical: 9 }}>
            <Icon name="lock" size={16} color={C.yellow} />
            <T v="bold" size={13.5} color={C.yellow}>
              Sealed ballot. Opened at the verdict.
            </T>
          </View>
        ) : (
          <View style={{ backgroundColor: bg, borderRadius: 18, borderBottomLeftRadius: mine ? 18 : 5, borderBottomRightRadius: mine ? 5 : 18, borderWidth: 2.5, borderColor: '#120E22', paddingHorizontal: 12, paddingVertical: 8 }}>
            {tag ? <Pill text={tag.text} color={tag.color} style={{ marginBottom: 4 }} /> : null}
            <T v={isCourt ? 'type' : 'bold'} size={isCourt ? 14 : 15}>
              {it.kind === 'evidence' ? quoted(it.text) : it.text}
            </T>
          </View>
        )}
        {it.kind === 'evidence' && it.evidence && it.evidence.kind !== 'none' ? (
          <View style={{ marginTop: 14, marginBottom: 4, marginLeft: mine ? 0 : 4 }}>
            <EvidenceView ev={it.evidence} width={Math.min(maxW, 250)} />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

function TypingRow({ who }: { who: PersonId }) {
  return (
    <Animated.View entering={FadeIn.duration(160)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 5 }}>
      <Face id={who} look={S.you.look} size={36} mood="sus" />
      <View style={{ backgroundColor: C.card, borderRadius: 18, borderBottomLeftRadius: 5, borderWidth: 2.5, borderColor: '#120E22', paddingHorizontal: 14, paddingVertical: 11 }}>
        <TypingDots />
      </View>
    </Animated.View>
  );
}

// ---------- the bottom: whatever the court needs from you ----------
function Options({ lines, c, onPick, prefix }: { lines: string[]; c: Case; onPick: (l: string) => void; prefix: string }) {
  return (
    <View style={{ gap: 7 }}>
      {lines.map((l, i) => (
        <Animated.View key={l} entering={FadeInUp.delay(i * 50).duration(200)}>
          <Press onPress={() => onPick(l)} sound="pop" hap="select" filmId={`${prefix}-${i}`} scaleTo={0.97}>
            <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 2.5, borderColor: '#120E22', paddingHorizontal: 12, paddingVertical: 9 }}>
              <T v="bold" size={14.5}>
                {fill(l, c)}
              </T>
            </View>
          </Press>
        </Animated.View>
      ))}
    </View>
  );
}

function PulseBtn(props: React.ComponentProps<typeof Btn>) {
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = withRepeat(withSequence(withTiming(1.035, { duration: 520 }), withTiming(1, { duration: 520 })), -1);
  }, [v]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Animated.View style={a}>
      <Btn {...props} />
    </Animated.View>
  );
}

function ActionPanel({ c, onVerdict, onAppeal, onProof, onShare, onServed }: { c: Case; onVerdict: () => void; onAppeal: () => void; onProof: () => void; onShare: () => void; onServed: () => void }) {
  const need = needsYou(c);
  const W = useW();
  const [pleaKind, setPleaKind] = useState<PleaKind | null>(null);
  const [side, setSide] = useState<boolean | null>(null);
  const [closing, setClosing] = useState(false);
  const { g, n } = tally(c);

  if (need === 'plea') {
    const pool = pleaKind === 'guilty' ? YOU_LINES.pleaGuilty : pleaKind === 'notGuilty' ? YOU_LINES.pleaNotGuilty : YOU_LINES.pleaExcuse;
    return (
      <View style={{ gap: 9 }}>
        <T v="label" color={C.yellow}>
          {c.defendant === 'you' ? 'How do you plead?' : `Hand the phone to ${label(c.defendant)}. ${label(c.defendant)}, how do you plead?`}
        </T>
        <View style={{ flexDirection: 'row', gap: 7 }}>
          <Btn label="Guilty" size="sm" color={pleaKind === 'guilty' ? C.red : C.card} textColor={pleaKind === 'guilty' ? C.white : C.ink} style={{ flex: 1 }} sound="pop" filmId="plea-guilty" onPress={() => setPleaKind('guilty')} />
          <Btn label="Not guilty" size="sm" color={pleaKind === 'notGuilty' ? C.green : C.card} style={{ flex: 1.2 }} sound="pop" filmId="plea-not" onPress={() => setPleaKind('notGuilty')} />
          <Btn label="It's complicated" size="sm" color={pleaKind === 'excuse' ? C.orange : C.card} style={{ flex: 1.6 }} sound="pop" filmId="plea-excuse" onPress={() => setPleaKind('excuse')} />
        </View>
        {pleaKind ? <Options key={pleaKind} prefix="plea-line" c={c} lines={pickSome(pool, 3, c.no + pleaKind.length)} onPick={(l) => submitPlea(c.id, pleaKind, l)} /> : null}
      </View>
    );
  }
  if (need === 'vote') {
    const juror = nextHumanJuror(c) ?? 'you';
    const mine = juror === 'you';
    return (
      <View style={{ gap: 9 }} key={juror}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {mine ? null : <Face id={juror} size={34} />}
          <T v="label" color={C.yellow} style={{ flex: 1 }}>
            {mine ? `Jury duty · your vote on ${label(c.defendant)}` : `Hand the phone to ${label(juror)} · a secret ballot on ${label(c.defendant)}`}
          </T>
          {mine ? null : <Btn label="Abstain" size="sm" color={C.ink3} textColor={C.white} sound="unpop" onPress={() => { setSide(null); abstain(c.id, juror); }} />}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label="GUILTY" size="lg" color={side === true ? C.red : C.card} textColor={side === true ? C.white : C.red} style={{ flex: 1 }} sound="voteGuilty" filmId="vote-guilty" onPress={() => setSide(true)} />
          <Btn label="NOT GUILTY" size="lg" color={side === false ? C.green : C.card} textColor={side === false ? C.ink : '#0E9A69'} style={{ flex: 1.25 }} sound="voteNot" filmId="vote-not" onPress={() => setSide(false)} />
        </View>
        {side !== null ? (
          <>
            <T v="small" color="#A99FC4">
              {mine ? 'Add a remark for the record (the court pre-approves heckles):' : 'Pick a remark. It is read out when the ballot is opened:'}
            </T>
            <Options key={String(side) + juror} prefix="heckle" c={c} lines={pickSome(side ? YOU_LINES.juryGuilty : YOU_LINES.juryNotGuilty, 3, c.no + (side ? 1 : 2) + juror.length + c.votes.length)} onPick={(l) => { const s = side; setSide(null); castVote(c.id, s, l, Date.now(), juror); }} />
          </>
        ) : null}
      </View>
    );
  }
  if (need === 'verdict') {
    return <PulseBtn label="HEAR THE VERDICT" sub={`All ${c.votes.length} votes are in. ${sealedCount(c)} ${sealedCount(c) === 1 ? 'is' : 'are'} sealed.`} icon="gavel" size="xl" color={C.yellow} wide filmId="verdict-go" sound="gavel" hap="thud" onPress={onVerdict} />;
  }
  if (c.stage !== 'done') {
    const waitingPlea = c.stage === 'open' || c.stage === 'plea';
    return (
      <View style={{ gap: 9 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TypingDots color={C.yellow} />
          <T v="bold" size={14} color={C.white} style={{ flex: 1 }}>
            {!waitingPlea && nextHumanJuror(c) ? `Waiting for ${label(nextHumanJuror(c)!)}.` : waitingPlea ? (isHuman(c.defendant) ? (c.plea ? 'Plea entered. The jury is filing in.' : 'The court is coming to order.') : 'The accused is thinking of an excuse.') : `The jury is voting. ${c.votes.length} of ${c.jurors.length} in.`}
          </T>
        </View>
        {canObject(c) ? <Btn label="OBJECTION!" icon="megaphone" size="md" color={C.violet} textColor={C.white} sound="nope" hap="thud" filmId="objection" onPress={() => objection(c.id)} /> : null}
        {isHuman(c.plaintiff) && (c.stage === 'jury' || c.stage === 'plea') && !c.closingUsed && c.votes.length < c.jurors.length ? (
          closing ? (
            <Options prefix="closing" c={c} lines={pickSome(YOU_LINES.closing, 3, c.no)} onPick={(l) => { closingStatement(c.id, l); setClosing(false); }} />
          ) : (
            <Btn label="Address the jury" icon="megaphone" size="sm" color={C.card} sound="pop" filmId="closing-open" onPress={() => setClosing(true)} />
          )
        ) : null}
      </View>
    );
  }
  // done
  const s = c.sentence;
  if (!s) {
    return (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {c.outcome === 'notGuilty' ? <Btn label="Share the verdict" icon="share" color={C.yellow} style={{ flex: 1 }} filmId="share-open" onPress={onShare} /> : null}
        <Btn label="Back to the docket" color={C.ink3} textColor={C.white} style={{ flex: 1 }} sound="unpop" filmId="to-docket" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
    );
  }
  const statusPill = s.status === 'owed' ? { text: 'Outstanding', color: C.red } : s.status === 'proof' ? { text: 'Proof submitted', color: C.orange } : s.status === 'served' ? { text: 'Served', color: C.green } : s.status === 'pardoned' ? { text: 'Pardoned', color: C.pink } : { text: 'Overturned', color: C.green };
  return (
    <View>
      <Card color={C.paper} style={{ padding: 12 }} radius={18}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="label" color={C.muted}>
            The sentence · {g}–{n}
          </T>
          <Pill text={statusPill.text} color={statusPill.color} textColor={s.status === 'owed' ? C.white : C.ink} />
        </View>
        <T v="title" size={19} style={{ marginTop: 3 }}>
          {s.title}
        </T>
        <T v="body" size={13.5} style={{ marginTop: 2 }}>
          {s.text}
        </T>
        {s.addOn ? (
          <T v="bold" size={13.5} color={C.red} style={{ marginTop: 3 }}>
            PLUS: {s.addOn}
          </T>
        ) : null}
        {s.proofText && s.status !== 'owed' ? (
          <View style={{ marginTop: 7, backgroundColor: C.card, borderRadius: 10, borderWidth: 2, borderColor: C.ink, padding: 8 }}>
            <T v="label" size={9.5} color={C.green}>
              Proof of service · {label(c.defendant)}
            </T>
            <T v="type" size={13}>
              {s.proofText}
            </T>
          </View>
        ) : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 9, marginTop: 9 }}>
        {s.status === 'proof' && isHuman(c.plaintiff) && isFriend(c.defendant) ? (
          <>
            {s.rejected === 0 ? <Btn label="Not good enough" size="md" fs={W < 400 ? 11 : 12.5} color={C.card} style={{ flex: 1.35 }} sound="nope" filmId="proof-reject" onPress={() => rejectProof(c.id)} /> : null}
            <Btn label="ACCEPT" icon="check" size="md" color={C.green} style={{ flex: 1.2 }} sound={null} hap={null} filmId="proof-accept" onPress={() => { acceptProof(c.id); onServed(); }} />
          </>
        ) : s.status === 'owed' && isHuman(c.defendant) ? (
          <>
            {!s.appeal ? <Btn label="Appeal" icon="dice" size="md" color={C.card} style={{ flex: 1 }} sound="pop" filmId="appeal-open" onPress={onAppeal} /> : null}
            <Btn label={c.defendant === 'you' ? "I'VE DONE IT" : label(c.defendant).length > 7 ? 'THEY DID IT' : `${label(c.defendant).toUpperCase()} DID IT`} icon="check" size="md" fs={c.defendant === 'you' ? undefined : 14} color={C.green} style={{ flex: 1.4 }} sound="pop" filmId="proof-open" onPress={onProof} />
          </>
        ) : s.status === 'owed' ? (
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Bailiff size={40} />
            <T v="bold" size={13} color={C.white} style={{ flex: 1 }}>
              Bailiff Mo is on his way to {label(c.defendant)}. He is a snail. He will get there.
            </T>
          </View>
        ) : s.status === 'proof' ? (
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TypingDots color={C.yellow} />
            <T v="bold" size={13} color={C.white} style={{ flex: 1 }}>
              {isFriend(c.plaintiff) ? `${label(c.plaintiff)} is inspecting the proof.` : 'The court is inspecting the proof.'}
            </T>
          </View>
        ) : (
          <>
            <Btn label="Share" icon="share" color={C.yellow} style={{ flex: 1 }} filmId="share-open" onPress={onShare} />
            <Btn label="Docket" color={C.ink3} textColor={C.white} style={{ flex: 1 }} sound="unpop" filmId="to-docket" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </>
        )}
      </View>
    </View>
  );
}

function ServedMoment({ W, H }: { W: number; H: number }) {
  const thump = useThump(true, 3.2);
  return (
    <Animated.View pointerEvents="none" entering={FadeIn.duration(120)} exiting={FadeOut.duration(350)} style={[StyleSheet.absoluteFill, { zIndex: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,14,34,0.6)' }]}>
      <Animated.View style={thump.style}>
        <View style={{ backgroundColor: C.paper, borderRadius: 22, padding: 12, borderWidth: OUTLINE, borderColor: C.ink }}>
          <Stamp text="SERVED" sub="debt to society: paid" color={C.green} size={46} rotate={-6} />
        </View>
      </Animated.View>
      <Confetti width={W} height={H} burst count={46} colors={[C.green, C.yellow, C.white, C.pink]} />
    </Animated.View>
  );
}

function ShareSheet({ c, onClose }: { c: Case; onClose: () => void }) {
  const W = useW();
  const ref = useRef<ViewRef>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'shared' | 'saved' | 'failed'>('idle');
  const scale = Math.min(1, (W - 60) / CARD_W);
  const go = async () => {
    setState('busy');
    const r = await shareView(ref, `tiny-claims-${docketNo(c)}`);
    setState(r.how);
    if (r.ok) {
      play('served');
      haptic('success');
    }
  };
  return (
    <Sheet onClose={onClose}>
      <T v="title" size={18} center style={{ paddingHorizontal: 44 }}>
        One for the group chat
      </T>
      <View style={{ alignItems: 'center', marginTop: 10, height: CARD_H * scale + 8 }}>
        <View style={{ transform: [{ scale }, { rotate: '-1.5deg' }], transformOrigin: 'top center', boxShadow: `0px 6px 0px ${C.ink}`, borderRadius: 4 } as any}>
          <ShareCard ref={ref} c={c} />
        </View>
      </View>
      <Btn
        label={state === 'busy' ? 'DEVELOPING…' : state === 'saved' ? 'SAVED TO YOUR DOWNLOADS' : state === 'shared' ? 'SENT. NO TAKE-BACKS.' : state === 'failed' ? 'TRY AGAIN' : 'SHARE THE PICTURE'}
        icon={state === 'saved' || state === 'shared' ? 'check' : 'share'}
        size="lg"
        color={state === 'saved' || state === 'shared' ? C.green : C.yellow}
        wide
        style={{ marginTop: 12 }}
        disabled={state === 'busy'}
        filmId="share-go"
        onPress={go}
      />
    </Sheet>
  );
}

export default function CaseScreen() {
  useCourt();
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = id ? S.cases[id] : undefined;
  const W = useW();
  const H = useH();
  const scroll = useRef<ScrollRef>(null);
  const mountAt = useRef(Date.now());
  const [show, setShow] = useState(false);
  const [sheet, setSheet] = useState<null | 'appeal' | 'proof' | 'menu' | 'share'>(null);
  const [served, setServed] = useState(false);
  const feedLen = c?.feed.length ?? 0;
  const lastLen = useRef(feedLen);
  const prevStatus = useRef(c?.sentence?.status);

  useEffect(() => {
    if (!c) router.replace('/');
  }, [c]);

  // room tone while a trial is live
  const live = !!c && c.stage !== 'done';
  useEffect(() => {
    if (live) loop('murmur', { volume: 0.16, fadeMs: 600 });
    return () => stop('murmur', 400);
  }, [live]);

  useEffect(() => {
    if (!c) return;
    if (feedLen > lastLen.current) {
      const it = c.feed[c.feed.length - 1];
      if (!show) {
        if (it.kind === 'vote') haptic('select');
        if (it.kind === 'vote' && !(it.sealed && !c.verdict)) play(it.guilty ? 'voteGuilty' : 'voteNot', { volume: 0.5 });
        else if (it.kind === 'stamp') play('stamp', { volume: 0.7 });
        else if (it.who === 'judge') play('gavel', { volume: 0.28, rate: 1.25 });
        else if (it.who === 'bailiff') play('snail', { volume: 0.6 });
        else if (it.kind === 'rebuttal') play('nope', { volume: 0.6 });
        else play('pop', { volume: 0.7 });
      }
    }
    lastLen.current = feedLen;
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [feedLen, c, show, c?.typing]);

  // a sentence that was never read out (the app was closed mid-verdict) still starts the clock
  useEffect(() => {
    if (c?.sentence && !c.sentence.revealed && !show) revealSentence(c.id);
  }, [c, show]);

  const celebrate = () => {
    setServed(true);
    play('stamp');
    play('served', { delayMs: 120 });
    play('sparkle', { delayMs: 300, volume: 0.5 });
    haptic('slam');
    setTimeout(() => setServed(false), 2300);
  };
  useEffect(() => {
    const st = c?.sentence?.status;
    if (st === 'served' && prevStatus.current && prevStatus.current !== 'served' && !served) celebrate();
    prevStatus.current = st;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.sentence?.status]);

  // (not memoised: a case is one object that changes in place as the trial moves)
  const menu: MenuItem[] = (() => {
    if (!c) return [];
    const items: MenuItem[] = [];
    if (c.verdict) items.push({ icon: 'share', title: 'Share the verdict', sub: 'A picture for the group chat.', onPress: () => setSheet('share') });
    if (c.verdict && c.votes.length >= 4) items.push({ icon: 'gavel', title: 'Watch the verdict again', sub: 'The count, the sealed ballots, the gavel.', color: C.orange, onPress: () => setShow(true) });
    if (c.stage !== 'done' && (isHuman(c.plaintiff) || isHuman(c.defendant))) items.push({ icon: 'handshake', title: 'Settle out of court', sub: 'Drop it. The court records this as a hug.', color: C.blue, onPress: () => { settleCase(c.id); play('served'); } });
    if (isHuman(c.plaintiff) && c.sentence && (c.sentence.status === 'owed' || c.sentence.status === 'proof')) items.push({ icon: 'heart', title: `Pardon ${isYouWord(c.defendant) ? 'the accused' : label(c.defendant)}`, sub: 'Let them off. Bailiff Mo turns around. Slowly.', color: C.pink, onPress: () => { pardon(c.id); play('sparkle'); } });
    if (isHuman(c.defendant) && c.outcome !== 'sealed') items.push({ icon: 'lock', title: c.defendant === 'you' ? 'Strike from the record' : `Strike it (${label(c.defendant)}'s call)`, sub: c.defendant === 'you' ? 'Your off switch. No questions asked; it vanishes for everyone.' : `The accused's off switch. Hand ${label(c.defendant)} the phone; no questions asked.`, color: '#CFC3F5', onPress: () => { sealCase(c.id); play('stamp'); } });
    if (c.defendant !== 'you') items.push({ icon: 'folder', title: `${label(c.defendant)}'s record`, sub: 'Priors, grudges and one redeeming quality.', color: C.green, onPress: () => router.push(`/records/${c.defendant}`) });
    items.push({ icon: 'shield', title: 'House rules', sub: 'Why this stays funny.', color: C.card, onPress: () => router.push('/rules') });
    return items;
  })();

  if (!c) return <Screen bg={C.ink} />;
  if (c.outcome === 'sealed') {
    return (
      <Screen bg={C.ink}>
        <StatusBar style="light" />
        <Header dark kicker={docketNo(c)} title="A sealed matter" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 }}>
          <Judge size={150} pose="pleased" />
          <View style={{ backgroundColor: C.paper, borderRadius: 12, padding: 6 }}>
            <Stamp text="SEALED" color={C.muted} size={34} rotate={-5} />
          </View>
          <T v="type" size={15} color="#D9CFF2" center>
            {c.feed[0]?.text ?? 'Struck from the record.'}
          </T>
          <T v="small" color="#A99FC4" center>
            The accused used the off switch. Who, what and why are gone: from the docket, from every record, and from everybody's memory. That is the rule.
          </T>
        </View>
      </Screen>
    );
  }

  return (
    <Screen bg={C.ink}>
      <StatusBar style="light" />
      <Stack.Screen options={{ gestureEnabled: !show }} />
      <Header dark kicker={`${docketNo(c)} · ${isClosed(c) ? 'closed' : c.stage === 'done' ? 'sentence outstanding' : 'in session'}`} title={caseTitle(c)} right={<IconBtn icon="docket" filmId="case-menu" sound="pop" onPress={() => setSheet('menu')} />} />
      <CourtStage c={c} />
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 14 }} showsVerticalScrollIndicator={false}>
        {c.feed.map((it) => (
          <Bubble key={it.id} it={it} c={c} W={W} fresh={it.at >= mountAt.current - 400} />
        ))}
        {c.typing && c.typing !== 'judge' && c.typing !== 'bailiff' && c.stage !== 'done' ? <TypingRow who={c.typing} /> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4, borderTopWidth: 2.5, borderColor: C.ink2 }}>
        <ActionPanel c={c} onVerdict={() => setShow(true)} onAppeal={() => setSheet('appeal')} onProof={() => setSheet('proof')} onShare={() => setSheet('share')} onServed={celebrate} />
      </View>
      {served ? <ServedMoment W={W} H={H} /> : null}
      {sheet === 'appeal' ? <AppealSheet c={c} onClose={() => setSheet(null)} /> : null}
      {sheet === 'proof' ? <ProofSheet c={c} onClose={() => setSheet(null)} /> : null}
      {sheet === 'menu' ? <MenuSheet title={caseTitle(c)} items={menu} onClose={() => setSheet(null)} /> : null}
      {sheet === 'share' ? <ShareSheet c={c} onClose={() => setSheet(null)} /> : null}
      {show ? <VerdictShow c={c} onClose={() => setShow(false)} onShare={() => setSheet('share')} /> : null}
    </Screen>
  );
}
