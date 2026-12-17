import React, { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate, fmtDateTime, money, timeAgo } from '@/lib/theme';
import { Banner, Btn, Card, SectionLabel, StatusPill } from '@/components/ui';
import { pickPhotos } from '@/lib/photos';
import type { Claim, Photo } from '@/lib/types';

type StepState = 'done' | 'current' | 'pending';

function TimelineRow({
  state,
  title,
  sub,
  last,
}: {
  state: StepState;
  title: string;
  sub?: string;
  last?: boolean;
}) {
  const { fs } = useStore();
  const color = state === 'done' ? C.moss : state === 'current' ? C.marigoldDeep : C.line;
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <View
          style={{
            width: fs(26),
            height: fs(26),
            borderRadius: 13,
            backgroundColor: state === 'pending' ? C.cardAlt : color,
            borderWidth: state === 'current' ? 3 : 0,
            borderColor: state === 'current' ? C.marigold : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {state === 'done' ? (
            <MaterialCommunityIcons name="check" size={fs(15)} color={C.cream} />
          ) : state === 'current' ? (
            <MaterialCommunityIcons name="circle-medium" size={fs(12)} color={C.cream} />
          ) : (
            <MaterialCommunityIcons name="clock-outline" size={fs(14)} color={C.inkFaint} />
          )}
        </View>
        {!last ? (
          <View style={{ width: 2, flexGrow: 1, backgroundColor: C.line, marginVertical: 2 }} />
        ) : null}
      </View>
      <View style={{ paddingBottom: last ? 0 : 16, flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontSize: fs(15.5),
            fontWeight: state === 'pending' ? '600' : '800',
            color: state === 'pending' ? C.inkFaint : C.ink,
          }}
        >
          {title}
        </Text>
        {sub ? (
          <Text style={{ fontSize: fs(13.5), color: C.inkSoft, marginTop: 1 }}>{sub}</Text>
        ) : null}
      </View>
    </View>
  );
}

function timelineFor(claim: Claim): { state: StepState; title: string; sub?: string }[] {
  const sent = claim.localStatus === 'sent' || !!claim.serverStatus;
  const server = claim.serverStatus;
  const steps: { state: StepState; title: string; sub?: string }[] = [];

  steps.push({
    state: 'done',
    title: 'Reported',
    sub: fmtDateTime(claim.createdAt),
  });
  steps.push({
    state: sent ? 'done' : claim.localStatus === 'sending' ? 'current' : 'pending',
    title: sent ? 'Received by Harbor & Pine' : 'Sending when there\'s signal',
    sub: sent ? undefined : 'Saved on this phone — it sends itself once, automatically.',
  });

  if (server === 'waiting_you') {
    steps.push({ state: 'done', title: 'Dana has it', sub: 'Reviewed your report' });
    steps.push({
      state: 'current',
      title: `Waiting on you: ${claim.waitingOn?.what || 'something'}`,
      sub: claim.waitingOn?.detail,
    });
  } else if (server === 'closed') {
    steps.push({ state: 'done', title: 'Dana has it', sub: 'Reviewed your report' });
    steps.push({ state: 'done', title: 'Inspection & repair', sub: 'Handled' });
    steps.push({
      state: 'done',
      title: claim.amountPaid ? `Paid — ${money(claim.amountPaid)}` : 'Paid & closed',
      sub: claim.closedAt ? fmtDate(claim.closedAt) : undefined,
    });
  } else {
    steps.push({
      state: server === 'adjuster' || server === 'received' ? 'current' : 'pending',
      title: server === 'adjuster' ? 'Dana has it' : 'An adjuster picks it up',
      sub: server === 'adjuster' ? 'You can message her right here.' : undefined,
    });
    steps.push({ state: 'pending', title: 'Inspection & repair' });
    steps.push({ state: 'pending', title: 'Paid' });
  }
  return steps;
}

export default function ClaimDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { fs, claims, sendMessage, sendNow, data } = useStore();
  const claim = claims.find((c) => c.id === id);
  const [msg, setMsg] = useState('');
  const [attach, setAttach] = useState<Photo[]>([]);
  const [sending, setSending] = useState(false);

  const timeline = useMemo(() => (claim ? timelineFor(claim) : []), [claim]);

  if (!claim) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper, padding: 20 }}>
        <Text style={[T.h1(fs)]}>Claim not found</Text>
        <Text style={[T.small(fs), { marginTop: 8 }]}>
          It may have been cleared. If you reported something, check your claims list.
        </Text>
        <View style={{ marginTop: 16 }}>
          <Btn label="Back" kind="secondary" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  const doSend = async () => {
    const text = msg.trim();
    if (!text && attach.length === 0) return;
    setSending(true);
    await sendMessage(claim.id, text || 'Photos', attach);
    setMsg('');
    setAttach([]);
    setSending(false);
  };

  const addPhotos = async () => {
    const photos = await pickPhotos();
    if (photos.length) setAttach((prev) => [...prev, ...photos].slice(0, 3));
  };

  const sendRequestedPhotos = async () => {
    const photos = await pickPhotos();
    if (!photos.length) return;
    await sendMessage(claim.id, 'Here are the photos you asked for.', photos);
  };

  const adjuster = claim.adjuster || data.adjuster;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, gap: 10 }}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: C.card,
              borderWidth: 1.5,
              borderColor: C.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="arrow-left" size={fs(22)} color={C.ink} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: fs(13), color: C.inkFaint, fontWeight: '700' }}>{claim.ref}</Text>
            <Text style={{ fontSize: fs(17), fontWeight: '800', color: C.ink }} numberOfLines={1}>
              {claim.what}
            </Text>
          </View>
          <StatusPill claim={claim} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
          {claim.serverStatus === 'waiting_you' ? (
            <View style={{ marginBottom: 14 }}>
              <Banner
                tone="amber"
                icon="alert-circle"
                title={`Dana is waiting on you: ${claim.waitingOn?.what}`}
                body={claim.waitingOn?.detail}
                actionLabel="Add photos"
                onAction={sendRequestedPhotos}
                nativeID="film-add-photos"
              />
            </View>
          ) : null}

          {claim.localStatus === 'queued' ? (
            <View style={{ marginBottom: 14 }}>
              <Banner
                tone="marigold"
                icon="cellphone"
                title="Not sent yet — saved on this phone"
                body="It will send itself the moment there's signal. Nothing is lost, even if you close the app."
                actionLabel="Send now"
                onAction={() => sendNow(claim.id)}
              />
            </View>
          ) : null}
          {claim.localStatus === 'sending' ? (
            <View style={{ marginBottom: 14 }}>
              <Banner tone="lake" icon="cloud-upload" title="Sending…" body="Hang tight — this takes a moment." />
            </View>
          ) : null}

          <Card style={{ marginBottom: 14 }}>
            <SectionLabel>Where it's at</SectionLabel>
            {timeline.map((s, i) => (
              <TimelineRow key={i} {...s} last={i === timeline.length - 1} />
            ))}
          </Card>

          <Card style={{ marginBottom: 14 }}>
            <SectionLabel>What you told us</SectionLabel>
            <FactRow icon="label" label="What" value={claim.what} />
            <FactRow icon="calendar-clock" label="When" value={claim.whenLabel ? `${claim.whenLabel} (${fmtDate(claim.when)})` : fmtDate(claim.when)} />
            <FactRow icon="map-marker" label="Where" value={claim.where} />
            <FactRow
              icon={claim.safety === 'safe' ? 'check-circle' : 'ambulance'}
              label="Everyone safe?"
              value={claim.safety === 'safe' ? 'Yes' : claim.safety === 'help' ? 'Needed help — flagged urgent' : 'Not sure'}
            />
            {claim.people.length ? <FactRow icon="account-group" label="Involved" value={claim.people.join(', ')} /> : null}
            {claim.note ? <FactRow icon="note-text" label="Note" value={claim.note} /> : null}
            {claim.photos.length ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {claim.photos.map((p) => (
                  <View
                    key={p.id}
                    style={{
                      width: 76,
                      height: 76,
                      borderRadius: 12,
                      overflow: 'hidden',
                      backgroundColor: C.cardAlt,
                    }}
                  >
                    {/* eslint-disable-next-line @typescript-eslint/no-var-requires */}
                    <ImageCompat uri={p.uri} />
                  </View>
                ))}
              </View>
            ) : null}
          </Card>

          <Card style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: fs(46),
                  height: fs(46),
                  borderRadius: 23,
                  backgroundColor: C.pine,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: C.cream, fontWeight: '800', fontSize: fs(16), fontFamily: F.display }}>
                  {adjuster.initials}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={T.bodyBold(fs)}>{adjuster.name}</Text>
                <Text style={[T.small(fs)]}>
                  {adjuster.title} · {data.adjuster.office}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Call ${adjuster.name}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 8 })}
              >
                <MaterialCommunityIcons name="phone" size={fs(24)} color={C.pine} />
              </Pressable>
            </View>
          </Card>

          <SectionLabel>Messages with Dana</SectionLabel>
          <View style={{ gap: 10, marginTop: 8 }}>
            {claim.messages.length === 0 ? (
              <Card>
                <Text style={[T.small(fs)]}>
                  {claim.localStatus === 'sent' || claim.serverStatus
                    ? 'No messages yet. Dana usually writes within the hour.'
                    : 'Messages you write now will send with your claim once there\'s signal.'}
                </Text>
              </Card>
            ) : null}
            {claim.messages.map((m) => {
              if (m.from === 'system') {
                return (
                  <View key={m.id} style={{ alignItems: 'center', paddingVertical: 4 }}>
                    <Text style={{ fontSize: fs(12.5), color: C.inkFaint }}>{m.text}</Text>
                  </View>
                );
              }
              const mine = m.from === 'customer';
              return (
                <View
                  key={m.id}
                  style={{
                    flexDirection: 'row',
                    justifyContent: mine ? 'flex-end' : 'flex-start',
                  }}
                >
                  {!mine ? (
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: C.pine,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 8,
                        marginTop: 2,
                      }}
                    >
                      <Text style={{ color: C.cream, fontSize: fs(11), fontWeight: '800' }}>
                        {adjuster.initials}
                      </Text>
                    </View>
                  ) : null}
                  <View
                    style={{
                      maxWidth: '78%',
                      backgroundColor: mine ? C.pine : C.card,
                      borderWidth: mine ? 0 : 1.5,
                      borderColor: C.line,
                      borderRadius: 16,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: fs(15), color: mine ? C.cream : C.ink, lineHeight: fs(22) }}>
                      {m.text}
                    </Text>
                    {m.photos?.length ? (
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                        {m.photos.map((p) => (
                          <View key={p.id} style={{ width: 64, height: 64, borderRadius: 10, overflow: 'hidden' }}>
                            <ImageCompat uri={p.uri} />
                          </View>
                        ))}
                      </View>
                    ) : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                      <Text style={{ fontSize: fs(11.5), color: mine ? 'rgba(244,238,223,0.7)' : C.inkFaint }}>
                        {timeAgo(m.at)}
                      </Text>
                      {mine && m.localStatus === 'queued' ? (
                        <MaterialCommunityIcons name="clock-outline" size={fs(13)} color="rgba(244,238,223,0.8)" />
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 8,
            padding: 12,
            paddingBottom: Platform.OS === 'web' ? 12 : 20,
            backgroundColor: C.card,
            borderTopWidth: 1.5,
            borderTopColor: C.line,
          }}
        >
          <Pressable
            onPress={addPhotos}
            accessibilityRole="button"
            accessibilityLabel="Attach a photo"
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: C.cardAlt,
              borderWidth: 1.5,
              borderColor: C.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="camera-plus-outline" size={fs(22)} color={C.ink} />
          </Pressable>
          {attach.length ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {attach.map((p) => (
                <View key={p.id} style={{ width: 40, height: 40, borderRadius: 8, overflow: 'hidden' }}>
                  <ImageCompat uri={p.uri} />
                </View>
              ))}
            </View>
          ) : null}
          <TextInput
            value={msg}
            onChangeText={setMsg}
            placeholder="Message Dana…"
            placeholderTextColor={C.inkFaint}
            multiline
            accessibilityLabel="Message Dana"
            style={{
              flexGrow: 1,
              minHeight: 48,
              maxHeight: 120,
              backgroundColor: C.paper,
              borderWidth: 1.5,
              borderColor: C.line,
              borderRadius: 16,
              paddingHorizontal: 14,
              paddingVertical: 10,
              fontSize: fs(15.5),
              color: C.ink,
            }}
          />
          <Pressable
            onPress={doSend}
            disabled={sending}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: C.pine,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed || sending ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="send" size={fs(20)} color={C.cream} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function FactRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  value: string;
}) {
  const { fs } = useStore();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
      <MaterialCommunityIcons name={icon} size={fs(18)} color={C.inkSoft} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: fs(12.5), color: C.inkFaint, fontWeight: '700', letterSpacing: 0.6 }}>
          {label.toUpperCase()}
        </Text>
        <Text style={{ fontSize: fs(15.5), color: C.ink, marginTop: 1 }}>{value}</Text>
      </View>
    </View>
  );
}

// react-native Image, but tolerant of data: URIs on web and file URIs on native.
function ImageCompat({ uri }: { uri: string }) {
  return <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel="Attached photo" />;
}