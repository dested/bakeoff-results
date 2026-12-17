import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

import { Face } from '@/art/Face';
import { Judge } from '@/art/Judge';
import { PEOPLE } from '@/data/people';
import { nameOf, verbS } from '@/engine/text';
import type { Case, ChatMsg, Mood, PersonId } from '@/engine/types';
import { getWorld } from '@/store/store';
import { Dots, ND, Pill, Txt } from './kit';
import { BORDER, C } from './theme';

export function FaceOf({ id, size, mood, bg }: { id: PersonId; size: number; mood?: Mood; bg?: string | null }) {
  return <Face id={id} size={size} mood={mood} look={id === 'you' ? getWorld().youLook : undefined} bg={bg} />;
}

export function statusLabel(c: Case): { label: string; color: string; text: string; dot?: string } {
  switch (c.status) {
    case 'awaiting_plea':
      return { label: c.defendant === 'you' ? 'You are summoned' : 'Awaiting plea', color: C.red, text: C.white, dot: C.white };
    case 'in_session':
      return { label: 'In session', color: C.ink, text: C.paper, dot: C.red };
    case 'verdict_ready':
      return { label: 'Verdict ready', color: C.mustard, text: C.ink, dot: C.red };
    case 'sentenced':
      return { label: c.sentence?.proofEvidence && !c.sentence.servedAt ? 'Proof submitted' : 'Serving sentence', color: C.red, text: C.white };
    case 'appealing':
      return { label: 'On appeal', color: C.lilac, text: C.ink, dot: C.ink };
    case 'served':
      return { label: c.sentence?.mercy ? 'Mercy shown' : 'Served', color: C.green, text: C.white };
    case 'acquitted':
      return { label: c.overturned ? 'Overturned' : 'Not guilty', color: C.green, text: C.white };
    case 'dismissed':
      return { label: 'Recess', color: C.paper3, text: C.ink };
  }
}

export function StatusPill({ c }: { c: Case }) {
  const s = statusLabel(c);
  return <Pill label={s.label} color={s.color} textColor={s.text} dot={s.dot} />;
}

/** One message in the courtroom chat. */
export function ChatBubble({ m, c, sealed }: { m: ChatMsg; c: Case; sealed: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, useNativeDriver: ND, speed: 18, bounciness: 10 }).start();
  }, [a]);
  const anim = {
    opacity: a,
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
  };
  if (m.from === 'judge' || m.from === 'court') {
    return (
      <Animated.View style={[{ alignItems: 'center', marginVertical: 8, paddingHorizontal: 18 }, anim]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.ink, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%' }}>
          {m.from === 'judge' ? <Judge size={30} pose="idle" /> : null}
          <Txt v="bold" size={13.5} color={C.paper} style={{ flexShrink: 1 }}>
            {m.text}
          </Txt>
        </View>
      </Animated.View>
    );
  }
  const who = m.from as PersonId;
  const mine = who === 'you';
  const isDef = who === c.defendant;
  const color = mine ? C.mustard : isDef ? '#FFE3DD' : C.card;
  return (
    <Animated.View style={[{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8, marginVertical: 5, paddingHorizontal: 14 }, anim]}>
      <FaceOf id={who} size={40} mood={m.mood ?? 'neutral'} bg={PEOPLE[who].color + '40'} />
      <View style={{ maxWidth: '78%' }}>
        <View style={{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'center', gap: 6, marginBottom: 3, paddingHorizontal: 4 }}>
          <Txt v="black" size={12} color={C.ink2}>
            {nameOf(who)}
          </Txt>
          {m.kind === 'plea' ? <Pill label={c.plea === 'no_contest' ? 'no contest' : `plead${verbS(who)} ${c.plea === 'guilty' ? 'guilty' : 'not guilty'}`} color={C.ink} textColor={C.paper} /> : null}
          {m.kind === 'vote' ? (
            sealed ? (
              <Pill label="voted" color={C.paper2} textColor={C.ink} />
            ) : (
              <Pill label={m.vote === 'guilty' ? 'guilty' : 'not guilty'} color={m.vote === 'guilty' ? C.red : C.green} textColor={C.white} />
            )
          ) : null}
          {m.kind === 'rebuttal' ? <Pill label="objection" color={C.red} textColor={C.white} /> : null}
        </View>
        <View
          style={{
            backgroundColor: color,
            borderWidth: BORDER,
            borderColor: C.ink,
            borderRadius: 18,
            borderBottomLeftRadius: mine ? 18 : 4,
            borderBottomRightRadius: mine ? 4 : 18,
            paddingHorizontal: 13,
            paddingVertical: 9,
          }}>
          <Txt v={who === 'jules' ? 'black' : 'ui'} size={15.5} lh={21}>
            {who === 'jules' ? m.text.toUpperCase() : m.text}
          </Txt>
        </View>
      </View>
    </Animated.View>
  );
}

export function TypingBubble({ who }: { who: PersonId }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 5, paddingHorizontal: 14 }}>
      <FaceOf id={who} size={40} bg={PEOPLE[who].color + '40'} />
      <View style={{ backgroundColor: C.card, borderWidth: BORDER, borderColor: C.ink, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 8 }}>
        <Dots />
      </View>
    </View>
  );
}

/** The jury box: five faces, each lights up when they've voted. */
export function JuryBox({ c, elapsed, reveal }: { c: Case; elapsed: number; reveal: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
      {c.jurors.map((j) => {
        const msg = c.messages.find((m) => m.from === j && m.kind === 'vote');
        const voted = !!msg && msg.at <= elapsed;
        const v = c.votes[j];
        return (
          <View key={j} style={{ alignItems: 'center', width: 58 }}>
            <View style={{ opacity: voted ? 1 : 0.45 }}>
              <FaceOf id={j} size={46} mood={voted ? (reveal ? (v === 'guilty' ? 'smug' : 'happy') : 'neutral') : 'neutral'} bg={PEOPLE[j].color + '40'} />
            </View>
            <View
              style={{
                marginTop: -8,
                backgroundColor: !voted ? C.paper2 : reveal ? (v === 'guilty' ? C.red : C.green) : C.ink,
                borderWidth: 2,
                borderColor: C.ink,
                borderRadius: 8,
                paddingHorizontal: 5,
                paddingVertical: 1,
              }}>
              <Txt v="black" size={9.5} color={!voted ? C.ink3 : C.white} upper spacing={0.5}>
                {!voted ? '...' : reveal ? (v === 'guilty' ? 'guilty' : 'not g.') : 'voted'}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}
