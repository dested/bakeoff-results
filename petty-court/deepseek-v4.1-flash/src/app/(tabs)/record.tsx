import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { C, CATEGORY } from '@/theme';
import { PAD, Screen } from '@/components/Screen';
import { CourtKicker, JudgePigeon, SealMark } from '@/components/Brand';
import { Avatar } from '@/components/Avatar';
import {
  Button,
  Card,
  Divider,
  FadeUp,
  IconButton,
  LiveDot,
  Meter,
  Pill,
  Press,
  SectionHeading,
  T,
} from '@/components/ui';
import { GrudgePill, IconTile, RecordVerdictPill } from '@/components/CaseBits';
import { useCourt } from '@/state/store';
import {
  formatRelative,
  grudgeFor,
  grudgeTier,
  recordsFor,
  closedCases,
  sortCases,
} from '@/lib/engine';
import { FRIENDS, FRIEND_IDS, USER_BASE, personFirst } from '@/lib/cast';
import type { FriendId, PersonId } from '@/lib/types';

const HEAT_COLOR: Record<string, string> = {
  cool: C.sage,
  warm: C.butter,
  hot: C.coral,
  hotter: C.tomato,
  boiling: C.ink,
};

function StatTile({ value, label, bg, testID }: { value: string | number; label: string; bg: string; testID?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View
        testID={testID}
        style={{
          backgroundColor: bg,
          borderWidth: 2,
          borderColor: C.ink,
          borderRadius: 16,
          paddingHorizontal: 13,
          paddingVertical: 12,
          shadowColor: C.ink,
          shadowOffset: { width: 2.5, height: 3 },
          shadowOpacity: 1,
          shadowRadius: 0,
          elevation: 3,
          marginRight: 3,
          marginBottom: 4,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11,
        }}
      >
        <Text style={[T.display, { fontSize: 30, lineHeight: 32, minWidth: 28, textAlign: 'center' }]}>{value}</Text>
        <Text style={[T.monoSmall, { color: C.inkSoft, flex: 1, lineHeight: 14 }]}>{label}</Text>
      </View>
    </View>
  );
}

export default function RecordScreen() {
  const router = useRouter();
  const { state, toggleSound, resetAll, film } = useCourt();
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => {
    const mine = state.cases.filter((c) => c.complainantId === 'you' || c.accusedId === 'you');
    const open = mine.filter((c) => c.phase !== 'closed').length;
    const guilty = mine.filter((c) => c.accusedId === 'you' && c.verdict?.guilty).length;
    const cleared = mine.filter((c) => c.accusedId === 'you' && c.verdict && !c.verdict.guilty).length;
    const served = state.cases.reduce(
      (n, c) => n + (c.sentence ? c.sentence.tasks.filter((t) => t.done).length : 0),
      0
    );
    return { open, guilty, cleared, served, mine: mine.length };
  }, [state.cases]);

  const friends = useMemo(
    () =>
      FRIEND_IDS.map((id) => ({ id, heat: grudgeFor(state, id).heat })).sort((a, b) => b.heat - a.heat),
    [state]
  );

  const closed = useMemo(() => sortCases(closedCases(state)).slice(0, 3), [state]);
  const youRecords = useMemo(() => recordsFor(state, 'you'), [state]);

  return (
    <Screen contentStyle={{ paddingHorizontal: PAD }} testID="record-screen">
      <FadeUp>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <CourtKicker style={{ marginBottom: 5 }} />
            <Text style={[T.display, { fontSize: 34, lineHeight: 37, letterSpacing: -0.8 }]}>The Record.</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <IconButton
              icon={state.sound !== false ? 'soundOn' : 'soundOff'}
              onPress={toggleSound}
              testID="record-sound-toggle"
              accessibilityLabel={state.sound !== false ? 'Mute sound' : 'Unmute sound'}
              size={38}
              bg={state.sound !== false ? C.butter : C.card}
              sfx={null}
            />
            <Press
              testID="record-avatar"
              accessibilityLabel="Your rap sheet"
              sfx="tap"
              onPress={() => router.push('/record/you')}
            >
              <Avatar id="you" size={42} border />
            </Press>
          </View>
        </View>
        <Text style={[T.small, { marginTop: 8, color: C.inkSoft }]}>
          Every petty crime, every grudge, every “I’m fine.” It’s all here.
        </Text>
      </FadeUp>

      <FadeUp delay={60}>
        <Card tone={C.card} offset={5} radius={24} style={{ marginTop: 16 }}>
          <View style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar id="you" size={72} border />
              <View style={{ flex: 1 }}>
                <Text style={[T.monoSmall, { color: C.tomatoDark }]}>YOUR HONOUR’S FILE</Text>
                <Text style={[T.display, { fontSize: 28, lineHeight: 31, marginTop: 2 }]}>You</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  <Pill label={USER_BASE.alias} bg={C.butter} color={C.ink} />
                  <Text style={[T.monoSmall, { color: C.inkFaint }]}>
                    {youRecords.length} ENTRIES
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={{
                backgroundColor: C.paper,
                borderWidth: 1.6,
                borderColor: C.ink,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 10,
                marginTop: 14,
              }}
            >
              <Text style={[T.quote, { fontSize: 14.5, lineHeight: 20.5, color: C.ink }]}>
                “{USER_BASE.quote}”
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <Button
                label="Open your full file"
                variant="primary"
                size="md"
                icon="folder"
                onPress={() => router.push('/record/you')}
                testID="record-open-you"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </Card>
      </FadeUp>

      <FadeUp delay={110}>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <StatTile value={stats.open} label={'OPEN\nCASES'} bg={C.butterTint} testID="stat-open" />
          <StatTile value={stats.guilty} label={'TIMES FOUND\nGUILTY'} bg={C.tomatoTint} testID="stat-guilty" />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <StatTile value={stats.cleared} label={'TIMES\nCLEARED'} bg={C.sageTint} testID="stat-cleared" />
          <StatTile value={stats.served} label={'TASKS\nSERVED'} bg={C.card} testID="stat-served" />
        </View>
      </FadeUp>

      <FadeUp delay={150}>
        <Card tone={C.butterTint} offset={4} radius={20} style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 }}>
            <View style={{ width: 62, marginTop: -4, marginLeft: -6 }}>
              <JudgePigeon size={66} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[T.monoBold, { color: C.tomatoDark, marginBottom: 4 }]}>THE COURT’S READ ON YOU</Text>
              <Text style={[T.quote, { fontSize: 14, lineHeight: 20.5, color: C.ink }]} numberOfLines={4}>
                {USER_BASE.courtSays}
              </Text>
              <Press
                testID="record-read-more"
                sfx="tap"
                onPress={() => router.push('/record/you')}
                style={{ marginTop: 7, alignSelf: 'flex-start' }}
              >
                <Text style={[T.bodyBold, { fontSize: 12.5, color: C.tomatoDark }]}>Read the whole ruling →</Text>
              </Press>
            </View>
          </View>
        </Card>
      </FadeUp>

      <FadeUp delay={190} style={{ marginTop: 26 }}>
        <View testID="grudge-board">
        <SectionHeading
          kicker="PERSONS OF INTEREST"
          title="The grudge board"
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 3 }}>
              <LiveDot color={C.tomato} size={7} />
              <Text style={[T.monoBold, { color: C.inkSoft }]}>LIVE HEAT</Text>
            </View>
          }
        />
        <Text style={[T.small, { marginTop: 6, marginBottom: 14, color: C.inkSoft }]}>
          How much each friend is currently lawyering up. Tap one to read their rap sheet.
        </Text>
        {friends.map(({ id }, i) => {
          const f = FRIENDS[id];
          const g = grudgeFor(state, id);
          const tier = grudgeTier(g.heat);
          const feud = f.grudges.find((l) => (l.withId as string) === 'you');
          return (
            <FadeUp key={id} delay={40 + i * 35}>
              <Press
                testID={`grudge-row-${id}`}
                accessibilityLabel={`${f.name}, ${tier.label}`}
                sfx="tap"
                hapticKind="light"
                onPress={() => router.push(`/record/${id}`)}
                style={{ marginBottom: 11 }}
              >
                <Card tone={C.card} offset={3} radius={18}>
                  <View style={{ paddingHorizontal: 12, paddingVertical: 11 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Avatar id={id} size={42} border />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[T.bodyBold, { fontSize: 14.5 }]} numberOfLines={1}>
                            {f.name}
                          </Text>
                          {feud ? (
                            <View
                              style={{
                                backgroundColor: C.ink,
                                borderRadius: 5,
                                paddingHorizontal: 4,
                                paddingVertical: 1.5,
                              }}
                            >
                              <Text style={{ fontFamily: 'IBMPlexMono_600SemiBold', fontSize: 7.5, letterSpacing: 0.8, color: C.butter }}>
                                FEUD
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[T.small, { fontSize: 12, color: C.inkSoft, marginTop: 1 }]} numberOfLines={1}>
                          {f.role}
                        </Text>
                      </View>
                      <GrudgePill heat={g.heat} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 }}>
                      <View style={{ flex: 1 }}>
                        <Meter progress={g.heat / 100} color={HEAT_COLOR[tier.key]} height={9} />
                      </View>
                      <Text style={[T.monoSmall, { color: C.inkSoft, width: 54, textAlign: 'right' }]}>
                        {g.heat}/100
                      </Text>
                    </View>
                    <Text style={[T.small, { fontSize: 12.5, lineHeight: 17.5, color: C.inkSoft, marginTop: 7 }]} numberOfLines={2}>
                      {g.note}
                    </Text>
                  </View>
                </Card>
              </Press>
            </FadeUp>
          );
        })}
        </View>
      </FadeUp>

      <FadeUp delay={240} style={{ marginTop: 16 }}>
        <SectionHeading kicker="CASE LAW" title="Recently closed" />
        {closed.length === 0 ? (
          <Card tone={C.card} offset={3} style={{ marginTop: 12 }}>
            <View style={{ padding: 16, alignItems: 'center' }}>
              <Text style={[T.serif, { fontSize: 17 }]}>No closed cases yet.</Text>
              <Text style={[T.small, { textAlign: 'center', marginTop: 3 }]}>
                The docket is still warm. Close a case to make history.
              </Text>
            </View>
          </Card>
        ) : (
          <Card tone={C.card} offset={3} style={{ marginTop: 12 }}>
            <View style={{ paddingHorizontal: 12, paddingVertical: 2 }}>
              {closed.map((c, i) => {
                const cat = CATEGORY[c.category];
                return (
                  <View key={c.id}>
                    <Press
                      testID={`closed-row-${c.caseNo}`}
                      sfx="tap"
                      hapticKind="light"
                      onPress={() => router.push(`/case/${c.id}`)}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
                        <IconTile name={c.icon} bg={cat.tint} size={38} />
                        <View style={{ flex: 1 }}>
                          <Text style={[T.bodyBold, { fontSize: 13.5 }]} numberOfLines={1}>
                            {c.charge}
                          </Text>
                          <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 2 }]}>
                            NO. {c.caseNo} · {c.verdict ? `${c.verdict.yes}–${c.verdict.no}` : 'CLOSED'} ·{' '}
                            {formatRelative(c.closedAt ?? c.createdAt).toUpperCase()}
                          </Text>
                        </View>
                        <RecordVerdictPill verdict={c.verdict ? (c.verdict.guilty ? 'guilty' : 'cleared') : 'cleared'} />
                      </View>
                    </Press>
                    {i < closed.length - 1 ? <Divider /> : null}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </FadeUp>

      {!film ? (
        <FadeUp delay={280} style={{ marginTop: 22 }}>
          <Card tone={C.paperDeep} offset={3} radius={18}>
            <View style={{ padding: 14 }}>
              <Text style={[T.monoBold, { color: C.inkSoft }]}>DEMO CONTROLS</Text>
              {!confirmReset ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 10 }}>
                  <Text style={[T.small, { flex: 1, fontSize: 12.5, color: C.inkSoft }]}>
                    Wipe every case, grudge and verdict and restore the original docket.
                  </Text>
                  <Button
                    label="Reset demo"
                    variant="secondary"
                    size="sm"
                    icon="refresh"
                    fullWidth={false}
                    onPress={() => setConfirmReset(true)}
                    testID="record-reset"
                  />
                </View>
              ) : (
                <View style={{ marginTop: 8 }}>
                  <Text style={[T.bodyBold, { fontSize: 13, color: C.tomatoDark }]}>
                    This wipes everything. Even the fries. Sure?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Button
                      label="Yes, wipe it"
                      variant="primary"
                      size="sm"
                      icon="refresh"
                      onPress={() => {
                        setConfirmReset(false);
                        resetAll();
                        router.replace('/');
                      }}
                      testID="record-reset-confirm"
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Keep my chaos"
                      variant="secondary"
                      size="sm"
                      onPress={() => setConfirmReset(false)}
                      testID="record-reset-cancel"
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              )}
            </View>
          </Card>
        </FadeUp>
      ) : null}

      <View style={{ alignItems: 'center', marginTop: 26, paddingBottom: 6 }}>
        <SealMark size={50} color={C.inkSoft} accent={C.tomato} />
        <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 6, textAlign: 'center' }]}>
          PUBLIC RECORD · KEPT FOREVER · ESPECIALLY THE PETTY STUFF
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({});
