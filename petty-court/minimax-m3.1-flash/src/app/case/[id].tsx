import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import Avatar from '@/components/Avatar';
import Confetti from '@/components/Confetti';
import Icon from '@/components/icons';
import VerdictStamp from '@/components/VerdictStamp';
import VerdictMoment from '@/components/VerdictMoment';
import { Body, Button, Chip, CourtBackdrop, Label, Paper, Title } from '@/components/ui';
import { useCourt } from '@/core/store';
import { useTrial } from '@/core/trial';
import { ROSTER } from '@/core/data/roster';
import {
  displayName,
  firstName,
  lookOf,
  reactionFor,
  severityColor,
  severityLabel,
} from '@/core/derive';
import { palette, fonts, radius, space } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';
import { useFilmBus, useFilmFlash } from '@/core/film';
import type { CaseRecord, Look } from '@/core/types';

export default function CaseScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useCourt();
  const me = state.me;
  const caseId = String(id);
  const trial = useTrial(caseId);
  const c = trial.c;

  const [openJuror, setOpenJuror] = useState<string | null>(null);
  const [momentDismissed, setMomentDismissed] = useState(false);

  const bus = useFilmBus();
  const flashShare = useFilmFlash('case:share');

  useEffect(() => {
    if (!bus?.active || !c) return;
    bus.register('case', {
      share: () => router.push(`/card/${c.id}`),
    });
    return () => bus.unregister('case');
  }, [bus, c, router]);

  useEffect(() => {
    if (!bus?.active) return;
    bus.report('case', trial.phase);
  }, [bus, trial.phase]);

  if (!c) {
    return (
      <View style={styles.screen}>
        <CourtBackdrop />
        <View style={styles.missing}>
          <Text style={styles.missingText}>This case file could not be found.</Text>
          <Button label="Back to the docket" onPress={() => router.replace('/')} />
        </View>
      </View>
    );
  }

  const showConfetti = !!c.verdict && c.verdict.guilty;
  const showMoment =
    !momentDismissed &&
    (trial.phase === 'verdict' ||
      trial.phase === 'sentencing' ||
      (!!c.verdict && c.status !== 'closed' && trial.phase === 'done'));

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      {showConfetti ? <Confetti run={trial.verdictRun} /> : null}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space(2), paddingBottom: space(30) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.back}>
            <Icon name="back" size={20} color={palette.paper} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.caseNo}>{c.number}</Text>
            <Text style={styles.caseTitle}>{c.chargeTitle}</Text>
          </View>
          <View style={[styles.sevBadge, { borderColor: severityColor(c.severity) }]}>
            <Text style={[styles.sevText, { color: severityColor(c.severity) }]}>
              {severityLabel(c.severity)}
            </Text>
          </View>
        </View>

        <Text style={styles.article}>{c.article}</Text>

        {/* Parties */}
        <Paper style={styles.parties} tone="paper">
          <Party
            label="PLAINTIFF"
            name={displayName(c.plaintiffId, me.name)}
            look={lookOf(c.plaintiffId, me.look)}
            mood={c.verdict ? (c.verdict.guilty ? 'smug' : 'neutral') : 'thinking'}
          />
          <View style={styles.vsWrap}>
            <View style={[styles.vsLine, { backgroundColor: palette.paper3 }]} />
            <Text style={styles.vsText}>v.</Text>
            <View style={[styles.vsLine, { backgroundColor: palette.paper3 }]} />
          </View>
          <Party
            label="DEFENDANT"
            name={displayName(c.defendantId, me.name)}
            look={lookOf(c.defendantId, me.look)}
            mood={
              c.verdict
                ? c.verdict.guilty
                  ? 'guilty'
                  : 'happy'
                : c.defendantId === 'you'
                  ? 'angry'
                  : 'thinking'
            }
          />
        </Paper>

        {/* Evidence */}
        <View style={styles.section}>
          <Label color={palette.mute}>EXHIBIT A · THE EVIDENCE</Label>
          <EvidenceCard c={c} />
        </View>

        {/* The plaintiff's line */}
        {!!c.statement && (
          <View style={styles.section}>
            <Label color={palette.mute}>THE PLAINTIFF SAYS</Label>
            <View style={styles.quoteBox}>
              <Text style={styles.quoteText}>“{c.statement}”</Text>
              <Text style={styles.quoteWho}>— {displayName(c.plaintiffId, me.name)}</Text>
            </View>
          </View>
        )}

        {/* The plea */}
        {(trial.phase === 'awaiting_plea' || !!c.plea) && (
          <View style={styles.section}>
            <Label color={palette.mute}>
              {c.defendantId === 'you' ? 'YOUR PLEA, YOU ARE IN THE DOCK' : 'THE DEFENCE'}
            </Label>
            {trial.phase === 'awaiting_plea' ? (
              <View style={{ gap: space(2), marginTop: space(2) }}>
                <Text style={styles.pleaPrompt}>
                  The court has called you. How do you plead?
                </Text>
                <Button
                  label="Guilty"
                  variant="primary"
                  full
                  onPress={() => trial.plead('guilty')}
                />
                <Button
                  label="Not guilty"
                  variant="gold"
                  full
                  onPress={() => trial.plead('innocent')}
                />
                <Button
                  label="No comment"
                  variant="ghost"
                  full
                  onPress={() => trial.plead('silent')}
                />
              </View>
            ) : (
              <View style={styles.bubble}>
                <Avatar look={lookOf(c.defendantId, me.look)} size={34} />
                <View style={styles.bubbleBody}>
                  <Text style={styles.bubbleName}>
                    {displayName(c.defendantId, me.name)} · {c.plea?.kind.toUpperCase()}
                  </Text>
                  <Text style={styles.bubbleText}>
                    {c.plea?.text ?? trial.pleaText}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Session banner */}
        {['session', 'deliberation', 'voting', 'verdict', 'sentencing', 'done'].includes(trial.phase) && (
          <View style={styles.sessionBanner}>
            <Icon name="gavel" size={18} color={palette.gold} strokeWidth={2.4} />
            <Text style={styles.sessionText}>THE COURT IS IN SESSION</Text>
            <View style={styles.sessionDot} />
          </View>
        )}

        {/* Jury */}
        {['deliberation', 'voting', 'verdict', 'sentencing', 'done'].includes(trial.phase) && (
          <View style={styles.section}>
            <Label color={palette.mute}>THE JURY · {trial.jury.length} OF THE HOUSE</Label>
            <View style={styles.juryGrid}>
              {trial.jury.map((fid) => {
                const f = ROSTER.find((x) => x.id === fid);
                if (!f) return null;
                const vote = c.votes[fid];
                const open = openJuror === fid;
                return (
                  <Pressable
                    key={fid}
                    onPress={() => {
                      setOpenJuror(open ? null : fid);
                      playSound('tap', { volume: 0.6 });
                    }}
                    style={styles.juror}
                  >
                    <Avatar
                      look={f.look}
                      size={48}
                      mood={
                        vote === 'guilty'
                          ? 'angry'
                          : vote === 'innocent'
                            ? 'happy'
                            : trial.phase === 'deliberation'
                              ? 'thinking'
                              : 'neutral'
                      }
                      ring={vote === 'guilty' ? palette.red : vote === 'innocent' ? palette.green : undefined}
                      ringWidth={3}
                    />
                    <Text style={styles.jurorName} numberOfLines={1}>
                      {f.name.split(' ')[0]}
                    </Text>
                    <View
                      style={[
                        styles.voteBadge,
                        {
                          backgroundColor:
                            vote === 'guilty'
                              ? palette.red
                              : vote === 'innocent'
                                ? palette.green
                                : 'transparent',
                          borderColor:
                            vote === 'guilty'
                              ? palette.line
                              : vote === 'innocent'
                                ? palette.line
                                : palette.ink3,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.voteText,
                          { color: vote ? palette.cream : palette.mute2 },
                        ]}
                      >
                        {vote === 'guilty' ? 'GUILTY' : vote === 'innocent' ? 'NOT G' : '—'}
                      </Text>
                    </View>
                    {open ? (
                      <View style={styles.jurorComment}>
                        <Text style={styles.jurorCommentText}>
                          {c.comments.find((cm) => cm.friendId === fid)?.text ?? 'The jury is thinking.'}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Comments */}
        {c.comments.length > 0 && (
          <View style={styles.section}>
            <Label color={palette.mute}>THE JURY DELIBERATES</Label>
            <View style={{ gap: space(2), marginTop: space(2) }}>
              {c.comments.map((cm) => {
                const f = ROSTER.find((x) => x.id === cm.friendId);
                if (!f) return null;
                return (
                  <View key={cm.id} style={styles.commentRow}>
                    <Avatar look={f.look} size={30} mood={cm.vote === 'guilty' ? 'angry' : 'happy'} />
                    <View style={styles.commentBubble}>
                      <Text style={styles.commentName}>
                        {f.name.split(' ')[0]} · {cm.vote === 'guilty' ? 'FOR THE PROSECUTION' : 'FOR THE DEFENCE'}
                      </Text>
                      <Text style={styles.commentText}>{cm.text}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Verdict */}
        {c.verdict && (
          <View style={styles.verdictWrap}>
            <View style={styles.verdictPanel}>
              <Text style={styles.verdictKicker}>THE COURT FINDS</Text>
              <VerdictStamp guilty={c.verdict.guilty} run={trial.verdictRun} />
              <Text style={styles.verdictLine}>{c.verdict.line}</Text>
              <View style={styles.tallyRow}>
                <Tally label="GUILTY" count={c.verdict.guiltyVotes} color={palette.red} />
                <Tally label="NOT GUILTY" count={c.verdict.innocentVotes} color={palette.green} />
              </View>
              <View style={styles.reactions}>
                {trial.jury.slice(0, 3).map((fid) => {
                  const f = ROSTER.find((x) => x.id === fid);
                  if (!f) return null;
                  return (
                    <Text key={fid} style={styles.reactionText}>
                      “{reactionFor(f, c.verdict!.guilty)}” — {f.name.split(' ')[0]}
                    </Text>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Sentence */}
        {c.sentence && (
          <View style={styles.section}>
            <View style={styles.sentenceHead}>
              <Label color={palette.mute}>THE SENTENCE</Label>
              <Chip color={palette.ink} bg={palette.gold}>
                {c.sentence.durationDays} DAYS
              </Chip>
            </View>
            <Paper style={styles.sentenceCard}>
              <Text style={styles.sentenceText}>{c.sentence.text}</Text>
              <View style={styles.taskRow}>
                <Icon name="check" size={15} color={palette.red} strokeWidth={3} />
                <Text style={styles.taskText}>{c.sentence.serviceTask}</Text>
              </View>
              {c.sentence.alternatives.length ? (
                <View style={styles.altBox}>
                  <Text style={styles.altLabel}>OR, AT THE DEFENDANT'S PLEASING:</Text>
                  {c.sentence.alternatives.map((a) => (
                    <Text key={a} style={styles.altText}>
                      • {a}
                    </Text>
                  ))}
                </View>
              ) : null}
              {c.sentence.served ? (
                <Text style={styles.servedTag}>SERVED · CASE CLOSED</Text>
              ) : null}
            </Paper>

            {c.appeal ? (
              <View style={styles.appealBox}>
                <Text style={styles.appealLabel}>
                  APPEAL · {c.appeal.outcome.toUpperCase()}
                </Text>
                <Text style={styles.appealNote}>{c.appeal.note}</Text>
              </View>
            ) : null}

            {!c.sentence.served ? (
              <View style={{ gap: space(2), marginTop: space(3) }}>
                <Button
                  label={c.defendantId === 'you' ? 'Serve it. Do it now.' : 'Mark it served'}
                  icon="check"
                  full
                  variant="gold"
                  onPress={trial.serve}
                />
                <Button
                  label="Appeal the sentence"
                  icon="appeal"
                  full
                  variant="dark"
                  onPress={() => {
                    trial.doAppeal();
                  }}
                />
                {c.defendantId !== 'you' ? (
                  <Button
                    label="Drop the grudge"
                    icon="heart"
                    full
                    variant="ghost"
                    onPress={trial.forgive}
                  />
                ) : null}
                <Button
                  label="Make the verdict card"
                  icon="share"
                  full
                  variant="ghost"
                  onPress={() => router.push(`/card/${c.id}`)}
                />
                {flashShare ? <View style={styles.tapFlash} /> : null}
              </View>
            ) : (
              <View style={{ gap: space(2), marginTop: space(3) }}>
                <Button
                  label="Make the verdict card"
                  icon="share"
                  full
                  variant="gold"
                  onPress={() => router.push(`/card/${c.id}`)}
                />
              </View>
            )}

            <Text style={styles.kindNote}>
              The Kindness Clause: a sentence is a small chore, never a humiliation. The defendant may
              always take the lighter option, and any grudge can be dropped with one tap.
            </Text>
          </View>
        )}
      </ScrollView>
      {showMoment ? (
        <VerdictMoment c={c} run={trial.verdictRun} onDismiss={() => setMomentDismissed(true)} />
      ) : null}
    </View>
  );
}

function Party({
  label,
  name,
  look,
  mood,
}: {
  label: string;
  name: string;
  look: Look;
  mood: any;
}) {
  return (
    <View style={styles.party}>
      <Avatar look={look} size={62} mood={mood} ring={palette.line} ringWidth={3} />
      <Text style={styles.partyName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.partyLabel}>{label}</Text>
    </View>
  );
}

function Tally({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <View style={styles.tally}>
      <Text style={[styles.tallyCount, { color }]}>{count}</Text>
      <Text style={styles.tallyLabel}>{label}</Text>
    </View>
  );
}

function EvidenceCard({ c }: { c: CaseRecord }) {
  const e = c.evidence;
  if (e.kind === 'photo') {
    return (
      <View style={styles.photoFrame}>
        <Image source={{ uri: e.uri }} style={styles.photo} contentFit="cover" />
        <Text style={styles.evidenceCaption}>EXHIBIT A — THE PHOTOGRAPH</Text>
      </View>
    );
  }
  if (e.kind === 'sketch') {
    return (
      <View style={styles.sketchFrame}>
        <Svg width="100%" height="100%" viewBox="0 0 320 240">
          <Rect x={0} y={0} width={320} height={240} fill={palette.cream} />
          {e.paths.map((d, i) => (
            <Path
              key={i}
              d={d}
              stroke={palette.ink}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </Svg>
        <Text style={styles.evidenceCaption}>EXHIBIT A — WITNESS SKETCH</Text>
      </View>
    );
  }
  return (
    <View style={styles.statementCard}>
      <Text style={styles.statementText}>“{e.text}”</Text>
      <Text style={styles.evidenceCaption}>EXHIBIT A — THE PLAINTIFF'S WORD</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  content: { paddingHorizontal: space(4) },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4), padding: space(6) },
  missingText: { fontFamily: fonts.body, color: palette.mute, fontSize: 15 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space(3), marginBottom: space(1) },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caseNo: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 2,
    color: palette.gold,
  },
  caseTitle: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: palette.paper,
    lineHeight: 27,
  },
  sevBadge: {
    borderWidth: 2,
    borderRadius: radius.pill,
    paddingHorizontal: space(2),
    paddingVertical: 3,
  },
  sevText: { fontFamily: fonts.bodyBlack, fontSize: 9.5, letterSpacing: 1 },
  article: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.mute,
    marginBottom: space(4),
  },
  parties: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.paper,
    borderColor: palette.line,
    paddingVertical: space(3.5),
  },
  party: { alignItems: 'center', flex: 1, gap: 2 },
  partyName: {
    fontFamily: fonts.bodyBlack,
    fontSize: 13,
    color: palette.ink,
    marginTop: space(1),
  },
  partyLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.4,
    color: palette.mute2,
  },
  vsWrap: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingHorizontal: space(1) },
  vsLine: { width: 18, height: 2 },
  vsText: { fontFamily: fonts.display, fontSize: 16, color: palette.ink2 },
  section: { marginTop: space(5) },
  photoFrame: {
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: palette.line,
    overflow: 'hidden',
    marginTop: space(2),
    backgroundColor: palette.ink2,
  },
  photo: { width: '100%', height: 220, backgroundColor: palette.ink3 },
  sketchFrame: {
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: palette.line,
    overflow: 'hidden',
    marginTop: space(2),
    backgroundColor: palette.cream,
  },
  statementCard: {
    marginTop: space(2),
    backgroundColor: palette.paper,
    borderWidth: 3,
    borderColor: palette.line,
    borderRadius: radius.md,
    padding: space(4),
  },
  statementText: {
    fontFamily: fonts.bodySemi,
    fontSize: 17,
    color: palette.ink,
    lineHeight: 24,
  },
  evidenceCaption: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.4,
    color: palette.mute2,
    padding: space(1.5),
    textAlign: 'center',
  },
  quoteBox: {
    marginTop: space(2),
    backgroundColor: palette.ink2,
    borderLeftWidth: 5,
    borderLeftColor: palette.gold,
    borderRadius: radius.md,
    padding: space(3.5),
  },
  quoteText: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: palette.paper,
    lineHeight: 21,
  },
  quoteWho: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 1,
    color: palette.gold,
    marginTop: space(1.5),
  },
  pleaPrompt: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: palette.paper,
  },
  bubble: {
    flexDirection: 'row',
    gap: space(2),
    marginTop: space(2),
    alignItems: 'flex-start',
  },
  bubbleBody: {
    flex: 1,
    backgroundColor: palette.ink2,
    borderRadius: radius.md,
    borderTopLeftRadius: 4,
    padding: space(3),
    borderWidth: 2,
    borderColor: palette.ink3,
  },
  bubbleName: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: palette.gold,
    marginBottom: 3,
  },
  bubbleText: {
    fontFamily: fonts.body,
    fontSize: 14.5,
    color: palette.paper,
    lineHeight: 20,
  },
  sessionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    marginTop: space(5),
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.gold,
    borderRadius: radius.md,
    paddingVertical: space(2),
    paddingHorizontal: space(3),
  },
  sessionText: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 15,
    color: palette.gold,
    letterSpacing: 1,
  },
  sessionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.gold },
  juryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space(3),
    marginTop: space(3),
  },
  juror: { width: 68, alignItems: 'center', gap: 3 },
  jurorName: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    color: palette.mute,
  },
  voteBadge: {
    borderWidth: 2,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  voteText: { fontFamily: fonts.bodyBlack, fontSize: 8.5, letterSpacing: 0.8 },
  jurorComment: {
    position: 'absolute',
    top: 52,
    left: -8,
    right: -8,
    backgroundColor: palette.paper,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: palette.line,
    padding: space(2),
    zIndex: 10,
  },
  jurorCommentText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    color: palette.ink,
    lineHeight: 15,
  },
  commentRow: { flexDirection: 'row', gap: space(2), alignItems: 'flex-start' },
  commentBubble: {
    flex: 1,
    backgroundColor: palette.ink2,
    borderRadius: radius.md,
    borderTopLeftRadius: 4,
    padding: space(2.5),
    borderWidth: 2,
    borderColor: palette.ink3,
  },
  commentName: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.1,
    color: palette.gold,
    marginBottom: 2,
  },
  commentText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: palette.paper,
    lineHeight: 19,
  },
  verdictWrap: { marginTop: space(6) },
  verdictPanel: {
    backgroundColor: palette.ink2,
    borderWidth: 3,
    borderColor: palette.gold,
    borderRadius: radius.xl,
    padding: space(4),
    alignItems: 'center',
    gap: space(2),
  },
  verdictKicker: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 3,
    color: palette.mute,
  },
  verdictLine: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: palette.paper,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: space(1),
  },
  tallyRow: { flexDirection: 'row', gap: space(6), marginTop: space(2) },
  tally: { alignItems: 'center' },
  tallyCount: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36 },
  tallyLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.4,
    color: palette.mute2,
  },
  reactions: {
    marginTop: space(2),
    gap: 4,
    alignSelf: 'stretch',
    borderTopWidth: 2,
    borderTopColor: palette.ink3,
    paddingTop: space(2),
  },
  reactionText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: palette.mute,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  sentenceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sentenceCard: {
    marginTop: space(2),
    backgroundColor: palette.paper,
    borderColor: palette.line,
  },
  sentenceText: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: palette.ink,
    lineHeight: 29,
  },
  taskRow: { flexDirection: 'row', gap: space(2), marginTop: space(3), alignItems: 'flex-start' },
  taskText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 13.5,
    color: palette.ink2,
    lineHeight: 19,
  },
  altBox: {
    marginTop: space(3),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    padding: space(2.5),
  },
  altLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9,
    letterSpacing: 1.2,
    color: palette.mute2,
    marginBottom: 3,
  },
  altText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12.5,
    color: palette.ink2,
    lineHeight: 17,
  },
  servedTag: {
    marginTop: space(3),
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 1.6,
    color: palette.green,
  },
  appealBox: {
    marginTop: space(3),
    borderWidth: 2,
    borderColor: palette.plum,
    borderRadius: radius.md,
    padding: space(3),
    backgroundColor: palette.ink2,
  },
  appealLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 1.4,
    color: palette.plum,
    marginBottom: 3,
  },
  appealNote: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: palette.paper,
    lineHeight: 19,
  },
  tapFlash: {
    position: 'absolute',
    left: -6,
    right: -6,
    top: -6,
    bottom: -6,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.gold,
    backgroundColor: 'rgba(242,185,60,0.18)',
  },
  kindNote: {
    marginTop: space(4),
    fontFamily: fonts.body,
    fontSize: 11,
    color: palette.mute2,
    lineHeight: 16,
    textAlign: 'center',
  },
});
