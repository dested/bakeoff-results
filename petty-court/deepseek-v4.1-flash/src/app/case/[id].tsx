import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { C, CATEGORY, F } from '@/theme';
import { PAD, Screen } from '@/components/Screen';
import {
  IconTile,
  PageHeader,
  PartyChip,
  actionLabel,
  statusColors,
  VotePill,
} from '@/components/CaseBits';
import { Avatar } from '@/components/Avatar';
import { JudgePigeon, SealMark } from '@/components/Brand';
import { Icon } from '@/components/Icon';
import { EvidenceItemView } from '@/components/EvidencePad';
import { VerdictShow } from '@/components/VerdictShow';
import { AppealModal } from '@/components/AppealModal';
import { ShareModal } from '@/components/VerdictPoster';
import {
  Button,
  Card,
  Divider,
  Dots,
  FadeUp,
  Field,
  IconButton,
  LiveDot,
  Meter,
  Pill,
  Press,
  SectionHeading,
  Stamp,
  T,
} from '@/components/ui';
import { useCourt } from '@/state/store';
import {
  activeTasks,
  caseCaption,
  caseNeedsYou,
  caseStatusLabel,
  defaultPleaStatement,
  formatRelative,
  hash,
  pleaLabel,
  sentenceProgress,
  userSide,
  userVote,
  voteLabel,
} from '@/lib/engine';
import { COMMENT_CHIPS, CRIME_BY_ID, FRIENDS, personFirst, personName } from '@/lib/cast';
import type { CourtCase, DrawPath, PersonId, PleaChoice, VoteChoice } from '@/lib/types';
import { playSfx } from '@/lib/sfx';
import { haptic } from '@/lib/haptics';

const THINK_LINES = [
  'Weighing the evidence…',
  'Reviewing the exhibits…',
  'Checking the group chat…',
  'Staring into the middle distance…',
  'Adjusting their juror attitude…',
];

function thinkingLine(c: CourtCase, jid: PersonId): string {
  if (jid === 'you') return 'Your vote is needed.';
  return THINK_LINES[Math.floor(hash(`${c.id}:${jid}:think`) * THINK_LINES.length) % THINK_LINES.length];
}

const PLEA_OPTIONS: { choice: PleaChoice; title: string; sub: string; tint: string }[] = [
  { choice: 'guilty', title: 'Guilty', sub: 'Own it. The court likes honesty.', tint: C.butterTint },
  { choice: 'not_guilty', title: 'Not guilty', sub: 'Make them prove it.', tint: C.skyTint },
  { choice: 'no_contest', title: 'No contest', sub: 'Did it. Not saying it out loud.', tint: C.lilacTint },
];

function isDefaultPleaStatement(s: string): boolean {
  return !s.trim() || (['guilty', 'not_guilty', 'no_contest'] as PleaChoice[]).some((c) => defaultPleaStatement(c) === s);
}

// ------------------------------------------------------------------ JuryPanel

function JuryPanel({ c }: { c: CourtCase }) {
  const total = c.juryIds.length;
  const count = c.votes.length;
  return (
    <Card tone={C.card} offset={4} radius={22}>
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Icon name="vote" size={17} color={C.ink} strokeWidth={2.2} />
            <Text style={T.monoBold}>THE JURY</Text>
          </View>
          <Pill
            label={`${count}/${total} voted`}
            bg={count >= total ? C.sageTint : C.butterTint}
            color={count >= total ? C.sageDeep : C.ink}
          />
        </View>
        <Meter
          progress={total ? count / total : 0}
          color={count >= total ? C.sageDeep : C.tomato}
          height={9}
          style={{ marginTop: 9, marginBottom: 4 }}
 />

        {c.juryIds.map((jid, i) => {
          const vote = c.votes.find((v) => v.jurorId === jid);
          const isYou = jid === 'you';
          const friend = isYou ? null : FRIENDS[jid];
          return (
            <View key={jid}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 }}>
                <Avatar id={jid} size={36} border />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[T.bodyBold, { fontSize: 14 }]} numberOfLines={1}>
                        {isYou ? 'You' : personName(jid)}
                      </Text>
                      <Text style={[T.monoSmall, { fontSize: 8, color: C.inkSoft, marginTop: 1 }]} numberOfLines={1}>
                        {isYou ? 'JUROR · THE MAIN CHARACTER' : `JUROR · ${friend?.role?.toUpperCase() ?? ''}`}
                      </Text>
                    </View>
                    {vote ? (
                      <VotePill vote={vote.vote} />
                    ) : isYou ? (
                      <Pill label="Your vote" bg={C.tomato} color={C.paperLight} />
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Dots color={C.inkSoft} size={4} />
                        <Text style={[T.small, { fontSize: 11.5 }]}>Thinking</Text>
                      </View>
                    )}
                  </View>
                  {vote ? (
                    <View style={{ flexDirection: 'row', gap: 7, marginTop: 6 }}>
                      <View
                        style={{
                          width: 3,
                          borderRadius: 2,
                          backgroundColor: vote.vote === 'guilty' ? C.guilty : C.innocent,
                        }}
                      />
                      <Text style={[T.quote, { flex: 1, fontSize: 13.5, lineHeight: 19, color: C.ink }]}>
                        “{vote.comment}”
                      </Text>
                    </View>
                  ) : (
                    <Text style={[T.small, { fontSize: 12, marginTop: 4, color: C.inkFaint }]}>
                      {thinkingLine(c, jid)}
                    </Text>
                  )}
                </View>
              </View>
              {i < c.juryIds.length - 1 ? <Divider /> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

// ------------------------------------------------------------------ VoteCard

function VoteCard({ c }: { c: CourtCase }) {
  const { castVote } = useCourt();
  const [choice, setChoice] = useState<VoteChoice | null>(null);
  const [comment, setComment] = useState('');
  const chips = choice ? COMMENT_CHIPS[choice === 'guilty' ? 'guilty' : 'not_guilty'] : [];

  const pick = (next: VoteChoice) => {
    setChoice(next);
    if (!next) return;
    const opts = COMMENT_CHIPS[next === 'guilty' ? 'guilty' : 'not_guilty'];
    if (!comment.trim() || [...COMMENT_CHIPS.guilty, ...COMMENT_CHIPS.not_guilty].includes(comment)) {
      setComment(opts[0]);
    }
  };

  const submit = () => {
    if (!choice) return;
    playSfx('stamp');
    haptic('medium');
    castVote(c.id, choice, comment);
  };

  const optStyle = (selected: boolean, guilty: boolean) => ({
    flex: 1,
    borderRadius: 16,
    borderWidth: 2.2,
    borderColor: C.ink,
    backgroundColor: selected ? (guilty ? C.tomato : C.ink) : C.paperLight,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center' as const,
  });

  return (
    <Card tone={C.butterTint} offset={4} radius={22} style={{ marginTop: 14 }}>
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <LiveDot color={C.tomato} size={7} />
          <Text style={[T.monoBold, { color: C.tomatoDark }]}>YOUR TURN, JUROR</Text>
        </View>
        <Text style={[T.serif, { fontSize: 22, lineHeight: 26, marginTop: 5 }]}>How do you vote?</Text>
        <Text style={[T.small, { fontSize: 12.5, marginTop: 3, marginBottom: 11 }]}>
          The other jurors are watching. No pressure. Some pressure.
        </Text>

        <View style={{ flexDirection: 'row', gap: 9 }}>
          {(['guilty', 'not_guilty'] as VoteChoice[]).map((v) => {
            const guilty = v === 'guilty';
            const selected = choice === v;
            return (
              <View key={v} style={{ flex: 1, paddingRight: 3, paddingBottom: 3 }}>
                <View
                  style={{
                    position: 'absolute',
                    top: 3,
                    left: 3,
                    right: 0,
                    bottom: 0,
                    borderRadius: 16,
                    backgroundColor: C.ink,
                  }}
                />
                <Press
                  testID={v === 'guilty' ? 'vote-guilty' : 'vote-not_guilty'}
                  accessibilityLabel={voteLabel(v)}
                  onPress={() => pick(v)}
                  sfx="tap"
                  hapticKind="selection"
                  style={optStyle(selected, guilty)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon
                      name={guilty ? 'gavel' : 'scales'}
                      size={18}
                      color={selected ? C.paperLight : C.ink}
                      strokeWidth={2.3}
                    />
                    <Text
                      style={{
                        fontFamily: F.serif,
                        fontSize: 17,
                        lineHeight: 21,
                        color: selected ? C.paperLight : C.ink,
                      }}
                    >
                      {voteLabel(v)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      T.monoSmall,
                      {
                        fontSize: 7.5,
                        marginTop: 3,
                        color: selected ? (guilty ? C.paperLight : C.butter) : C.inkSoft,
                      },
                    ]}
                  >
                    {guilty ? 'THEY DID IT' : 'REASONABLE DOUBT'}
                  </Text>
                </Press>
              </View>
            );
          })}
        </View>

        {choice ? (
          <View style={{ marginTop: 13 }}>
            <Text style={[T.mono, { color: C.ink, marginBottom: 7 }]}>EXPLAIN YOUR VOTE (OPTIONAL)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7, paddingRight: 8, paddingVertical: 2 }}
              style={{ marginHorizontal: -2, paddingLeft: 2, marginBottom: 9 }}
            >
              {chips.map((chip, i) => {
                const active = comment === chip;
                return (
                  <Press
                    key={chip}
                    testID={`vote-chip-${i}`}
                    sfx="tap"
                    hapticKind="selection"
                    onPress={() => setComment(chip)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 14,
                      borderWidth: 1.8,
                      borderColor: C.ink,
                      backgroundColor: active ? C.ink : C.card,
                    }}
                  >
                    <Text style={[T.bodySemi, { fontSize: 12, color: active ? C.butter : C.ink }]}>{chip}</Text>
                  </Press>
                );
              })}
            </ScrollView>
            <Field
              testID="vote-comment-input"
              value={comment}
              onChangeText={setComment}
              placeholder="Say why. The group chat is watching."
              multiline
              maxLength={140}
              inputStyle={{ minHeight: 68, fontSize: 14 }}
            />
            <Button
              label="Cast my vote"
              variant="primary"
              size="lg"
              icon="vote"
              onPress={submit}
              sfx={null}
              testID="vote-submit"
              style={{ marginTop: 11 }}
            />
          </View>
        ) : (
          <Text style={[T.small, { fontSize: 11.5, textAlign: 'center', marginTop: 11, color: C.inkSoft }]}>
            Pick a side to see the suggested hot takes.
          </Text>
        )}
      </View>
    </Card>
  );
}

// ------------------------------------------------------------------ PleaCard

function PleaCard({ c }: { c: CourtCase }) {
  const { enterPlea } = useCourt();
  const [choice, setChoice] = useState<PleaChoice | null>(null);
  const [statement, setStatement] = useState('');

  const pick = (next: PleaChoice) => {
    setChoice(next);
    if (isDefaultPleaStatement(statement)) {
      setStatement(defaultPleaStatement(next));
    }
  };

  const submit = () => {
    if (!choice) return;
    playSfx('stamp');
    haptic('medium');
    enterPlea(c.id, choice, statement || defaultPleaStatement(choice));
  };

  return (
    <Card tone={C.card} offset={4} radius={22}>
      <View style={{ padding: 14 }}>
        <Text style={[T.mono, { color: C.tomatoDark }]}>ARRAIGNMENT · THE PEOPLE V. YOU</Text>
        <Text style={[T.serif, { fontSize: 23, lineHeight: 27, marginTop: 4 }]}>How do you plead?</Text>
        <Text style={[T.small, { fontSize: 12.5, marginTop: 4, marginBottom: 12 }]}>
          {personFirst(c.complainantId)} is watching. The jury is taking notes. Choose your fighter.
        </Text>

        <View style={{ flexDirection: 'row', gap: 7 }}>
          {PLEA_OPTIONS.map((opt) => {
            const selected = choice === opt.choice;
            return (
              <Press
                key={opt.choice}
                testID={`plea-${opt.choice}`}
                accessibilityLabel={opt.title}
                onPress={() => pick(opt.choice)}
                sfx="tap"
                hapticKind="selection"
                style={{ flex: 1 }}
              >
                <View
                  style={{
                    borderRadius: 15,
                    borderWidth: 2,
                    borderColor: C.ink,
                    backgroundColor: selected ? opt.tint : C.paperLight,
                    paddingHorizontal: 8,
                    paddingVertical: 10,
                    minHeight: 124,
                    shadowColor: C.ink,
                    shadowOffset: { width: selected ? 3 : 0, height: selected ? 3 : 0 },
                    shadowOpacity: 1,
                    shadowRadius: 0,
                    elevation: selected ? 4 : 0,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Icon
                      name={opt.choice === 'guilty' ? 'gavel' : opt.choice === 'not_guilty' ? 'scales' : 'quote'}
                      size={17}
                      color={C.ink}
                      strokeWidth={2.2}
                    />
                    <View
                      style={{
                        width: 19,
                        height: 19,
                        borderRadius: 10,
                        borderWidth: 1.8,
                        borderColor: C.ink,
                        backgroundColor: selected ? C.tomato : C.card,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {selected ? <Icon name="check" size={10} color={C.paperLight} strokeWidth={3.2} /> : null}
                    </View>
                  </View>
                  <Text style={[T.serif, { fontSize: 15, lineHeight: 18, marginTop: 9 }]}>{opt.title}</Text>
                  <Text style={[T.small, { fontSize: 10.5, lineHeight: 13.5, marginTop: 3, color: C.inkSoft }]}>
                    {opt.sub}
                  </Text>
                </View>
              </Press>
            );
          })}
        </View>

        {choice ? (
          <View style={{ marginTop: 13 }}>
            <Field
              testID="plea-statement"
              value={statement}
              onChangeText={setStatement}
              label="YOUR STATEMENT TO THE COURT"
              placeholder={defaultPleaStatement(choice)}
              multiline
              maxLength={200}
              inputStyle={{ minHeight: 80, fontSize: 14.5 }}
              hint="The jury reads this. Make it count (or at least make it funny)."
            />
            <Button
              label="Enter plea & face the jury"
              variant="primary"
              size="lg"
              icon="gavel"
              onPress={submit}
              sfx={null}
              testID="plea-submit"
              style={{ marginTop: 12 }}
            />
          </View>
        ) : (
          <Text style={[T.small, { fontSize: 11.5, textAlign: 'center', marginTop: 12, color: C.inkSoft }]}>
            Honesty is usually the move. Usually.
          </Text>
        )}
      </View>
    </Card>
  );
}

// ------------------------------------------------------------------ SentenceCard

function SentenceCard({
  c,
  readOnly,
  onAppeal,
}: {
  c: CourtCase;
  readOnly?: boolean;
  onAppeal?: () => void;
}) {
  const { serveTask, nudgeServe } = useCourt();
  const s = c.sentence;
  if (!s) return null;
  const active = activeTasks(s);
  const prog = sentenceProgress(s);
  const allDone = prog.total > 0 && prog.done === prog.total;
  const isYou = c.accusedId === 'you';
  const first = personFirst(c.accusedId);

  return (
    <Card tone={C.card} offset={4} radius={22}>
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[T.mono, { color: C.tomatoDark }]}>THE SENTENCE</Text>
          <Pill
            label={allDone ? 'Served' : `${prog.done}/${prog.total} served`}
            bg={allDone ? C.sageTint : C.butterTint}
            color={allDone ? C.sageDeep : C.ink}
            icon={allDone ? 'check' : undefined}
          />
        </View>
        <Text style={[T.display, { fontSize: 24, lineHeight: 28, marginTop: 5 }]}>{s.title}</Text>
        <Text style={[T.quote, { fontSize: 14, lineHeight: 20, color: C.inkSoft, marginTop: 5 }]}>
          {s.intro}
        </Text>
        <Meter
          progress={prog.total ? prog.done / prog.total : 0}
          color={allDone ? C.sageDeep : C.tomato}
          height={10}
          style={{ marginTop: 11, marginBottom: 3 }}
        />
        {s.appealTax ? (
          <Text style={[T.small, { fontSize: 11.5, color: C.tomatoDark, marginTop: 4 }]}>
            Includes an appeal tax. The pigeon remembers.
          </Text>
        ) : null}

        <View style={{ height: 8 }} />
        {s.tasks.map((task, idx) => {
          if (task.struck) {
            return (
              <View
                key={task.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 9,
                  opacity: 0.62,
                }}
              >
                <View style={styles.taskSeal}>
                  <Icon name="close" size={13} color={C.inkSoft} strokeWidth={2.6} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[T.bodySemi, { fontSize: 14, lineHeight: 19, color: C.inkSoft, textDecorationLine: 'line-through' }]}
                  >
                    {task.text}
                  </Text>
                  <Text style={[T.monoSmall, { fontSize: 8, color: C.sageDeep, marginTop: 3 }]}>
                    STRUCK FROM THE RECORD ON APPEAL
                  </Text>
                </View>
              </View>
            );
          }
          return (
            <View key={task.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9 }}>
                <View
                  style={[
                    styles.taskSeal,
                    {
                      backgroundColor: task.done ? C.sageDeep : task.appealTax ? C.tomatoTint : C.butterTint,
                      borderColor: C.ink,
                    },
                  ]}
                >
                  {task.done ? (
                    <Icon name="check" size={14} color={C.paperLight} strokeWidth={3} />
                  ) : (
                    <Text style={{ fontFamily: F.display, fontSize: 13, lineHeight: 17, color: C.ink }}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text
                      style={[
                        T.bodySemi,
                        {
                          fontSize: 14,
                          lineHeight: 19.5,
                          flexShrink: 1,
                          color: task.done ? C.inkSoft : C.ink,
                        },
                      ]}
                    >
                      {task.text}
                    </Text>
                    {task.appealTax ? <Pill label="Appeal tax" bg={C.tomato} color={C.paperLight} /> : null}
                  </View>
                  {task.done && task.note ? (
                    <Text style={[T.small, { fontSize: 12.5, lineHeight: 17.5, marginTop: 4, color: C.sageDeep }]}>
                      {task.note}
                    </Text>
                  ) : null}
                  {!task.done && isYou && !readOnly ? (
                    <View style={{ marginTop: 7, alignSelf: 'flex-start' }}>
                      <Button
                        label="Mark as served"
                        variant="secondary"
                        size="sm"
                        icon="check"
                        fullWidth={false}
                        onPress={() => serveTask(c.id, task.id)}
                        sfx="served"
                        hapticKind="success"
                        testID={`serve-task-${idx}`}
                      />
                    </View>
                  ) : null}
                  {!task.done && !isYou ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                      <LiveDot color={C.tomato} size={5} />
                      <Text style={[T.small, { fontSize: 11.5, color: C.inkSoft }]}>
                        Bailiff Bea is on it…
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {idx < s.tasks.length - 1 ? <Divider /> : null}
            </View>
          );
        })}

        {!readOnly && !isYou && !allDone ? (
          <View style={{ marginTop: 10 }}>
            <Button
              label="Nudge Bailiff Bea"
              variant="paper"
              size="md"
              icon="bell"
              onPress={() => nudgeServe(c.id)}
              sfx="message"
              hapticKind="light"
              testID="nudge-bea"
            />
            <Text style={[T.small, { fontSize: 11, textAlign: 'center', marginTop: 6, color: C.inkSoft }]}>
              She works at her own pace. Mostly.
            </Text>
          </View>
        ) : null}

        {!readOnly && isYou ? (
          c.appeal ? (
            <View style={{ marginTop: 12 }}>
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: C.ink,
                  backgroundColor: c.appeal.allowed ? C.sageTint : C.tomatoTint,
                  padding: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={[T.monoBold, { color: C.ink }]}>APPEAL RULING · FINAL</Text>
                  <Stamp
                    label={c.appeal.allowed ? 'ALLOWED' : 'DISMISSED'}
                    color={c.appeal.allowed ? C.innocent : C.guilty}
                    fontSize={13}
                    rotate="-4deg"
                    borderWidth={2}
                  />
                </View>
                <Text style={[T.quote, { fontSize: 13.5, lineHeight: 19, marginTop: 6, color: C.ink }]}>
                  “{c.appeal.ruling}”
                </Text>
                <Text style={[T.bodySemi, { fontSize: 12.5, marginTop: 6, color: C.ink }]}>
                  {c.appeal.effect}
                </Text>
              </View>
            </View>
          ) : onAppeal ? (
            <View
              style={{
                marginTop: 12,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: C.ink,
                backgroundColor: C.paperLight,
                padding: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <IconTile name="scales" bg={C.lilacTint} size={40} iconSize={21} />
                <View style={{ flex: 1 }}>
                  <Text style={[T.serif, { fontSize: 17, lineHeight: 21 }]}>One appeal. One pigeon.</Text>
                  <Text style={[T.small, { fontSize: 12, lineHeight: 17, marginTop: 2 }]}>
                    Think the sentence is excessive? You get one shot. Choose your grounds carefully.
                  </Text>
                </View>
              </View>
              <Button
                label="Appeal to Judge Pigeon"
                variant="secondary"
                size="md"
                icon="scales"
                onPress={onAppeal}
                testID="appeal-open"
                style={{ marginTop: 10 }}
              />
            </View>
          ) : null
        ) : null}
      </View>
    </Card>
  );
}

// ------------------------------------------------------------------ Timeline

function Timeline({ c }: { c: CourtCase }) {
  const events = [...c.events].sort((a, b) => a.at - b.at);
  const colorFor = (kind: string) => {
    switch (kind) {
      case 'filed':
        return C.ink;
      case 'plea':
        return C.butterDeep;
      case 'vote':
        return C.sky;
      case 'verdict':
        return C.tomato;
      case 'appeal':
        return C.lilac;
      case 'closed':
        return C.sageDeep;
      case 'incoming':
        return C.tomato;
      default:
        return C.inkSoft;
    }
  };
  return (
    <View>
      <SectionHeading kicker="PROCEEDINGS" title="What went down" size={21} />
      <Card tone={C.card} offset={4} radius={20} style={{ marginTop: 11 }}>
        <View style={{ padding: 14 }}>
          {events.map((e, i) => (
            <View key={e.id} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ alignItems: 'center', width: 12 }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colorFor(e.kind),
                    borderWidth: 1.5,
                    borderColor: C.ink,
                    marginTop: 3,
                  }}
                />
                {i < events.length - 1 ? (
                  <View style={{ width: 1.5, flex: 1, backgroundColor: C.line, marginVertical: 3 }} />
                ) : null}
              </View>
              <View style={{ flex: 1, paddingBottom: i < events.length - 1 ? 13 : 0 }}>
                <Text style={[T.body, { fontSize: 13, lineHeight: 18.5, color: C.ink }]}>{e.text}</Text>
                <Text style={[T.monoSmall, { fontSize: 8, marginTop: 3, color: C.inkFaint }]}>
                  {formatRelative(e.at)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

// ------------------------------------------------------------------ Closed result

function closedCopy(c: CourtCase): { title: string; sub: string } {
  const first = personFirst(c.accusedId);
  if (c.verdict?.guilty) {
    if (c.accusedId === 'you') {
      return {
        title: 'Guilty. Sentence served.',
        sub: `You paid your debt to ${personFirst(c.complainantId)}. The court thanks you for your cooperation.`,
      };
    }
    if (c.complainantId === 'you') {
      return {
        title: `${first} served the sentence.`,
        sub: 'Debt paid. The people are calling it justice. You are calling it closure.',
      };
    }
    return {
      title: `${first} served the sentence.`,
      sub: 'Order has been restored to the group chat. For now.',
    };
  }
  if (c.accusedId === 'you') {
    return {
      title: 'Not guilty. You walk free.',
      sub: `${personFirst(c.complainantId)} is updating her notes. The court suggests you don’t gloat. Too much.`,
    };
  }
  if (c.complainantId === 'you') {
    return {
      title: `${first} walked free. Ugh.`,
      sub: 'The jury wasn’t feeling it. You should probably let this one go. Probably.',
    };
  }
  return {
    title: 'Not guilty. The people are free to go.',
    sub: 'The jury wasn’t convinced. The group chat remains divided.',
  };
}

// ------------------------------------------------------------------ Case screen

export default function CaseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { state, revealVerdict } = useCourt();
  const c = state.cases.find((x) => x.id === id);

  const [verdictOpen, setVerdictOpen] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    setVerdictOpen(false);
    setAppealOpen(false);
    setShareOpen(false);
  }, [id]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!c) {
    return (
      <Screen contentStyle={{ paddingHorizontal: PAD }}>
        <PageHeader kicker="CASE FILE" title="Case not found" onBack={goBack} />
        <Card tone={C.card} offset={4}>
          <View style={{ padding: 18, alignItems: 'center' }}>
            <JudgePigeon size={100} />
            <Text style={[T.serif, { fontSize: 20, marginTop: 4, textAlign: 'center' }]}>
              This case has been misplaced by the clerk.
            </Text>
            <Text style={[T.small, { textAlign: 'center', marginTop: 4, marginBottom: 14 }]}>
              The clerk is Bailiff Bea. She says it was definitely your fault.
            </Text>
            <Button label="Back to the docket" icon="docket" onPress={() => router.replace('/')} />
          </View>
        </Card>
      </Screen>
    );
  }

  const cat = CATEGORY[c.category];
  const crime = CRIME_BY_ID[c.crimeId];
  const side = userSide(c);
  const sc = statusColors(c);
  const needs = caseNeedsYou(c);
  const isClosed = c.phase === 'closed';
  const showJury = c.phase === 'voting' || c.phase === 'deliberating' || c.phase === 'serving' || isClosed;
  const isJurorPending = c.phase === 'voting' && c.juryIds.includes('you') && !userVote(c);
  const closeCopy = closedCopy(c);
  const verdictGuilty = !!c.verdict?.guilty;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Screen scroll contentStyle={{ paddingBottom: 42 }} testID="case-screen">
        <PageHeader
          kicker={`CASE NO. ${c.caseNo} · ${cat.short}`}
          title={caseCaption(c)}
          onBack={goBack}
          backTestID="case-back"
          right={
            c.verdict ? (
              <IconButton
                icon="share"
                onPress={() => setShareOpen(true)}
                testID="case-share"
                accessibilityLabel="Share verdict poster"
                size={40}
                bg={C.butter}
              />
            ) : (
              <View style={{ paddingRight: 4 }}>
                <Pill label={actionLabel(c)} bg={sc.bg} color={sc.fg} />
              </View>
            )
          }
        />

        <View style={{ paddingHorizontal: PAD }}>
          {/* Charge title */}
          <FadeUp>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[T.mono, { color: C.tomatoDark, marginBottom: 5 }]}>
                  {cat.label} · filed {formatRelative(c.createdAt)}
                </Text>
                <Text style={[T.display, { fontSize: 29, lineHeight: 32 }]}>{c.charge}</Text>
                <Text style={[{ fontFamily: F.serifMediumItalic, color: C.ink }, { fontSize: 13.5, lineHeight: 19, color: C.inkSoft, marginTop: 5 }]}>
                  {crime.statute}
                </Text>
              </View>
              {c.verdict ? (
                <Stamp
                  label={verdictGuilty ? 'Guilty' : 'Not guilty'}
                  color={verdictGuilty ? C.guilty : C.innocent}
                  fontSize={17}
                  rotate="-5deg"
                  borderWidth={2.4}
                  style={{ marginTop: 6 }}
                />
              ) : null}
            </View>
          </FadeUp>

          {/* Parties */}
          <FadeUp delay={40} style={{ marginTop: 14 }}>
            <Card tone={C.card} offset={4} radius={22}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 13 }}>
                <PartyChip
                  id={c.complainantId}
                  label="COMPLAINANT"
                  tag={c.complainantId === 'you' ? 'YOU' : undefined}
                />
                <View style={{ paddingHorizontal: 6, alignItems: 'center' }}>
                  <Text style={{ fontFamily: F.serifMediumItalic, fontSize: 18, color: C.inkSoft }}>v.</Text>
                </View>
                <PartyChip
                  id={c.accusedId}
                  label="ACCUSED"
                  align="right"
                  tag={c.accusedId === 'you' ? 'YOU' : undefined}
                />
              </View>
            </Card>
          </FadeUp>

          {/* Closed result */}
          {isClosed ? (
            <FadeUp delay={60} style={{ marginTop: 16 }}>
              <Card tone={verdictGuilty ? C.tomatoTint : C.sageTint} offset={4} radius={22}>
                <View style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[T.mono, { color: C.ink, marginBottom: 4 }]}>CASE CLOSED</Text>
                      <Text style={[T.serif, { fontSize: 21, lineHeight: 25 }]}>{closeCopy.title}</Text>
                    </View>
                    {c.verdict ? (
                      <Stamp
                        label={verdictGuilty ? 'GUILTY' : 'NOT GUILTY'}
                        color={verdictGuilty ? C.guilty : C.innocent}
                        fontSize={verdictGuilty ? 21 : 14}
                        rotate="-5deg"
                        borderWidth={2.6}
                      />
                    ) : null}
                  </View>
                  <Text style={[T.body, { fontSize: 13.5, lineHeight: 19.5, marginTop: 7, color: C.ink }]}>
                    {closeCopy.sub}
                  </Text>
                  {c.verdict ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 }}>
                      <Pill
                        label={`Jury ${c.verdict.yes}–${c.verdict.no}`}
                        bg={C.paperLight}
                        color={C.ink}
                      />
                      <Text style={[T.small, { fontSize: 11.5 }]}>
                        {c.verdict.yes} guilty · {c.verdict.no} not guilty
                      </Text>
                    </View>
                  ) : null}
                  {c.verdict ? (
                    <Button
                      label="Share the verdict poster"
                      variant="dark"
                      size="md"
                      icon="share"
                      onPress={() => setShareOpen(true)}
                      testID="result-share"
                      style={{ marginTop: 13 }}
                    />
                  ) : null}
                </View>
              </Card>
            </FadeUp>
          ) : null}

          {/* Charge + facts + exhibits */}
          <FadeUp delay={80} style={{ marginTop: 16 }}>
            <SectionHeading kicker="THE CHARGE" title="What they allegedly did" size={20} />
            <Card tone={C.paperLight} offset={4} radius={22} style={{ marginTop: 11 }}>
              <View style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <IconTile name={c.icon} bg={cat.tint} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={[T.monoSmall, { color: C.inkSoft, marginBottom: 2 }]}>
                      {cat.label.toUpperCase()} · {personFirst(c.complainantId) === 'You' ? 'YOU SAY' : `${personFirst(c.complainantId).toUpperCase()} SAYS`}:
                    </Text>
                    <Text style={[T.quote, { fontSize: 15.5, lineHeight: 22, color: C.ink }]}>{c.facts}</Text>
                  </View>
                </View>

                {c.evidence.length > 0 ? (
                  <>
                    <Divider style={{ marginVertical: 13 }} />
                    <Text style={[T.monoBold, { marginBottom: 9 }]}>EXHIBITS · {c.evidence.length}</Text>
                    {c.evidence.map((e, i) => (
                      <EvidenceItemView key={e.id} item={e} index={i} />
                    ))}
                  </>
                ) : (
                  <Text style={[T.small, { fontSize: 12, fontStyle: 'italic', marginTop: 11, color: C.inkSoft }]}>
                    No exhibits attached. The court respects the audacity.
                  </Text>
                )}
              </View>
            </Card>
          </FadeUp>

          {/* Phase-specific */}
          <View style={{ marginTop: 22 }}>
            {c.phase === 'filed' ? (
              <Card tone={C.butterTint} offset={4} radius={22}>
                <View style={{ padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Dots color={C.ink} size={6} />
                  <View style={{ flex: 1 }}>
                    <Text style={[T.serif, { fontSize: 19, lineHeight: 23 }]}>Serving the papers…</Text>
                    <Text style={[T.small, { fontSize: 12.5, marginTop: 3 }]}>
                      Waiting for {personFirst(c.accusedId)} to enter a plea. This usually takes a second.
                    </Text>
                  </View>
                </View>
              </Card>
            ) : null}

            {c.phase === 'plea' && c.accusedId === 'you' ? (
              <FadeUp>
                <PleaCard c={c} />
              </FadeUp>
            ) : null}

            {showJury ? (
              <FadeUp>
                <SectionHeading kicker="THE JURY OF YOUR PEERS" title="Five people. Zero mercy." size={20} />
                <View style={{ height: 11 }} />
                <JuryPanel c={c} />
              </FadeUp>
            ) : null}

            {isJurorPending ? (
              <FadeUp delay={60}>
                <VoteCard c={c} />
              </FadeUp>
            ) : null}

            {c.phase === 'deliberating' ? (
              <FadeUp delay={80} style={{ marginTop: 16 }}>
                <Card tone={C.ink} shadowColor={C.tomato} offset={5} radius={24} borderWidth={2.5}>
                  <View style={{ padding: 15, overflow: 'hidden', borderRadius: 21 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <JudgePigeon size={92} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <LiveDot color={C.tomato} size={7} />
                          <Text style={[T.monoBold, { color: C.butter, letterSpacing: 1.2 }]}>THE JURY HAS RETURNED</Text>
                        </View>
                        <Text style={[T.display, { color: C.paperLight, fontSize: 25, lineHeight: 27, marginTop: 6 }]}>
                          The people have voted.
                        </Text>
                        <Text style={[T.small, { color: '#CDBFAE', fontSize: 12.5, lineHeight: 18, marginTop: 5 }]}>
                          The foreperson handed Judge Pigeon an envelope. She’s tapping her gavel. It’s time.
                        </Text>
                      </View>
                    </View>
                    <Button
                      label="Hear the verdict"
                      variant="butter"
                      size="lg"
                      icon="gavel"
                      onPress={() => setVerdictOpen(true)}
                      sfx="gavel"
                      hapticKind="medium"
                      testID="hear-verdict"
                      style={{ marginTop: 12 }}
                    />
                  </View>
                </Card>
              </FadeUp>
            ) : null}

            {c.phase === 'serving' && c.sentence ? (
              <FadeUp>
                <SectionHeading
                  kicker={c.accusedId === 'you' ? 'YOUR DEBT TO SOCIETY' : 'SENTENCE IN PROGRESS'}
                  title={c.accusedId === 'you' ? 'Time to pay up' : 'Bailiff Bea is on the case'}
                  size={20}
                />
                <View style={{ height: 11 }} />
                <SentenceCard c={c} onAppeal={side === 'accused' ? () => setAppealOpen(true) : undefined} />
              </FadeUp>
            ) : null}

            {isClosed && verdictGuilty && c.sentence ? (
              <FadeUp style={{ marginTop: 22 }}>
                <SectionHeading kicker="SENTENCE SERVED" title="The damage, in full" size={20} />
                <View style={{ height: 11 }} />
                <SentenceCard c={c} readOnly />
              </FadeUp>
            ) : null}
          </View>

          {/* Timeline */}
          <FadeUp delay={80} style={{ marginTop: 24 }}>
            <Timeline c={c} />
          </FadeUp>

          <View style={{ alignItems: 'center', marginTop: 26 }}>
            <SealMark size={46} color={C.inkSoft} accent={C.tomato} />
            <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 5, textAlign: 'center' }]}>
              IN THE COURT OF PETTY CRIMES · BEFORE JUDGE PIGEON
            </Text>
          </View>
        </View>
      </Screen>

      {c.phase === 'deliberating' || verdictOpen ? (
        <VerdictShow
          visible={verdictOpen}
          c={c}
          onReveal={() => revealVerdict(c.id)}
          onClose={() => setVerdictOpen(false)}
        />
      ) : null}
      <AppealModal visible={appealOpen} c={c} onClose={() => setAppealOpen(false)} />
      <ShareModal visible={shareOpen} c={c} onClose={() => setShareOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  taskSeal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.8,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
});
