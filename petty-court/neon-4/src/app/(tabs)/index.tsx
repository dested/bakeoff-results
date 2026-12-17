import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CharterModal } from '../../components/CharterModal';
import { CourtSeal } from '../../components/CourtSeal';
import { FriendAvatar } from '../../components/FriendAvatar';
import { Stamp } from '../../components/Stamp';
import { TactileButton } from '../../components/TactileButton';
import { getCrimePreset } from '../../data/crimes';
import { getFriend, getOtherFriends, USER_ID } from '../../data/friends';
import { CourtCase } from '../../data/types';
import { triggerHaptic } from '../../services/haptics';
import { playSound, unlockAudio } from '../../services/sound';
import { useCourt } from '../../store/CourtContext';
import { Colors, Fonts, Radii, Shadows } from '../../theme/tokens';

function getCaseStamp(c: CourtCase): { label: string; variant: 'crimson' | 'teal' | 'brass' | 'orange' | 'ink' } {
  switch (c.status) {
    case 'SUMMONED':
      return { label: c.defendantId === USER_ID ? 'ANSWER NOW' : 'SUMMONED', variant: 'crimson' };
    case 'DELIBERATING':
      return {
        label: c.juryVotes.some((v) => v.isUserVote && !v.revealed) ? 'JURY DUTY' : 'IN TRIAL',
        variant: 'brass',
      };
    case 'VERDICT_READY':
      return { label: 'VERDICT IN!', variant: 'crimson' };
    case 'SENTENCED':
      return c.appeal?.outcome === 'BACKFIRED'
        ? { label: 'BACKFIRED!', variant: 'orange' }
        : { label: 'SERVING', variant: 'crimson' };
    case 'PROOF_SUBMITTED':
      return { label: 'PROOF IN!', variant: 'teal' };
    case 'SERVED':
      return { label: 'SERVED ✓', variant: 'teal' };
    case 'ACQUITTED':
      return { label: 'NOT GUILTY', variant: 'teal' };
    case 'OVERTURNED':
      return { label: 'OVERTURNED', variant: 'brass' };
    case 'TRUCE':
      return { label: 'TRUCE', variant: 'ink' };
  }
}

export default function CourthouseDocketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, toggleMute, triggerNewIncomingSummons } = useCourt();
  const [charterOpen, setCharterOpen] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.55, duration: 850, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 850, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    if (state.tickerMessages.length <= 1) return;
    const t = setInterval(() => {
      setTickerIdx((i) => (i + 1) % state.tickerMessages.length);
    }, 4200);
    return () => clearInterval(t);
  }, [state.tickerMessages.length]);

  const friends = getOtherFriends([USER_ID]);
  const incomingForUser = state.cases.filter(
    (c) => c.status === 'SUMMONED' && c.defendantId === USER_ID
  );
  const juryDutyCases = state.cases.filter(
    (c) =>
      c.status === 'DELIBERATING' &&
      c.juryVotes.some((v) => v.isUserVote && !v.revealed)
  );
  const featuredIds = new Set([
    ...incomingForUser.map((c) => c.id),
    ...juryDutyCases.map((c) => c.id),
  ]);
  const activeCases = state.cases.filter(
    (c) =>
      !['SERVED', 'ACQUITTED', 'OVERTURNED', 'TRUCE'].includes(c.status) &&
      !featuredIds.has(c.id)
  );
  const recentArchive = state.cases.filter((c) =>
    ['SERVED', 'ACQUITTED', 'OVERTURNED', 'TRUCE'].includes(c.status)
  );

  const currentTicker = state.tickerMessages[tickerIdx % Math.max(1, state.tickerMessages.length)];

  const openCase = (id: string) => {
    unlockAudio();
    playSound('paper');
    triggerHaptic('light');
    router.push(`/case/${id}`);
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(12, insets.top) }]}>
      {/* Courthouse Masthead */}
      <View style={styles.masthead}>
        <View style={styles.brandRow}>
          <CourtSeal size={46} />
          <View>
            <Text style={styles.brandKicker}>COURT OF PETTY CLAIMS</Text>
            <Text style={styles.brandTitle}>So Sue Me</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            testID="charter-btn"
            onPress={() => {
              unlockAudio();
              playSound('paper');
              setCharterOpen(true);
            }}
            style={styles.headerPill}
          >
            <Text style={styles.headerPillText}>§ RULES</Text>
          </Pressable>
          <Pressable
            testID="mute-btn"
            onPress={() => {
              unlockAudio();
              toggleMute();
            }}
            style={styles.headerPill}
          >
            <Text style={styles.headerPillText}>{state.soundMuted ? 'MUTE' : 'SFX ON'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Live Courthouse Wire Ticker */}
      {currentTicker && (
        <View style={styles.ticker}>
          <View style={styles.tickerBadge}>
            <Text style={styles.tickerBadgeText}>WIRE</Text>
          </View>
          <Text style={styles.tickerText} numberOfLines={1}>
            {currentTicker.text}
          </Text>
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Quick-File Card ("Filing is the First Joke") */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroKicker}>OPEN BENCH • 9 FRIENDS ONLINE</Text>
              <Text style={styles.heroTitle}>Who wronged you today?</Text>
            </View>
            <Stamp label="NO MERCY" variant="crimson" size="sm" rotate={8} />
          </View>

          {/* Tap any friend to jump straight into a summons against them! */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.friendRow}
          >
            {friends.map((f) => (
              <Pressable
                key={f.id}
                testID={`quick-sue-${f.id}`}
                onPress={() => {
                  unlockAudio();
                  playSound('tap');
                  triggerHaptic('selection');
                  router.push({ pathname: '/file', params: { suspect: f.id } });
                }}
                style={styles.friendQuickItem}
              >
                <FriendAvatar friendId={f.id} size={52} />
                <Text style={styles.friendQuickName}>{f.name}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <TactileButton
            testID="hero-file-case-btn"
            label="FILE A PETTY CASE →"
            subtitle="Summons in front of the jury in 15 seconds"
            variant="crimson"
            size="lg"
            sound="gavel_single"
            haptic="medium"
            onPress={() => router.push('/file')}
          />
        </View>

        {/* Urgent: YOU'VE BEEN SERVED! */}
        {incomingForUser.map((c) => {
          const pla = getFriend(c.plaintiffId);
          return (
            <Pressable
              key={c.id}
              testID={`summons-card-${c.id}`}
              onPress={() => openCase(c.id)}
              style={styles.urgentBanner}
            >
              <View style={styles.urgentTop}>
                <Animated.Text style={[styles.urgentTag, { opacity: pulseAnim }]}>
                  🚨 YOU’VE BEEN SERVED!
                </Animated.Text>
                <Text style={styles.urgentNo}>{c.caseNumber}</Text>
              </View>
              <View style={styles.urgentBody}>
                <FriendAvatar friendId={pla.id} size={50} expression="smug" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.urgentPlaintiff}>
                    {pla.name} is taking YOU to court
                  </Text>
                  <Text style={styles.urgentTitle} numberOfLines={2}>
                    {c.title}
                  </Text>
                </View>
              </View>
              <View style={styles.urgentCta}>
                <Text style={styles.urgentCtaText}>ENTER YOUR PLEA & ANSWER BACK →</Text>
              </View>
            </Pressable>
          );
        })}

        {/* Urgent: JURY DUTY CALL! */}
        {juryDutyCases.map((c) => {
          const pla = getFriend(c.plaintiffId);
          const def = getFriend(c.defendantId);
          return (
            <Pressable
              key={c.id}
              testID={`jury-card-${c.id}`}
              onPress={() => openCase(c.id)}
              style={styles.juryBanner}
            >
              <View style={styles.juryTop}>
                <Text style={styles.juryTag}>⚖ JURY DUTY • TIED 3–3</Text>
                <Text style={styles.jurySub}>YOUR VOTE DECIDES!</Text>
              </View>
              <View style={styles.urgentBody}>
                <View style={styles.vsAvatars}>
                  <FriendAvatar friendId={pla.id} size={42} expression="judge" />
                  <View style={{ marginLeft: -10 }}>
                    <FriendAvatar
                      friendId={def.id}
                      size={42}
                      expression="guilty"
                    />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.urgentPlaintiff}>
                    {pla.name} v. {def.name}
                  </Text>
                  <Text style={styles.urgentTitle} numberOfLines={2}>
                    {c.title}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}

        {/* Active Docket List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>ACTIVE DOCKET ({activeCases.length})</Text>
          <Pressable
            testID="ring-bell-btn"
            onPress={() => {
              unlockAudio();
              playSound('gavel_double', 0.8);
              triggerHaptic('medium');
              triggerNewIncomingSummons();
            }}
            style={styles.bellBtn}
          >
            <Text style={styles.bellBtnText}>+ NEW SUMMONS</Text>
          </Pressable>
        </View>

        <View style={styles.list}>
          {activeCases.map((c) => {
            const pla = getFriend(c.plaintiffId);
            const def = getFriend(c.defendantId);
            const preset = getCrimePreset(c.category);
            const st = getCaseStamp(c);
            return (
              <Pressable
                key={c.id}
                testID={`case-row-${c.id}`}
                onPress={() => openCase(c.id)}
                style={styles.docketCard}
              >
                <View style={styles.docketTop}>
                  <Text style={styles.caseNo}>
                    {c.caseNumber} • {preset.badge} {c.codeSection}
                  </Text>
                  <Stamp label={st.label} variant={st.variant} size="sm" rotate={-4} />
                </View>
                <Text style={styles.caseTitle}>{c.title}</Text>
                <View style={styles.partiesRow}>
                  <View style={styles.party}>
                    <FriendAvatar friendId={pla.id} size={28} />
                    <Text style={styles.partyName}>{pla.name}</Text>
                  </View>
                  <Text style={styles.vsChip}>v.</Text>
                  <View style={styles.party}>
                    <FriendAvatar friendId={def.id} size={28} expression="guilty" />
                    <Text style={styles.partyName}>{def.name}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Recent Rulings Archive */}
        {recentArchive.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>RECENT RULINGS</Text>
              <Pressable onPress={() => router.push('/(tabs)/records')}>
                <Text style={styles.linkText}>VIEW RAP SHEETS →</Text>
              </Pressable>
            </View>
            <View style={styles.list}>
              {recentArchive.slice(0, 4).map((c) => {
                const pla = getFriend(c.plaintiffId);
                const def = getFriend(c.defendantId);
                const st = getCaseStamp(c);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => openCase(c.id)}
                    style={[styles.docketCard, styles.archiveCard]}
                  >
                    <View style={styles.docketTop}>
                      <Text style={styles.caseNo}>
                        {pla.name} v. {def.name} • {c.caseNumber}
                      </Text>
                      <Stamp label={st.label} variant={st.variant} size="sm" rotate={3} />
                    </View>
                    <Text style={styles.archiveTitle} numberOfLines={1}>
                      {c.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <CharterModal visible={charterOpen} onClose={() => setCharterOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.parchment,
  },
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1.2,
  },
  brandTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 25,
    lineHeight: 28,
    color: Colors.ink,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  headerPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.6,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  headerPillText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  ticker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  tickerBadge: {
    backgroundColor: Colors.crimson,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tickerBadgeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.paperWhite,
  },
  tickerText: {
    flex: 1,
    fontFamily: Fonts.mono,
    fontSize: 11,
    color: Colors.parchment,
  },
  scrollContent: {
    padding: 15,
    paddingBottom: 28,
    gap: 14,
  },
  heroCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 15,
    gap: 13,
    ...Shadows.hard,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.teal,
    letterSpacing: 1,
  },
  heroTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 22,
    color: Colors.ink,
    marginTop: 2,
  },
  friendRow: {
    gap: 11,
    paddingVertical: 2,
  },
  friendQuickItem: {
    alignItems: 'center',
    gap: 4,
    width: 56,
  },
  friendQuickName: {
    fontFamily: Fonts.sansBold,
    fontSize: 11.5,
    color: Colors.ink,
  },
  urgentBanner: {
    backgroundColor: Colors.crimsonTint,
    borderWidth: 2.5,
    borderColor: Colors.crimson,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
    ...Shadows.hardSm,
  },
  urgentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  urgentTag: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.crimson,
    letterSpacing: 0.8,
  },
  urgentNo: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    color: Colors.inkSoft,
  },
  urgentBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  urgentPlaintiff: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.inkSoft,
    textTransform: 'uppercase',
  },
  urgentTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    lineHeight: 20,
    color: Colors.ink,
    marginTop: 2,
  },
  urgentCta: {
    backgroundColor: Colors.crimson,
    borderRadius: Radii.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  urgentCtaText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.paperWhite,
    letterSpacing: 0.7,
  },
  juryBanner: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
    ...Shadows.hardSm,
  },
  juryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  juryTag: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.ink,
  },
  jurySub: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
  },
  vsAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.monoBold,
    fontSize: 11.5,
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  bellBtn: {
    backgroundColor: Colors.parchmentWarm,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  bellBtnText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  linkText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.crimson,
  },
  list: {
    gap: 10,
  },
  docketCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 13,
    gap: 8,
    ...Shadows.hardSm,
  },
  archiveCard: {
    backgroundColor: Colors.parchmentWarm,
    borderColor: Colors.borderSoft,
    shadowOpacity: 0,
    elevation: 0,
  },
  docketTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  caseNo: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.inkMuted,
  },
  caseTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 16.5,
    lineHeight: 21,
    color: Colors.ink,
  },
  archiveTitle: {
    fontFamily: Fonts.sansMedium,
    fontSize: 14,
    color: Colors.inkSoft,
  },
  partiesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  party: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  partyName: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    color: Colors.ink,
  },
  vsChip: {
    fontFamily: Fonts.displayItalic,
    fontSize: 13,
    color: Colors.crimson,
  },
});
