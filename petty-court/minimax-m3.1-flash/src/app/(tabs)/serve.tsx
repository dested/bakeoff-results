import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Avatar from '@/components/Avatar';
import Icon from '@/components/icons';
import { Body, Button, Chip, CourtBackdrop, Label, Paper, Progress, Title } from '@/components/ui';
import { useCourt } from '@/core/store';
import { displayName, lookOf } from '@/core/derive';
import { palette, fonts, radius, space } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';

const DAY = 86400000;

export default function ServeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, dispatch } = useCourt();
  const me = state.me;

  const { mine, theirs, done } = useMemo(() => {
    const serving = state.cases.filter((c) => c.sentence && !c.sentence.served);
    return {
      mine: serving.filter((c) => c.defendantId === 'you'),
      theirs: serving.filter((c) => c.defendantId !== 'you'),
      done: state.cases.filter((c) => c.sentence?.served || c.forgiven).slice(0, 6),
    };
  }, [state.cases]);

  const serve = (id: string) => {
    dispatch({ type: 'serve', caseId: id });
    playSound('coin', { volume: 0.9 });
    void haptic('success');
  };

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space(3), paddingBottom: space(20) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Label color={palette.red}>SECTION 4 · CONQUENCES</Label>
        <Text style={styles.title}>SERVE</Text>
        <Text style={styles.sub}>
          A sentence that is not served is only a suggestion. Here is everyone currently doing the
          dishes.
        </Text>

        {mine.length > 0 ? (
          <View style={styles.section}>
            <Label color={palette.mute}>YOUR SENTENCES · {mine.length}</Label>
            <View style={{ gap: space(3), marginTop: space(2) }}>
              {mine.map((c) => (
                <SentenceCard
                  key={c.id}
                  c={c}
                  meLook={me.look}
                  meName={me.name}
                  onOpen={() => router.push(`/case/${c.id}`)}
                  onServe={() => serve(c.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Label color={palette.mute}>THE HOUSE · {theirs.length} SERVING</Label>
          {theirs.length === 0 ? (
            <Paper style={styles.empty} tone="dark">
              <Text style={styles.emptyTitle}>NOBODY IS SERVING ANYTHING.</Text>
              <Text style={styles.emptyBody}>
                Suspicious. Either the court is failing or somebody has been secretly doing the
                washing up.
              </Text>
            </Paper>
          ) : (
            <View style={{ gap: space(3), marginTop: space(2) }}>
              {theirs.map((c) => (
                <SentenceCard
                  key={c.id}
                  c={c}
                  meLook={me.look}
                  meName={me.name}
                  onOpen={() => router.push(`/case/${c.id}`)}
                  onServe={() => serve(c.id)}
                />
              ))}
            </View>
          )}
        </View>

        {done.length > 0 ? (
          <View style={styles.section}>
            <Label color={palette.mute}>SETTLED · CLOSED</Label>
            <View style={{ gap: space(2), marginTop: space(2) }}>
              {done.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => router.push(`/case/${c.id}`)}
                  style={styles.doneRow}
                >
                  <Avatar look={lookOf(c.defendantId, me.look)} size={28} mood="happy" />
                  <Text style={styles.doneText} numberOfLines={1}>
                    {displayName(c.defendantId, me.name)} · {c.chargeTitle}
                  </Text>
                  <Icon name="check" size={16} color={palette.green} strokeWidth={3} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Text style={styles.foot}>
          Sentences are chores, not punishments. Every one has a lighter option, and every grudge can
          be dropped.
        </Text>
      </ScrollView>
    </View>
  );
}

function SentenceCard({
  c,
  meLook,
  meName,
  onOpen,
  onServe,
}: {
  c: any;
  meLook: any;
  meName: string;
  onOpen: () => void;
  onServe: () => void;
}) {
  const sent = c.sentence;
  const days = Math.min(sent.durationDays, Math.max(0, Math.floor((Date.now() - sent.ts) / DAY)));
  const progress = sent.durationDays ? days / sent.durationDays : 0;
  const isYou = c.defendantId === 'you';

  return (
    <Paper style={styles.card}>
      <View style={styles.cardHead}>
        <Avatar look={lookOf(c.defendantId, meLook)} size={38} mood="guilty" />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName}>{displayName(c.defendantId, meName)}</Text>
          <Text style={styles.cardNo}>
            {c.number} · {c.chargeTitle}
          </Text>
        </View>
        <Chip color={palette.ink} bg={palette.gold} small>
          {days}/{sent.durationDays} DAYS
        </Chip>
      </View>
      <Text style={styles.sentence}>{sent.text}</Text>
      <View style={styles.taskRow}>
        <Icon name="check" size={14} color={palette.red} strokeWidth={3} />
        <Text style={styles.task}>{sent.serviceTask}</Text>
      </View>
      <Progress value={progress} color={palette.red} />
      <View style={styles.actions}>
        <Pressable onPress={onOpen} style={styles.linkBtn}>
          <Text style={styles.linkText}>OPEN THE FILE</Text>
        </Pressable>
        <Button label="Mark served" size="sm" variant="dark" onPress={onServe} />
      </View>
      {isYou ? (
        <Text style={styles.youNote}>
          This one is yours. Serve it, or appeal it. The court is not going to chase you. Mostly.
        </Text>
      ) : null}
    </Paper>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  content: { paddingHorizontal: space(4) },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    color: palette.paper,
    lineHeight: 38,
    marginTop: 2,
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: palette.mute,
    lineHeight: 19,
    marginTop: space(1.5),
  },
  section: { marginTop: space(6) },
  card: { backgroundColor: palette.paper, borderColor: palette.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  cardName: { fontFamily: fonts.bodyBlack, fontSize: 14, color: palette.ink },
  cardNo: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    color: palette.mute2,
    marginTop: 1,
  },
  sentence: {
    fontFamily: fonts.display,
    fontSize: 19,
    color: palette.ink,
    lineHeight: 23,
    marginTop: space(2.5),
  },
  taskRow: { flexDirection: 'row', gap: space(1.5), marginTop: space(2), alignItems: 'flex-start' },
  task: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 12.5, color: palette.ink2, lineHeight: 17 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space(3),
  },
  linkBtn: { paddingVertical: 6 },
  linkText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10.5,
    letterSpacing: 1.2,
    color: palette.mute2,
  },
  youNote: {
    marginTop: space(2),
    fontFamily: fonts.body,
    fontSize: 11,
    color: palette.mute2,
    fontStyle: 'italic',
  },
  empty: { backgroundColor: palette.ink2, borderColor: palette.ink3, marginTop: space(2) },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 19,
    color: palette.gold,
    marginBottom: space(1),
  },
  emptyBody: { fontFamily: fonts.body, fontSize: 13, color: palette.mute, lineHeight: 19 },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    backgroundColor: palette.ink2,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: palette.ink3,
    padding: space(2.5),
  },
  doneText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 12.5, color: palette.mute },
  foot: {
    marginTop: space(7),
    fontFamily: fonts.body,
    fontSize: 11,
    color: palette.mute2,
    textAlign: 'center',
    lineHeight: 16,
  },
});
