import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Avatar from '@/components/Avatar';
import Icon from '@/components/icons';
import { Chip, CourtBackdrop, Label, Paper } from '@/components/ui';
import { useCourt } from '@/core/store';
import { ROSTER } from '@/core/data/roster';
import { characterRead, computeRecords, displayName, grudgeMeter, lookOf } from '@/core/derive';
import { palette, fonts, radius, space } from '@/core/theme';
import { playSound } from '@/core/sound';

export default function RecordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useCourt();
  const me = state.me;
  const [person, setPerson] = useState<string>('you');

  const records = useMemo(() => computeRecords(state.cases), [state.cases]);
  const rec = records[person] ?? records['you'];
  const isUser = person === 'you';
  const friend = ROSTER.find((f) => f.id === person);
  const look = lookOf(person, me.look);
  const name = displayName(person, me.name);
  const reads = useMemo(() => characterRead(person, rec, state.cases), [person, rec, state.cases]);
  const grudge = useMemo(() => grudgeMeter(person, state.cases), [person, state.cases]);
  const theirCases = useMemo(
    () =>
      state.cases
        .filter((c) => c.defendantId === person || c.plaintiffId === person)
        .slice(0, 8),
    [state.cases, person]
  );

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
        <Label color={palette.green}>SECTION 3 · THE MEMORY OF THE COURT</Label>
        <Text style={styles.title}>THE RECORD</Text>
        <Text style={styles.sub}>
          Every case, every conviction, every grudge. This is the screen people show each other.
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.people}
        >
          <PersonChip
            label="You"
            look={me.look}
            selected={isUser}
            onPress={() => setPerson('you')}
          />
          {ROSTER.map((f) => (
            <PersonChip
              key={f.id}
              label={f.name.split(' ')[0]}
              look={f.look}
              selected={person === f.id}
              onPress={() => setPerson(f.id)}
            />
          ))}
        </ScrollView>

        <Paper style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Avatar look={look} size={64} mood="neutral" ring={palette.line} ringWidth={3} />
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetName}>{name}</Text>
              <Text style={styles.sheetHandle}>
                {isUser ? 'the plaintiff, sometimes the defendant' : `@${friend?.handle}`}
              </Text>
              {friend ? <Text style={styles.sheetTag}>{friend.tagline}</Text> : null}
            </View>
          </View>

          <View style={styles.stats}>
            <Stat value={rec.convicted} label="CONVICTED" color={palette.red} />
            <Stat value={rec.acquitted} label="ACQUITTED" color={palette.green} />
            <Stat value={rec.activeSentences} label="SERVING" color={palette.gold} />
            <Stat value={rec.sentencesServed} label="SERVED" color={palette.mute2} />
            <Stat value={rec.grudges} label="GRUDGES" color={palette.plum} />
          </View>

          <View style={styles.rule} />

          <Label color={palette.mute2}>THE COURT'S READ</Label>
          <View style={{ gap: space(1.5), marginTop: space(2) }}>
            {reads.map((r, i) => (
              <View key={i} style={styles.readRow}>
                <View style={styles.bullet} />
                <Text style={styles.readText}>{r}</Text>
              </View>
            ))}
          </View>

          <View style={styles.grudgeBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.grudgeLabel}>GRUDGE HELD</Text>
              <Text style={styles.grudgeValue}>
                {grudge.count === 0
                  ? 'None. This person has let it go.'
                  : `${grudge.count} outstanding. The court is keeping count.`}
              </Text>
            </View>
            <View style={styles.grudgePips}>
              {[0, 1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.pip,
                    { backgroundColor: i < Math.round(grudge.score * 4) ? palette.plum : palette.paper3 },
                  ]}
                />
              ))}
            </View>
          </View>

          {theirCases.length ? (
            <>
              <View style={styles.rule} />
              <Label color={palette.mute2}>CASES ON THE RECORD</Label>
              <View style={{ gap: space(1.5), marginTop: space(2) }}>
                {theirCases.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      playSound('paper', { volume: 0.7 });
                      router.push(`/case/${c.id}`);
                    }}
                    style={styles.caseRow}
                  >
                    <Text style={styles.caseNo}>{c.number}</Text>
                    <Text style={styles.caseTitle} numberOfLines={1}>
                      {c.chargeTitle}
                    </Text>
                    <Text
                      style={[
                        styles.caseStatus,
                        {
                          color: c.verdict
                            ? c.verdict.guilty
                              ? palette.red
                              : palette.green
                            : palette.mute2,
                        },
                      ]}
                    >
                      {c.verdict ? (c.verdict.guilty ? 'GUILTY' : 'NOT GUILTY') : 'OPEN'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </Paper>

        <Text style={styles.foot}>
          The record is only as kind as the court. It records what happened, not what someone is.
        </Text>
      </ScrollView>
    </View>
  );
}

function PersonChip({
  label,
  look,
  selected,
  onPress,
}: {
  label: string;
  look: any;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.person}>
      <Avatar
        look={look}
        size={46}
        mood={selected ? 'smug' : 'neutral'}
        ring={selected ? palette.gold : undefined}
        ringWidth={3}
      />
      <Text style={[styles.personName, selected && { color: palette.gold }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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
  people: { gap: space(3), paddingVertical: space(4), paddingRight: space(4) },
  person: { alignItems: 'center', width: 58, gap: 3 },
  personName: { fontFamily: fonts.bodyBold, fontSize: 11, color: palette.mute },
  sheet: { backgroundColor: palette.paper, borderColor: palette.line },
  sheetHead: { flexDirection: 'row', gap: space(3), alignItems: 'center' },
  sheetName: { fontFamily: fonts.display, fontSize: 26, color: palette.ink, lineHeight: 29 },
  sheetHandle: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: palette.red,
    marginTop: 2,
  },
  sheetTag: {
    fontFamily: fonts.bodySemi,
    fontSize: 12.5,
    color: palette.ink2,
    marginTop: 3,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space(3.5),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    paddingVertical: space(2.5),
  },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28 },
  statLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 7.5,
    letterSpacing: 1,
    color: palette.mute2,
  },
  rule: { height: 2, backgroundColor: palette.paper3, marginVertical: space(3.5) },
  readRow: { flexDirection: 'row', gap: space(2), alignItems: 'flex-start' },
  bullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: palette.red,
    marginTop: 6,
  },
  readText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 13.5,
    color: palette.ink,
    lineHeight: 19,
  },
  grudgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    marginTop: space(3.5),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    padding: space(2.5),
  },
  grudgeLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 8.5,
    letterSpacing: 1.3,
    color: palette.mute2,
  },
  grudgeValue: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.ink2,
    marginTop: 2,
  },
  grudgePips: { flexDirection: 'row', gap: 4 },
  pip: { width: 12, height: 22, borderRadius: 3 },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    borderBottomWidth: 1,
    borderBottomColor: palette.paper3,
    paddingVertical: space(1.5),
  },
  caseNo: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 1,
    color: palette.mute2,
    width: 62,
  },
  caseTitle: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 13, color: palette.ink },
  caseStatus: { fontFamily: fonts.bodyBlack, fontSize: 9, letterSpacing: 1 },
  foot: {
    marginTop: space(6),
    fontFamily: fonts.body,
    fontSize: 11,
    color: palette.mute2,
    textAlign: 'center',
    lineHeight: 16,
  },
});
