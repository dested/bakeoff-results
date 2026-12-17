import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { Face } from '../components/Face';
import { CourtBanner, GavelIcon } from '../components/Gavel';
import { TapTarget } from '../components/TapTarget';
import { Btn, Label, Pill, Screen, Title } from '../components/ui';
import { categoryMeta, verdictCopy } from '../lib/content';
import * as Haptics from '../lib/haptics';
import { playSound } from '../lib/audio';
import { useStore } from '../lib/store';
import { colors, fonts, motion, radius, shadow } from '../lib/theme';
import type { Case } from '../lib/types';
import { friends, judge } from '../lib/world';
import { FilmDirector } from '../lib/film';

const dailyFriendIndex = () => Math.floor((Date.now() / 86400000) % friends.length);

export default function Docket() {
  const router = useRouter();
  const params = useLocalSearchParams<{ film?: string }>();
  const isFilm = params.film === '1' || params.film === 'true';
  const { state, dispatch } = useStore();
  const headerPop = useSharedValue(0);

  useEffect(() => {
    headerPop.value = withSequence(withSpring(1.04, motion.springBounce), withSpring(1, motion.spring));
    if (!isFilm) {
      void playSound('pop', { volume: 0.35 });
    }
  }, [headerPop, isFilm]);

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: headerPop.value }],
  }));

  const openCases = useMemo(
    () => state.cases.filter((c) => c.phase !== 'served' && c.phase !== 'dismissed'),
    [state.cases]
  );
  const history = useMemo(() => state.cases.slice(0, 8), [state.cases]);
  const latest = openCases[0];

  const npcTease = friends[dailyFriendIndex()];

  return (
    <View style={{ flex: 1, backgroundColor: colors.wood }}>
      <Screen bg={colors.wood} style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <Animated.View style={headerStyle}>
          <View style={styles.brandRow}>
            <GavelIcon size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.wordmark}>PETTY</Text>
              <Text style={styles.tagline}>Court of Small Claims & Large Grudges</Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.tapLight();
                router.push('/record');
              }}
              style={styles.recordBtn}
            >
              <Text style={styles.recordBtnText}>The{'\n'}Record</Text>
            </Pressable>
          </View>
        </Animated.View>

        <CourtBanner text="NOW IN SESSION · ROOM 4B" />

        <View style={styles.judgeRow}>
          <Face id="judge" size={54} mood="neutral" />
          <View style={{ flex: 1 }}>
            <Text style={styles.judgeName}>{judge.name}</Text>
            <Text style={styles.judgeLine}>“{judge.catchphrase}”</Text>
          </View>
        </View>

        <TapTarget id="file-case" style={{ marginTop: 16 }}>
          <Btn
            size="lg"
            variant="gold"
            onPress={() => {
              void playSound('gavel', { volume: 0.5 });
              dispatch({ type: 'draft_reset' });
              router.push('/file');
            }}
          >
            TAKE SOMEONE TO COURT
          </Btn>
        </TapTarget>

        <Text style={styles.helper}>
          No account. No tour. Thirty seconds from grievance to justice.
        </Text>

        {latest ? (
          <TouchableOpacityish
            c={latest}
            onPress={() => {
              Haptics.tapLight();
              router.push(latest.phase === 'sentenced' || latest.phase === 'serving' || latest.phase === 'served'
                ? `/sentence/${latest.id}`
                : `/trial/${latest.id}`);
            }}
            label="IN SESSION"
          />
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>The docket is empty.</Text>
            <Text style={styles.emptyBody}>
              This is unusual. Someone has definitely eaten your fries. File something.
            </Text>
          </View>
        )}

        <View style={styles.npcCard}>
          <Face id={npcTease.face} size={52} mood="smug" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Label color={colors.goldSoft}>A note from the bench</Label>
            <Text style={styles.npcText}>
              {npcTease.name.split(' ')[0]} says: “{npcTease.catchphrase}”
            </Text>
            <Text style={styles.npcGrudge}>{npcTease.grudges[0]}</Text>
          </View>
        </View>

        {history.length > 0 ? (
          <>
            <View style={styles.sectionRow}>
              <Title color={colors.cream}>Recent hearings</Title>
              <Pressable onPress={() => router.push('/record')}>
                <Text style={styles.link}>all →</Text>
              </Pressable>
            </View>
            {history.map((c) => (
              <MiniCase
                key={c.id}
                c={c}
                onPress={() =>
                  router.push(
                    c.phase === 'sentenced' || c.phase === 'serving' || c.phase === 'served'
                      ? `/sentence/${c.id}`
                      : `/trial/${c.id}`
                  )
                }
              />
            ))}
          </>
        ) : null}

        <View style={styles.footerRow}>
          <Pressable onPress={() => router.push('/charter')} style={styles.footerLink}>
            <Text style={styles.footerLinkText}>The kindness charter</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void playSound('whoosh', { volume: 0.3 });
              router.push({ pathname: '/', params: { film: '1' } });
            }}
            style={styles.footerLink}
          >
            <Text style={styles.footerLinkText}>Watch the film</Text>
          </Pressable>
        </View>
      </Screen>
      {isFilm ? <FilmDirector /> : null}
    </View>
  );
}

function TouchableOpacityish({
  c,
  onPress,
  label,
}: {
  c: Case;
  onPress: () => void;
  label: string;
}) {
  const cat = categoryMeta[c.category];
  return (
    <Pressable onPress={onPress} style={styles.sessionCard}>
      <View style={styles.sessionTop}>
        <Pill tone={cat.color} ink={colors.ink}>
          {cat.icon} {cat.label}
        </Pill>
        <Text style={styles.sessionLabel}>{label}</Text>
      </View>
      <Text style={styles.sessionTitle}>{c.title}</Text>
      <View style={styles.sessionFaces}>
        <Face id={c.plaintiffId === 'you' ? 'you' : (c.plaintiffId as never)} size={40} />
        <Text style={styles.vsText}>vs</Text>
        <Face id={c.accusedId as never} size={40} mood="smug" />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.sessionMeta}>
            {phaseCopy(c.phase)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function MiniCase({ c, onPress }: { c: Case; onPress: () => void }) {
  const tone = c.verdict ? (c.verdict === 'not_guilty' ? colors.mintDark : colors.crimson) : colors.parchmentDeep;
  return (
    <Pressable onPress={onPress} style={styles.miniRow}>
      <View style={[styles.miniDot, { backgroundColor: tone }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.miniTitle} numberOfLines={1}>
          {c.title}
        </Text>
        <Text style={styles.miniMeta} numberOfLines={1}>
          {c.verdict ? verdictCopy[c.verdict].label : phaseCopy(c.phase)}
        </Text>
      </View>
      <Text style={styles.miniArrow}>→</Text>
    </Pressable>
  );
}

function phaseCopy(phase: Case['phase']) {
  switch (phase) {
    case 'draft':
      return 'Being drafted';
    case 'filed':
      return 'Waiting for a plea';
    case 'plea':
      return 'The accused is talking';
    case 'jury':
      return 'The jury is voting';
    case 'verdict':
      return 'The gavel is raised';
    case 'sentenced':
      return 'Sentence handed down';
    case 'serving':
      return 'Sentence being served';
    case 'served':
      return 'Served. Free.';
    case 'dismissed':
      return 'Dismissed with kindness';
    default:
      return 'In session';
  }
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 44,
    color: colors.cream,
    letterSpacing: -1.2,
    lineHeight: 46,
  },
  tagline: {
    fontFamily: fonts.bodyMed,
    fontSize: 11.5,
    color: colors.goldSoft,
    letterSpacing: 0.2,
    marginTop: -2,
  },
  recordBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.crimson,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.crimsonSoft,
  },
  recordBtnText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.cream,
    textAlign: 'center',
    lineHeight: 13,
    letterSpacing: 0.4,
  },
  judgeRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.08)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(226,169,59,0.25)',
    padding: 10,
  },
  judgeName: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.goldSoft,
    letterSpacing: 0.6,
  },
  judgeLine: {
    fontFamily: fonts.title,
    fontSize: 13.5,
    color: colors.parchment,
    marginTop: 2,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  helper: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: 'rgba(247,235,211,0.62)',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 18,
    lineHeight: 18,
  },
  sessionCard: {
    backgroundColor: colors.parchment,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.goldSoft,
    padding: 16,
    ...shadow.card,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: colors.crimson,
  },
  sessionTitle: {
    fontFamily: fonts.displayMed,
    fontSize: 21,
    color: colors.ink,
    marginTop: 10,
    lineHeight: 25,
  },
  sessionFaces: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  vsText: {
    fontFamily: fonts.title,
    fontSize: 13,
    color: colors.goldDark,
    marginHorizontal: 8,
  },
  sessionMeta: {
    fontFamily: fonts.bodyMed,
    fontSize: 12.5,
    color: colors.inkSoft,
    lineHeight: 17,
  },
  emptyCard: {
    backgroundColor: 'rgba(255,248,234,0.08)',
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'rgba(226,169,59,0.3)',
    padding: 18,
  },
  emptyTitle: {
    fontFamily: fonts.displayMed,
    fontSize: 19,
    color: colors.cream,
  },
  emptyBody: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: 'rgba(247,235,211,0.72)',
    marginTop: 6,
    lineHeight: 19,
  },
  npcCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.07)',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.22)',
    padding: 12,
    marginTop: 14,
  },
  npcText: {
    fontFamily: fonts.title,
    fontSize: 13.5,
    color: colors.parchment,
    marginTop: 3,
    lineHeight: 18,
  },
  npcGrudge: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: 'rgba(247,235,211,0.55)',
    marginTop: 4,
    lineHeight: 16,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  link: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.goldSoft,
    letterSpacing: 0.6,
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.06)',
    borderRadius: radius.md,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(226,169,59,0.16)',
  },
  miniDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  miniTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    color: colors.parchment,
  },
  miniMeta: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: 'rgba(247,235,211,0.55)',
    marginTop: 2,
  },
  miniArrow: {
    color: colors.goldSoft,
    fontSize: 16,
    marginLeft: 8,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
  },
  footerLink: {
    paddingVertical: 8,
  },
  footerLinkText: {
    fontFamily: fonts.bodyMed,
    fontSize: 12.5,
    color: 'rgba(247,235,211,0.5)',
    textDecorationLine: 'underline',
  },
});
