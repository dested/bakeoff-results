import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/art/icons';
import { Judge } from '@/art/Judge';
import { Bailiff } from '@/art/Judge';
import { Stamp } from '@/art/Stamp';
import { haptics, music, sfx } from '@/audio';
import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import { BAILIFF_VOICE, CAST, JUDGE_VOICE, YOU_VOICE } from '@/data/cast';
import { duringReaction, jurorsFor } from '@/engine/court';
import { Rng } from '@/engine/rng';
import { checkText } from '@/engine/safety';
import { nameOf as nameOfState } from '@/engine/world';
import { IS_FILM, ms } from '@/film/flag';
import { actions, getState, useStore } from '@/store/store';
import type { CaseRec } from '@/store/model';
import { C, F, R } from '@/theme';
import type { FriendId, Mood, PersonId, Plea, Voice } from '@/types';
import { Btn } from '@/ui/Btn';
import { noOutline } from '@/ui/noOutline';
import { EvidenceCard } from '@/ui/Evidence';
import { Person } from '@/ui/Person';
import { Idle } from '@/ui/Idle';
import { Pop } from '@/ui/Pop';
import { Screen } from '@/ui/Screen';
import { ServeSheet } from '@/ui/ServeSheet';
import { ShareSheet } from '@/ui/Share';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';
import { Typewriter } from '@/ui/Typewriter';
import { setVerdictLock } from '@/ui/lock';
import { VerdictMoment } from '@/ui/VerdictMoment';

type Gate = null | 'plea' | 'press' | 'vote';
type SpeakerId = 'judge' | 'bailiff' | PersonId;

const WOOD = '#8A5530';
const WOOD_D = '#5C3520';
const WOOD_L = '#B27744';

const voiceOf = (id: SpeakerId): Voice => (id === 'judge' ? JUDGE_VOICE : id === 'bailiff' ? BAILIFF_VOICE : id === 'you' ? YOU_VOICE : CAST[id as FriendId].voice);

export function outcomeForYou(c: CaseRec): 'win' | 'lose' | 'neutral' {
  if (!c.verdict) return 'neutral';
  if (c.role === 'plaintiff') return c.verdict.guilty ? 'win' : 'lose';
  if (c.role === 'defendant') return c.verdict.guilty ? 'lose' : 'win';
  return 'neutral';
}

const VOTE_CHIPS = {
  guilty: ['For the record: yes.', 'Come on.', 'Guilty. Sorry. Not sorry.', 'The exhibit speaks.'],
  not_guilty: ['Too small even for us.', 'Benefit of the doubt.', 'I need a snack. Not guilty.', 'Let them live.'],
};

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width: winW, height: H } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const c = useStore((s) => s.cases[id!]);
  const myName = useStore((s) => s.me.name);
  const sentence = useStore((s) => (c?.sentenceId ? s.sentences[c.sentenceId] : undefined));
  const frivolous = useStore((s) => (c?.frivolousSentenceId ? s.sentences[c.frivolousSentenceId] : undefined));

  const nm = useCallback((p: string) => nameOfState(getState(), p as PersonId), []);

  const [speaker, setSpeaker] = useState<{ id: SpeakerId; text: string; key: number; instant: boolean } | null>(null);
  const [gate, setGate] = useState<Gate>(null);
  const [moods, setMoods] = useState<Record<string, Mood>>({});
  const [judgeMood, setJudgeMood] = useState<Mood>('neutral');
  const [bubble, setBubble] = useState<{ who: PersonId; text: string; key: number } | null>(null);
  const [verdictOn, setVerdictOn] = useState(false);
  const [replay, setReplay] = useState(false);
  const [finished, setFinished] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [serveOpen, setServeOpen] = useState(false);
  const [showExhibit, setShowExhibit] = useState(false);
  const [showJury, setShowJury] = useState(false);
  const [recessed, setRecessed] = useState(false);
  const [typedKey, setTypedKey] = useState(0);
  const keyRef = useRef(0);
  const alive = useRef(true);
  const pending = useRef<{ res: () => void; hold: number; typed: boolean } | null>(null);
  const gateRes = useRef<((v: any) => void) | null>(null);

  const sleep = (t: number) => new Promise<void>((res) => setTimeout(res, ms(t)));
  const mood = (who: string, m: Mood) => setMoods((o) => ({ ...o, [who]: m }));

  const say = useCallback(
    (who: SpeakerId, text: string, hold = 380) =>
      new Promise<void>((res) => {
        if (!alive.current) return;
        pending.current = { res, hold, typed: false };
        setSpeaker({ id: who, text, key: ++keyRef.current, instant: false });
      }),
    [],
  );
  const onTyped = () => {
    const p = pending.current;
    if (!p || p.typed) return;
    p.typed = true;
    setTypedKey(keyRef.current);
    setTimeout(() => {
      if (pending.current === p) {
        pending.current = null;
        p.res();
      }
    }, ms(p.hold));
  };
  const tapDialogue = () => {
    const p = pending.current;
    if (!p) return;
    if (!p.typed) setSpeaker((s) => (s ? { ...s, instant: true } : s));
    else {
      pending.current = null;
      p.res();
    }
  };
  const waitGate = <T,>(g: Gate) =>
    new Promise<T>((res) => {
      gateRes.current = res;
      setGate(g);
    });
  const resolveGate = (v: any) => {
    const r = gateRes.current;
    gateRes.current = null;
    setGate(null);
    r?.(v);
  };

  const react = async (n: number, only?: 'shock' | 'laugh') => {
    for (let i = 0; i < n; i++) {
      await sleep(700 + Math.random() * 600);
      if (!alive.current) return;
      const s = getState();
      const cc = s.cases[id!];
      const r = duringReaction(s, cc, new Rng(id + 'r' + i + Date.now()));
      mood(r.who, only ?? r.mood);
      setBubble({ who: r.who, text: r.text, key: ++keyRef.current });
      if (r.mood === 'shock' || only === 'shock') sfx.play('gasp', { volume: 0.7 });
      else if (r.mood === 'laugh' || only === 'laugh') sfx.play('laugh', { volume: 0.6 });
      else sfx.play('pop', { volume: 0.5 });
      setTimeout(() => setBubble((b) => (b && b.who === r.who ? null : b)), ms(2300));
    }
  };

  /* ───────── the trial ───────── */
  const script = async () => {
    const s0 = getState();
    let cc = s0.cases[id!];
    if (!cc) return;
    const vars = (x: CaseRec) => ({ P: nm(x.plaintiff), D: nm(x.defendant), thing: x.thing, title: x.title });
    const rng = new Rng(id + ':script');
    const J = CONTENT.JUDGE;
    const B = CONTENT.BAILIFF;
    setShowJury(false);

    // already decided and watched → straight to the record
    if (cc.status === 'recess') {
      setFinished(true);
      return;
    }
    if (cc.votes && cc.revealed) {
      setShowExhibit(true);
      setFinished(true);
      mood(cc.defendant, cc.verdict?.guilty ? 'sad' : 'proud');
      mood(cc.plaintiff, cc.verdict?.guilty ? 'proud' : 'sad');
      return;
    }
    music.play('trial');
    if (cc.votes && !cc.revealed) {
      // reconnected mid-reveal
      setShowExhibit(true);
      setVerdictOn(true);
      return;
    }

    // 1. all rise
    await sleep(350);
    await say('bailiff', fill(rng.pick(B.allRise), vars(cc)), 300);
    sfx.play('gavel', { volume: 0.7 });
    await say('judge', fill(rng.pick(J.readCharge), vars(cc)), 300);
    setShowExhibit(true);
    sfx.play('paper');
    // 2. plaintiff
    mood(cc.plaintiff, 'proud');
    if (cc.plaintiff === 'you') await say('you', cc.chargeText, 300);
    else await say(cc.plaintiff, cc.plaintiffLine || cc.chargeText, 300);
    mood(cc.plaintiff, 'neutral');
    // 3. plea
    if (!IS_FILM) await say('judge', fill(rng.pick(J.askPlea), vars(cc)), 200);
    if (cc.role === 'defendant' && !cc.plea) {
      await waitGate<void>('plea');
      cc = getState().cases[id!];
    }
    if (!alive.current) return;
    cc = getState().cases[id!];
    const plea = cc.plea!;
    const D = cc.defendant;
    if (plea === 'guilty') {
      mood(D, 'sweat');
      sfx.play('ooh', { volume: 0.7 });
      await say(D, cc.defense || 'Guilty.', 400);
      react(2, 'shock');
    } else if (plea === 'no_contest') {
      mood(D, 'sleepy');
      await say(D, cc.defense || 'No contest.', 400);
    } else {
      mood(D, 'smug');
      react(2);
      await say(D, cc.defense || 'Not guilty.', 500);
      mood(D, 'neutral');
      // 4. press (you, plaintiff)
      if (cc.role === 'plaintiff') {
        const choice = await waitGate<null | 'objection' | 'really' | 'record'>('press');
        if (!alive.current) return;
        if (choice) {
          const label = CONTENT.PRESS_PROMPTS.find((p) => p.id === choice)!.label;
          mood('you', 'angry');
          sfx.play('knock', { volume: 0.6 });
          await say('you', label, 200);
          const res = actions.press(id!, choice)!;
          cc = getState().cases[id!];
          setJudgeMood('sus');
          await say('judge', fill(rng.pick(res.outcome === 'zinger' ? J.pressSustained : J.pressOverruled), vars(cc)), 150);
          setJudgeMood('neutral');
          mood(D, res.outcome === 'crack' ? 'sweat' : res.outcome === 'zinger' ? 'wink' : 'smug');
          if (res.outcome === 'crack') sfx.play('gasp');
          else if (res.outcome === 'zinger') sfx.play('ooh');
          react(2, res.outcome === 'zinger' ? 'laugh' : 'shock');
          await say(D, res.reply, 600);
          mood('you', 'neutral');
        } else {
          await say('you', 'The plaintiff rests.', 250);
        }
      }
    }
    // 5. jury duty vote
    if (cc.role === 'juror') {
      mood('you', 'sus');
      await say('judge', 'The jury will now vote. That means you.', 200);
      const v = await waitGate<{ vote: 'guilty' | 'not_guilty'; comment: string }>('vote');
      if (!alive.current) return;
      actions.castVote(id!, v.vote, v.comment);
      mood('you', v.vote === 'guilty' ? 'smug' : 'proud');
      if (v.comment) {
        setBubble({ who: 'you', text: v.comment, key: ++keyRef.current });
        await sleep(1300);
        setBubble(null);
      }
    }
    // 6. deliberate
    music.play('suspense');
    setJudgeMood('sleepy');
    if (!IS_FILM) await say('bailiff', 'The jury will now deliberate.', 250);
    for (const j of jurorsFor(getState().cases[id!])) mood(j, 'sus');
    sfx.play('scribble');
    await sleep(IS_FILM ? 1700 : 1500);
    setVerdictLock(true);
    actions.deliberate(id!);
    setVerdictOn(true);
  };

  useEffect(() => {
    alive.current = true;
    script();
    return () => {
      alive.current = false;
      pending.current = null;
      gateRes.current = null;
      setVerdictLock(false);
      sfx.stopAll?.();
      music.play('lobby');
    };
  }, [id]);

  const afterVerdict = async () => {
    setVerdictOn(false);
    setReplay(false);
    const cc = getState().cases[id!];
    actions.markRevealed(id!);
    const J = CONTENT.JUDGE;
    const rng = new Rng(id + ':after');
    const vars = { P: nm(cc.plaintiff), D: nm(cc.defendant), thing: cc.thing, title: cc.title, n: cc.verdict!.g };
    const guilty = cc.verdict!.guilty;
    music.play(outcomeForYou(cc) === 'lose' ? 'defeat' : 'victory');
    mood(cc.defendant, guilty ? 'sad' : 'proud');
    mood(cc.plaintiff, guilty ? 'proud' : 'sad');
    for (const v of cc.votes!) mood(v.juror, v.mood);
    setJudgeMood(guilty ? 'smug' : 'proud');
    if (!alive.current) return;
    await say('judge', fill(rng.pick(guilty ? J.guilty : J.not_guilty), vars), 300);
    const fresh = getState();
    const sen = cc.sentenceId ? fresh.sentences[cc.sentenceId] : undefined;
    const fr = cc.frivolousSentenceId ? fresh.sentences[cc.frivolousSentenceId] : undefined;
    if ((sen || fr) && !IS_FILM) {
      await say('judge', fill(rng.pick(J.sentenceIntro), vars), 200);
      sfx.play('paper');
    }
    setFinished(true);
    setShowJury(false);
  };

  useEffect(() => {
    if (finished && gate === null) {
      // nothing
    }
  }, [finished]);

  if (!c) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <T f="display" size={24} color={C.gold}>
            CASE NOT FOUND
          </T>
          <Btn label="Back to the docket" onPress={() => router.replace('/')} style={{ marginTop: 16 }} />
        </View>
      </Screen>
    );
  }

  const recess = () => {
    if (recessed) return;
    setRecessed(true);
    alive.current = false;
    sfx.stopAll?.();
    sfx.play('gavel');
    haptics.thud();
    setVerdictOn(false);
    setGate(null);
    pending.current = null;
    setJudgeMood('proud');
    const line = fill(new Rng(id + 'rec').pick(CONTENT.JUDGE.recess), { P: nm(c.plaintiff), D: nm(c.defendant) });
    setSpeaker({ id: 'judge', text: line, key: ++keyRef.current, instant: false });
    actions.recess(id!);
    setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/')), ms(3400));
  };

  /* ───────── layout ───────── */
  const compact = H < 800;
  const sc = Math.max(0, Math.min(1, (H - 700) / 240));
  const judgeSize = Math.round(104 + 64 * sc);
  const partySize = Math.round(64 + 34 * sc);
  const jurySize = Math.round(40 + 16 * sc);
  const jurors = jurorsFor(c);
  const rowA = jurors.slice(0, 5);
  const rowB = jurors.slice(5);
  const voteOf = (j: PersonId) => (c.revealed ? c.votes?.find((v) => v.juror === j)?.vote : undefined);
  const exhibit = c.evidence.find((e) => e.kind === 'photo') ?? c.evidence.find((e) => e.kind === 'sketch') ?? c.evidence.find((e) => e.kind === 'exhibit') ?? c.evidence[0];
  const spk = speaker;
  const spkColor = !spk ? C.gold : spk.id === 'judge' ? C.gold : spk.id === 'bailiff' ? C.teal : spk.id === 'you' ? C.paper : CAST[spk.id as FriendId].color;
  const spkName = !spk ? '' : spk.id === 'judge' ? 'The Judge' : spk.id === 'bailiff' ? 'The Bailiff' : nm(spk.id);

  const partyBox = (who: PersonId, role: string, side: 'l' | 'r') => {
    const speaking = spk?.id === who;
    return (
      <View style={{ alignItems: 'center', width: partySize + 36 }}>
        <Pop k={moods[who] ?? 'n'} amount={0.1}>
          <View style={{ transform: [{ translateY: speaking ? -5 : 0 }] }}>
            <Person id={who} size={partySize} mood={moods[who] ?? 'neutral'} ring={speaking ? C.gold : undefined} />
          </View>
        </Pop>
        <View style={{ marginTop: -6, width: partySize + 30, height: 22, backgroundColor: WOOD, borderWidth: 3, borderColor: C.ink, borderRadius: 6, alignItems: 'center', justifyContent: 'center' }}>
          <T f="uiHeavy" size={11} color={C.paper} lh={13} numberOfLines={1}>
            {nm(who)}
          </T>
        </View>
        <T f="marker" size={11} color={C.mute} lh={14}>
          {role}
        </T>
      </View>
    );
  };

  return (
    <Screen
      kav
      overlay={
        <>
          {verdictOn && c.votes ? (
            <VerdictMoment c={c} nameOf={nm} youOutcome={outcomeForYou(c)} replay={replay} onDone={replay ? () => { setVerdictOn(false); setReplay(false); music.play('lobby'); } : afterVerdict} />
          ) : null}
          <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} c={c} />
          {sentence ? <ServeSheet visible={serveOpen} onClose={() => setServeOpen(false)} sentenceId={sentence.id} /> : null}
        </>
      }
    >
      {/* header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, height: 48 }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-left" size={20} color={C.paper} />
        </Tap>
        <View style={{ flex: 1 }}>
          <T f="display" size={15} color={C.gold} lh={18} numberOfLines={1}>
            {nm(c.plaintiff).toUpperCase()} v. {nm(c.defendant).toUpperCase()}
          </T>
          <T f="type" size={12} color={C.mute} lh={14} numberOfLines={1}>
            {c.title}
          </T>
        </View>
        {!finished && !recessed ? (
          <Tap onPress={recess} film="trial.recess" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 34, borderRadius: 17, backgroundColor: C.plum2, borderWidth: 2.5, borderColor: C.plum4 }}>
            <Icon name="hourglass" size={15} color={C.mute} />
            <T f="uiHeavy" size={12} color={C.mute}>
              Not funny anymore
            </T>
          </Tap>
        ) : null}
      </View>

      {/* bench */}
      <View style={{ alignItems: 'center', marginTop: 2 }}>
        <Idle seed={`${id}judge`} amp={1.4}>
        <Pop k={judgeMood} amount={0.07}>
          <Judge mood={spk?.id === 'judge' && !finished ? (judgeMood === 'neutral' ? 'neutral' : judgeMood) : judgeMood} size={judgeSize} />
        </Pop>
        </Idle>
        <View style={{ marginTop: -22, width: W * 0.7, height: 30, backgroundColor: WOOD, borderWidth: 3, borderColor: C.ink, borderRadius: 8, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
          <View style={{ position: 'absolute', left: 8, right: 8, top: 4, height: 3, backgroundColor: WOOD_L, borderRadius: 2, opacity: 0.6 }} />
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.gold, paddingHorizontal: 10, borderRadius: 4, borderWidth: 2, borderColor: C.ink }}>
            <Icon name="scales" size={13} color={C.ink} />
            <T f="display" size={10} color={C.ink} lh={14} ls={1}>
              THE COURT
            </T>
          </View>
        </View>
      </View>

      {/* parties + exhibit */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 10, marginTop: 8, height: partySize + 54 }}>
        {partyBox(c.plaintiff, 'PLAINTIFF', 'l')}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {showExhibit && exhibit ? (
            <Pop k="ex" onMount amount={0.2}>
              <EvidenceCard ev={exhibit} label="EXHIBIT A" size={compact ? 92 : 108} tilt={-3} />
            </Pop>
          ) : null}
        </View>
        {partyBox(c.defendant, 'DEFENDANT', 'r')}
      </View>

      {/* dialogue / sentence */}
      <View style={{ flex: 1, paddingHorizontal: 14, paddingTop: 14, minHeight: 100, justifyContent: finished ? 'flex-start' : 'center' }}>
        {finished && !recessed ? (
          <ResultPanel c={c} sentence={sentence} frivolous={frivolous} nm={nm} onReplay={() => { setReplay(true); setVerdictOn(true); }} showJury={showJury} setShowJury={setShowJury} />
        ) : spk ? (
          <Tap onPress={tapDialogue} sound={null} haptic={null} scaleTo={0.99}>
            <View style={{ backgroundColor: C.paper, borderRadius: R.md, borderWidth: 3, borderColor: C.ink, padding: 12, paddingTop: 18, minHeight: 92, boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
              <View style={{ position: 'absolute', top: -13, left: 12, backgroundColor: spkColor, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 1 }}>
                <T f="uiHeavy" size={13} color={C.ink} lh={18}>
                  {spkName}
                </T>
              </View>
              {typedKey === spk.key && gate === null && !finished ? (
                <View style={{ position: 'absolute', right: 10, bottom: 8 }}>
                  <Pop k={spk.key} onMount amount={0.3}>
                    <Icon name="chevron-right" size={18} color={C.red2} />
                  </Pop>
                </View>
              ) : null}
              <Typewriter key={spk.key} text={spk.text} voice={voiceOf(spk.id)} instant={spk.instant} onDone={onTyped} style={{ fontSize: spk.text.length > 110 ? 16 : 18, lineHeight: spk.text.length > 110 ? 21 : 24 }} />
            </View>
          </Tap>
        ) : null}
      </View>

      {/* jury box */}
      {finished && compact ? null : (
      <View style={{ marginHorizontal: 10, marginBottom: 6, paddingVertical: 8, paddingHorizontal: 6, backgroundColor: WOOD_D, borderWidth: 3, borderColor: C.ink, borderRadius: 14, alignItems: 'center', gap: 4 }}>
        <View style={{ position: 'absolute', top: -11, alignSelf: 'center', backgroundColor: C.gold, borderWidth: 2.5, borderColor: C.ink, borderRadius: 8, paddingHorizontal: 10 }}>
          <T f="display" size={10} color={C.ink} lh={15} ls={1}>
            THE JURY
          </T>
        </View>
        {[rowA, rowB].map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            {row.map((j) => {
              const v = voteOf(j);
              const talking = bubble?.who === j;
              return (
                <View key={j} style={{ width: jurySize + 8, alignItems: 'center' }}>
                  {talking ? (
                    <View pointerEvents="none" style={{ position: 'absolute', bottom: jurySize + 6, left: ri === 0 && row.indexOf(j) > 2 ? undefined : -4, right: ri === 0 && row.indexOf(j) > 2 ? -4 : undefined, zIndex: 20, width: 150 }}>
                      <Pop k={bubble!.key} onMount amount={0.12}>
                        <View style={{ backgroundColor: C.paper, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 4 }}>
                          <T f="uiBold" size={12} color={C.ink} lh={15}>
                            {bubble!.text}
                          </T>
                        </View>
                      </Pop>
                    </View>
                  ) : null}
                  <Idle seed={`${id}${j}`} amp={1.6}>
                    <Pop k={moods[j] ?? 'n'} amount={0.14}>
                      <Person id={j} size={jurySize} mood={moods[j] ?? 'neutral'} ring={v ? (v === 'guilty' ? C.red : C.green) : undefined} />
                    </Pop>
                  </Idle>
                  <T f="uiBold" size={10} color={v ? (v === 'guilty' ? '#FF9A93' : '#7FE3B3') : C.mute} lh={12}>
                    {nm(j)}
                  </T>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      )}

      {/* tray */}
      <View style={{ paddingHorizontal: 14, paddingBottom: 10, minHeight: 90 }}>
        {gate === 'plea' ? <PleaTray c={c} onDone={(plea, def) => { actions.setPlea(id!, plea, def); resolveGate(undefined); }} /> : null}
        {gate === 'press' ? <PressTray compact={compact} onPick={(p) => resolveGate(p)} /> : null}
        {gate === 'vote' ? <VoteTray c={c} onVote={(vote, comment) => resolveGate({ vote, comment })} nm={nm} /> : null}
        {finished && !recessed ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {c.verdict ? <Btn label="Share verdict" icon="share" tone="gold" grow film="case.share" onPress={() => setShareOpen(true)} /> : null}
              {sentence && sentence.owner === 'you' && sentence.status === 'pending' ? (
                <Btn label="Serve it" icon="check" tone="green" grow film="case.serve" onPress={() => setServeOpen(true)} />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {c.role === 'defendant' && c.verdict?.guilty && sentence?.status === 'pending' && !c.appeal ? (
                <Btn label="Appeal" icon="scales" tone="pink" grow film="case.appeal" onPress={() => router.push(`/appeal/${id}`)} />
              ) : null}
              <Btn label="Docket" tone="plum" grow film="case.docket" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

/* ───────── trays ───────── */

function PleaTray({ c, onDone }: { c: CaseRec; onDone: (p: Plea, defense: string) => void }) {
  const [plea, setPlea] = useState<Plea | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const rng = useRef(new Rng(c.id + 'plea')).current;
  const chips = useMemo(() => new Rng(c.id + 'chips').shuffle(CONTENT.USER_DEFENSE_CHIPS).slice(0, 8), [c.id]);
  const pick = (p: Plea) => {
    setPlea(p);
    setErr('');
  };
  const submit = () => {
    if (!plea) return;
    const t = text.trim();
    if (t) {
      const chk = checkText(t, { min: 0, max: 120 });
      if (!chk.ok) {
        setErr(chk.hint ?? '');
        sfx.play('buzzer');
        return;
      }
    }
    const line = t || rng.pick(CONTENT.USER_PLEA_LINES[plea]);
    onDone(plea, line);
  };
  const OPTS: { id: Plea; label: string; tone: 'red' | 'green' | 'plum'; sub: string }[] = [
    { id: 'guilty', label: 'Guilty', tone: 'red', sub: 'honesty!' },
    { id: 'not_guilty', label: 'Not guilty', tone: 'green', sub: 'fight it' },
    { id: 'no_contest', label: 'No contest', tone: 'plum', sub: "I'm tired" },
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {OPTS.map((o) => (
          <Btn key={o.id} label={o.label} sub={o.sub} tone={plea === o.id ? 'gold' : o.tone} size="md" grow film={`plea.${o.id}`} onPress={() => pick(o.id)} />
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginHorizontal: -14 }} contentInset={{ left: 14 }}>
        <View style={{ width: 8 }} />
        {chips.map((t) => (
          <Tap key={t} film={`plea.chip`} onPress={() => setText(t)} sound="tick" style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: text === t ? C.gold : C.plum3, borderWidth: 2, borderColor: C.ink }}>
            <T f="uiBold" size={13} color={text === t ? C.ink : C.paper}>
              {t}
            </T>
          </Tap>
        ))}
        <View style={{ width: 8 }} />
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Your defense (optional)..."
          placeholderTextColor="#8A74AE"
          maxLength={120}
          style={{ flex: 1, height: 46, backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, paddingHorizontal: 12, fontFamily: F.type, fontSize: 15, color: C.ink, ...noOutline }}
        />
        <Btn label="Enter plea" tone="gold" size="md" film="plea.submit" disabled={!plea} onPress={submit} />
      </View>
      {err ? (
        <T f="uiBold" size={12} color={C.pink}>
          {err}
        </T>
      ) : null}
    </View>
  );
}

function PressTray({ onPick, compact }: { onPick: (p: null | 'objection' | 'really' | 'record') => void; compact?: boolean }) {
  const prompts = CONTENT.PRESS_PROMPTS;
  const tone = (i: number) => (i === 0 ? 'red' : i === 1 ? 'pink' : 'teal') as 'red' | 'pink' | 'teal';
  if (compact) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {prompts.map((p, i) => (
          <View key={p.id} style={{ width: '48.5%' }}>
            <Btn label={p.label} tone={tone(i)} size="sm" film={`press.${p.id}`} onPress={() => onPick(p.id)} />
          </View>
        ))}
        <View style={{ width: '48.5%' }}>
          <Btn label="Rest my case" tone="plum" size="sm" film="press.rest" onPress={() => onPick(null)} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <T f="marker" size={14} color={C.gold} center>
        The defendant said that out loud. Press them?
      </T>
      <View style={{ gap: 8 }}>
        {prompts.map((p, i) => (
          <Btn key={p.id} label={p.label} sub={p.sub} tone={tone(i)} size="md" film={`press.${p.id}`} onPress={() => onPick(p.id)} />
        ))}
        <Btn label="Rest my case" tone="plum" size="sm" film="press.rest" onPress={() => onPick(null)} />
      </View>
    </View>
  );
}

function VoteTray({ c, onVote, nm }: { c: CaseRec; onVote: (v: 'guilty' | 'not_guilty', comment: string) => void; nm: (p: string) => string }) {
  const rng = useRef(new Rng(c.id + 'vt')).current;
  const [chip] = useState(() => ({ guilty: rng.pick(VOTE_CHIPS.guilty), not_guilty: rng.pick(VOTE_CHIPS.not_guilty) }));
  return (
    <View style={{ gap: 8 }}>
      <T f="marker" size={14} color={C.gold} center>
        {nm(c.plaintiff)} says {nm(c.defendant)} {c.chargeText.charAt(0).toLowerCase() + c.chargeText.slice(1).replace(/\.$/, '')}. Your vote?
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label="Guilty" sub={chip.guilty} tone="red" size="lg" grow film="vote.guilty" onPress={() => onVote('guilty', chip.guilty)} />
        <Btn label="Not guilty" sub={chip.not_guilty} tone="green" size="lg" grow film="vote.not_guilty" onPress={() => onVote('not_guilty', chip.not_guilty)} />
      </View>
    </View>
  );
}

/* ───────── result panel ───────── */

function ResultPanel({
  c, sentence, frivolous, nm, onReplay, showJury, setShowJury,
}: { c: CaseRec; sentence?: import('@/store/model').SentenceRec; frivolous?: import('@/store/model').SentenceRec; nm: (p: string) => string; onReplay: () => void; showJury: boolean; setShowJury: (b: boolean) => void }) {
  const guilty = c.verdict?.guilty;
  const sen = sentence ?? frivolous;
  const margin = c.verdict ? `${Math.max(c.verdict.g, c.verdict.n - c.verdict.g)}\u2013${Math.min(c.verdict.g, c.verdict.n - c.verdict.g)}` : '';
  const who = sen ? nm(sen.owner) : '';
  const due = sen ? dueLabel(sen.due) : '';
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
      {c.verdict ? (
        <View style={{ backgroundColor: C.paper, borderRadius: R.md, borderWidth: 3, borderColor: C.ink, padding: 12, boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Stamp text={guilty ? 'GUILTY' : 'NOT GUILTY'} color={guilty ? C.red : C.green2} width={130} rotate={-4} />
            <View style={{ flex: 1 }}>
              <T f="display" size={24} color={C.ink} lh={26}>
                {margin}
              </T>
              <Tap onPress={onReplay} sound="tick" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="star" size={13} color={C.red2} />
                <T f="uiHeavy" size={12} color={C.red2}>
                  Replay the verdict
                </T>
              </Tap>
            </View>
          </View>
          {sen ? (
            <View style={{ marginTop: 10, borderTopWidth: 2, borderColor: C.paper3, paddingTop: 8 }}>
              <T f="uiHeavy" size={11} color={C.red2} upper ls={1}>
                {sen.kind === 'frivolous' ? `Sour grapes sentence · ${who}` : sen.kind === 'contempt' ? `Contempt · ${who}` : `Sentence · ${who}`}
              </T>
              <T f="marker" size={17} color={C.ink} lh={22} style={{ marginTop: 2 }}>
                {sen.text}
              </T>
              <T f="ui" size={12} color={C.plum3} style={{ marginTop: 4 }}>
                {sen.status === 'served' ? 'SERVED.' : sen.status === 'commuted' ? 'Overturned on appeal.' : `Due ${due}. Small, voluntary, and funny. Not-funny-anymore button works here too.`}
              </T>
            </View>
          ) : (
            <T f="uiBold" size={14} color={C.ink} style={{ marginTop: 8 }}>
              No sentence. The defendant walks free, probably with a snack.
            </T>
          )}
          {c.mitigation ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'flex-start' }}>
              <Icon name="heart" size={16} color={C.pink} fill={C.pink} />
              <T f="uiBold" size={13} color={C.plum3} style={{ flex: 1 }}>
                Noted in mitigation, otherwise lovely: {c.mitigation}
              </T>
            </View>
          ) : null}
        </View>
      ) : null}
      {c.votes ? (
        <Tap onPress={() => setShowJury(!showJury)} sound="tick" style={{ marginTop: 10, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chat" size={16} color={C.gold} />
          <T f="uiHeavy" size={13} color={C.gold}>
            {showJury ? 'Hide' : 'Read'} what the jury said
          </T>
        </Tap>
      ) : null}
      {showJury && c.votes ? (
        <View style={{ marginTop: 8, gap: 6 }}>
          {c.votes.map((v) => (
            <View key={String(v.juror)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.plum2, borderRadius: 12, padding: 8, borderWidth: 2, borderColor: C.plum3 }}>
              <Person id={v.juror} size={36} mood={v.mood} />
              <View style={{ flex: 1 }}>
                <T f="uiHeavy" size={12} color={v.vote === 'guilty' ? '#FF9A93' : '#7FE3B3'}>
                  {nm(v.juror)} · {v.vote === 'guilty' ? 'GUILTY' : 'NOT GUILTY'}
                </T>
                <T f="ui" size={13} color={C.paper} lh={16}>
                  {v.comment || '...'}
                </T>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

export function dueLabel(due: number): string {
  const d = due - Date.now();
  if (d < 0) return 'now (overdue, but nobody is panicking)';
  const h = Math.round(d / 3600e3);
  if (h < 1) return 'within the hour';
  if (h < 20) return `in about ${h}h`;
  return `in about ${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? '' : 's'}`;
}
