/**
 * Where is my claim? Two views of one claim:
 *  "Where it is": what happened, what happens next, who has it, what they are waiting for.
 *  "Messages": the thread with the adjuster, photos included.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Claim, Message } from '../../../shared/types';
import { findClaimView, hurry, isFilm, keepPhoto, LocalPhoto, PendingMessage, sendMessage, useStore } from '../../lib/store';
import { pickPhotos, takePhotos } from '../../lib/camera';
import { dateMedium, money, timeOf, whenWords, dayWords } from '../../lib/format';
import { radius, useColors, useTextScale } from '../../theme';
import { announce, BackButton, Btn, Card, Fact, Line, Press, Screen, T } from '../../ui/kit';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/icons';
import { CallButton, LocalThumb, POLICY_WORD, RemoteThumb, SendStatus } from '../../ui/parts';
import { othersWords } from '../report/index';
import { toast } from '../../ui/Toast';

type Tab = 'status' | 'messages';

export default function ClaimScreen() {
  const c = useColors();
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const view = useStore((s) => findClaimView(s, String(id)));
  const pendingAll = useStore((s) => s.pendingMessages);
  const sendingIds = useStore((s) => s.sending);
  const online = useStore((s) => s.net.online);
  const company = useStore((s) => s.account.company);
  const [tab, setTab] = useState<Tab>(tabParam === 'messages' ? 'messages' : 'status');
  const [text, setText] = useState('');
  const [attach, setAttach] = useState<LocalPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<any>(null);
  const input = useRef<any>(null);
  const tabMsgRef = useRef<any>(null);
  const { stacked, tight } = useTextScale();

  // Check in with the company more often while a claim is open.
  useEffect(() => {
    hurry(60000);
    const t = setInterval(() => hurry(60000), 30000);
    return () => clearInterval(t);
  }, []);

  const claim = view?.claim;
  const pending = useMemo(() => pendingAll.filter((m) => view && (m.claimKey === view.key || m.claimKey === claim?.id)), [pendingAll, view, claim?.id]);
  const count = (claim?.messages.length ?? 0) + pending.length;

  // "Where it is" opens at its top line (and stays put when news arrives)...
  useEffect(() => {
    if (tab !== 'messages') scroll.current?.scrollTo?.({ y: 0, animated: false });
  }, [tab]);
  // ...and when the keyboard comes up, the box being typed in stays in view.
  useEffect(() => {
    if (tab !== 'messages' || Platform.OS === 'web') return;
    const k = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => k.remove();
  }, [tab]);
  // Messages keeps the newest message in view.
  useEffect(() => {
    if (tab !== 'messages') return;
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [tab, count]);

  if (!view) {
    return (
      <Screen title="We can't find that claim" back>
        <T>It may have been filed from another phone. Call us and we&apos;ll look it up.</T>
        <CallButton phone={company.claimsPhone} label="Call Harbor & Pine" />
      </Screen>
    );
  }

  const key = claim?.id ?? view.key;
  const scene = view.policyId === 'auto' ? 'car' : view.policyId === 'home' ? 'home' : view.policyId === 'boat' ? 'boat' : 'other';

  const post = async (body: string, photos: LocalPhoto[], askId?: string) => {
    if (!body.trim() && !photos.length) return;
    setBusy(true);
    await sendMessage(key, body.trim(), photos, askId);
    setBusy(false);
    setText('');
    setAttach([]);
    setTab('messages');
    announce(online === false ? 'Message saved. It will send when the signal is back.' : 'Message sent.');
    if (Platform.OS === 'web' && !isFilm) setTimeout(() => tabMsgRef.current?.focus?.(), 250);
  };

  const addPhoto = async (kind: 'camera' | 'library', sceneHint: any = scene): Promise<LocalPhoto[]> => {
    let shots = kind === 'camera' ? await takePhotos(sceneHint) : await pickPhotos();
    if (shots === null) {
      // No camera, or not allowed: say so, and go straight to the photos already on the phone.
      toast({ icon: 'camera', tone: 'warn', title: 'The camera could not be opened', detail: 'Choose a photo from this phone instead.' });
      shots = await pickPhotos();
    }
    if (!shots.length) return [];
    const kept: LocalPhoto[] = [];
    for (const s of shots) kept.push(await keepPhoto(s.dataUrl, s.alt));
    return kept;
  };

  const ask = claim?.waitingOn === 'you' ? claim.ask : undefined;
  const askAlreadyAnswered = ask && pending.some((m) => m.askId === ask.id);
  const lastAdjusterMsg = claim ? [...claim.messages].reverse().find((m) => m.from === 'adjuster') : undefined;
  const adj = claim?.adjuster;

  const tabs = (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, backgroundColor: c.primarySoft, borderRadius: radius.l, padding: 6 }}>
      {(
        [
          { id: 'status', label: 'Where it is', icon: 'pin' },
          { id: 'messages', label: `Messages${count ? ` (${count})` : ''}`, icon: 'chat' },
        ] as const
      ).map((t) => {
        const on = tab === t.id;
        return (
          <Press
            key={t.id}
            testID={`tab-${t.id}`}
            role="tab"
            selected={on}
            onPress={() => setTab(t.id)}
            label={t.label}
            pressRef={t.id === 'messages' ? tabMsgRef : undefined}
            style={{ flexGrow: 1, flexBasis: tight ? '100%' : '45%', minHeight: 54, borderRadius: radius.m, backgroundColor: on ? c.raised : 'transparent', borderWidth: on ? 2 : 0, borderColor: c.text, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingVertical: 6 }}
          >
            <View style={{ flexShrink: 0 }}>
              <Icon name={t.icon} size={22} color={c.text} />
            </View>
            <T v="bold" style={{ flexShrink: 1 }}>
              {t.label}
            </T>
          </Press>
        );
      })}
    </View>
  );

  const composer =
    tab === 'messages' ? (
      <View style={{ gap: 10 }}>
        {attach.length ? (
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', paddingTop: 6 }}>
            {attach.map((p, i) => (
              <LocalThumb key={p.id} photo={p} index={i} size={72} onRemove={() => setAttach(attach.filter((x) => x.id !== p.id))} />
            ))}
          </View>
        ) : null}
        <Field inputRef={input} testID="message-text" label={adj ? `Write to ${adj.firstName}` : 'Write a message'} value={text} onChangeText={setText} placeholder="Type here" multiline style={{ minHeight: 60 }} />
        <View style={{ flexDirection: stacked ? 'column-reverse' : 'row', gap: 10 }}>
          <Btn testID="message-photo" kind="outline" icon="camera" label={stacked ? 'Add a photo' : 'Photo'} a11yLabel="Add a photo to the message" onPress={async () => setAttach([...attach, ...(await addPhoto('camera'))])} style={stacked ? undefined : { flex: 1 }} />
          <Btn testID="message-send" kind="accent" icon="send" label="Send" busy={busy} disabled={!text.trim() && !attach.length} onPress={() => post(text, attach, ask && !askAlreadyAnswered ? ask.id : undefined)} style={stacked ? undefined : { flex: 1.4 }} />
        </View>
      </View>
    ) : undefined;

  return (
    <Screen
      testID="claim-screen"
      scrollRef={scroll}
      sticky={
        <>
          <View style={{ flexDirection: 'row' }}>
            <BackButton />
          </View>
          {tabs}
        </>
      }
      title={view.title}
      eyebrow={`${POLICY_WORD[view.policyId]} claim${claim ? ' · ' + claim.id : ''}`}
      footer={composer}
    >

      {tab === 'status' ? (
        <>
          {view.local && (view.sendState !== 'sent' || !claim) ? <SendStatus view={view} testID={`claim-send-${view.sendState}`} /> : null}

          {ask && !askAlreadyAnswered ? (
            <View testID="ask" style={{ backgroundColor: c.ember, borderRadius: radius.l, padding: 18, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Icon name="hourglass" size={26} color={c.onEmber} strokeWidth={2.4} />
                <T v="bold" color={c.onEmber} style={{ flex: 1 }}>
                  {adj?.firstName ?? 'Your adjuster'} is waiting for you
                </T>
              </View>
              <T v="title" heading={2} color={c.onEmber}>
                {ask.title}
              </T>
              {ask.kind === 'reply' && lastAdjusterMsg ? (
                <View style={{ backgroundColor: '#FFF8F2', borderRadius: radius.m, padding: 14, gap: 4 }} accessible accessibilityLabel={`${lastAdjusterMsg.name} wrote: ${lastAdjusterMsg.text}`}>
                  <T v="smallBold" color="#8A2C17" testID="ask-from">
                    {lastAdjusterMsg.name}, {timeOf(lastAdjusterMsg.at)}
                  </T>
                  <T color="#17211B" testID="ask-message">
                    {lastAdjusterMsg.text}
                  </T>
                </View>
              ) : (
                <T color={c.onEmber}>{ask.detail}</T>
              )}
              {ask.kind === 'photo' ? (
                <View style={{ gap: 10 }}>
                  <AskButton
                    testID="ask-take"
                    icon="camera"
                    label="Take the photo now"
                    onPress={async () => {
                      const kept = await addPhoto('camera', 'paper');
                      if (kept.length) await post('Here is the photo you asked for.', kept, ask.id);
                    }}
                  />
                  <AskButton
                    testID="ask-pick"
                    icon="image"
                    label="Choose it from this phone"
                    quiet
                    onPress={async () => {
                      const kept = await addPhoto('library');
                      if (kept.length) await post('Here is the photo you asked for.', kept, ask.id);
                    }}
                  />
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {(ask.quickReplies ?? []).map((q, i) => (
                    <AskButton key={q} testID={`ask-reply-${i}`} label={q} onPress={() => post(q, [], ask.id)} />
                  ))}
                  <AskButton
                    testID="ask-write"
                    icon="pencil"
                    label="Write my own answer"
                    quiet
                    onPress={() => {
                      setTab('messages');
                      setTimeout(() => input.current?.focus?.(), 350);
                    }}
                  />
                </View>
              )}
            </View>
          ) : null}

          {claim ? (
            <>
              <Card testID="status-card" style={{ gap: 14 }}>
                <View style={{ gap: 4 }} {...(Platform.OS === 'web' ? ({ 'aria-live': 'polite' } as any) : { accessibilityLiveRegion: 'polite' })}>
                  <T v="smallBold" soft heading={3}>
                    Where it is now
                  </T>
                  <T v="heading" testID="status-line">
                    {askAlreadyAnswered ? (online === false ? 'Your answer is saved on this phone. It goes when the signal is back.' : 'Your answer is on its way.') : claim.statusLine}
                  </T>
                </View>
                <Line />
                <View style={{ gap: 4 }}>
                  <T v="smallBold" soft heading={3}>
                    What happens next
                  </T>
                  <T testID="next-line">{claim.nextLine}</T>
                </View>
                <Line />
                <View style={{ gap: 4 }}>
                  <T v="smallBold" soft heading={3}>
                    What we are waiting for
                  </T>
                  <T v="bold" color={claim.waitingOn === 'you' && !askAlreadyAnswered ? c.emberText : c.text} testID="waiting-on">
                    {claim.waitingOn === 'you' && !askAlreadyAnswered
                      ? `You: ${ask?.title ?? 'a reply'}`
                      : claim.waitingOn === 'us' || askAlreadyAnswered
                        ? `Nothing from you. ${adj ? adj.firstName + ' is' : 'We are'} working on it.`
                        : 'Nothing. This claim is finished.'}
                  </T>
                </View>
                <Line />
                <View style={{ gap: 8 }}>
                  <T v="smallBold" soft heading={3}>
                    {claim.status === 'paid' || claim.status === 'closed' ? 'Who handled it' : 'Who has it'}
                  </T>
                  {adj ? (
                    <>
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...(Platform.OS === 'web' ? ({ 'aria-hidden': true } as any) : {})}>
                          <T v="bold" color={c.onPrimary}>
                            {adj.name
                              .split(' ')
                              .map((w) => w[0])
                              .join('')}
                          </T>
                        </View>
                        <View style={{ flex: 1 }}>
                          <T v="bold" testID="adjuster-name">
                            {adj.name}
                          </T>
                          <T v="small" soft>
                            Your adjuster · {adj.hours}
                          </T>
                        </View>
                      </View>
                      <Btn testID="open-messages" kind="solid" icon="chat" label={`Message ${adj.firstName}`} onPress={() => setTab('messages')} />
                      <CallButton phone={adj.phone} label={`Call ${adj.firstName}`} sub={adj.phone} />
                    </>
                  ) : (
                    <T>Harbor & Pine&apos;s claims desk. An adjuster will be named in a few minutes.</T>
                  )}
                </View>
              </Card>

              {claim.deductible != null || claim.payout ? (
                <Card testID="money-card">
                  <T v="heading" heading={2}>
                    The money
                  </T>
                  {claim.payout?.estimate != null ? <Fact label="Cost of the repair" value={money(claim.payout.estimate)} /> : null}
                  {claim.deductible != null ? <Fact label="Your part of the cost" value={money(claim.deductible)} /> : null}
                  {claim.payout ? <Fact strong label={claim.payout.paidOn ? `We paid, ${dateMedium(claim.payout.paidOn)}` : 'We pay'} value={money(claim.payout.amount)} /> : null}
                  {claim.payout ? (
                    <T v="small" soft>
                      {claim.payout.paidOn ? 'Sent to' : 'Goes to'}: {claim.payout.method}
                    </T>
                  ) : null}
                </Card>
              ) : null}

              <Card testID="timeline">
                <T v="heading" heading={2}>
                  What has happened so far
                </T>
                <View style={{ gap: 0 }} {...(Platform.OS === 'web' ? ({ role: 'list' } as any) : {})}>
                  {[...claim.timeline].reverse().map((e, i, arr) => (
                    <View key={e.id} style={{ flexDirection: 'row', gap: 12 }} accessible accessibilityLabel={`${whenWords(e.at)}: ${e.title}. ${e.detail ?? ''}`} {...(Platform.OS === 'web' ? ({ role: 'listitem' } as any) : {})}>
                      <View style={{ alignItems: 'center', width: 18 }}>
                        <View style={{ width: 14, height: 14, borderRadius: 7, marginTop: 6, backgroundColor: i === 0 ? c.accent : c.lineStrong, borderWidth: 2, borderColor: i === 0 ? c.text : c.lineStrong }} />
                        {i < arr.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: c.line }} /> : null}
                      </View>
                      <View style={{ flex: 1, paddingBottom: 14 }}>
                        <T v="bold">{e.title}</T>
                        {e.detail ? <T v="small">{e.detail}</T> : null}
                        <T v="small" soft>
                          {whenWords(e.at)}
                        </T>
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            </>
          ) : null}

          <Told view={view} />
        </>
      ) : (
        <View testID="thread" style={{ gap: 12 }} {...(Platform.OS === 'web' ? ({ role: 'list', 'aria-label': 'Messages, oldest first' } as any) : {})}>
          {!claim ? <SendStatus view={view} /> : null}
          {claim?.messages.map((m) => <Bubble key={m.id} m={m} />)}
          {pending.map((m) => (
            <PendingBubble key={m.clientId} m={m} sending={sendingIds.includes(m.clientId)} />
          ))}
          {claim && !claim.messages.length && !pending.length ? <T soft>No messages yet.</T> : null}
          {claim && !pending.length && claim.messages.length && claim.messages[claim.messages.length - 1].from === 'you' ? (
            <View testID="thread-sent-note" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-end' }} accessible accessibilityLabel={`Sent to ${adj?.firstName ?? 'Harbor and Pine'}. Nothing more is needed from you right now.`}>
              <Icon name="check-circle" size={20} color={c.good} strokeWidth={2.4} />
              <T v="smallBold" color={c.good}>
                Sent to {adj?.firstName ?? 'Harbor & Pine'}. Nothing more is needed from you right now.
              </T>
            </View>
          ) : null}
          {ask && !askAlreadyAnswered && ask.kind === 'reply' ? (
            <View style={{ gap: 8, paddingTop: 4 }}>
              <T v="smallBold" soft>
                Quick answers
              </T>
              {(ask.quickReplies ?? []).map((q, i) => (
                <Btn key={q} testID={`quick-${i}`} kind="outline" label={q} onPress={() => post(q, [], ask.id)} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

function AskButton({ label, onPress, icon, testID, quiet }: { label: string; onPress: () => void | Promise<void>; icon?: any; testID?: string; quiet?: boolean }) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  return (
    <Press
      testID={testID}
      busy={busy}
      label={label}
      onPress={async () => {
        setBusy(true);
        try {
          await onPress();
        } finally {
          setBusy(false);
        }
      }}
      style={{ minHeight: 62, borderRadius: radius.l, backgroundColor: quiet ? 'transparent' : '#FFF8F2', borderWidth: 2, borderColor: '#FFF8F2', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 }}
    >
      {icon ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} size={24} color={quiet ? c.onEmber : '#8A2C17'} strokeWidth={2.3} />
        </View>
      ) : null}
      <T v="button" color={quiet ? c.onEmber : '#8A2C17'} center style={{ flexShrink: 1 }}>
        {label}
      </T>
    </Press>
  );
}

function Bubble({ m }: { m: Message }) {
  const c = useColors();
  const mine = m.from === 'you';
  const company = m.from === 'company';
  const bg = mine ? c.primary : company ? 'transparent' : c.surface;
  const fg = mine ? c.onPrimary : c.text;
  return (
    <View
      accessible={!m.photos.length}
      {...(Platform.OS === 'web' ? ({ role: 'listitem' } as any) : {})}
      accessibilityLabel={`${mine ? 'You' : m.name}, ${whenWords(m.at)}: ${m.text}`}
      style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '92%', backgroundColor: bg, borderRadius: radius.l, borderWidth: company ? 1.5 : mine ? 0 : 1.5, borderColor: c.line, borderStyle: company ? 'dashed' : 'solid', padding: 14, gap: 6, borderBottomRightRadius: mine ? 6 : radius.l, borderBottomLeftRadius: mine || company ? radius.l : 6 }}
    >
      <T v="smallBold" color={mine ? fg : c.textSoft} style={mine ? { opacity: 0.85 } : undefined}>
        {mine ? 'You' : m.name} · {dayWords(m.at) === 'Today' ? timeOf(m.at) : `${dateMedium(m.at)}, ${timeOf(m.at)}`}
      </T>
      {m.text ? <T color={fg}>{m.text}</T> : null}
      {m.photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {m.photos.map((p, i) => (
            <RemoteThumb key={p.id} photo={p} size={104} label={`Photo ${i + 1} of ${m.photos.length}, from ${mine ? 'you' : m.name}`} />
          ))}
        </View>
      ) : null}
      {mine ? (
        <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', alignSelf: 'flex-end' }}>
          <Icon name="check" size={16} color={fg} strokeWidth={3} />
          <T v="small" color={fg} style={{ opacity: 0.9 }}>
            Sent
          </T>
        </View>
      ) : null}
    </View>
  );
}

function PendingBubble({ m, sending }: { m: PendingMessage; sending: boolean }) {
  const c = useColors();
  return (
    <View testID="pending-message" accessible={!m.photos.length} accessibilityLabel={`You: ${m.text}. ${sending ? 'Sending now' : 'Not sent yet. It will send when the signal is back.'}`} style={{ alignSelf: 'flex-end', maxWidth: '92%', backgroundColor: c.primary, borderRadius: radius.l, borderBottomRightRadius: 6, padding: 14, gap: 6, opacity: 0.9 }}>
      {m.text ? <T color={c.onPrimary}>{m.text}</T> : null}
      {m.photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {m.photos.map((p, i) => (
            <LocalThumb key={p.id} photo={p} index={i} size={104} />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ flexShrink: 0 }}>
          <Icon name={sending ? 'cloud-up' : 'phone-device'} size={20} color={c.onPrimary} />
        </View>
        <T v="smallBold" color={c.onPrimary} style={{ flexShrink: 1 }}>
          {sending ? 'Sending…' : 'Not sent yet. Goes when the signal is back.'}
        </T>
      </View>
    </View>
  );
}

/** What the customer said, as it was sent (or will be). */
function Told({ view }: { view: NonNullable<ReturnType<typeof findClaimView>> }) {
  const cl: Partial<Claim> = view.claim ?? {};
  const req = view.local?.request;
  const what = cl.what ?? req?.what ?? '';
  const where = cl.where ?? req?.where ?? '';
  const when = cl.when ?? req?.when ?? '';
  const note = cl.note ?? req?.note ?? '';
  const others = cl.others ?? req?.others;
  const remote = cl.photos ?? [];
  const local = !view.claim ? (view.local?.photos ?? []) : [];
  return (
    <Card testID="told">
      <T v="heading" heading={2}>
        What you told us
      </T>
      <Fact label="What" value={what || 'Not given'} />
      <Fact label="When" value={when ? whenWords(when) : 'Not given'} />
      <Fact label="Where" value={where || 'Not given'} />
      {others ? <Fact label="Anyone else" value={othersWords(others, view.policyId) + (others.details ? `. ${others.details}` : '')} /> : null}
      {note ? (
        <View style={{ gap: 2, paddingVertical: 6 }}>
          <T soft>In your words</T>
          <T>{note}</T>
        </View>
      ) : null}
      {remote.length || local.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
          {remote.map((p, i) => (
            <RemoteThumb key={p.id} photo={p} size={92} label={`Photo ${i + 1} of ${remote.length}`} />
          ))}
          {local.map((p, i) => (
            <LocalThumb key={p.id} photo={p} index={i} size={92} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
