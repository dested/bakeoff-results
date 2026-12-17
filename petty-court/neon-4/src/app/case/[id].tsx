import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppealsModal } from '../../components/AppealsModal';
import { WoodenGavel } from '../../components/CourtSeal';
import { ExhibitCard } from '../../components/ExhibitCard';
import { FriendAvatar } from '../../components/FriendAvatar';
import { Stamp } from '../../components/Stamp';
import { TactileButton } from '../../components/TactileButton';
import { VerdictShareModal } from '../../components/VerdictShareModal';
import { VerdictShowstopper } from '../../components/VerdictShowstopper';
import { getFriend, USER_ID } from '../../data/friends';
import { checkKeepItPetty } from '../../data/kindness';
import { PleaType } from '../../data/types';
import { triggerHaptic } from '../../services/haptics';
import { playSound, unlockAudio } from '../../services/sound';
import { isFilmMode } from '../../services/storage';
import { useCourt } from '../../store/CourtContext';
import { Colors, Fonts, Radii, Shadows } from '../../theme/tokens';

const PLEA_OPTIONS: PleaType[] = [
  'NOT GUILTY',
  'GUILTY (NO REGRETS)',
  'TEMPORARY HANGRINESS',
  'COUNTER-ACCUSATION',
];

const QUICK_EXCUSES = [
  'I replied in my head and genuinely thought I pressed send!!',
  'Honestly it was a reflex, I plead temporary chaos.',
  'Wait you owe me a hoodie so we are legally even!',
];

export default function CourtroomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    getCaseById,
    submitUserPlea,
    revealNextJuror,
    revealAllJurors,
    castUserJuryVote,
    finalizeVerdict,
    nudgeDefendant,
    deliverFriendProof,
    submitUserProof,
    acceptProofOfService,
    rejectProofOnce,
    fileAppeal,
    callTruce,
  } = useCourt();

  const courtCase = getCaseById(String(id));

  // User plea state (when user is defendant)
  const [selectedPlea, setSelectedPlea] = useState<PleaType>('NOT GUILTY');
  const [pleaStatement, setPleaStatement] = useState(QUICK_EXCUSES[0]);
  const [pleaNotice, setPleaNotice] = useState<string | null>(null);

  // User jury duty state (when user is juror)
  const [juryComment, setJuryComment] = useState('');

  // User proof of service state (when user was convicted)
  const [proofNote, setProofNote] = useState('');

  // Modals
  const [showVerdictModal, setShowVerdictModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAppealsModal, setShowAppealsModal] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);

  // Interactive header Gavel bounce
  const gavelSwing = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const autoOpenedVerdictRef = useRef(false);

  // Live sequential juror ballot reveal while DELIBERATING
  const hasUnrevealedAiJurors = Boolean(
    courtCase &&
      courtCase.status === 'DELIBERATING' &&
      courtCase.juryVotes.some((v) => !v.revealed && !v.isUserVote)
  );

  useEffect(() => {
    if (!courtCase || !hasUnrevealedAiJurors) return;
    const stepMs = isFilmMode() ? 720 : 920;
    const timer = setTimeout(() => {
      const nextJuror = courtCase.juryVotes.find((v) => !v.revealed && !v.isUserVote);
      const didReveal = revealNextJuror(courtCase.id);
      if (didReveal && nextJuror) {
        playSound(nextJuror.vote === 'GUILTY' ? 'vote_guilty' : 'vote_not_guilty', 0.72);
        triggerHaptic('light');
      }
    }, stepMs);
    return () => clearTimeout(timer);
  }, [courtCase, hasUnrevealedAiJurors, revealNextJuror]);

  // Auto-open the dramatic 10-second Verdict Showstopper right after the final ballot lands!
  useEffect(() => {
    if (
      courtCase &&
      courtCase.status === 'VERDICT_READY' &&
      !courtCase.verdictSeen &&
      !autoOpenedVerdictRef.current
    ) {
      autoOpenedVerdictRef.current = true;
      const t = setTimeout(() => {
        setShowVerdictModal(true);
      }, 850);
      return () => clearTimeout(t);
    }
  }, [courtCase]);

  if (!courtCase) {
    return (
      <View style={[styles.screen, { paddingTop: 80, alignItems: 'center', gap: 12 }]}>
        <Text style={styles.missingTitle}>Case File Sealed or Missing</Text>
        <TactileButton label="BACK TO COURTHOUSE" onPress={() => router.replace('/(tabs)')} />
      </View>
    );
  }

  const plaintiff = getFriend(courtCase.plaintiffId);
  const defendant = getFriend(courtCase.defendantId);
  const isUserDefendant = courtCase.defendantId === USER_ID;
  const isUserPlaintiff = courtCase.plaintiffId === USER_ID;
  const pendingUserVote = courtCase.juryVotes.find((v) => v.isUserVote && !v.revealed);

  const revealedVotes = courtCase.juryVotes.filter((v) => v.revealed);
  const guiltyCount = revealedVotes.filter((v) => v.vote === 'GUILTY').length;
  const notGuiltyCount = revealedVotes.filter((v) => v.vote === 'NOT_GUILTY').length;

  const bangGavel = () => {
    unlockAudio();
    playSound('gavel_single', 0.9);
    triggerHaptic('heavy');
    Animated.sequence([
      Animated.timing(gavelSwing, { toValue: -25, duration: 85, useNativeDriver: true }),
      Animated.timing(gavelSwing, { toValue: 18, duration: 75, useNativeDriver: true }),
      Animated.spring(gavelSwing, { toValue: 0, friction: 5, useNativeDriver: true }),
    ]).start();
  };

  const handleSubmitPlea = () => {
    const check = checkKeepItPetty(pleaStatement);
    if (!check.allowed) {
      setPleaNotice(check.bailiffMessage ?? 'Keep it playful!');
      return;
    }
    setPleaNotice(null);
    submitUserPlea(courtCase.id, selectedPlea, pleaStatement);
  };

  const handleNudgeAndDeliver = () => {
    if (nudgeBusy) return;
    setNudgeBusy(true);
    nudgeDefendant(courtCase.id);
    // Friend reacts to Bailiff & submits real Proof of Service 1.6s later!
    setTimeout(() => {
      playSound('paper', 0.85);
      triggerHaptic('medium');
      deliverFriendProof(courtCase.id);
      setNudgeBusy(false);
    }, 1600);
  };

  const canCallTruce = !['SERVED', 'ACQUITTED', 'OVERTURNED', 'TRUCE'].includes(courtCase.status);

  return (
    <View style={[styles.screen, { paddingTop: Math.max(10, insets.top) }]}>
      {/* Courtroom Bench Header */}
      <View style={styles.header}>
        <Pressable
          testID="case-back-btn"
          onPress={() => {
            playSound('tap');
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>← DOCKET</Text>
        </Pressable>

        <View style={{ alignItems: 'center' }}>
          <Text style={styles.headerCaseNo}>{courtCase.caseNumber}</Text>
          <Text style={styles.headerSection}>{courtCase.codeSection} • IN SESSION</Text>
        </View>

        <Pressable testID="bang-gavel-btn" onPress={bangGavel} style={styles.gavelBtn}>
          <Animated.View
            style={{
              transform: [
                {
                  rotate: gavelSwing.interpolate({
                    inputRange: [-30, 20],
                    outputRange: ['-30deg', '20deg'],
                  }),
                },
              ],
            }}
          >
            <WoodenGavel size={34} />
          </Animated.View>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Face-Off Card: Plaintiff vs Defendant */}
        <View style={styles.benchCard}>
          <View style={styles.faceoffRow}>
            <View style={styles.sideCol}>
              <FriendAvatar
                friendId={plaintiff.id}
                size={60}
                expression={courtCase.verdict === 'GUILTY' ? 'smug' : 'judge'}
              />
              <Text style={styles.roleTag}>PLAINTIFF</Text>
              <Text style={styles.sideName}>{plaintiff.name}</Text>
            </View>

            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>VS</Text>
            </View>

            <View style={styles.sideCol}>
              <FriendAvatar
                friendId={defendant.id}
                size={60}
                expression={
                  courtCase.status === 'SERVED'
                    ? 'neutral'
                    : courtCase.verdict === 'NOT_GUILTY'
                      ? 'laughing'
                      : 'guilty'
                }
                borderColor={Colors.crimson}
              />
              <Text style={[styles.roleTag, { color: Colors.crimson }]}>DEFENDANT</Text>
              <Text style={styles.sideName}>{defendant.name}</Text>
            </View>
          </View>

          <Text style={styles.chargeHeadline}>{courtCase.title}</Text>

          {/* Status Stamp Strip if already resolved */}
          {courtCase.status === 'SERVED' && (
            <View style={styles.centeredStamp}>
              <Stamp label="SENTENCE SERVED ✓" variant="teal" size="md" rotate={-4} animate />
            </View>
          )}
          {courtCase.status === 'ACQUITTED' && (
            <View style={styles.centeredStamp}>
              <Stamp label="NOT GUILTY!" variant="teal" size="md" rotate={4} />
            </View>
          )}
          {courtCase.status === 'OVERTURNED' && (
            <View style={styles.centeredStamp}>
              <Stamp label="APPEAL OVERTURNED!" variant="brass" size="md" rotate={-3} />
            </View>
          )}
          {courtCase.status === 'TRUCE' && (
            <View style={styles.truceCard}>
              <Stamp label="MUTUAL TRUCE" variant="ink" size="md" rotate={-2} />
              <Text style={styles.truceText}>{courtCase.truceNote}</Text>
            </View>
          )}
        </View>

        {/* Exhibit A */}
        <ExhibitCard exhibit={courtCase.exhibit} label="EXHIBIT A • EVIDENCE" />

        {/* ACT 1: THE DEFENSE PLEA */}
        {courtCase.status === 'SUMMONED' && isUserDefendant && (
          <View style={styles.pleaBox}>
            <Text style={styles.actKicker}>ACT I • YOUR DEFENSE</Text>
            <Text style={styles.actTitle}>Answer Back to {plaintiff.name}!</Text>

            <View style={styles.pleaChips}>
              {PLEA_OPTIONS.map((p) => {
                const active = p === selectedPlea;
                return (
                  <Pressable
                    key={p}
                    onPress={() => {
                      playSound('tap');
                      setSelectedPlea(p);
                    }}
                    style={[styles.pleaChip, active && styles.pleaChipActive]}
                  >
                    <Text style={[styles.pleaChipText, active && styles.pleaChipTextActive]}>
                      {p}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={pleaStatement}
              onChangeText={setPleaStatement}
              multiline
              placeholder="Give your best courtroom excuse..."
              placeholderTextColor={Colors.inkMuted}
              style={styles.pleaInput}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {QUICK_EXCUSES.map((ex, i) => (
                <Pressable
                  key={i}
                  onPress={() => {
                    playSound('tap');
                    setPleaStatement(ex);
                  }}
                  style={styles.quickExcuseChip}
                >
                  <Text style={styles.quickExcuseText} numberOfLines={1}>
                    “{ex.slice(0, 32)}...”
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {pleaNotice && <Text style={styles.noticeError}>{pleaNotice}</Text>}

            <TactileButton
              testID="submit-user-plea-btn"
              label="SUBMIT PLEA & FACE THE JURY →"
              variant="crimson"
              sound="stamp"
              haptic="heavy"
              onPress={handleSubmitPlea}
            />
          </View>
        )}

        {courtCase.plea && (
          <View style={styles.defenseCard}>
            <View style={styles.defenseHeader}>
              <FriendAvatar friendId={defendant.id} size={42} expression="smug" />
              <View style={{ flex: 1 }}>
                <Text style={styles.actKicker}>THE ACCUSED ANSWERS BACK</Text>
                <Text style={styles.defenseSpeaker}>{defendant.name} pleads:</Text>
              </View>
              <Stamp label={courtCase.plea.pleaType} variant="ink" size="sm" rotate={4} />
            </View>
            <Text style={styles.defenseQuote}>“{courtCase.plea.statement}”</Text>
          </View>
        )}

        {/* ACT 2: THE 7-FRIEND JURY BOX */}
        {courtCase.juryVotes.length > 0 && (
          <View style={styles.jurySection}>
            <View style={styles.juryHeader}>
              <View>
                <Text style={styles.actKicker}>ACT II • THE JURY BOX</Text>
                <Text style={styles.actTitle}>
                  Tally: {guiltyCount} Guilty — {notGuiltyCount} Not Guilty
                </Text>
              </View>
              {hasUnrevealedAiJurors && (
                <Pressable
                  onPress={() => {
                    playSound('card_flip');
                    revealAllJurors(courtCase.id);
                  }}
                  style={styles.fastBtn}
                >
                  <Text style={styles.fastBtnText}>FAST-FORWARD</Text>
                </Pressable>
              )}
            </View>

            {/* 7-Seat Illustrated Jury Box */}
            <View style={styles.juryRow}>
              {courtCase.juryVotes.map((jv) => {
                const juror = getFriend(jv.jurorId);
                return (
                  <View key={jv.jurorId} style={styles.jurorSeat}>
                    <FriendAvatar
                      friendId={juror.id}
                      size={42}
                      expression={jv.revealed ? jv.expression : 'neutral'}
                      borderColor={
                        !jv.revealed
                          ? Colors.borderSoft
                          : jv.vote === 'GUILTY'
                            ? Colors.crimson
                            : Colors.teal
                      }
                    />
                    <Text style={styles.jurorName} numberOfLines={1}>
                      {juror.name}
                    </Text>
                    <View
                      style={[
                        styles.ballotPill,
                        !jv.revealed && styles.ballotPending,
                        jv.revealed && jv.vote === 'GUILTY' && styles.ballotGuilty,
                        jv.revealed && jv.vote === 'NOT_GUILTY' && styles.ballotNotGuilty,
                      ]}
                    >
                      <Text style={styles.ballotText}>
                        {!jv.revealed ? (jv.isUserVote ? 'YOU' : '...') : jv.vote === 'GUILTY' ? 'G' : 'NG'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* User Swing Vote Box (Jury Duty!) */}
            {pendingUserVote && !hasUnrevealedAiJurors && (
              <View style={styles.swingVoteCard}>
                <Text style={styles.swingKicker}>⚖ JURY DUTY • YOUR SWING VOTE DECIDES!</Text>
                <TextInput
                  value={juryComment}
                  onChangeText={setJuryComment}
                  placeholder="Add a spicy 1-line jury comment (optional)..."
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.swingInput}
                />
                <View style={styles.swingBtns}>
                  <TactileButton
                    testID="vote-guilty-btn"
                    label="VOTE GUILTY"
                    variant="crimson"
                    sound="vote_guilty"
                    haptic="heavy"
                    onPress={() => castUserJuryVote(courtCase.id, 'GUILTY', juryComment)}
                    style={{ flex: 1 }}
                  />
                  <TactileButton
                    testID="vote-not-guilty-btn"
                    label="NOT GUILTY"
                    variant="teal"
                    sound="vote_not_guilty"
                    haptic="medium"
                    onPress={() => castUserJuryVote(courtCase.id, 'NOT_GUILTY', juryComment)}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}

            {/* Live Jury Commentary Feed */}
            <View style={styles.commentsList}>
              {revealedVotes.map((jv) => {
                const juror = getFriend(jv.jurorId);
                const isG = jv.vote === 'GUILTY';
                return (
                  <View key={jv.jurorId} style={styles.commentBubble}>
                    <View style={styles.commentTop}>
                      <Text style={styles.commentAuthor}>{juror.name}</Text>
                      <Text
                        style={[
                          styles.commentVoteTag,
                          { color: isG ? Colors.crimson : Colors.teal },
                        ]}
                      >
                        {isG ? '● GUILTY' : '● NOT GUILTY'}
                      </Text>
                    </View>
                    <Text style={styles.commentBody}>“{jv.comment}”</Text>
                  </View>
                );
              })}
            </View>

            {/* Verdict Ready Trigger */}
            {courtCase.status === 'VERDICT_READY' && (
              <TactileButton
                testID="open-verdict-btn"
                label="OPEN OFFICIAL VERDICT ENVELOPE →"
                subtitle="Drumroll & Gavel Drop"
                variant="crimson"
                size="lg"
                sound="gavel_single"
                haptic="heavy"
                onPress={() => setShowVerdictModal(true)}
              />
            )}
          </View>
        )}

        {/* ACT 3: POST-VERDICT SENTENCE SERVICE, APPEALS & SHARE */}
        {courtCase.verdict && courtCase.verdictSeen && courtCase.status !== 'TRUCE' && (
          <View style={styles.postVerdictCard}>
            <View style={styles.postHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.actKicker}>OFFICIAL COURT RULING</Text>
                <Text style={styles.actTitle}>
                  {courtCase.verdict === 'GUILTY'
                    ? `${defendant.name} Found GUILTY`
                    : `${defendant.name} Acquitted!`}
                </Text>
              </View>
              <TactileButton
                testID="case-share-card-btn"
                label="SHARE CARD"
                variant="brass"
                size="sm"
                sound="paper"
                onPress={() => setShowShareModal(true)}
              />
            </View>

            {courtCase.sentence && (
              <View style={styles.sentencePanel}>
                <View style={styles.sentenceTop}>
                  <Text style={styles.sentenceTag}>COURT-ORDERED SENTENCE</Text>
                  {courtCase.appeal?.outcome === 'BACKFIRED' && (
                    <Stamp label="APPEAL BACKFIRED!" variant="orange" size="sm" rotate={-3} />
                  )}
                </View>
                <Text style={styles.sentenceText}>{courtCase.sentence}</Text>
                {courtCase.appeal && (
                  <Text style={styles.appealNote}>{courtCase.appeal.judgeQuip}</Text>
                )}
              </View>
            )}

            {/* Bailiff Nudges Log */}
            {courtCase.bailiffNudges.length > 0 && (
              <View style={styles.nudgeLog}>
                {courtCase.bailiffNudges.map((n, idx) => (
                  <Text key={idx} style={styles.nudgeLine}>
                    🔔 {n.text}
                  </Text>
                ))}
              </View>
            )}

            {/* Friend Convicted & Waiting for Service -> Nudge via Bailiff! */}
            {courtCase.status === 'SENTENCED' && !isUserDefendant && (
              <View style={styles.enforceActions}>
                <TactileButton
                  testID="nudge-bailiff-btn"
                  label={
                    nudgeBusy
                      ? `BAILIFF ESCORTING ${defendant.name.toUpperCase()}...`
                      : `NUDGE ${defendant.name.toUpperCase()} VIA BAILIFF`
                  }
                  subtitle="Reminds them to deliver Proof of Service"
                  variant="crimson"
                  sound="gavel_double"
                  haptic="medium"
                  disabled={nudgeBusy}
                  onPress={handleNudgeAndDeliver}
                />
                {!courtCase.appeal && (
                  <TactileButton
                    testID="open-appeal-btn"
                    label="LET THEM RISK AN APPEAL"
                    variant="parchment"
                    size="sm"
                    onPress={() => setShowAppealsModal(true)}
                  />
                )}
              </View>
            )}

            {/* User Convicted -> Submit Proof OR File Risky Appeal! */}
            {courtCase.status === 'SENTENCED' && isUserDefendant && (
              <View style={styles.enforceActions}>
                <TextInput
                  value={proofNote}
                  onChangeText={setProofNote}
                  placeholder="Write your apology or describe how you served your sentence..."
                  placeholderTextColor={Colors.inkMuted}
                  style={styles.proofInput}
                />
                <TactileButton
                  testID="submit-my-proof-btn"
                  label="SUBMIT PROOF & STAMP SERVED ✓"
                  variant="teal"
                  sound="sentence_served"
                  haptic="success"
                  onPress={() => submitUserProof(courtCase.id, proofNote)}
                />
                {!courtCase.appeal && (
                  <TactileButton
                    testID="open-appeal-btn"
                    label="FILE AN APPEAL (CAN BACKFIRE!)"
                    variant="parchment"
                    sound="gavel_single"
                    onPress={() => setShowAppealsModal(true)}
                  />
                )}
              </View>
            )}

            {/* Friend Delivered Proof -> Inspect & Stamp SERVED ✓! */}
            {courtCase.status === 'PROOF_SUBMITTED' && courtCase.proof && (
              <View style={styles.proofReview}>
                <Text style={styles.proofBanner}>
                  📦 {defendant.name.toUpperCase()} SUBMITTED PROOF OF SERVICE!
                </Text>
                <Text style={styles.proofQuote}>“{courtCase.proof.note}”</Text>
                {courtCase.proof.exhibit && (
                  <ExhibitCard
                    exhibit={courtCase.proof.exhibit}
                    label="PROOF OF SERVICE"
                    compact
                  />
                )}
                <View style={styles.proofBtns}>
                  <TactileButton
                    testID="accept-served-btn"
                    label="ACCEPT & STAMP SERVED ✓"
                    variant="teal"
                    size="lg"
                    sound="sentence_served"
                    haptic="success"
                    onPress={() => acceptProofOfService(courtCase.id)}
                  />
                  {!courtCase.proof.rejectedOnce && isUserPlaintiff && (
                    <TactileButton
                      label="NICE TRY — DO IT PROPERLY"
                      variant="parchment"
                      size="sm"
                      sound="gavel_single"
                      onPress={() => rejectProofOnce(courtCase.id)}
                    />
                  )}
                </View>
              </View>
            )}

            {/* Served Confirmation Box */}
            {courtCase.status === 'SERVED' && courtCase.proof && (
              <View style={styles.servedSummary}>
                <View style={{ alignItems: 'center', marginBottom: 4 }}>
                  <Stamp label="SENTENCE SERVED ✓" variant="teal" size="md" rotate={-4} animate />
                </View>
                <Text style={styles.servedKicker}>✓ JUSTICE SERVED & GRUDGE COOLED</Text>
                <Text style={styles.servedNote}>“{courtCase.proof.note}”</Text>
              </View>
            )}
          </View>
        )}

        {/* Kind Underneath Peace Valve: Call a Truce anytime */}
        {canCallTruce && (
          <Pressable
            testID="call-truce-btn"
            onPress={() => {
              unlockAudio();
              playSound('truce', 0.9);
              triggerHaptic('success');
              callTruce(courtCase.id);
            }}
            style={styles.truceLink}
          >
            <Text style={styles.truceLinkText}>
              🕊 Too much? Call a Mutual Truce (seals case cleanly)
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Full-Screen 10-Second Game-Show Verdict Showstopper! */}
      <VerdictShowstopper
        visible={showVerdictModal}
        courtCase={courtCase}
        onComplete={() => finalizeVerdict(courtCase.id)}
        onOpenShare={() => {
          setShowVerdictModal(false);
          setTimeout(() => setShowShareModal(true), 240);
        }}
        onProceedAfterVerdict={() => {
          setShowVerdictModal(false);
          setTimeout(() => {
            scrollRef.current?.scrollToEnd({ animated: true });
          }, 220);
        }}
      />

      {/* Group-Chat Verdict Share Studio */}
      <VerdictShareModal
        visible={showShareModal}
        courtCase={courtCase}
        onClose={() => setShowShareModal(false)}
      />

      {/* Chief Justice Biscuit's Appeals Court */}
      <AppealsModal
        visible={showAppealsModal}
        courtCase={courtCase}
        onSubmitAppeal={(grounds) => fileAppeal(courtCase.id, grounds)}
        onClose={() => setShowAppealsModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.parchment,
  },
  missingTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 20,
    color: Colors.ink,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: Colors.ink,
    backgroundColor: Colors.parchmentWarm,
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  backText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.ink,
  },
  headerCaseNo: {
    fontFamily: Fonts.monoBold,
    fontSize: 12,
    color: Colors.ink,
  },
  headerSection: {
    fontFamily: Fonts.mono,
    fontSize: 9.5,
    color: Colors.crimson,
  },
  gavelBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.highlighterSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 15,
    paddingBottom: 42,
    gap: 15,
  },
  benchCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 15,
    gap: 12,
    ...Shadows.hard,
  },
  faceoffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  sideCol: {
    alignItems: 'center',
    gap: 3,
    width: 112,
  },
  roleTag: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.teal,
    marginTop: 2,
  },
  sideName: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: Colors.ink,
  },
  vsBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsText: {
    fontFamily: Fonts.displayItalic,
    fontSize: 13,
    color: Colors.highlighter,
  },
  chargeHeadline: {
    fontFamily: Fonts.displayBlack,
    fontSize: 19,
    lineHeight: 24,
    color: Colors.ink,
    textAlign: 'center',
  },
  centeredStamp: {
    alignItems: 'center',
    paddingTop: 2,
  },
  truceCard: {
    backgroundColor: Colors.parchment,
    borderRadius: Radii.md,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  truceText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  actKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  actTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 19,
    color: Colors.ink,
  },
  pleaBox: {
    backgroundColor: Colors.crimsonTint,
    borderWidth: 2.5,
    borderColor: Colors.crimson,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
  },
  pleaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pleaChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.6,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  pleaChipActive: {
    backgroundColor: Colors.ink,
  },
  pleaChipText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  pleaChipTextActive: {
    color: Colors.highlighter,
  },
  pleaInput: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 11,
    fontFamily: Fonts.sansMedium,
    fontSize: 14,
    color: Colors.ink,
    minHeight: 62,
  },
  quickExcuseChip: {
    backgroundColor: Colors.parchmentWarm,
    borderWidth: 1.4,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: 220,
  },
  quickExcuseText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    color: Colors.inkSoft,
  },
  noticeError: {
    fontFamily: Fonts.sansBold,
    fontSize: 12,
    color: Colors.orange,
  },
  defenseCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 13,
    gap: 9,
    ...Shadows.hardSm,
  },
  defenseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  defenseSpeaker: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
    color: Colors.ink,
  },
  defenseQuote: {
    fontFamily: Fonts.displayItalic,
    fontSize: 15.5,
    lineHeight: 21,
    color: Colors.ink,
    backgroundColor: Colors.parchment,
    padding: 10,
    borderRadius: 8,
  },
  jurySection: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 12,
    ...Shadows.hard,
  },
  juryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fastBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.parchmentWarm,
  },
  fastBtnText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.ink,
  },
  juryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  jurorSeat: {
    alignItems: 'center',
    flex: 1,
    gap: 3,
  },
  jurorName: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    color: Colors.ink,
  },
  ballotPill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  ballotPending: {
    backgroundColor: Colors.parchmentDeep,
  },
  ballotGuilty: {
    backgroundColor: Colors.crimson,
  },
  ballotNotGuilty: {
    backgroundColor: Colors.teal,
  },
  ballotText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.paperWhite,
  },
  swingVoteCard: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 12,
    gap: 9,
  },
  swingKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.crimson,
  },
  swingInput: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    color: Colors.ink,
  },
  swingBtns: {
    flexDirection: 'row',
    gap: 9,
  },
  commentsList: {
    gap: 7,
  },
  commentBubble: {
    backgroundColor: Colors.parchment,
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  commentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  commentAuthor: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    color: Colors.ink,
  },
  commentVoteTag: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
  },
  commentBody: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkSoft,
  },
  postVerdictCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 15,
    gap: 12,
    ...Shadows.hard,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sentencePanel: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 12,
    gap: 6,
  },
  sentenceTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  sentenceTag: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
  },
  sentenceText: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    lineHeight: 21,
    color: Colors.ink,
  },
  appealNote: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.inkSoft,
    fontStyle: 'italic',
    marginTop: 2,
  },
  nudgeLog: {
    backgroundColor: Colors.parchment,
    borderRadius: 10,
    padding: 10,
    gap: 6,
    borderWidth: 1.5,
    borderColor: Colors.borderSoft,
  },
  nudgeLine: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.ink,
  },
  enforceActions: {
    gap: 9,
  },
  proofInput: {
    backgroundColor: Colors.parchment,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 11,
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    color: Colors.ink,
    minHeight: 50,
  },
  proofReview: {
    backgroundColor: Colors.tealTint,
    borderWidth: 2,
    borderColor: Colors.teal,
    borderRadius: Radii.md,
    padding: 13,
    gap: 10,
  },
  proofBanner: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.tealDark,
  },
  proofQuote: {
    fontFamily: Fonts.displayItalic,
    fontSize: 15,
    lineHeight: 20,
    color: Colors.ink,
  },
  proofBtns: {
    gap: 8,
  },
  servedSummary: {
    backgroundColor: Colors.tealTint,
    borderWidth: 2,
    borderColor: Colors.teal,
    borderRadius: Radii.md,
    padding: 12,
    gap: 4,
  },
  servedKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.tealDark,
  },
  servedNote: {
    fontFamily: Fonts.sansMedium,
    fontSize: 13.5,
    color: Colors.ink,
  },
  truceLink: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  truceLinkText: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12.5,
    color: Colors.inkMuted,
    textDecorationLine: 'underline',
  },
});
