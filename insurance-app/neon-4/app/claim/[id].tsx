import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { StatusBanner } from '@/src/components/StatusBanner';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { AdjusterAvatar } from '@/src/components/AdjusterAvatar';
import { ClaimPhoto } from '@/src/components/ClaimPhoto';
import { CameraStandInModal } from '@/src/components/CameraStandInModal';
import { EmergencyModal } from '@/src/components/EmergencyModal';
import { BigButton } from '@/src/components/BigButton';
import { hapticTap } from '@/src/services/haptics';
import type { ClaimPhotoItem } from '@/src/types/domain';

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    if (diffMs < 90_000) return 'Just now';
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export default function ClaimDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, fs, sendClaimMessage, refreshClaims } = useAppStore();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const claim = state.claims.find((c) => c.id === id || c.claimNumber === id);
  const pendingQueuedMessages = state.messageOutbox.filter((m) => m.claimId === claim?.id);

  const [draftText, setDraftText] = useState('');
  const [stagedPhotos, setStagedPhotos] = useState<ClaimPhotoItem[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraScene, setCameraScene] = useState<string>('roofer-estimate');
  const [sending, setSending] = useState(false);
  const [callOpen, setCallOpen] = useState(false);

  // Pull latest updates on mount (e.g., adjuster reply)
  useEffect(() => {
    refreshClaims();
  }, [id]);

  // Smoothly keep newest adjuster reply visible when a new message arrives
  const messageCount = (claim?.messages.length || 0) + pendingQueuedMessages.length;
  const prevMsgCountRef = useRef(messageCount);
  useEffect(() => {
    if (messageCount > prevMsgCountRef.current) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 160);
    }
    prevMsgCountRef.current = messageCount;
  }, [messageCount]);

  if (!claim) {
    return (
      <View style={[styles.screen, { paddingTop: Math.max(insets.top, 16), padding: 20 }]}>
        <BigButton label="Back to Claims" onPress={() => router.replace('/(tabs)/claims')} />
        <Text style={[styles.notFound, { fontSize: fs(18) }]}>
          We couldn&apos;t find that claim number.
        </Text>
      </View>
    );
  }

  const isWaitingOnCustomer = claim.waitingOn === 'customer';
  const isPaid = Boolean(claim.payout);

  const defaultCameraKey =
    claim.id === 'CLM-2026-0412'
      ? 'roofer-estimate'
      : claim.category === 'boat'
        ? 'boat-prop-damage'
        : claim.category === 'home'
          ? 'ceiling-leak'
          : 'deer-damage';

  const alreadyAnsweredRental = claim.messages.some(
    (m) =>
      m.sender === 'customer' &&
      (m.text.toLowerCase().includes('suv') || m.text.toLowerCase().includes('rental'))
  );

  const quickReplies =
    claim.id === 'CLM-2026-0412' && isWaitingOnCustomer
      ? ["Here is Northwoods Roofing's estimate", 'When will the deposit arrive?']
      : claim.category === 'auto'
        ? alreadyAnsweredRental
          ? ['Thank you so much, Dan!', 'Can you call me in the morning?']
          : ['Yes please, a small SUV if available', 'No rental needed, thank you', 'Can you call me?']
        : ['Thank you, that helps', 'Can you give me a quick call?'];

  const handleSend = async (overrideText?: string, overridePhotos?: ClaimPhotoItem[]) => {
    const txt = (overrideText !== undefined ? overrideText : draftText).trim();
    const pics = overridePhotos !== undefined ? overridePhotos : stagedPhotos;
    if (!txt && pics.length === 0) return;

    hapticTap();
    setSending(true);
    try {
      await sendClaimMessage(claim.id, txt, pics);
      if (overrideText === undefined) setDraftText('');
      if (overridePhotos === undefined) setStagedPhotos([]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          testID="claim-detail-back-btn"
          onPress={() => {
            hapticTap();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/claims');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Back to Claims"
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={PALETTE.pineDeep} />
          <Text style={[styles.backText, { fontSize: fs(15.5) }]}>Claims</Text>
        </Pressable>

        <Text style={[styles.headerClaimNum, { fontSize: fs(14) }]}>
          {claim.claimNumber}
        </Text>

        <TextSizeToggle />
      </View>

      <ScrollView
        ref={scrollRef}
        testID="claim-detail-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StatusBanner />

        {/* IMPOSSIBLE-TO-MISS WAITING ON CUSTOMER BANNER */}
        {isWaitingOnCustomer ? (
          <View
            testID="claim-waiting-on-you-banner"
            style={styles.waitingHero}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <View style={styles.waitingHeroBadge}>
              <Ionicons name="hand-left" size={16} color="#FFFDF9" />
              <Text style={[styles.waitingHeroBadgeText, { fontSize: fs(13) }]}>
                WAITING ON YOU
              </Text>
            </View>
            <Text style={[styles.waitingHeroTitle, { fontSize: fs(20), lineHeight: fs(26) }]}>
              One quick thing needed so we can pay you
            </Text>
            <Text style={[styles.waitingHeroBody, { fontSize: fs(15.5), lineHeight: fs(22) }]}>
              {claim.waitingSummary}
            </Text>
            <BigButton
              testID="claim-attach-estimate-btn"
              label="Snap & send estimate photo"
              subtitle="Northwoods Roofing written quote"
              variant="lantern"
              icon={<Ionicons name="camera" size={21} color="#FFFDF9" />}
              onPress={() => {
                setCameraScene('roofer-estimate');
                setCameraOpen(true);
              }}
            />
          </View>
        ) : null}

        {/* Claim Header Summary */}
        <View style={styles.summaryCard}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusPill,
                isWaitingOnCustomer
                  ? styles.statusPillLantern
                  : styles.statusPillMoss,
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color: isWaitingOnCustomer ? '#FFFDF9' : PALETTE.moss,
                    fontSize: fs(12.5),
                  },
                ]}
              >
                {claim.status.toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.policyTag, { fontSize: fs(13) }]}>
              {claim.policyId}
            </Text>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.claimHeadline, { fontSize: fs(22), lineHeight: fs(28) }]}
          >
            {claim.what}
          </Text>
          <Text style={[styles.claimSubMeta, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
            {claim.where.toLowerCase().includes(claim.assetName.split(' (')[0].toLowerCase())
              ? `${claim.where} · ${claim.when}`
              : `${claim.assetName} · ${claim.where} · ${claim.when}`}
          </Text>

          <View style={styles.nextStepBox}>
            <Text style={[styles.nextStepLabel, { fontSize: fs(12.5) }]}>
              WHAT HAPPENS NEXT
            </Text>
            <Text style={[styles.nextStepBody, { fontSize: fs(15), lineHeight: fs(21) }]}>
              {claim.nextStep}
            </Text>
          </View>
        </View>

        {/* Payout Summary (for Paid 2025 claim) */}
        {claim.payout ? (
          <View style={styles.payoutCard}>
            <View style={styles.payoutHeader}>
              <Ionicons name="checkmark-circle" size={24} color={PALETTE.moss} />
              <Text style={[styles.payoutTitle, { fontSize: fs(19) }]}>
                Paid ${claim.payout.amountPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={styles.payoutLines}>
              <PayoutLine label="Approved repair invoice" value={`$${claim.payout.repairTotal.toLocaleString()}.00`} fs={fs} />
              <PayoutLine label="Your deductible" value={`-$${claim.payout.deductible}.00`} fs={fs} />
              <PayoutLine label="Paid to you" value={`$${claim.payout.amountPaid.toLocaleString()}.00`} bold fs={fs} />
            </View>
            <Text style={[styles.payoutFoot, { fontSize: fs(13.5), lineHeight: fs(19) }]}>
              {claim.payout.method} · {claim.payout.paidDate} · Ref {claim.payout.reference}
            </Text>
          </View>
        ) : null}

        {/* Progress Timeline */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(18) }]}
          >
            Where things stand
          </Text>
          <View style={styles.timeline}>
            {claim.timeline.map((item, idx) => {
              const isLast = idx === claim.timeline.length - 1;
              const dotBg =
                item.state === 'done'
                  ? PALETTE.moss
                  : item.state === 'action'
                    ? PALETTE.lantern
                    : item.state === 'active'
                      ? PALETTE.pineDeep
                      : PALETTE.birchBorderStrong;
              return (
                <View key={`${item.step}-${idx}`} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={[styles.timelineDot, { backgroundColor: dotBg }]}>
                      {item.state === 'done' ? (
                        <Ionicons name="checkmark" size={14} color="#FFFDF9" />
                      ) : item.state === 'action' ? (
                        <Ionicons name="alert" size={14} color="#FFFDF9" />
                      ) : null}
                    </View>
                    {!isLast ? <View style={styles.timelineLine} /> : null}
                  </View>
                  <View style={styles.timelineTextWrap}>
                    <Text
                      style={[
                        styles.timelineStepTitle,
                        {
                          fontSize: fs(15.5),
                          color: item.state === 'upcoming' ? PALETTE.inkMuted : PALETTE.ink,
                        },
                      ]}
                    >
                      {item.step}
                    </Text>
                    <Text style={[styles.timelineStepDetail, { fontSize: fs(13.5) }]}>
                      {item.detail}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Who Has Your Claim (Adjuster Card) */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(18) }]}
          >
            Who has your claim
          </Text>
          <View style={styles.adjusterRow}>
            <AdjusterAvatar
              avatarKey={claim.adjuster.avatarKey}
              initials={claim.adjuster.initials}
              size={54}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.adjusterName, { fontSize: fs(17.5) }]}>
                {claim.adjuster.name}
              </Text>
              <Text style={[styles.adjusterRole, { fontSize: fs(14) }]}>
                {claim.adjuster.role}
              </Text>
              <Text style={[styles.adjusterOffice, { fontSize: fs(13.5) }]}>
                {claim.adjuster.office} · {claim.adjuster.phone}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => {
              hapticTap();
              setCallOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Call ${claim.adjuster.name} at ${claim.adjuster.phone}`}
            style={styles.callAdjusterBtn}
          >
            <Ionicons name="call-outline" size={18} color={PALETTE.pineDeep} />
            <Text style={[styles.callAdjusterText, { fontSize: fs(15) }]}>
              Call {claim.adjuster.name.split(' ')[0]} · {claim.adjuster.phone}
            </Text>
          </Pressable>
        </View>

        {/* Adjuster Thread with Photos */}
        <View style={styles.threadSection}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(19) }]}
          >
            Messages with {claim.adjuster.name.split(' ')[0]}
          </Text>

          <View style={styles.threadList}>
            {claim.messages.map((msg) => {
              const isAdj = msg.sender === 'adjuster';
              return (
                <View
                  key={msg.id}
                  testID={`thread-msg-${msg.sender}`}
                  style={[
                    styles.bubble,
                    isAdj ? styles.bubbleAdjuster : styles.bubbleCustomer,
                  ]}
                  accessibilityLabel={`${msg.senderName} said: ${msg.text}`}
                >
                  <View style={styles.bubbleMetaRow}>
                    <Text
                      style={[
                        styles.bubbleAuthor,
                        {
                          color: isAdj ? PALETTE.pineDeep : PALETTE.inkOnDarkMuted,
                          fontSize: fs(13),
                        },
                      ]}
                    >
                      {isAdj ? `${msg.senderName} · Adjuster` : 'You'}
                    </Text>
                    <Text
                      style={[
                        styles.bubbleTime,
                        {
                          color: isAdj ? PALETTE.inkMuted : PALETTE.inkOnDarkMuted,
                          fontSize: fs(12.5),
                        },
                      ]}
                    >
                      {formatMessageTime(msg.createdAt)}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.bubbleText,
                      {
                        color: isAdj ? PALETTE.ink : '#FFFDF9',
                        fontSize: fs(15.5),
                        lineHeight: fs(22),
                      },
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {msg.photos && msg.photos.length > 0 ? (
                    <View style={styles.bubblePhotos}>
                      {msg.photos.map((ph) => (
                        <ClaimPhoto
                          key={ph.id}
                          photo={ph}
                          width={220}
                          height={148}
                          captionColor={isAdj ? PALETTE.inkSecondary : PALETTE.inkOnDarkMuted}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {/* Pending offline messages */}
            {pendingQueuedMessages.map((qm) => (
              <View
                key={qm.clientMessageId}
                style={[styles.bubble, styles.bubbleCustomer, { opacity: 0.85 }]}
              >
                <View style={styles.bubbleMetaRow}>
                  <Text style={[styles.bubbleAuthor, { color: '#F6DFB1', fontSize: fs(13) }]}>
                    You · Waiting for signal
                  </Text>
                </View>
                <Text
                  style={[
                    styles.bubbleText,
                    { color: '#FFFDF9', fontSize: fs(15.5), lineHeight: fs(22) },
                  ]}
                >
                  {qm.text}
                </Text>
                {qm.photos.length > 0 ? (
                  <View style={styles.bubblePhotos}>
                    {qm.photos.map((ph) => (
                      <ClaimPhoto
                        key={ph.id}
                        photo={ph}
                        width={200}
                        height={134}
                        captionColor={PALETTE.inkOnDarkMuted}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            ))}

            {/* Live Adjuster Typing Indicator */}
            {claim.adjusterTyping ? (
              <View
                testID="adjuster-typing-indicator"
                style={styles.typingPill}
                accessibilityLiveRegion="polite"
              >
                <AdjusterAvatar
                  avatarKey={claim.adjuster.avatarKey}
                  initials={claim.adjuster.initials}
                  size={28}
                />
                <Text style={[styles.typingText, { fontSize: fs(14.5) }]}>
                  {claim.adjuster.name} is writing a reply…
                </Text>
              </View>
            ) : null}
          </View>

          {/* Composer (available on all active claims, or reopened question on paid claims) */}
          <View style={styles.composerBox}>
            {!isPaid ? (
              <View style={styles.quickChipRow}>
                {quickReplies.map((qr) => (
                  <Pressable
                    key={qr}
                    testID={`thread-quick-${qr.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`}
                    onPress={() => {
                      hapticTap();
                      setDraftText(qr);
                    }}
                    accessibilityRole="button"
                    style={styles.quickChip}
                  >
                    <Text style={[styles.quickChipText, { fontSize: fs(13.5) }]}>{qr}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {stagedPhotos.length > 0 ? (
              <View style={styles.stagedRow}>
                {stagedPhotos.map((ph) => (
                  <ClaimPhoto
                    key={ph.id}
                    photo={ph}
                    width={120}
                    height={84}
                    showCaption={false}
                    onRemove={() =>
                      setStagedPhotos((prev) => prev.filter((p) => p.id !== ph.id))
                    }
                  />
                ))}
              </View>
            ) : null}

            <View style={styles.inputRow}>
              <Pressable
                testID="thread-photo-btn"
                onPress={() => {
                  hapticTap();
                  setCameraScene(defaultCameraKey);
                  setCameraOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Attach a photo to your message"
                style={styles.photoIconBtn}
              >
                <Ionicons name="camera-outline" size={24} color={PALETTE.pineDeep} />
              </Pressable>

              <TextInput
                testID="thread-input"
                value={draftText}
                onChangeText={setDraftText}
                placeholder={`Write to ${claim.adjuster.name.split(' ')[0]}…`}
                placeholderTextColor={PALETTE.inkMuted}
                multiline
                accessibilityLabel={`Write a message to ${claim.adjuster.name}`}
                style={[styles.composerInput, { fontSize: fs(16) }]}
              />

              <Pressable
                testID="thread-send-btn"
                disabled={sending || (!draftText.trim() && stagedPhotos.length === 0)}
                onPress={() => handleSend()}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                style={({ pressed }) => [
                  styles.sendBtn,
                  {
                    opacity:
                      sending || (!draftText.trim() && stagedPhotos.length === 0)
                        ? 0.45
                        : pressed
                          ? 0.85
                          : 1,
                  },
                ]}
              >
                <Ionicons name="send" size={20} color="#FFFDF9" />
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <CameraStandInModal
        visible={cameraOpen}
        defaultSceneKey={cameraScene}
        onClose={() => setCameraOpen(false)}
        onCapture={(photo) => {
          if (claim.id === 'CLM-2026-0412' && photo.assetKey === 'roofer-estimate') {
            // Convenience: stage it with a helpful pre-filled message ready to send or auto-stage
            setStagedPhotos((prev) => [...prev, photo]);
            if (!draftText.trim()) {
              setDraftText("Hi Dan, here is Northwoods Roofing's written estimate ($3,640).");
            }
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 180);
          } else {
            setStagedPhotos((prev) => [...prev, photo]);
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 180);
          }
        }}
      />

      <EmergencyModal
        visible={callOpen}
        mode="office"
        onClose={() => setCallOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

function PayoutLine({
  label,
  value,
  bold = false,
  fs,
}: {
  label: string;
  value: string;
  bold?: boolean;
  fs: (n: number) => number;
}) {
  return (
    <View style={styles.payoutLineRow}>
      <Text
        style={[
          bold ? styles.payoutLabelBold : styles.payoutLabel,
          { fontSize: fs(15) },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          bold ? styles.payoutValBold : styles.payoutVal,
          { fontSize: fs(15.5) },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.birchBorder,
    gap: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 6,
  },
  backText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  headerClaimNum: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkSecondary,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 42,
    gap: 16,
  },
  notFound: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
    marginTop: 20,
  },
  waitingHero: {
    backgroundColor: PALETTE.lanternSoft,
    borderRadius: RADII.xl,
    borderWidth: 2,
    borderColor: PALETTE.lantern,
    padding: 18,
    gap: 10,
  },
  waitingHeroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PALETTE.lantern,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  waitingHeroBadgeText: {
    fontFamily: FONTS.bodyBold,
    color: '#FFFDF9',
    letterSpacing: 0.5,
  },
  waitingHeroTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  waitingHeroBody: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  summaryCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  statusPillLantern: {
    backgroundColor: PALETTE.lantern,
  },
  statusPillMoss: {
    backgroundColor: PALETTE.mossSoft,
    borderWidth: 1,
    borderColor: PALETTE.mossBorder,
  },
  statusPillText: {
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.4,
  },
  policyTag: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkMuted,
  },
  claimHeadline: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  claimSubMeta: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  nextStepBox: {
    backgroundColor: PALETTE.pineSoft,
    borderRadius: RADII.md,
    padding: 13,
    gap: 4,
    marginTop: 4,
  },
  nextStepLabel: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.pineDeep,
    letterSpacing: 0.6,
  },
  nextStepBody: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  payoutCard: {
    backgroundColor: PALETTE.mossSoft,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.mossBorder,
    padding: 16,
    gap: 12,
  },
  payoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  payoutTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.moss,
  },
  payoutLines: {
    gap: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: PALETTE.mossBorder,
    paddingVertical: 10,
  },
  payoutLineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  payoutLabel: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  payoutLabelBold: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  payoutVal: {
    fontFamily: FONTS.mono,
    color: PALETTE.ink,
  },
  payoutValBold: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.moss,
  },
  payoutFoot: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  card: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 14,
  },
  sectionHeading: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  timeline: {
    gap: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
  },
  timelineRail: {
    alignItems: 'center',
    width: 26,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: PALETTE.birchBorder,
    marginVertical: 3,
  },
  timelineTextWrap: {
    flex: 1,
    paddingBottom: 14,
  },
  timelineStepTitle: {
    fontFamily: FONTS.bodyBold,
  },
  timelineStepDetail: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  adjusterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adjusterName: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  adjusterRole: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.inkSecondary,
  },
  adjusterOffice: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  callAdjusterBtn: {
    minHeight: 48,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchPaper,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  callAdjusterText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  threadSection: {
    gap: 12,
  },
  threadList: {
    gap: 12,
  },
  bubble: {
    borderRadius: RADII.lg,
    padding: 15,
    gap: 6,
    maxWidth: '94%',
  },
  bubbleAdjuster: {
    alignSelf: 'flex-start',
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
  },
  bubbleCustomer: {
    alignSelf: 'flex-end',
    backgroundColor: PALETTE.pineDeep,
  },
  bubbleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bubbleAuthor: {
    fontFamily: FONTS.bodyBold,
  },
  bubbleTime: {
    fontFamily: FONTS.mono,
  },
  bubbleText: {
    fontFamily: FONTS.body,
  },
  bubblePhotos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  typingPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PALETTE.pineSoft,
    borderWidth: 1,
    borderColor: PALETTE.mossBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  typingText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.pineDeep,
  },
  composerBox: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    padding: 12,
    gap: 10,
    marginTop: 6,
  },
  quickChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.pineSoft,
    borderWidth: 1,
    borderColor: PALETTE.mossBorder,
    justifyContent: 'center',
  },
  quickChipText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.pineDeep,
  },
  stagedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  photoIconBtn: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchPaper,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    backgroundColor: PALETTE.birchPaper,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  sendBtn: {
    width: 50,
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.pineDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
