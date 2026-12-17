import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { C, F } from '@/theme';
import { PAD, Screen } from '@/components/Screen';
import { CourtKicker, JudgePigeon, SealMark, Wordmark } from '@/components/Brand';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { Button, Card, Divider, FadeUp, IconButton, LiveDot, Pill, Press, SectionHeading, T } from '@/components/ui';
import { CaseCard } from '@/components/CaseBits';
import { useCourt } from '@/state/store';
import {
  activeCases,
  caseNeedsYou,
  formatRelative,
  unreadFeedCount,
} from '@/lib/engine';
import { FRIENDS, INCOMING_QUEUE } from '@/lib/cast';

export default function DocketScreen() {
  const router = useRouter();
  const { state, markFeedSeen, toggleSound, film } = useCourt();
  const active = activeCases(state);
  const ordered = [...active.filter(caseNeedsYou), ...active.filter((c) => !caseNeedsYou(c))];
  const needsCount = active.filter(caseNeedsYou).length;
  const unread = unreadFeedCount(state);
  const feed = state.feed.slice(0, 5);
  const incomingLeft = Math.max(0, INCOMING_QUEUE.length - state.incomingIndex);
  const incomingPeople = INCOMING_QUEUE.slice(state.incomingIndex, state.incomingIndex + 3).map((q) => q.complainantId);

  useFocusEffect(
    useCallback(() => {
      if (!film) {
        const t = setTimeout(() => markFeedSeen(), 900);
        return () => clearTimeout(t);
      }
      return undefined;
    }, [markFeedSeen, film])
  );

  return (
    <Screen contentStyle={{ paddingHorizontal: PAD }} testID="docket-screen">
      <FadeUp>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <CourtKicker style={{ marginBottom: 5 }} />
            <Wordmark size={36} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <IconButton
              icon={state.sound !== false ? 'soundOn' : 'soundOff'}
              onPress={toggleSound}
              testID="sound-toggle"
              accessibilityLabel={state.sound !== false ? 'Mute sound' : 'Unmute sound'}
              size={40}
              bg={state.sound !== false ? C.butter : C.card}
              sfx={null}
            />
            <Press
              testID="header-avatar"
              accessibilityLabel="Your record"
              sfx="tap"
              onPress={() => router.push('/record/you')}
            >
              <Avatar id="you" size={44} border />
            </Press>
          </View>
        </View>
      </FadeUp>

      <FadeUp delay={60}>
        <Card tone={C.ink} shadowColor={C.tomato} offset={5} radius={26} borderWidth={2.5} style={{ marginTop: 16 }}>
          <View style={{ padding: 16, overflow: 'hidden', borderRadius: 23 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <LiveDot color={C.tomato} size={7} />
                <Text style={[T.monoBold, { color: C.butter, letterSpacing: 1.3 }]}>COURT IS IN SESSION</Text>
              </View>
              <Text style={[T.monoSmall, { color: '#A89B8B' }]}>EST. WHENEVER</Text>
            </View>

            <Text style={[T.display, { color: C.paperLight, fontSize: 31, lineHeight: 33, marginTop: 13 }]}>
              No crime too small.
            </Text>
            <Text style={[T.displayItalic, { color: C.butter, fontSize: 31, lineHeight: 34 }]}>
              No fry unavenged.
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 12, gap: 8 }}>
              <View style={{ marginLeft: -6, marginBottom: -6 }}>
                <JudgePigeon size={94} />
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: C.paperLight,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderColor: C.ink,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  marginBottom: 8,
                }}
              >
                <Text style={[T.quote, { fontSize: 13.5, lineHeight: 18.5, color: C.ink }]}>
                  “The people’s court for stolen fries, hostage chargers, and ‘on my way’ lies.”
                </Text>
                <Text style={[T.monoSmall, { color: C.tomatoDark, marginTop: 4 }]}>— Judge Pigeon</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <Button
                label="File a case"
                variant="butter"
                size="md"
                icon="gavel"
                fullWidth={false}
                onPress={() => router.push('/file')}
                testID="hero-file"
                style={{ flexGrow: 1 }}
              />
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[T.monoSmall, { color: '#C9BCA9' }]}>20 SECONDS</Text>
                <Text style={[T.monoSmall, { color: '#C9BCA9' }]}>PETTY FOREVER</Text>
              </View>
            </View>
          </View>
        </Card>
      </FadeUp>

      <FadeUp delay={120}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26 }}>
          <SectionHeading kicker="ON THE DOCKET" title="Active cases" />
          <Pill
            label={`${active.length} open`}
            bg={needsCount > 0 ? C.tomato : C.butterTint}
            color={needsCount > 0 ? C.paperLight : C.ink}
          />
        </View>
        <Text style={[T.small, { marginTop: 6, marginBottom: 14, color: C.inkSoft }]}>
          {needsCount > 0
            ? `${needsCount} ${needsCount === 1 ? 'case is' : 'cases are'} waiting on you. The gavel is tapping.`
            : 'Nothing needs you right now. Suspicious.'}
        </Text>

        {ordered.length === 0 ? (
          <Card tone={C.card} offset={4}>
            <View style={{ padding: 18, alignItems: 'center' }}>
              <JudgePigeon size={96} />
              <Text style={[T.serif, { fontSize: 20, marginTop: 4, textAlign: 'center' }]}>The docket is empty.</Text>
              <Text style={[T.small, { textAlign: 'center', marginTop: 4, marginBottom: 14 }]}>
                Somewhere, someone is being annoying and getting away with it.
              </Text>
              <Button label="File a case" variant="primary" icon="gavel" onPress={() => router.push('/file')} testID="empty-file" />
            </View>
          </Card>
        ) : (
          ordered.map((c, i) => (
            <FadeUp key={c.id} delay={150 + i * 55}>
              <CaseCard c={c} onPress={() => router.push(`/case/${c.id}`)} />
            </FadeUp>
          ))
        )}
      </FadeUp>

      <FadeUp delay={220} style={{ marginTop: 12 }}>
        <SectionHeading
          kicker="COURT BULLETIN"
          title="What’s happening"
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 3 }}>
              <LiveDot color={C.tomato} size={7} />
              <Text style={[T.monoBold, { color: C.inkSoft }]}>{unread > 0 ? `${unread} NEW` : 'LIVE'}</Text>
            </View>
          }
        />
        <Card style={{ marginTop: 12 }} tone={C.card} offset={4}>
          <View style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {feed.map((item, i) => {
              const content = (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 11 }}>
                  <Avatar id={item.actorId} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={[T.body, { fontSize: 13.5, lineHeight: 19.5, color: C.ink }]}>{item.text}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <Text style={[T.monoSmall, { color: C.inkFaint }]}>{formatRelative(item.at)}</Text>
                      {item.caseId ? (
                        <Text style={[T.monoSmall, { color: C.tomatoDark }]}>· View case →</Text>
                      ) : null}
                    </View>
                  </View>
                  {item.fresh ? (
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.tomato, marginTop: 4 }} />
                  ) : null}
                </View>
              );
              return (
                <View key={item.id}>
                  {item.caseId && state.cases.some((c) => c.id === item.caseId) ? (
                    <Press
                      testID={`feed-item-${i}`}
                      sfx="tap"
                      hapticKind="light"
                      onPress={() => router.push(`/case/${item.caseId}`)}
                    >
                      {content}
                    </Press>
                  ) : (
                    content
                  )}
                  {i < feed.length - 1 ? <Divider /> : null}
                </View>
              );
            })}
          </View>
        </Card>
      </FadeUp>

      {incomingLeft > 0 ? (
        <FadeUp delay={280} style={{ marginTop: 16 }}>
          <Card tone={C.butterTint} offset={3} radius={18}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: C.butter,
                  borderWidth: 1.8,
                  borderColor: C.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="bell" size={19} color={C.ink} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[T.bodyBold, { fontSize: 13.5 }]}>The complaints desk is busy</Text>
                <Text style={[T.small, { fontSize: 12.5, lineHeight: 17.5, color: C.inkSoft }]}>
                  {incomingLeft} more {incomingLeft === 1 ? 'grievance is' : 'grievances are'} waiting to be filed. Close a case and the next one lands on your desk.
                </Text>
              </View>
              {incomingPeople.length > 0 ? (
                <View style={{ flexDirection: 'row' }}>
                  {incomingPeople.map((p, i) => (
                    <View key={`${p}-${i}`} style={{ marginLeft: i === 0 ? 0 : -9 }}>
                      <Avatar id={p} size={26} border />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </Card>
        </FadeUp>
      ) : null}

      <View style={{ alignItems: 'center', marginTop: 28, paddingBottom: 6 }}>
        <SealMark size={54} color={C.inkSoft} accent={C.tomato} />
        <Text style={[T.monoSmall, { color: C.inkSoft, marginTop: 6, textAlign: 'center' }]}>
          MISDEMEANOR · COURT OF PETTY CRIMES
        </Text>
        <Text style={[T.small, { fontSize: 11.5, color: C.inkFaint, marginTop: 3, textAlign: 'center' }]}>
          Presided over by the Right Honourable Judge Pigeon
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({});
