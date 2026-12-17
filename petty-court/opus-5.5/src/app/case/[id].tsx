import type { HostRef, ScrollRef } from '@/film/targets';
import { pettyCheck } from '@/data/filter';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CrimeIcon } from '@/art/CrimeIcon';
import { Icon } from '@/art/Icons';
import { Judge } from '@/art/Judge';
import { sfx } from '@/audio/sfx';
import { EXCUSES, JUDGE, PLEAS } from '@/data/lines';
import { PEOPLE } from '@/data/people';
import { registerTarget } from '@/film/targets';
import { caseNo, fill, nameOf } from '@/engine/text';
import type { Case, Evidence, Plea } from '@/engine/types';
import { playerVote, acceptProof, addRebuttal, askMercy, rejectProof, callRecess, chargeTitle, crimeOf, fileAppeal, playerPlea, showMercy, submitProof } from '@/engine/world';
import { IS_FILM, mutate, onWorldEvent, setViewing, useNow, useWorld } from '@/store/store';
import { ChatBubble, FaceOf, JuryBox, StatusPill, TypingBubble } from '@/ui/CaseBits';
import { EvidenceView } from '@/ui/Evidence';
import { haptic } from '@/ui/feedback';
import { Btn, Card, Pill, PopIn, Press, Rise, SectionLabel, SlamStamp, Stamp, Txt } from '@/ui/kit';
import { ProofSheet } from '@/ui/ProofSheet';
import { C } from '@/ui/theme';
import { IconBtn } from '@/ui/IconBtn';

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useWorld();
  const c = w.cases.find((x) => x.id === id);
  const insets = useSafeAreaInsets();
  const now = useNow(200);
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const scroll = useRef<ScrollRef>(null);
  const [proofOpen, setProofOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'appeal' | 'recess'>(null);

  const elapsed = c ? now - c.filedAt : 0;
  const visible = useMemo(() => (c ? c.messages.filter((m) => m.at <= elapsed).sort((a, b) => a.at - b.at) : []), [c, elapsed]);
  const nextMsg = c ? c.messages.filter((m) => m.at > elapsed).sort((a, b) => a.at - b.at)[0] : undefined;
  const typingWho = nextMsg && nextMsg.at - elapsed < 1100 && nextMsg.from !== 'judge' && nextMsg.from !== 'court' ? nextMsg.from : null;
  const count = visible.length;
  const lastCount = useRef(count);

  useEffect(() => {
    if (count > lastCount.current) {
      const m = visible[visible.length - 1];
      if (m && lastCount.current > 0) {
        sfx(m.kind === 'vote' ? 'tap2' : 'pop', { volume: 0.8 });
        haptic('light');
      }
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    }
    lastCount.current = count;
  }, [count, visible]);

  // the answer to a plea for mercy lands with weight
  useEffect(
    () =>
      onWorldEvent((e) => {
        if (e.type !== 'mercy' || e.caseId !== id) return;
        sfx(e.granted ? 'served' : 'sad_trombone');
        haptic(e.granted ? 'success' : 'error');
      }),
    [id],
  );

  useFocusEffect(
    useCallback(() => {
      setViewing(id ?? null);
      return () => setViewing(null);
    }, [id]),
  );
  const afterKey = c ? `${c.status}|${c.sentence?.proofEvidence ? 1 : 0}|${c.sentence?.servedAt ? 1 : 0}|${c.appeal?.outcome ?? ''}` : '';
  useEffect(() => {
    if (!afterKey) return;
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 350);
    return () => clearTimeout(t);
  }, [afterKey]);

  useEffect(() => registerTarget('case-scroll', { ref: { current: null }, scrollTo: (y) => scroll.current?.scrollTo({ y, animated: true }) }), []);

  if (!c) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper, padding: 30 }}>
        <Judge size={120} pose="sleepy" />
        <Txt v="display" size={24} center style={{ marginTop: 12 }}>
          Case not found
        </Txt>
        <Txt v="ui" size={15} center color={C.ink2}>
          Struck from the record, or it never happened. The court is too tired to check.
        </Txt>
        <Btn label="Back to the docket" onPress={() => router.replace('/')} style={{ marginTop: 18, alignSelf: 'center' }} />
      </View>
    );
  }

  const crime = crimeOf(c);
  const youArePla = c.plaintiff === 'you';
  const youAreDef = c.defendant === 'you';
  const reveal = !!c.verdictSeen;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      {/* header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 }}>
        <IconBtn name="back" filmId="case-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }}>
          <Txt v="type" size={13} color={C.ink2} numberOfLines={1}>
            {caseNo(c.no)}
            {c.nickname ? ` · ${c.nickname}` : ''}
          </Txt>
          <Txt v="display" size={(nameOf(c.plaintiff) + nameOf(c.defendant)).length > 11 && W < 400 ? 16 : 19} numberOfLines={1}>
            {nameOf(c.plaintiff)} v. {nameOf(c.defendant)}
          </Txt>
        </View>
        <StatusPill c={c} />
      </View>

      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        {/* the charge */}
        <View style={{ paddingHorizontal: 14 }}>
          <Rise>
            <Card color="#F2D58F" radius={16} pad={14}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Press onPress={() => router.push(`/record/${c.plaintiff}`)} shadow={0} border={0} color="transparent" sound="tap2" style={{ width: 90 }} faceStyle={{ alignItems: 'center' }}>
                  <FaceOf id={c.plaintiff} size={70} mood={c.verdict === 'guilty' && reveal ? 'smug' : c.verdict === 'not_guilty' && reveal ? 'sad' : 'angry'} />
                  <Txt v="black" size={13} style={{ marginTop: 2 }}>
                    {nameOf(c.plaintiff)}
                  </Txt>
                  <Txt v="type" size={10.5} color={C.ink2}>
                    PLAINTIFF
                  </Txt>
                </Press>
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <CrimeIcon name={crime.icon} size={54} />
                  <Txt v="display" size={20}>
                    v.
                  </Txt>
                </View>
                <Press onPress={() => router.push(`/record/${c.defendant}`)} filmId="case-def-face" shadow={0} border={0} color="transparent" sound="tap2" style={{ width: 90 }} faceStyle={{ alignItems: 'center' }}>
                  <FaceOf id={c.defendant} size={70} mood={c.verdict === 'guilty' && reveal ? 'sad' : c.verdict === 'not_guilty' && reveal ? 'happy' : 'smug'} />
                  <Txt v="black" size={13} style={{ marginTop: 2 }}>
                    {nameOf(c.defendant)}
                  </Txt>
                  <Txt v="type" size={10.5} color={C.ink2}>
                    DEFENDANT
                  </Txt>
                </Press>
              </View>
              <View style={{ height: 2, backgroundColor: C.ink, opacity: 0.15, marginVertical: 10 }} />
              <Txt v="type" size={12} color={C.ink2}>
                THE CHARGE
              </Txt>
              <Txt v="black" size={19} lh={23}>
                {chargeTitle(c)}
              </Txt>
              <Txt v="type" size={12} color={C.ink2} style={{ marginTop: 10, marginBottom: 4 }}>
                EXHIBIT A
              </Txt>
              <EvidenceView e={c.evidence} width={W - 28 - 34} />
              {reveal && c.verdict ? (
                <View style={{ position: 'absolute', right: 10, bottom: 12 }}>
                  <Stamp text={c.verdict === 'guilty' ? 'Guilty' : 'Not guilty'} color={c.verdict === 'guilty' ? C.red : C.green} size={26} rotate={-10} />
                </View>
              ) : null}
            </Card>
          </Rise>
        </View>

        {/* the trial */}
        <View style={{ paddingHorizontal: 14 }}>
          <SectionLabel>{c.historic ? 'From the archive' : 'The courtroom'}</SectionLabel>
        </View>
        {c.historic ? (
          <Txt v="type" size={15} color={C.ink2} style={{ paddingHorizontal: 18 }}>
            This case was heard before you joined the group chat. The transcript has been eaten by Biscuit.
          </Txt>
        ) : null}
        {visible.map((m) => (
          <ChatBubble key={m.id} m={m} c={c} sealed={!reveal} />
        ))}
        {typingWho ? <TypingBubble who={typingWho as never} /> : null}

        {/* jury box */}
        {!c.historic ? (
          <View style={{ marginTop: 16, paddingHorizontal: 14 }}>
            <View style={{ backgroundColor: C.paper2, borderRadius: 18, borderWidth: 2, borderColor: C.paper3, paddingVertical: 12 }}>
              <Txt v="black" size={11} color={C.ink2} upper spacing={1.6} center style={{ marginBottom: 8 }}>
                {c.status === 'dismissed' ? 'The jury · sent home, votes shredded' : `The jury ${reveal ? '' : '· votes sealed until the verdict'}`}
              </Txt>
              <JuryBox c={c} elapsed={elapsed} reveal={reveal} />
            </View>
          </View>
        ) : null}

        {/* sentence & aftermath */}
        <View style={{ paddingHorizontal: 14, marginTop: 8 }}>
          <Aftermath c={c} now={now} youArePla={youArePla} youAreDef={youAreDef} W={W} onServe={() => setProofOpen(true)} onAppeal={() => setConfirm('appeal')} />
        </View>

        {['awaiting_plea', 'in_session', 'verdict_ready', 'sentenced'].includes(c.status) && (youArePla || youAreDef || c.jurors.includes('you')) ? (
          <Pressable onPress={() => setConfirm('recess')} style={{ alignSelf: 'center', marginTop: 26, padding: 8 }}>
            <Txt v="bold" size={13} color={C.ink3} center>
              Not funny anymore? <Txt v="black" size={13} color={C.ink2} style={{ textDecorationLine: 'underline' }}>Call recess</Txt>
            </Txt>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* bottom actions */}
      <BottomAction c={c} elapsed={elapsed} youArePla={youArePla} youAreDef={youAreDef} insetsBottom={insets.bottom} />

      {proofOpen ? (
        <ProofSheet
          c={c}
          onClose={() => setProofOpen(false)}
          onSubmit={(e: Evidence) => {
            mutate((wd) => submitProof(wd, c.id, e, Date.now()));
            setProofOpen(false);
            sfx('paper');
            haptic('success');
          }}
        />
      ) : null}
      {confirm ? (
        <ConfirmSheet
          kind={confirm}
          c={c}
          onCancel={() => setConfirm(null)}
          onOk={() => {
            if (confirm === 'appeal') {
              mutate((wd) => fileAppeal(wd, c.id, 'you', Date.now()));
              sfx('appeal');
              haptic('heavy');
            } else {
              mutate((wd) => callRecess(wd, c.id, Date.now()));
              sfx('paper');
              haptic('success');
            }
            setConfirm(null);
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------------------------

function BottomAction({ c, elapsed, youArePla, youAreDef, insetsBottom }: { c: Case; elapsed: number; youArePla: boolean; youAreDef: boolean; insetsBottom: number }) {
  const [rebutted, setRebutted] = useState(c.messages.some((m) => m.kind === 'rebuttal'));
  if (c.status === 'awaiting_plea' && youAreDef) return <PleaPanel c={c} insetsBottom={insetsBottom} />;
  const onJury = c.jurors.includes('you');
  if (c.status === 'in_session' && onJury && !c.votes.you && elapsed > (c.pleaAt ?? 0) + 800) return <JurorPanel c={c} insetsBottom={insetsBottom} />;
  let body: React.ReactNode = null;
  const rebutOpts = ['Objection!', 'I have receipts.', 'Look at the evidence.', 'Lies. All lies.'];
  const rebutChips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 12 }}>
      {rebutOpts.map((o, oi) => (
        <Btn
          key={o}
          filmId={`rebut-${oi}`}
          label={o}
          size="sm"
          color={o === 'Objection!' ? C.red : C.card}
          textColor={o === 'Objection!' ? C.white : C.ink}
          sound={o === 'Objection!' ? 'objection' : 'tap'}
          onPress={() => {
            setRebutted(true);
            mutate((wd) => addRebuttal(wd, c.id, 'you', o, Date.now()));
          }}
        />
      ))}
    </ScrollView>
  );
  if (c.status === 'verdict_ready' && (youArePla || youAreDef || onJury)) {
    body = (
      <PopIn>
        {youArePla && !rebutted ? (
          // missed your moment while the jury was out? one last word, for the record
          <View style={{ marginBottom: 10 }}>
            <Txt v="black" size={11} color={C.ink2} upper spacing={1.4} style={{ marginBottom: 6 }}>
              Last word, for the record
            </Txt>
            {rebutChips}
          </View>
        ) : null}
        <Btn
          label="Hear the verdict"
          sub="the jury is back"
          size="xl"
          color={C.red}
          textColor={C.white}
          full
          filmId="hear-verdict"
          sound="gavel"
          hapticKind="heavy"
          onPress={() => router.push(`/verdict/${c.id}`)}
        />
      </PopIn>
    );
  } else if (c.status === 'in_session' && youArePla && !rebutted && elapsed > (c.pleaAt ?? 0) + 600) {
    body = (
      <PopIn>
        <Txt v="black" size={11} color={C.ink2} upper spacing={1.4} style={{ marginBottom: 6 }}>
          Your turn · one rebuttal
        </Txt>
        {rebutChips}
      </PopIn>
    );
  } else if (c.status === 'in_session') {
    body = (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center', paddingVertical: 6 }}>
        <Judge size={34} pose="sleepy" />
        <Txt v="bold" size={14} color={C.ink2}>
          The jury is deliberating. Loudly.
        </Txt>
      </View>
    );
  }
  if (!body) return null;
  return <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: insetsBottom + 12, borderTopWidth: 2, borderColor: C.paper3, backgroundColor: C.paper }}>{body}</View>;
}

function JurorPanel({ c, insetsBottom }: { c: Case; insetsBottom: number }) {
  const [vote, setVote] = useState<'guilty' | 'not_guilty' | null>(null);
  const voteRef = useRef(vote);
  voteRef.current = vote;
  const lines = vote === 'guilty' ? ['Guilty. Obviously.', 'I have seen enough.', 'The evidence speaks. It says guilty.', 'Guilty, and I want it on the record.'] : ['Not guilty. Let them live.', 'Reasonable doubt. Reasonable fries.', 'Everyone deserves one free crime.', 'Not guilty. This time.'];
  const cast = (v: 'guilty' | 'not_guilty', text: string) => mutate((wd) => playerVote(wd, c.id, v, text, Date.now()));
  // walking away after choosing still counts: the court takes the vote without the speech
  useEffect(
    () => () => {
      const v = voteRef.current;
      if (v) cast(v, v === 'guilty' ? 'Guilty.' : 'Not guilty.');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: insetsBottom + 12, borderTopWidth: 2, borderColor: C.paper3, backgroundColor: C.paper }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Txt v="display" size={18} style={{ flex: 1 }}>
          {vote ? 'Your vote:' : 'You’re on the jury.'}
        </Txt>
        {vote ? (
          <>
            <Pill label={vote === 'guilty' ? 'Guilty' : 'Not guilty'} color={vote === 'guilty' ? C.red : C.green} textColor={C.white} />
            <Pressable onPress={() => setVote(null)} hitSlop={10}>
              <Txt v="bold" size={13} color={C.ink2} style={{ textDecorationLine: 'underline' }}>
                change
              </Txt>
            </Pressable>
          </>
        ) : (
          <Txt v="bold" size={12} color={C.ink3}>
            votes are sealed
          </Txt>
        )}
      </View>
      {!vote ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label="Guilty" size="lg" color={C.red} textColor={C.white} style={{ flex: 1 }} full sound="vote_guilty" onPress={() => setVote('guilty')} />
          <Btn label="Not guilty" size="lg" color={C.green} textColor={C.white} style={{ flex: 1 }} full sound="vote_ng" onPress={() => setVote('not_guilty')} />
        </View>
      ) : (
        <View>
          <Txt v="black" size={11} color={C.ink2} upper spacing={1.4} style={{ marginBottom: 6 }}>
            Say it to the room, or just vote
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 12 }}>
            <Btn
              label="Just vote"
              size="sm"
              color={vote === 'guilty' ? C.red : C.green}
              textColor={C.white}
              onPress={() => {
                const v = vote;
                setVote(null);
                cast(v, v === 'guilty' ? 'Guilty.' : 'Not guilty.');
              }}
            />
            {lines.map((l) => (
              <Btn
                key={l}
                label={l}
                size="sm"
                color={C.card}
                onPress={() => {
                  const v = vote;
                  setVote(null);
                  cast(v, l);
                }}
              />
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function PleaPanel({ c, insetsBottom }: { c: Case; insetsBottom: number }) {
  const [plea, setPlea] = useState<Plea | null>(null);
  const [text, setText] = useState('');
  const [struck, setStruck] = useState(false);
  const crime = crimeOf(c);
  const ideas = useMemo(() => {
    // borrow excuses from the friends who are best at them
    const pool: string[] = [];
    for (const p of Object.values(EXCUSES)) {
      const l = p[crime.category];
      if (l) pool.push(...l);
    }
    for (const p of Object.values(PLEAS)) pool.push(...p.not_guilty.slice(0, 1));
    return pool
      .filter((l) => !/\{def/.test(l))
      .slice(0, 40)
      .map((l) => fill(l, { pla: c.plaintiff, thing: crime.thing, crime: chargeTitle(c) }));
  }, [c, crime]);
  const [ii, setIi] = useState(0);
  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: insetsBottom + 12, borderTopWidth: 2, borderColor: C.paper3, backgroundColor: C.paper }}>
      <Txt v="display" size={18} style={{ marginBottom: 8 }}>
        How do you plead?
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(
          [
            ['not_guilty', 'Not guilty', C.green],
            ['guilty', 'Guilty', C.red],
            ['no_contest', 'No contest', C.card],
          ] as const
        ).map(([k, label, col]) => (
          <Btn
            key={k}
            label={label}
            size="sm"
            color={plea === k ? col : C.card}
            textColor={plea === k && col !== C.card ? C.white : C.ink}
            style={{ flex: 1 }}
            full
            onPress={() => {
              setPlea(k);
              if (!text && k === 'guilty') setText('Yes. And I would do it again.');
            }}
          />
        ))}
      </View>
      {plea ? (
        <View style={{ marginTop: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1, borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, backgroundColor: C.card }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Your statement to the court"
                placeholderTextColor={C.ink3}
                maxLength={120}
                style={{ fontFamily: 'BricolageGrotesque_500Medium', fontSize: 16, padding: 12, color: C.ink }}
              />
            </View>
            <Pressable
              onPress={() => {
                setText(ideas[ii % Math.max(1, ideas.length)] ?? '');
                setIi(ii + 1);
                sfx('tap2');
              }}
              style={{ padding: 10, borderRadius: 12, borderWidth: 2, borderColor: C.ink, backgroundColor: C.paper2 }}>
              <Icon name="sparkle" size={20} color={C.ink} />
            </Pressable>
          </View>
          <Btn
            label="Enter plea"
            size="lg"
            color={C.ink}
            textColor={C.mustard}
            full
            style={{ marginTop: 10 }}
            sound="gavel"
            hapticKind="heavy"
            onPress={() => {
              // the defence gets the same rules as the prosecution
              if (text.trim() && !pettyCheck(text).ok) {
                sfx('objection');
                haptic('error');
                setStruck(true);
                setText('');
                return;
              }
              mutate((wd) => playerPlea(wd, c.id, plea, text.trim() || (plea === 'guilty' ? 'I did it.' : plea === 'no_contest' ? 'No comment.' : 'I did nothing wrong, ever.'), Date.now()));
            }}
          />
          {struck ? (
            <Txt v="bold" size={13} color={C.red} center style={{ marginTop: 8 }}>
              Struck from the record. Plead about the crime, not the person.
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------

function fmtDue(ms: number): string {
  if (ms <= 0) return 'overdue';
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  return `${h}h ${m}m left`;
}

function Aftermath({ c, now, youArePla, youAreDef, W, onServe, onAppeal }: { c: Case; now: number; youArePla: boolean; youAreDef: boolean; W: number; onServe: () => void; onAppeal: () => void }) {
  const s = c.sentence;
  if (c.status === 'dismissed') {
    return (
      <Card color={C.paper2} style={{ marginTop: 14 }}>
        <Txt v="display" size={18}>
          Recess.
        </Txt>
        <Txt v="ui" size={15} color={C.ink2} style={{ marginTop: 4 }}>
          {JUDGE.recess[c.no % Math.max(1, JUDGE.recess.length)] ?? 'This case was ended early. Nobody needs to explain why.'}
        </Txt>
      </Card>
    );
  }
  if (c.status === 'appealing' && c.appeal) {
    const p = Math.min(1, (now - c.appeal.filedAt) / (c.appeal.resolvesAt - c.appeal.filedAt));
    return (
      <Card color={C.lilac} style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Judge size={60} pose="stern" />
          <View style={{ flex: 1 }}>
            <Txt v="display" size={18}>
              The Court of Appeal
            </Txt>
            <Txt v="ui" size={14} color={C.ink2}>
              is now in session. It is also Judge Roo. Double or nothing.
            </Txt>
          </View>
        </View>
        <View style={{ height: 14, borderRadius: 7, borderWidth: 2, borderColor: C.ink, marginTop: 12, overflow: 'hidden', backgroundColor: C.card }}>
          <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: C.ink }} />
        </View>
      </Card>
    );
  }
  const blocks: React.ReactNode[] = [];
  if (c.appeal && c.status !== 'appealing') {
    const o = c.appeal.outcome;
    blocks.push(
      <Rise key="appeal" style={{ marginTop: 14 }}>
        <Card color={o === 'overturned' ? '#CFF1E1' : '#FFD9D2'}>
          <Txt v="type" size={12} color={C.ink2}>
            APPEAL BY {nameOf(c.appeal.by).toUpperCase()}
          </Txt>
          <Txt v="display" size={24} color={o === 'overturned' ? C.greenDeep : C.redDeep}>
            {o === 'overturned' ? 'Overturned!' : o === 'upheld' ? 'Upheld. Doubled.' : 'Backfired.'}
          </Txt>
          <Txt v="ui" size={15} color={C.ink2}>
            {pickLine(o === 'overturned' ? JUDGE.appealOverturned : o === 'upheld' ? JUDGE.appealUpheld : JUDGE.appealBackfired, c.no)}
          </Txt>
        </Card>
      </Rise>,
    );
  }
  if (s && c.verdict === 'guilty') {
    const proof = s.proofEvidence;
    blocks.push(
      <Rise key="sentence" style={{ marginTop: 14 }}>
        <Card pad={0} radius={18}>
          <View style={{ backgroundColor: C.red, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 2.5, borderColor: C.ink }}>
            <Txt v="display" size={16} color={C.white} spacing={1}>
              THE SENTENCE{s.doubled ? ' × 2' : ''}
            </Txt>
            {!s.servedAt ? (
              <Txt v="black" size={12} color={C.white}>
                {fmtDue(s.dueAt - now)}
              </Txt>
            ) : null}
          </View>
          <View style={{ padding: 14 }}>
            <Txt v="black" size={20} lh={25}>
              {s.text}
            </Txt>
            {s.extra ? (
              <Txt v="black" size={17} color={C.redDeep} style={{ marginTop: 6 }}>
                {s.extra}
              </Txt>
            ) : null}
            {s.extra2 ? (
              <Txt v="black" size={17} color={C.redDeep} style={{ marginTop: 4 }}>
                {s.extra2} (contempt of court)
              </Txt>
            ) : null}
            <Txt v="type" size={13} color={C.ink2} style={{ marginTop: 10 }}>
              PROOF REQUIRED: {s.proof}
            </Txt>
            {proof ? (
              <View style={{ marginTop: 12 }}>
                <Txt v="type" size={12} color={C.ink2} style={{ marginBottom: 6 }}>
                  PROOF SUBMITTED BY {nameOf(c.defendant).toUpperCase()}
                </Txt>
                <View style={{ transform: [{ rotate: '-1.5deg' }], backgroundColor: C.white, padding: 8, paddingBottom: 14, borderWidth: 2, borderColor: C.ink, alignSelf: 'center' }}>
                  <EvidenceView e={proof} width={Math.min(W - 90, 300)} />
                </View>
              </View>
            ) : null}
            {s.servedAt ? (
              <View style={{ alignItems: 'center', marginTop: 12 }}>
                <SlamStamp text={s.mercy ? 'Mercy' : 'Served'} color={C.green} size={44} rotate={-6} quiet={c.historic} />
              </View>
            ) : null}
          </View>
        </Card>
      </Rise>,
    );
    if (!s.servedAt && c.status === 'sentenced') {
      if (youAreDef && !proof) {
        blocks.push(
          <View key="def-actions" style={{ gap: 10, marginTop: 14 }}>
            <Btn label="I served it" sub="submit proof" size="lg" color={C.green} textColor={C.white} full onPress={onServe} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {!c.appeal ? <Btn label="Appeal" sub="double or nothing" size="md" color={C.lilac} style={{ flex: 1 }} full onPress={onAppeal} sound="appeal" /> : null}
              {s.mercyAt ? (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: C.ink3, borderRadius: 14 }}>
                  <Txt v="bold" size={13} color={C.ink2} center>
                    {nameOf(c.plaintiff)} is thinking…
                  </Txt>
                </View>
              ) : null}
              {!s.mercyAsked && c.plaintiff !== 'you' ? (
                <Btn
                  label="Beg for mercy"
                  sub={`${nameOf(c.plaintiff)} decides`}
                  size="md"
                  color={C.card}
                  style={{ flex: 1 }}
                  full
                  onPress={() => {
                    mutate((wd) => askMercy(wd, c.id, Date.now()));
                    sfx('drumroll', { volume: 0.5 });
                    haptic('light');
                  }}
                />
              ) : null}
            </View>
          </View>,
        );
      } else if (youAreDef && proof) {
        blocks.push(
          <Txt key="wait" v="bold" size={14} color={C.ink2} center style={{ marginTop: 12 }}>
            {nameOf(c.plaintiff)} is inspecting your proof…
          </Txt>,
        );
      } else if (youArePla && proof) {
        blocks.push(
          <View key="pla-accept" style={{ gap: 10, marginTop: 14 }}>
            <PopIn>
              <Btn
                label="Accept proof"
                sub="sentence served · case closed"
                size="lg"
                color={C.green}
                textColor={C.white}
                full
                filmId="accept-proof"
                sound="served"
                hapticKind="success"
                onPress={() => mutate((wd) => acceptProof(wd, c.id, Date.now()))}
              />
            </PopIn>
            {s.rejected ? (
              <Txt v="bold" size={13} color={C.ink3} center>
                The court allowed one do-over. This one counts.
              </Txt>
            ) : (
              <Btn label="Send it back" sub="not good enough · one do-over allowed" size="md" color={C.card} full sound="paper" onPress={() => mutate((wd) => rejectProof(wd, c.id, Date.now()))} />
            )}
          </View>,
        );
      } else if (youArePla) {
        blocks.push(
          <View key="pla-wait" style={{ gap: 10, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FaceOf id={c.defendant} size={40} mood="sad" />
              <Txt v="bold" size={14} color={C.ink2} style={{ flex: 1 }}>
                {nameOf(c.defendant)} has been notified. The court will chase them until it’s done.
              </Txt>
            </View>
            <Btn
              label="Show mercy"
              sub="let them off. they'll remember."
              size="md"
              color={C.card}
              full
              onPress={() => {
                mutate((wd) => showMercy(wd, c.id, Date.now()));
                sfx('served');
                haptic('success');
              }}
            />
          </View>,
        );
      }
    }
  }
  if ((c.status === 'served' || c.status === 'acquitted' || (c.status === 'sentenced' && c.verdictSeen)) && !c.historic) {
    blocks.push(
      <View key="share" style={{ marginTop: 16 }}>
        <Btn
          label="Share the verdict"
          sub="make a picture for the group chat"
          icon={<Icon name="share" size={20} color={C.ink} />}
          size="md"
          color={C.mustard}
          full
          filmId="share-verdict"
          onPress={() => router.push(`/share/${c.id}`)}
        />
      </View>,
    );
  }
  return <View>{blocks}</View>;
}

function pickLine(a: string[], n: number) {
  return a.length ? a[n % a.length] : '';
}

function ConfirmSheet({ kind, c, onCancel, onOk }: { kind: 'appeal' | 'recess'; c: Case; onCancel: () => void; onOk: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable onPress={onCancel} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(27,21,17,0.55)', justifyContent: 'flex-end' }}>
      <Pressable onPress={() => {}} style={{ backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 2.5, borderColor: C.ink, padding: 18, paddingBottom: insets.bottom + 18 }}>
        <PopIn>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 10 }}>
            <Judge size={70} pose={kind === 'appeal' ? 'smug' : 'pleased'} />
            <Txt v="display" size={22} style={{ flex: 1 }}>
              {kind === 'appeal' ? 'Double or nothing?' : 'Call recess?'}
            </Txt>
          </View>
          <Txt v="ui" size={16} lh={22} color={C.ink2}>
            {kind === 'appeal'
              ? 'The Court of Appeal might overturn it. It might also double your sentence. Appeals have been known to backfire. Spectacularly.'
              : `This ends ${caseNo(c.no)} right now, for everyone. No verdict, no sentence, no record, and nobody is told who called it. If it stopped being funny, that’s reason enough.`}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Btn label="Never mind" size="md" color={C.card} style={{ flex: 1 }} full onPress={onCancel} />
            <Btn
              label={kind === 'appeal' ? 'Appeal' : 'Call recess'}
              size="md"
              color={kind === 'appeal' ? C.lilac : C.green}
              textColor={kind === 'appeal' ? C.ink : C.white}
              style={{ flex: 1 }}
              full
              onPress={onOk}
            />
          </View>
        </PopIn>
      </Pressable>
    </Pressable>
  );
}

void PEOPLE;
void IS_FILM;
void Press;
