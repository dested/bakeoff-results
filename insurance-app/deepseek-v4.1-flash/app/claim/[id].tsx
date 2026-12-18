import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useApp } from '@/state/AppContext';
import { FlowHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { Avatar, Pill } from '@/components/Common';
import { Sheet } from '@/components/Sheet';
import { PhotoPickerSheet } from '@/components/PhotoPicker';
import { PhotoImage, PhotoLightbox } from '@/components/Photo';
import { AppText, scaleFor } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius, space } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { CATEGORY_META, COMPANY_PHONE, DANIEL } from '@/data/seed';
import { smartTime, usd, usdWhole } from '@/lib/format';
import type { Claim, ClaimPayload, Message, OutboxItem, PhotoRef, TimelineStep } from '@/lib/types';

function FactRow({
  icon,
  label,
  value,
  last,
}: {
  icon: IconName;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.factRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 11, marginBottom: 11 }]}>
      <Icon name={icon} size={21} color={colors.inkSoft} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="caption" color={colors.inkSoft} style={{ fontFamily: 'Manrope_700Bold' }}>
          {label}
        </AppText>
        <AppText variant="bodyMedium" color={colors.ink} style={{ marginTop: 2 }}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

function TimelineRow({ step, last }: { step: TimelineStep; last: boolean }) {
  const done = step.state === 'done';
  const current = step.state === 'current';
  return (
    <View style={styles.tlRow}>
      <View style={styles.tlLeft}>
        <View
          style={[
            styles.tlDot,
            done && { backgroundColor: colors.success, borderColor: colors.success },
            current && { backgroundColor: colors.coral, borderColor: colors.coral },
          ]}
        >
          {done ? (
            <Icon name="checkmark" size={15} color={colors.inkOnDark} />
          ) : current ? (
            <View style={styles.tlInnerDot} />
          ) : null}
        </View>
        {!last ? <View style={[styles.tlLine, done && { backgroundColor: '#B9D3C4' }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
          <AppText variant="bodyBold" color={current ? colors.coralDark : done ? colors.ink : colors.inkSoft} style={{ flexShrink: 1 }}>
            {step.title}
          </AppText>
          {current ? <Pill label="Now" tone="coral" /> : null}
        </View>
        <AppText variant="small" color={current ? colors.ink : colors.inkSoft} style={{ marginTop: 3 }}>
          {step.detail}
        </AppText>
        {step.at ? (
          <AppText variant="caption" color={colors.inkMuted} style={{ marginTop: 4 }}>
            {smartTime(step.at)}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export default function ClaimDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; from?: string }>();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const fromSaved = params.from === 'saved';
  const {
    claims,
    outbox,
    online,
    syncing,
    approveClaim,
    markClaimRead,
    sendMessage,
    textSize,
  } = useApp();

  const claim = useMemo(() => claims.find((c) => c.id === id), [claims, id]);
  const outboxItem = useMemo(() => outbox.find((o) => o.id === id), [outbox, id]);
  const scale = Math.min(scaleFor(textSize), 1.45);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState<PhotoRef | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [attachment, setAttachment] = useState<PhotoRef | null>(null);
  const [body, setBody] = useState('');
  const wasUnreadRef = useRef(false);
  if (claim?.unread && !wasUnreadRef.current) wasUnreadRef.current = true;

  useEffect(() => {
    if (claim?.unread) markClaimRead(claim.id);
  }, [claim?.id, claim?.unread, markClaimRead]);

  const goBack = () => {
    // Coming from a just-sent claim, the wizard screens are still underneath in
    // the stack. Back should return to Today, not to an empty review step.
    if (fromSaved) {
      router.replace('/');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/claims');
  };

  // ---------- Pending claim that only exists in the outbox ----------
  if (!claim && outboxItem) {
    const p = outboxItem.payload;
    const cat = CATEGORY_META[p.category];
    const steps = [
      { title: 'Saved safely on this phone', detail: `Saved ${smartTime(outboxItem.createdAt)}.`, state: 'done' as const, icon: 'checkmark' as IconName },
      online
        ? { title: syncing ? 'Sending now…' : 'Ready to send', detail: 'You have signal. Sending it to Harbor & Pine.', state: 'current' as const, icon: 'cloud-upload-outline' as IconName }
        : { title: 'Waiting for signal', detail: 'No signal right now. Nothing for you to do.', state: 'current' as const, icon: 'cloud-offline-outline' as IconName },
      { title: 'Sent to Harbor & Pine — just once', detail: 'Goes out by itself. We never send a duplicate.', state: 'next' as const, icon: 'paper-plane-outline' as IconName },
      { title: "Daniel's first answer", detail: 'His reply will appear right here.', state: 'next' as const, icon: 'chatbubble-ellipses-outline' as IconName },
    ];
    return (
      <PendingClaimView
        p={p}
        catLabel={cat.label}
        catNoun={cat.noun}
        outboxItem={outboxItem}
        online={online}
        syncing={syncing}
        steps={steps}
        onBack={goBack}
        onCard={() => router.push('/card')}
      />
    );
  }

  if (!claim) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
        <View style={styles.wrap}>
          <FlowHeader onBack={goBack} />
          <View style={styles.notFound}>
            <Icon name="reader-outline" size={44} color={colors.inkMuted} />
            <AppText variant="h2" align="center" style={{ marginTop: 12 }}>
              We couldn’t find that claim.
            </AppText>
            <AppText variant="small" align="center" style={{ marginTop: 6 }}>
              It may have been removed from this phone. Your other claims are still in the Claims tab.
            </AppText>
            <Button label="Go to Claims" onPress={() => router.replace('/claims')} style={{ marginTop: 18 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const cat = CATEGORY_META[claim.category];
  const adjuster = claim.adjuster || DANIEL;
  const isPaid = claim.status === 'paid';
  const needsYou = claim.waitingOn === 'you' && !!claim.action;
  const lastAdjuster = [...claim.messages].reverse().find((m) => m.from === 'adjuster');
  const canSend = body.trim().length > 0 || !!attachment;

  const callAdjuster = async () => {
    void tapFeedback(true);
    if (Platform.OS === 'web') {
      setCallOpen(true);
      return;
    }
    try {
      await Linking.openURL(`tel:${adjuster.phone.replace(/[^0-9+]/g, '')}`);
    } catch {
      setCallOpen(true);
    }
  };

  const copyPhone = async () => {
    try {
      await Clipboard.setStringAsync(adjuster.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const doApprove = () => {
    void tapFeedback(true);
    approveClaim(claim.id);
    setConfirmOpen(false);
  };

  const doSend = () => {
    if (!canSend) return;
    void tapFeedback();
    sendMessage(
      claim.id,
      body,
      attachment
        ? { sampleKey: attachment.sampleKey, uri: attachment.uri, caption: attachment.caption }
        : undefined,
    );
    setBody('');
    setAttachment(null);
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.wrap}>
        <FlowHeader onBack={goBack} />
        <ConnectivityStrip />
        <ScrollView
          testID="claim-detail-screen"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <AppText variant="eyebrow" color={colors.coralDark}>
            {cat.label} claim · {claim.id}
          </AppText>
          <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
            {claim.what}
          </AppText>
          <View style={styles.titleMeta}>
            <Pill
              label={claim.statusLabel}
              tone={needsYou ? 'coral' : isPaid ? 'muted' : 'pine'}
              icon={needsYou ? 'alert-circle' : isPaid ? 'checkmark-circle' : 'sync-outline'}
            />
            {claim.unread || wasUnreadRef.current ? <Pill label="New reply from Daniel" tone="coral" icon="chatbubble-ellipses-outline" /> : null}
            <AppText variant="caption" color={colors.inkSoft}>
              {claim.submittedLabel}
            </AppText>
          </View>

          {/* ---------- Status / what's happening ---------- */}
          <View testID="claim-status" accessibilityLiveRegion="polite">
            {needsYou && claim.action ? (
              <View style={styles.attention}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Pill label="Waiting on you" tone="coral" icon="alert-circle" style={{ backgroundColor: colors.coral, borderColor: colors.coral }} />
                  <AppText variant="caption" color={colors.coralDark} style={{ fontFamily: 'Manrope_700Bold' }}>
                    {adjuster.firstName} needs your OK
                  </AppText>
                </View>
                <AppText variant="h2" color={colors.coralDark} style={{ marginTop: 10 }}>
                  {claim.waitingTitle}
                </AppText>
                <AppText variant="body" color={colors.ink} style={{ marginTop: 6 }}>
                  {claim.waitingDetail}
                </AppText>
                <Button
                  testID="claim-approve-button"
                  label={claim.action.label}
                  icon="checkmark-circle-outline"
                  onPress={() => {
                    void tapFeedback(true);
                    setConfirmOpen(true);
                  }}
                  style={{ marginTop: 14, backgroundColor: colors.coralDark, borderColor: colors.coralDark }}
                  accessibilityHint="Opens a summary of the quote before you approve"
                />
                <AppText variant="caption" color={colors.inkSoft} style={{ marginTop: 8 }}>
                  Nothing is charged to you. You’re only saying yes to the quote.
                </AppText>
              </View>
            ) : isPaid && claim.paid ? (
              <Card tone="sage" style={{ marginTop: 14, padding: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
                  <View style={styles.paidCircle}>
                    <Icon name="checkmark" size={23} color={colors.inkOnDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="h2" color={colors.pine}>
                      Paid and closed
                    </AppText>
                    <AppText variant="body" color={colors.ink} style={{ marginTop: 5 }}>
                      {claim.paid.summary}
                    </AppText>
                    <AppText variant="smallBold" color={colors.pine} style={{ marginTop: 8 }}>
                      {usd(claim.paid.amount)} paid to {claim.paid.paidTo} · {claim.paid.dateLabel}
                    </AppText>
                  </View>
                </View>
              </Card>
            ) : (
              <Card tone="sage" style={{ marginTop: 14, padding: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
                  <View style={styles.syncCircle}>
                    <Icon name="sync-outline" size={23} color={colors.inkOnDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="h2" color={colors.pine}>
                      {claim.waitingTitle || 'Harbor & Pine has your claim'}
                    </AppText>
                    <AppText variant="body" color={colors.ink} style={{ marginTop: 5 }}>
                      {claim.waitingDetail || 'We’re reviewing everything now. We’ll tell you here when something changes.'}
                    </AppText>
                    <AppText variant="small" color={colors.inkSoft} style={{ marginTop: 8 }}>
                      {claim.waitingOn === 'company' ? 'You don’t need to do anything right now.' : 'We’ll update this page as it moves.'}
                    </AppText>
                  </View>
                </View>
              </Card>
            )}
          </View>

          {claim.coverageLine ? (
            <View style={styles.coverageStrip}>
              <Icon name="shield-checkmark-outline" size={20} color={colors.pine} />
              <AppText variant="smallMedium" color={colors.pine} style={{ flex: 1 }}>
                {claim.coverageLine}
              </AppText>
              <Pill label={`${usdWhole(claim.deductible ?? 0)} deductible`} tone="pine" />
            </View>
          ) : null}

          {/* ---------- Thread with adjuster ---------- */}
          <View testID="claim-thread" style={{ marginTop: 24 }}>
            <AppText variant="h2" accessibilityRole="header">
              {`Messages with ${adjuster.firstName}`}
            </AppText>
            <AppText variant="small" style={{ marginTop: 3, marginBottom: 10 }}>
              {isPaid
                ? 'This claim is closed. The conversation stays here for your records.'
                : `${adjuster.firstName} usually replies the same day, ${adjuster.hours}.`}
            </AppText>

            <Card tone="warm" style={{ padding: 16 }}>
              <View style={styles.adjusterRow}>
                <Avatar initials={adjuster.initials} color={adjuster.color} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText variant="bodyBold" color={colors.ink}>
                    {adjuster.name}
                  </AppText>
                  <AppText variant="caption" color={colors.inkSoft}>
                    {adjuster.role} · {adjuster.hours}
                  </AppText>
                </View>
                <Pressable
                  testID="claim-call-adjuster"
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${adjuster.name} at ${adjuster.phone}`}
                  onPress={callAdjuster}
                  style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.72 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
                >
                  <Icon name="call-outline" size={19} color={colors.pine} />
                  <AppText variant="smallBold" color={colors.pine}>
                    Call
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.threadDivider} />

              {claim.messages.map((m: Message) => {
                const isYou = m.from === 'you';
                const msgPhoto = m.photoKey || m.photoUri
                  ? { id: m.id, sampleKey: m.photoKey, uri: m.photoUri, caption: m.photoCaption }
                  : null;
                return (
                  <View
                    key={m.id}
                    testID={m.id === lastAdjuster?.id ? 'claim-latest-adjuster-message' : undefined}
                    style={[styles.msgRow, isYou && { justifyContent: 'flex-end' }]}
                  >
                    {!isYou ? <Avatar initials={adjuster.initials} color={adjuster.color} size={30} /> : null}
                    <View
                      style={[
                        styles.bubble,
                        isYou ? styles.youBubble : styles.themBubble,
                      ]}
                    >
                      <AppText
                        variant="caption"
                        color={isYou ? 'rgba(255,249,236,0.82)' : colors.inkSoft}
                        style={{ fontFamily: 'Manrope_700Bold' }}
                      >
                        {isYou ? `You · ${smartTime(m.at)}` : `${m.author} · ${smartTime(m.at)}`}
                      </AppText>
                      <AppText
                        variant="body"
                        color={isYou ? colors.inkOnDark : colors.ink}
                        style={{ marginTop: 5 }}
                      >
                        {m.body}
                      </AppText>
                      {msgPhoto ? (
                        <Pressable
                          accessibilityRole="imagebutton"
                          accessibilityLabel={`${m.photoCaption || 'Photo'} from ${m.author}. View larger.`}
                          onPress={() => setPreview(msgPhoto)}
                          style={{ marginTop: 10 }}
                        >
                          <PhotoImage
                            photo={msgPhoto}
                            style={styles.msgPhoto}
                            accessibilityLabel={m.photoCaption || `Photo from ${m.author}`}
                          />
                          <AppText variant="caption" color={isYou ? 'rgba(255,249,236,0.82)' : colors.inkSoft} style={{ marginTop: 4 }}>
                            {m.photoCaption || 'Photo'}
                          </AppText>
                        </Pressable>
                      ) : null}
                      {m.pending ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
                          <Icon name="cloud-offline-outline" size={14} color="rgba(255,249,236,0.82)" />
                          <AppText variant="caption" color="rgba(255,249,236,0.82)">
                            Saved — sends when you have signal
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}

              {!isPaid ? (
                <View style={styles.composerWrap}>
                  <View style={styles.threadDivider} />
                  {attachment ? (
                    <View style={styles.attachChip}>
                      <PhotoImage photo={attachment} style={styles.attachThumb} />
                      <View style={{ flex: 1 }}>
                        <AppText variant="smallBold" color={colors.ink}>
                          Photo ready to send
                        </AppText>
                        <AppText variant="caption" numberOfLines={1}>
                          {attachment.caption || 'Attached photo'}
                        </AppText>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Remove attached photo"
                        hitSlop={8}
                        onPress={() => setAttachment(null)}
                        style={styles.chipRemove}
                      >
                        <Icon name="close" size={20} color={colors.ink} />
                      </Pressable>
                    </View>
                  ) : null}
                  <View style={styles.composerRow}>
                    <Pressable
                      testID="message-attach"
                      accessibilityRole="button"
                      accessibilityLabel="Attach a photo to your message"
                      onPress={() => {
                        void tapFeedback();
                        setComposerOpen(true);
                      }}
                      style={({ pressed }) => [styles.attachBtn, pressed && { opacity: 0.7 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
                    >
                      <Icon name="camera-outline" size={23} color={colors.pine} />
                    </Pressable>
                    <TextInput
                      testID="message-input"
                      accessibilityLabel={`Write a message to ${adjuster.firstName}`}
                      value={body}
                      onChangeText={setBody}
                      placeholder={`Write to ${adjuster.firstName}…`}
                      placeholderTextColor={colors.inkMuted}
                      multiline
                      style={[
                        styles.msgInput,
                        { fontSize: 17 * scale, lineHeight: 24 * scale, minHeight: 48 },
                      ]}
                    />
                    <Pressable
                      testID="message-send"
                      accessibilityRole="button"
                      accessibilityLabel="Send message"
                      accessibilityState={{ disabled: !canSend }}
                      disabled={!canSend}
                      onPress={doSend}
                      style={({ pressed }) => [
                        styles.sendBtn,
                        !canSend && { backgroundColor: colors.lineStrong },
                        pressed && { opacity: 0.82 },
                        Platform.OS === 'web' ? ({ cursor: canSend ? 'pointer' : 'default' } as any) : null,
                      ]}
                    >
                      <Icon name="arrow-up" size={22} color={colors.inkOnDark} />
                    </Pressable>
                  </View>
                  {!online ? (
                    <AppText variant="caption" color={colors.inkSoft} style={{ marginTop: 7 }}>
                      No signal right now. You can still write — your message waits here and sends when signal returns.
                    </AppText>
                  ) : null}
                </View>
              ) : null}
            </Card>
          </View>

          {/* ---------- Timeline ---------- */}
          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            What happens next
          </AppText>
          <Card style={{ padding: 18 }} testID="claim-timeline">
            {claim.timeline.map((step, i) => (
              <TimelineRow key={step.title + i} step={step} last={i === claim.timeline.length - 1} />
            ))}
          </Card>

          {/* ---------- Photos ---------- */}
          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            Photos on this claim
          </AppText>
          {claim.photos.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4, paddingBottom: 4 }}>
              {claim.photos.map((photo, i) => (
                <Pressable
                  key={photo.id}
                  testID={`claim-gallery-photo-${i}`}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`${photo.caption || 'Claim photo'}. View larger.`}
                  onPress={() => setPreview(photo)}
                  style={({ pressed }) => [styles.galleryTile, pressed && { opacity: 0.85 }]}
                >
                  <PhotoImage photo={photo} style={styles.galleryImg} accessibilityLabel={photo.caption || 'Claim photo'} />
                  <AppText variant="caption" numberOfLines={2} style={{ marginTop: 6 }}>
                    {photo.caption || 'Claim photo'}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Card>
              <AppText variant="small">No photos were added to this claim. Daniel can still help.</AppText>
            </Card>
          )}

          {/* ---------- What you told us ---------- */}
          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            What you told us
          </AppText>
          <Card style={{ padding: 18 }}>
            <FactRow icon="location-outline" label="Where" value={claim.where} />
            <FactRow icon="time-outline" label="When" value={claim.when} />
            <FactRow
              icon="heart-outline"
              label="Everyone safe?"
              value={claim.safe ? 'Yes — everyone is safe' : 'No — someone was hurt. Help was offered right away.'}
            />
            <FactRow icon="people-outline" label="Anyone else involved?" value={claim.others} />
            <FactRow icon="document-text-outline" label="Note" value={claim.note || 'No note added.'} last />
          </Card>

          <View style={{ height: 26 }} />
        </ScrollView>
      </View>

      {/* Approve quote sheet */}
      <Sheet
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Approve the repair quote?"
        subtitle={`${claim.action?.quoteFrom || 'Your repair shop'} · ${claim.action ? usd(claim.action.amount) : ''}`}
        testID="approve-sheet"
      >
        {claim.action ? (
          <>
            <View style={styles.quoteBox}>
              <View style={styles.quoteRow}>
                <AppText variant="bodyMedium" style={{ flex: 1 }}>
                  {claim.action.quoteFrom} repair quote
                </AppText>
                <AppText variant="bodyBold">{usd(claim.action.amount)}</AppText>
              </View>
              <View style={styles.quoteDivider} />
              <View style={styles.quoteRow}>
                <AppText variant="bodyMedium" color={colors.inkSoft} style={{ flex: 1 }}>
                  Harbor &amp; Pine pays {claim.action.quoteFrom} directly
                </AppText>
                <AppText variant="bodyBold" color={colors.pine}>
                  {usd(claim.action.amount - 1000)}
                </AppText>
              </View>
              <View style={styles.quoteRow}>
                <AppText variant="bodyMedium" color={colors.inkSoft} style={{ flex: 1 }}>
                  Your home deductible (you pay the plumber)
                </AppText>
                <AppText variant="bodyBold" color={colors.ink}>
                  {usd(1000)}
                </AppText>
              </View>
            </View>
            <AppText variant="small" style={{ marginTop: 12 }}>
              Approving lets {adjuster.firstName} schedule the repair with {claim.action.quoteFrom}. The price won’t change without telling you first. You can still call {adjuster.firstName} before work starts.
            </AppText>
            <Button
              testID="claim-approve-confirm"
              label={`Approve and tell ${adjuster.firstName}`}
              icon="checkmark-circle-outline"
              onPress={doApprove}
              style={{ marginTop: 16 }}
            />
            <Button
              testID="claim-approve-cancel"
              label="Not yet"
              variant="ghost"
              size="medium"
              onPress={() => setConfirmOpen(false)}
              style={{ marginTop: 4, marginBottom: 4 }}
            />
          </>
        ) : null}
      </Sheet>

      {/* Call sheet (web stand-in / fallback) */}
      <Sheet
        visible={callOpen}
        onClose={() => {
          setCallOpen(false);
          setCopied(false);
        }}
        title={`Call ${adjuster.name}`}
        subtitle={Platform.OS === 'web' ? 'This browser can’t place phone calls, so here is the number.' : 'Choose how to call.'}
        testID="call-sheet"
      >
        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <View style={styles.callCircle}>
            <Icon name="call" size={30} color={colors.inkOnDark} />
          </View>
          <AppText variant="h1" align="center" style={{ marginTop: 10 }}>
            {adjuster.phone}
          </AppText>
          <AppText variant="small" align="center" style={{ marginTop: 4 }}>
            {adjuster.role} · {adjuster.hours}
          </AppText>
        </View>
        <Button
          testID="call-copy-number"
          label={copied ? 'Number copied' : 'Copy number'}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant="secondary"
          size="medium"
          onPress={copyPhone}
          style={{ marginTop: 12 }}
        />
        <AppText variant="caption" align="center" style={{ marginTop: 10, marginBottom: 8 }}>
          On your phone, the Call button dials {adjuster.phone} directly. You can also reach Harbor &amp; Pine any time at {COMPANY_PHONE}.
        </AppText>
      </Sheet>

      <PhotoPickerSheet
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        category={claim.category}
        onAdd={(photo) => setAttachment(photo)}
        title={`Attach a photo for ${adjuster.firstName}`}
        subtitle="Pick a sample photo, or choose one from this device. You’ll see it before you send."
      />
      <PhotoLightbox photo={preview} onClose={() => setPreview(null)} />
    </SafeAreaView>
  );
}

function PendingClaimView({
  p,
  catLabel,
  catNoun,
  outboxItem,
  online,
  syncing,
  steps,
  onBack,
  onCard,
}: {
  p: ClaimPayload;
  catLabel: string;
  catNoun: string;
  outboxItem: OutboxItem;
  online: boolean;
  syncing: boolean;
  steps: { title: string; detail: string; state: 'done' | 'current' | 'next'; icon: IconName }[];
  onBack: () => void;
  onCard: () => void;
}) {
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.wrap}>
        <FlowHeader onBack={onBack} />
        <ConnectivityStrip />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.pendingIcon, !online && { backgroundColor: '#F4C16C' }]}>
            <Icon name={online ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={36} color={online ? colors.inkOnDark : colors.night} />
          </View>
          <AppText variant="eyebrow" color={online ? colors.pine : colors.warning} align="center" style={{ marginTop: 14 }}>
            {online ? 'Back online' : 'Saved on this phone'}
          </AppText>
          <AppText variant="h1" align="center" style={{ marginTop: 4 }}>
            {online ? (syncing ? 'Sending your claim now…' : 'Ready to send when connected.') : 'Waiting for signal. Your claim is safe.'}
          </AppText>
          <AppText variant="body" align="center" color={colors.inkSoft} style={{ marginTop: 8 }}>
            {online
              ? 'Harbor & Pine will receive it in a moment, and Daniel’s first answer will appear here.'
              : 'You can close the app. It will be sent once — not twice — when signal returns, and Daniel’s first answer will appear here.'}
          </AppText>

          <Card style={{ marginTop: 16, padding: 18 }}>
            <AppText variant="h3" style={{ marginBottom: 12 }}>
              What happens now
            </AppText>
            {steps.map((s, i) => {
              const done = s.state === 'done';
              const current = s.state === 'current';
              return (
                <View key={s.title} style={[styles.pendingStep, i < steps.length - 1 && { marginBottom: 14 }]}>
                  <View
                    style={[
                      styles.pendingStepIcon,
                      done && { backgroundColor: colors.success },
                      current && { backgroundColor: colors.amberSoft, borderWidth: 1.5, borderColor: '#E4C07D' },
                      !done && !current && { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    <Icon name={s.icon} size={19} color={done ? colors.inkOnDark : current ? colors.warning : colors.inkMuted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant={current ? 'bodyBold' : 'bodyMedium'} color={done || current ? colors.ink : colors.inkSoft}>
                      {s.title}
                    </AppText>
                    <AppText variant="small" style={{ marginTop: 1 }}>
                      {s.detail}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </Card>

          <Card tone="warm" style={{ marginTop: 14, padding: 16 }}>
            <AppText variant="eyebrow" color={colors.inkSoft}>
              What you told us
            </AppText>
            <AppText variant="h3" style={{ marginTop: 4 }}>
              {p.what}
            </AppText>
            <AppText variant="small" style={{ marginTop: 4 }}>
              {catLabel} · {p.where} · {p.when}
            </AppText>
            <AppText variant="small" style={{ marginTop: 2 }}>
              {p.safe ? 'Everyone is safe' : 'Someone was hurt'} · {p.others}
            </AppText>
            {p.note ? (
              <AppText variant="small" style={{ marginTop: 6 }}>
                Note: {p.note}
              </AppText>
            ) : null}
          </Card>

          <Button
            label="Show my insurance card"
            variant="secondary"
            size="medium"
            icon="card-outline"
            onPress={onCard}
            style={{ marginTop: 16 }}
          />
          <View style={{ height: 22 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 560 },
  scroll: { paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: 26 },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  titleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  attention: {
    backgroundColor: colors.coralSoft,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: '#EAB9A7',
    padding: 18,
    marginTop: 14,
  },
  paidCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverageStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: colors.pineMist,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#D1E1D7',
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginTop: 10,
  },
  sectionTitle: { marginTop: 26, marginBottom: 10 },
  adjusterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  threadDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 14,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 12,
  },
  bubble: {
    maxWidth: '88%',
    flexShrink: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  themBubble: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderBottomLeftRadius: 6,
  },
  youBubble: {
    backgroundColor: colors.pine,
    borderBottomRightRadius: 6,
  },
  msgPhoto: {
    width: 220,
    maxWidth: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
  },
  composerWrap: {},
  attachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 8,
    marginBottom: 9,
  },
  attachThumb: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
  },
  chipRemove: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  attachBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.pineMist,
    borderWidth: 1,
    borderColor: '#CFE0D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.lg,
    paddingHorizontal: 13,
    paddingTop: 11,
    paddingBottom: 10,
    color: colors.ink,
    fontFamily: 'Manrope_400Regular',
    maxHeight: 120,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  tlLeft: {
    width: 28,
    alignItems: 'center',
  },
  tlDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.inkOnDark,
  },
  tlLine: {
    flex: 1,
    width: 3,
    backgroundColor: colors.line,
    marginVertical: 3,
    borderRadius: 2,
  },
  galleryTile: {
    width: 176,
  },
  galleryImg: {
    width: 176,
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  factRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  quoteBox: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
    gap: 9,
  },
  quoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
  quoteDivider: {
    height: 1,
    backgroundColor: colors.line,
  },
  callCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 10,
  },
  pendingStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  pendingStepIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
