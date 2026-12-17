import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { Delivery } from '../../components/Status';
import type { Claim, Message } from '../../data/seed';
import { takePhotos } from '../../lib/camera';
import { apiBase } from '../../lib/env';
import { feedback } from '../../lib/feedback';
import { money, time, when } from '../../lib/format';
import { useSignal } from '../../lib/net';
import { sendMessage } from '../../lib/outbox';
import { photoUri, savePhoto } from '../../lib/photos';
import { getState, markAnswered, needsYou, setState, useStore } from '../../lib/store';
import { markSeen } from '../../lib/sync';
import { fonts, useTheme } from '../../theme';
import { Avatar, Btn, Card, Icon, Pill, Row, Screen, SrOnly, T } from '../../ui';

function imgUri(u: string) {
  if (u.startsWith('/api/')) return apiBase() + u;
  return photoUri(u) ?? u;
}

export default function ClaimScreen() {
  const { id, act } = useLocalSearchParams<{ id: string; act?: string }>();
  const { c } = useTheme();
  const sent = useStore((s) => s.sent[id]);
  const serverId = sent?.serverId ?? id;
  const claim = useStore((s) => s.world.claims.find((x) => x.id === serverId));
  const local = useStore((s) => s.local[id]);
  const scrollRef = useRef<any>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const answered = useStore((s) => s.answered[serverId]);
  useStore((s) => s.answered); // re-render when anything is answered
  const autoActed = useRef(false);
  const actRef = useRef<(() => void) | null>(null);
  // "Take the photo now" on Home: go straight to the camera.
  useEffect(() => {
    if (act === 'photo' && !autoActed.current && claim && claim.waitingOn.action?.kind === 'photo') {
      autoActed.current = true;
      setTimeout(() => actRef.current?.(), 350);
    }
  }, [act, claim?.id]);

  useEffect(() => {
    setState({ currentClaim: serverId });
    return () => setState({ currentClaim: null });
  }, [serverId]);
  const adjCount = claim ? claim.messages.filter((m) => m.from === 'adjuster').length : 0;
  useEffect(() => {
    if (claim) markSeen(claim.id);
  }, [claim?.id, adjCount]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/claims'));

  if (!claim && local) {
    // Filed on this phone, not sent yet.
    return (
      <Screen onBack={back} testID="claim-local">
        <T v="label" color={c.inkSoft}>
          Your claim {when(local.createdAt)}
        </T>
        <T v="display" heading={1}>
          {local.title}
        </T>
        <Delivery clientId={id} big />
        <Card>
          <Line k="Where" v={local.where || 'Not given'} />
          <Line k="When" v={local.whenLabel && !local.whenLabel.includes('T') ? local.whenLabel : when(local.when)} />
          <Line k="Photos" v={local.photos.length ? `${local.photos.length}` : 'None yet'} />
          {local.note ? <Line k="Note" v={local.note} /> : null}
        </Card>
        {local.photos.length ? <Thumbs uris={local.photos.map((p) => photoUri(p)).filter(Boolean) as string[]} onOpen={setViewer} /> : null}
        <LocalExtras clientId={id} onOpen={setViewer} />
        <T v="body" color={c.inkSoft}>
          As soon as it arrives, you’ll see who has it and what happens next, right here.
        </T>
        <Viewer uri={viewer} onClose={() => setViewer(null)} />
      </Screen>
    );
  }

  if (!claim) {
    return (
      <Screen onBack={back}>
        <T v="title" heading={1}>
          We can’t find that claim
        </T>
        <T v="body">It may still be on its way. Check the Claims tab.</T>
        <Btn label="Go to my claims" onPress={() => router.replace('/claims')} />
      </Screen>
    );
  }

  const waitingYou = needsYou(getState(), claim);
  const justAnswered = claim.status === 'open' && claim.waitingOn.who === 'you' && !!answered;

  const sendPhotoForRequest = async () => {
    const uris = await takePhotos(claim.id === 'c-water' ? 'label' : 'generic', claim.waitingOn.text);
    if (!uris.length) return;
    const ids: string[] = [];
    for (const u of uris) ids.push(await savePhoto(u));
    sendMessage({ claimId: claim.id, text: claim.id === 'c-water' ? 'Here’s the label on the old water heater.' : 'Here’s the photo.', photos: ids });
    markAnswered(claim.id);
    feedback('saved');
    setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 300);
  };
  actRef.current = sendPhotoForRequest;

  return (
    <Screen onBack={back} testID="claim-detail" scrollRef={scrollRef}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label" color={c.inkSoft}>
          Claim {claim.number}
        </T>
        {claim.status === 'paid' ? <Pill tone="good" icon="check" label="Paid" /> : waitingYou ? <Pill tone="amber" icon="alert" label="Waiting on you" /> : <Pill tone="pine" label="Open" />}
      </Row>
      <T v="display" heading={1}>
        {claim.title}
      </T>
      <T v="body" color={c.inkSoft}>
        {[claim.where, claim.when && isNaN(Date.parse(claim.when)) ? claim.when : when(claim.incidentAt)].filter(Boolean).join(' · ')}
      </T>
      {sent ? <Delivery clientId={id} /> : null}

      {waitingYou ? (
        <Card tone="amber" testID="claim-needs-you">
          <Row gap={10} style={{ flexWrap: 'nowrap' }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.amber, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="alert" size={24} color={c.amberInk} stroke={2.4} />
            </View>
            <T v="label" style={{ flex: 1 }}>
              {claim.adjuster.first} is waiting on you
            </T>
          </Row>
          <T v="h2">{claim.waitingOn.text}</T>
          {claim.waitingOn.why ? <T v="body">{claim.waitingOn.why}</T> : null}
          {claim.waitingOn.action?.kind === 'photo' ? (
            <Btn testID="needs-you-photo" kind="attention" size="lg" icon="camera" label={claim.waitingOn.action.label} onPress={sendPhotoForRequest} />
          ) : (
            <Btn kind="attention" icon="message" label="Reply" onPress={() => scrollRef.current?.scrollToEnd?.({ animated: true })} />
          )}
          {claim.waitingOn.since ? (
            <T v="small" color={c.inkSoft}>
              Asked {when(claim.waitingOn.since)}
            </T>
          ) : null}
        </Card>
      ) : null}

      {justAnswered ? (
        <Card tone="good" testID="claim-answered">
          <Row gap={10} style={{ flexWrap: 'nowrap' }}>
            <Icon name="check" size={24} color={c.good} stroke={2.6} />
            <T v="bodyBold" style={{ flex: 1 }}>
              Sent to {claim.adjuster.first}. Nothing else needed from you.
            </T>
          </Row>
          <T v="small" color={c.inkSoft}>
            {claim.adjuster.first} will take it from here.
          </T>
        </Card>
      ) : null}

      <Card>
        <T v="label" color={c.inkSoft}>
          Who has it
        </T>
        <Row gap={14} style={{ flexWrap: 'nowrap' }}>
          <Avatar initials={claim.adjuster.initials} tint={claim.adjuster.tint} size={56} />
          <View style={{ flex: 1 }}>
            <T v="h3">{claim.adjuster.name}</T>
            <T v="small" color={c.inkSoft}>
              {claim.adjuster.role}. {claim.adjuster.hours}.
            </T>
          </View>
        </Row>
        <Btn icon="phone" size="md" label={`Call ${claim.adjuster.first}`} onPress={() => Linking.openURL(`tel:${claim.adjuster.phone.replace(/[^0-9]/g, '')}`).catch(() => {})} />
      </Card>

      {claim.status === 'open' && !waitingYou ? (
        <Card tone="alt" testID="claim-next">
          <T v="label" color={c.inkSoft}>
            What happens next
          </T>
          <T v="bodyBold">{claim.nextStep}</T>
          {claim.waitingOn.who === 'us' ? (
            <T v="body" color={c.inkSoft}>
              Waiting on: {claim.waitingOn.text}. {claim.waitingOn.why ?? ''}
            </T>
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: 4 }}>
        <T v="h2" heading={2}>
          Where it’s at
        </T>
        <Timeline claim={claim} />
      </View>

      {claim.money?.length ? (
        <Card>
          <T v="label" color={c.inkSoft}>
            The money
          </T>
          {claim.money.map((m, i) => (
            <Row key={i} style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T v={i === claim.money!.length - 1 ? 'bodyBold' : 'body'}>{m.label}</T>
                <T v="small" color={c.inkSoft}>
                  {m.detail}
                </T>
              </View>
              <T v={i === claim.money!.length - 1 ? 'h3' : 'bodyBold'}>{money(m.amount, false)}</T>
            </Row>
          ))}
        </Card>
      ) : null}

      <Thread claim={claim} onOpen={setViewer} />
      <Composer claim={claim} onSent={() => setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 250)} />
      <Viewer uri={viewer} onClose={() => setViewer(null)} />
    </Screen>
  );
}

/** Photos added to a claim that hasn't gone yet: they wait too, and follow it. */
function LocalExtras({ clientId, onOpen }: { clientId: string; onOpen: (u: string) => void }) {
  const { c } = useTheme();
  const extra = useStore((s) => s.outbox.filter((i) => i.kind === 'message' && i.claimClientId === clientId));
  const local = useStore((s) => s.local[clientId]);
  const add = async () => {
    const uris = await takePhotos(local?.policyId === 'car' ? 'car' : local?.category === 'home-water' ? 'house-water' : 'generic', 'More photos');
    if (!uris.length) return;
    const ids: string[] = [];
    for (const u of uris) ids.push(await savePhoto(u));
    sendMessage({ claimClientId: clientId, text: 'More photos.', photos: ids });
    feedback('saved');
  };
  const n = extra.reduce((a, i) => a + (i.photos?.length ?? 0), 0);
  return (
    <View style={{ gap: 10 }}>
      {n ? (
        <>
          <T v="bodyBold">
            {n} more photo{n > 1 ? 's' : ''}, waiting with it
          </T>
          <Thumbs uris={extra.flatMap((i) => i.photos ?? []).map((p) => photoUri(p)).filter(Boolean) as string[]} onOpen={onOpen} size={88} />
        </>
      ) : null}
      <Btn icon="camera" label="Add more photos" onPress={add} testID="local-add-photos" />
      <T v="small" color={c.inkSoft}>
        They wait on this phone too, and go right after the claim.
      </T>
    </View>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  const { c } = useTheme();
  return (
    <View>
      <T v="small" color={c.inkSoft}>
        {k}
      </T>
      <T v="bodyBold">{v}</T>
    </View>
  );
}

function Timeline({ claim }: { claim: Claim }) {
  const { c } = useTheme();
  return (
    <View>
      {claim.stages.map((s, i) => {
        const last = i === claim.stages.length - 1;
        const dot = s.state === 'done' ? c.good : s.state === 'current' ? (claim.waitingOn.who === 'you' ? c.amber : c.buoy) : c.line;
        return (
          <View key={s.key} style={{ flexDirection: 'row', gap: 14 }} aria-label={`${s.title}. ${s.state === 'done' ? 'Done' : s.state === 'current' ? 'Now' : 'Later'}. ${s.detail}`}>
            <View style={{ alignItems: 'center', width: 32 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: s.state === 'next' ? c.bg : dot,
                  borderWidth: 3,
                  borderColor: dot,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 2,
                }}>
                {s.state === 'done' ? <Icon name="check" size={18} color={c.bg} stroke={3.2} /> : s.state === 'current' ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.bg }} /> : null}
              </View>
              {!last ? <View style={{ width: 3, flex: 1, minHeight: 18, backgroundColor: s.state === 'done' ? c.good : c.line }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 18 }}>
              <Row gap={8}>
                <SrOnly>{s.state === 'done' ? 'Done:' : s.state === 'current' ? 'Now:' : 'Still to come:'}</SrOnly>
                <T v={s.state === 'current' ? 'h3' : 'bodyBold'} color={s.state === 'next' ? c.inkSoft : c.ink}>
                  {s.title}
                </T>
                {s.state === 'current' ? (
                  <View aria-hidden>
                    <Pill tone={claim.waitingOn.who === 'you' ? 'amber' : 'pine'} label="Now" />
                  </View>
                ) : null}
              </Row>
              <T v="small" color={c.inkSoft}>
                {s.detail}
                {s.date ? ` ${when(s.date).replace(/^today/, 'Today').replace(/^yesterday/, 'Yesterday')}.` : ''}
              </T>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Thumbs({ uris, onOpen, size = 116 }: { uris: string[]; onOpen: (u: string) => void; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {uris.map((u, i) => (
        <Pressable key={i} role="button" aria-label={`Open photo ${i + 1}`} onPress={() => onOpen(u)} style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
          <Image source={{ uri: u }} style={{ width: size, height: size }} resizeMode="cover" />
        </Pressable>
      ))}
    </View>
  );
}

function Viewer({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable role="button" aria-label="Close photo" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
        {uri ? <Image source={{ uri }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
        <View style={{ position: 'absolute', top: 40, right: 20, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="x" size={28} color="#fff" />
          <T v="bodyBold" color="#fff">
            Close
          </T>
        </View>
      </Pressable>
    </Modal>
  );
}

function Bubble({ m, claim, onOpen, pending }: { m: Message; claim: Claim; onOpen: (u: string) => void; pending?: 'kept' | 'sending' }) {
  const { c } = useTheme();
  if (m.from === 'system') {
    return (
      <View style={{ alignItems: 'center', paddingVertical: 4 }}>
        <T v="small" color={c.inkSoft} center>
          {m.text}
        </T>
      </View>
    );
  }
  const mine = m.from === 'you';
  const meta = pending === 'kept' ? 'You · Waiting on this phone, sends when there’s signal' : pending === 'sending' ? 'You · Sending…' : `${mine ? 'You' : claim.adjuster.first}, ${when(m.at)}${mine ? ' · Sent ✓' : ''}`;
  return (
    <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 4 }} testID={mine ? 'msg-you' : 'msg-adjuster'}>
      <Row gap={6} style={{ marginHorizontal: mine ? 4 : 48, flexWrap: 'nowrap' }}>
        {pending ? <Icon name="clock" size={16} color={c.inkSoft} /> : null}
        <T v="small" color={c.inkSoft} style={{ flexShrink: 1 }}>
          {meta}
        </T>
      </Row>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', maxWidth: '92%', opacity: pending ? 0.6 : 1 }}>
        {!mine ? <Avatar initials={claim.adjuster.initials} tint={claim.adjuster.tint} size={36} /> : null}
        <View
          style={{
            flexShrink: 1,
            backgroundColor: mine ? c.pine : c.surface,
            borderWidth: mine && !pending ? 0 : 1,
            borderStyle: pending ? 'dashed' : 'solid',
            borderColor: pending ? c.pineInk : c.line,
            borderRadius: 20,
            borderTopRightRadius: mine ? 6 : 20,
            borderTopLeftRadius: mine ? 20 : 6,
            padding: 14,
            gap: 8,
          }}>
          {m.text ? <T v="body" color={mine ? c.pineInk : c.ink}>{m.text}</T> : null}
          {m.photos?.length ? <Thumbs uris={m.photos.map((p) => imgUri(p.url))} onOpen={onOpen} size={104} /> : null}
        </View>
      </View>
    </View>
  );
}

function Thread({ claim, onOpen }: { claim: Claim; onOpen: (u: string) => void }) {
  const { c } = useTheme();
  const pending = useStore((s) => s.outbox.filter((i) => i.kind === 'message' && (i.claimId === claim.id || (i.claimClientId && s.sent[i.claimClientId]?.serverId === claim.id))));
  const sendingId = useStore((s) => s.sending);
  return (
    <View style={{ gap: 14 }} testID="thread">
      <T v="h2" heading={2}>
        Messages with {claim.adjuster.first}
      </T>
      {claim.messages.map((m) => (
        <Bubble key={m.id} m={m} claim={claim} onOpen={onOpen} />
      ))}
      {pending.map((p) => (
        <Bubble
          key={p.id}
          m={{ id: p.id, from: 'you', text: p.text ?? '', at: p.createdAt, photos: (p.photos ?? []).map((ph) => ({ id: ph, url: ph })) }}
          claim={claim}
          onOpen={onOpen}
          pending={sendingId === p.id ? 'sending' : 'kept'}
        />
      ))}
      {claim.messages.length === 0 && pending.length === 0 ? (
        <T v="body" color={c.inkSoft}>
          No messages yet.
        </T>
      ) : null}
    </View>
  );
}

function Composer({ claim, onSent }: { claim: Claim; onSent: () => void }) {
  const { c, scale } = useTheme();
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [focus, setFocus] = useState(false);
  const sig = useSignal();
  const send = () => {
    if (!text.trim() && !photos.length) return;
    sendMessage({ claimId: claim.id, text: text.trim(), photos });
    feedback('saved');
    setText('');
    setPhotos([]);
    onSent();
  };
  return (
    <Card testID="composer">
      <T v="bodyBold">Write to {claim.adjuster.first}</T>
      <TextInput
        testID="composer-input"
        aria-label={`Message to ${claim.adjuster.first}`}
        value={text}
        onChangeText={setText}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        placeholder="Type a message"
        placeholderTextColor={c.inkSoft}
        multiline
        style={[
          {
            minHeight: 80,
            borderWidth: focus ? 3 : 2,
            borderColor: focus ? c.pine : c.line,
            borderRadius: 14,
            padding: 12,
            color: c.ink,
            backgroundColor: c.bg,
            fontFamily: fonts.body,
            fontSize: Math.round(19 * scale),
            textAlignVertical: 'top',
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
        ]}
      />
      {photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((id, i) => (
            <View key={id} style={{ width: 80, height: 80, borderRadius: 12, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
              <Image source={{ uri: photoUri(id) ?? undefined }} style={{ width: 80, height: 80 }} accessibilityLabel={`Photo ${i + 1} to send`} />
              <Pressable
                role="button"
                aria-label={`Remove photo ${i + 1}`}
                onPress={() => setPhotos((p) => p.filter((x) => x !== id))}
                style={{ position: 'absolute', top: 0, right: 0, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="x" size={20} color="#fff" stroke={2.6} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <Row gap={10} style={{ flexWrap: 'nowrap' }}>
        <Btn
          size="md"
          icon="camera"
          label="Photo"
          a11yLabel="Add a photo"
          onPress={async () => {
            const uris = await takePhotos('generic');
            const ids: string[] = [];
            for (const u of uris) ids.push(await savePhoto(u));
            setPhotos((p) => [...p, ...ids]);
          }}
        />
        <Btn testID="composer-send" style={{ flex: 1 }} size="md" kind="pine" icon="send" label="Send" disabled={!text.trim() && !photos.length} onPress={send} />
      </Row>
      {sig !== 'online' ? (
        <T v="small" color={c.inkSoft}>
          No signal: your message waits on this phone and goes by itself.
        </T>
      ) : null}
    </Card>
  );
}
